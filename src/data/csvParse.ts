/** Minimal RFC-4180-style CSV parser (quoted fields, commas inside quotes). */

export function parseCsvToRows(content: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  const flushField = () => {
    row.push(field);
    field = '';
  };

  const flushRow = () => {
    flushField();
    if (row.some((c) => c.trim() !== '')) rows.push(row);
    row = [];
  };

  for (let i = 0; i < content.length; i++) {
    const c = content[i]!;
    if (inQuotes) {
      if (c === '"') {
        if (content[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      flushField();
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && content[i + 1] === '\n') i++;
      flushRow();
    } else {
      field += c;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    if (row.some((c) => c.trim() !== '')) rows.push(row);
  }

  return rows;
}

export function normHeaderCell(h: string): string {
  return h.trim().toLowerCase();
}

export function parseYesCell(cell: string): boolean {
  return cell.trim().toLowerCase() === 'yes';
}
