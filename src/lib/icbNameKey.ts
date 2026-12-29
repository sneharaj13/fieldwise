/** Normalise ICB names for joining CSV ↔ ONS GeoJSON. */
export function icbNameKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/integrated care board/gi, 'integrated care board');
}
