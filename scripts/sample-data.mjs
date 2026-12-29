// Rebuilds all of data/sample/ from scratch:
//   1. make-sample-data.mjs   invents the organisations and the merger rows
//   2. make_sample_merger_xlsx.py   writes those rows as a spreadsheet
//   3. build_merger_signals.py   converts the spreadsheet to merger_signals.json,
//      the same way you would convert your own spreadsheet.
// Needs Python 3 with openpyxl (pip install openpyxl).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nhs-sample-'));
const rows = path.join(tmp, 'merger_rows.csv');
const python = process.platform === 'win32' ? 'python' : 'python3';
const steps = [
  [process.execPath, ['scripts/make-sample-data.mjs', rows]],
  [python, ['scripts/make_sample_merger_xlsx.py', rows, 'data/sample/merger_signals.xlsx']],
  [python, ['scripts/build_merger_signals.py', 'data/sample/merger_signals.xlsx', 'data/sample/merger_signals.json']],
];
for (const [cmd, args] of steps) {
  const r = spawnSync(cmd, args, { stdio: 'inherit' });
  if (r.status !== 0) {
    console.error(`Failed: ${cmd} ${args.join(' ')}`);
    process.exit(r.status ?? 1);
  }
}
fs.rmSync(tmp, { recursive: true, force: true });
