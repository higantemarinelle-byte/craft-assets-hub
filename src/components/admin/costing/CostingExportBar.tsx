// The export buttons at the top of every Costing tab. The CSV is built in the
// browser from the data already on screen. "Save as PDF" prints a plain sheet
// of the same table; the print rules in src/styles.css only apply while
// <body> carries the costing-print class, so no other page prints differently.
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { exportFileName, manilaDate, type CostingExportTab } from "@/lib/costing/costing-export";
import { toCsv, type CsvTable } from "@/lib/costing/csv";

function downloadCsv(table: CsvTable, fileName: string) {
  const url = URL.createObjectURL(new Blob([toCsv(table)], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function CostingExportBar({ tab, title, table, children }: {
  tab: CostingExportTab;
  title: string;
  table: CsvTable;
  /** Extra buttons, such as the upload on Materials and Labor rates. */
  children?: ReactNode;
}) {
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    if (!printing) return;
    const page = document.createElement("style");
    page.textContent = "@page { size: A4 landscape; margin: 12mm; }";
    document.head.appendChild(page);
    document.body.classList.add("costing-print");
    const done = () => setPrinting(false);
    window.addEventListener("afterprint", done, { once: true });
    window.print();
    return () => {
      window.removeEventListener("afterprint", done);
      document.body.classList.remove("costing-print");
      page.remove();
    };
  }, [printing]);

  // The printed sheet leaves out the ID column: it only matters to an upload.
  const keep = table.headers.map((h) => h !== "ID");
  const visible = <T,>(row: T[]) => row.filter((_, i) => keep[i]);

  return (
    <div className="mb-4 flex flex-wrap gap-2">
      <Button type="button" size="sm" variant="outline" onClick={() => downloadCsv(table, exportFileName(tab))}>
        <Download className="mr-1 h-4 w-4" /> Download spreadsheet (CSV)
      </Button>
      <Button type="button" size="sm" variant="outline" onClick={() => (printing ? window.print() : setPrinting(true))}>
        <Printer className="mr-1 h-4 w-4" /> Save as PDF
      </Button>
      {children}
      {printing &&
        createPortal(
          <div className="costing-print-sheet">
            <h1>Craft &amp; Cling costing: {title}</h1>
            <p>{manilaDate()}</p>
            <table>
              <thead><tr>{visible(table.headers).map((h) => <th key={h}>{h}</th>)}</tr></thead>
              <tbody>
                {table.rows.map((row, i) => (
                  <tr key={i}>{visible(row).map((cell, j) => <td key={j}>{cell === null || cell === undefined ? "" : String(cell)}</td>)}</tr>
                ))}
                {table.rows.length === 0 && <tr><td colSpan={visible(table.headers).length}>Nothing to show.</td></tr>}
              </tbody>
            </table>
          </div>,
          document.body,
        )}
    </div>
  );
}
