import { type RegisterPage, toRegister2DArray } from './registerBuilder';

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

function escapeCsvCell(value: string | number): string {
  const raw = String(value);
  const safe = FORMULA_PREFIX.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe) || safe !== raw) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Serializes RegisterPage[] into a UTF-8 CSV string with BOM, stacking monthly blocks
 * separated by one blank line.
 */
export function buildRegisterCsv(pages: RegisterPage[]): string {
  const blocks = pages.map((page) => {
    const grid = toRegister2DArray(page);
    return grid.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
  });

  // UTF-8 BOM (\uFEFF) ensures Excel opens UTF-8 characters cleanly
  return '\uFEFF' + blocks.join('\n\n') + '\n';
}
