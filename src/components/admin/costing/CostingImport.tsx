// "Upload spreadsheet (CSV)" for Materials and Labor rates. The file is read
// in the browser and compared with what is saved; nothing is saved until the
// owner has seen the preview and pressed Apply.
import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { CostingCatalog } from "@/lib/costing/costing";
import { IMPORT_MAX_BYTES, planLaborImport, planMaterialsImport, type ImportPlan, type ImportRow } from "@/lib/costing/costing-import";
import { applyCostingImportFn } from "@/lib/costing/costing.functions";
import type { CostingImportInput, LaborRateInput, MaterialInput } from "@/lib/costing/costing.schemas";
import { costingKeys } from "./queries";

type Kind = CostingImportInput["kind"];
type AnyRow = ImportRow<MaterialInput | LaborRateInput>;
type ReadyPlan = Extract<ImportPlan<MaterialInput | LaborRateInput>, { ok: true }>;

const th = "p-2 text-left text-xs font-bold uppercase tracking-wide text-muted-foreground";
const td = "p-2 align-top";

export function CostingImport({ kind, catalog }: { kind: Kind; catalog: CostingCatalog }) {
  const input = useRef<HTMLInputElement>(null);
  const qc = useQueryClient();
  const apply = useServerFn(applyCostingImportFn);
  const [plan, setPlan] = useState<ReadyPlan | null>(null);

  const saving = useMutation({
    mutationFn: (rows: AnyRow[]) => {
      const inputs = rows.flatMap((r) => (r.input ? [r.input] : []));
      const data: CostingImportInput =
        kind === "materials"
          ? { kind, rows: inputs as MaterialInput[] }
          : { kind, rows: inputs as LaborRateInput[] };
      return apply({ data });
    },
    onSuccess: (result) => {
      toast.success(`Sheet applied: ${result.created} added, ${result.updated} updated.`);
      void qc.invalidateQueries({ queryKey: costingKeys.all });
      setPlan(null);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "The sheet could not be saved."),
  });

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv")) return void toast.error("Choose a .csv file.");
    if (file.size > IMPORT_MAX_BYTES) return void toast.error("That file is larger than 1 MB.");
    const text = await file.text();
    const result =
      kind === "materials" ? planMaterialsImport(text, catalog.materials) : planLaborImport(text, catalog.laborRates);
    if (!result.ok) return void toast.error(result.error);
    setPlan(result);
  };

  const toSave = plan ? plan.rows.filter((r) => r.status === "new" || r.status === "changed") : [];
  const errors = plan ? plan.rows.filter((r) => r.status === "error") : [];

  return (
    <>
      <input
        ref={input} type="file" accept=".csv,text/csv" className="hidden" aria-label="Spreadsheet file (CSV)"
        onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; void onFile(file); }}
      />
      <Button type="button" size="sm" variant="outline" onClick={() => input.current?.click()}>
        <Upload className="mr-1 h-4 w-4" /> Upload spreadsheet (CSV)
      </Button>

      <Dialog open={!!plan} onOpenChange={(o) => { if (!o && !saving.isPending) setPlan(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader><DialogTitle>Check the sheet before it is saved</DialogTitle></DialogHeader>
          {plan && (
            <div className="space-y-4 text-sm">
              <p>
                <strong>{plan.counts.new}</strong> new · <strong>{plan.counts.changed}</strong> changed ·{" "}
                <strong>{plan.counts.unchanged}</strong> unchanged · <strong>{plan.counts.errors}</strong> with errors
              </p>
              <p className="text-muted-foreground">
                Rows that are not in the sheet stay exactly as they are. Nothing is deleted or switched off.
              </p>

              {toSave.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full text-sm">
                    <thead><tr className="border-b border-border"><th className={th}>Row</th><th className={th}>Name</th><th className={th}>What changes</th></tr></thead>
                    <tbody>
                      {toSave.map((r) => (
                        <tr key={r.rowNumber} className="border-b border-border last:border-0">
                          <td className={td}>{r.rowNumber}</td>
                          <td className={td}>
                            <div className="font-bold">{r.label}</div>
                            <div className="text-xs text-muted-foreground">{r.status === "new" ? "New" : "Changed"}</div>
                          </td>
                          <td className={td}>
                            <ul className="space-y-1">
                              {r.changes.map((c) => (
                                <li key={c.field} className="break-words">
                                  <span className="text-muted-foreground">{c.field}:</span> {c.from} → <strong>{c.to}</strong>
                                </li>
                              ))}
                            </ul>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {errors.length > 0 && (
                <div>
                  <h3 className="font-bold text-destructive">Rows with errors (these are skipped)</h3>
                  <div className="mt-2 overflow-x-auto rounded-lg border border-border">
                    <table className="w-full text-sm">
                      <thead><tr className="border-b border-border"><th className={th}>Row</th><th className={th}>Name</th><th className={th}>Reason</th></tr></thead>
                      <tbody>
                        {errors.map((r) => (
                          <tr key={r.rowNumber} className="border-b border-border last:border-0">
                            <td className={td}>{r.rowNumber}</td><td className={td}>{r.label}</td><td className={td}>{r.error}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {toSave.length === 0 && errors.length === 0 && <p>The sheet matches what is already saved.</p>}
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPlan(null)} disabled={saving.isPending}>Cancel</Button>
            <Button type="button" disabled={toSave.length === 0 || saving.isPending} onClick={() => saving.mutate(toSave)}>
              {saving.isPending ? "Saving…" : `Apply ${toSave.length} ${toSave.length === 1 ? "change" : "changes"}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
