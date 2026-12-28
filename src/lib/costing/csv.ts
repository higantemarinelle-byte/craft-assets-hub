// Small CSV reader and writer for the costing sheets. Pure: no I/O, no React.
// Writing: RFC 4180 quoting, CRLF line ends, UTF-8 BOM so Excel shows ₱ and
// accents right. Numbers are written plain so the sheet can calculate.

export type CsvCell = string | number | null | undefined;
export type CsvTable = { headers: string[]; rows: CsvCell[][] };

export const CSV_BOM = "\uFEFF";

const FORMULA_START = /^[=+\-@\t\r]/;

/** A text cell that a spreadsheet would run as a formula gets a leading apostrophe. */
export function guardFormula(text: string): string {
  return FORMULA_START.test(text) ? `'${text}` : text;
}

/** Undo guardFormula when reading a sheet back. */
export function unguardFormula(text: string): string {
  return text.startsWith("'") && FORMULA_START.test(text.slice(1)) ? text.slice(1) : text;
}

function writeCell(cell: CsvCell): string {
  if (cell === null || cell === undefined) return "";
  if (typeof cell === "number") return Number.isFinite(cell) ? String(cell) : "";
  const text = guardFormula(cell);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(table: CsvTable): string {
  const lines = [table.headers, ...table.rows].map((row) => row.map(writeCell).join(","));
  return CSV_BOM + lines.join("\r\n") + "\r\n";
}

/**
 * Reads CSV text into rows of cells. Handles a BOM, quoted commas, doubled
 * quotes, line breaks inside quotes, and CRLF / LF / CR line ends.
 * Throws when a quoted cell is never closed.
 */
export function parseCsv(input: string): string[][] {
  const text = input.startsWith(CSV_BOM) ? input.slice(1) : input;
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let i = 0;
  const endRow = () => {
    row.push(cell);
    rows.push(row);
    row = [];
    cell = "";
  };
  while (i < text.length) {
    const ch = text.charAt(i);
    if (quoted) {
      if (ch === '"') {
        if (text.charAt(i + 1) === '"') {
          cell += '"';
          i += 2;
          continue;
        }
        quoted = false;
      } else cell += ch;
      i += 1;
      continue;
    }
    if (ch === '"' && cell === "") quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text.charAt(i + 1) === "\n") i += 1;
      endRow();
    } else cell += ch;
    i += 1;
  }
  if (quoted) throw new Error("A quoted cell is never closed.");
  if (cell !== "" || row.length > 0) endRow();
  return rows;
}

/** "1,234.50", "₱363.36" and "PHP 20" are numbers; anything else is NaN. */
export function parseSheetNumber(raw: string): number {
  const cleaned = raw.replace(/₱|php|[\s,]/gi, "");
  return /^(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(cleaned) ? Number(cleaned) : NaN;
}

/** yes / no / true / false / 1 / 0. Null when it is none of them. */
export function parseSheetBoolean(raw: string): boolean | null {
  const v = raw.trim().toLowerCase();
  if (["yes", "y", "true", "1"].includes(v)) return true;
  if (["no", "n", "false", "0"].includes(v)) return false;
  return null;
}
