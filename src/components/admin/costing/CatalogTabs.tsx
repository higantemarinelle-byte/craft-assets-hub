// Costing page tabs for the lists: materials, labor rates and recipes.
import { useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useMoney } from "@/lib/format";
import {
  materialUnitCost,
  packPriceFrom,
  type CostingCatalog,
  type LaborRate,
  type Material,
  type Recipe,
} from "@/lib/costing/costing";
import {
  deleteLaborRateFn,
  deleteMaterialFn,
  deleteRecipeFn,
  saveLaborRateFn,
  saveMaterialFn,
  saveRecipeFn,
} from "@/lib/costing/costing.functions";
import { isHttpUrl, type LaborRateInput, type MaterialInput, type RecipeInput } from "@/lib/costing/costing.schemas";
import { laborTable, materialsTable, recipesTable } from "@/lib/costing/costing-export";
import { useTheme } from "@/lib/theme-context";
import { CostingExportBar } from "./CostingExportBar";
import { CostingImport } from "./CostingImport";
import { toNumber, useCostingWrite } from "./queries";

const th = "p-3 text-left text-xs font-bold uppercase tracking-wide text-muted-foreground";
const td = "p-3 align-top";
/** The store currency code for the export headers, e.g. "Pack price (PHP)". */
export function useCurrencyCode(): string {
  return useTheme().theme.commerce?.currency ?? "PHP";
}

const selectClass = "w-full rounded-md border border-input bg-card px-3 py-2 text-sm";

function ListShell({ title, hint, addLabel, onAdd, children }: {
  title: string; hint: string; addLabel: string; onAdd: () => void; children: ReactNode;
}) {
  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-black">{title}</h2>
          <p className="text-sm text-muted-foreground">{hint}</p>
        </div>
        <Button type="button" onClick={onAdd}><Plus className="mr-1 h-4 w-4" /> {addLabel}</Button>
      </div>
      <div className="mt-4 overflow-x-auto rounded-lg border border-border bg-card">{children}</div>
    </section>
  );
}

function FormDialog({ title, open, onClose, onSubmit, onFieldChange, saving, children }: {
  title: string; open: boolean; onClose: () => void; onSubmit: () => void; onFieldChange: () => void; saving: boolean; children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        <form
          className="space-y-4"
          onChange={onFieldChange}
          onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); onSubmit(); }}
        >
          {children}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div>
      <Label>{label}</Label>
      <div className="mt-1">{children}</div>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

// ---------------------------------------------------------------- materials

type MaterialForm = {
  id?: string; name: string; unit: string; packPrice: string; vendorPrice: string; deliveryFee: string;
  packsPerDelivery: string; unitsPerPack: string; supplier: string; buyUrl: string; notes: string; isActive: boolean;
};

const blankMaterial: MaterialForm = {
  name: "", unit: "", packPrice: "", vendorPrice: "", deliveryFee: "", packsPerDelivery: "1",
  unitsPerPack: "", supplier: "", buyUrl: "", notes: "", isActive: true,
};

const optionalNumber = (value: string) => (value.trim() === "" ? null : toNumber(value));

export function MaterialsTab({ catalog }: { catalog: CostingCatalog }) {
  const money = useMoney();
  const currency = useCurrencyCode();
  const save = useServerFn(saveMaterialFn);
  const remove = useServerFn(deleteMaterialFn);
  const [form, setForm] = useState<MaterialForm | null>(null);
  const [error, setError] = useState("");
  const saving = useCostingWrite((data: MaterialInput) => save({ data }), "Material saved", () => setForm(null));
  const deleting = useCostingWrite((id: string) => remove({ data: { id } }), "Material deleted");

  const edit = (m: Material) => {
    setError("");
    setForm({
      id: m.id, name: m.name, unit: m.unit, packPrice: String(m.packPrice), unitsPerPack: String(m.unitsPerPack),
      vendorPrice: m.vendorPrice === null ? "" : String(m.vendorPrice),
      deliveryFee: m.deliveryFee === null ? "" : String(m.deliveryFee),
      packsPerDelivery: m.packsPerDelivery === null ? "" : String(m.packsPerDelivery),
      supplier: m.supplier, buyUrl: m.buyUrl ?? "", notes: m.notes, isActive: m.isActive,
    });
  };

  const submit = () => {
    if (!form) return;
    const vendorPrice = optionalNumber(form.vendorPrice);
    const deliveryFee = optionalNumber(form.deliveryFee);
    const packsPerDelivery = optionalNumber(form.packsPerDelivery);
    if (vendorPrice !== null && !(vendorPrice >= 0)) return setError("Vendor price must be 0 or more.");
    if (deliveryFee !== null && !(deliveryFee >= 0)) return setError("Delivery fee must be 0 or more.");
    if (packsPerDelivery !== null && !(packsPerDelivery > 0)) return setError("Packs per delivery must be more than 0.");
    const packPrice = packPriceFrom(vendorPrice, deliveryFee, packsPerDelivery) ?? toNumber(form.packPrice);
    const unitsPerPack = toNumber(form.unitsPerPack);
    if (!form.name.trim() || !form.unit.trim()) return setError("Give the material a name and a unit.");
    if (!(packPrice >= 0)) return setError("Enter the pack price.");
    if (!(unitsPerPack > 0)) return setError("Units per pack must be more than 0.");
    const buyUrl = form.buyUrl.trim();
    if (buyUrl && (!isHttpUrl(buyUrl) || buyUrl.length > 2000)) return setError("The where-to-buy link must be a full link starting with http:// or https://");
    setError("");
    saving.mutate({
      ...(form.id ? { id: form.id } : {}),
      name: form.name, unit: form.unit, packPrice, unitsPerPack,
      vendorPrice, deliveryFee, packsPerDelivery,
      supplier: form.supplier, buyUrl: buyUrl || null, notes: form.notes, isActive: form.isActive,
    });
  };

  const vendorPrice = form ? optionalNumber(form.vendorPrice) : null;
  const deliveryFee = form ? optionalNumber(form.deliveryFee) : null;
  const packsPerDelivery = form ? optionalNumber(form.packsPerDelivery) : null;
  const hasVendorPrice = !!form?.vendorPrice.trim();
  const partsValid = vendorPrice !== null && vendorPrice >= 0
    && (deliveryFee === null || deliveryFee >= 0)
    && (packsPerDelivery === null || packsPerDelivery > 0);
  const computedPackPrice = partsValid ? packPriceFrom(vendorPrice, deliveryFee, packsPerDelivery) : null;
  const effectivePackPrice = hasVendorPrice ? computedPackPrice : form ? toNumber(form.packPrice) : null;
  const preview = form && effectivePackPrice !== null ? effectivePackPrice / toNumber(form.unitsPerPack) : NaN;

  return (
    <>
      <CostingExportBar tab="materials" title="Materials" table={materialsTable(catalog, currency)}>
        <CostingImport kind="materials" catalog={catalog} />
      </CostingExportBar>
      <ListShell
        title="Materials"
        hint="Blanks, film, ink, packaging. Cost per unit is the pack price divided by the units in a pack."
        addLabel="Add material"
        onAdd={() => { setError(""); setForm(blankMaterial); }}
      >
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className={th}>Material</th><th className={th}>Pack price</th><th className={th}>Units per pack</th>
              <th className={th}>Cost per unit</th><th className={th}>Supplier</th><th className={th}>Updated</th><th className={th}></th>
            </tr>
          </thead>
          <tbody>
            {catalog.materials.map((m) => (
              <tr key={m.id} className="border-b border-border last:border-0">
                <td className={td}>
                  <div className="font-bold">{m.name}</div>
                  {!m.isActive && <div className="text-xs text-muted-foreground">Inactive</div>}
                </td>
                <td className={td}>
                  <div>{money(m.packPrice)}</div>
                  {m.vendorPrice !== null && m.deliveryFee !== null && (
                    <div className="text-xs text-muted-foreground">{money(m.vendorPrice)} + {money(m.deliveryFee)} delivery</div>
                  )}
                </td>
                <td className={td}>{m.unitsPerPack} {m.unit}</td>
                <td className={`${td} font-bold`}>{money(materialUnitCost(m))} / {m.unit}</td>
                <td className={td}>
                  <div>{m.supplier || "—"}</div>
                  {m.buyUrl && isHttpUrl(m.buyUrl) && (
                    <a href={m.buyUrl} target="_blank" rel="noopener noreferrer" className="text-xs font-bold underline underline-offset-2">
                      Buy
                    </a>
                  )}
                </td>
                <td className={td}>{m.updatedAt ? new Date(m.updatedAt).toLocaleDateString() : "—"}</td>
                <td className={`${td} whitespace-nowrap text-right`}>
                  <Button type="button" size="sm" variant="ghost" onClick={() => edit(m)}>Edit</Button>
                  <Button
                    type="button" size="icon" variant="ghost" aria-label={`Delete ${m.name}`} disabled={deleting.isPending}
                    onClick={() => { if (confirm(`Delete "${m.name}"?`)) deleting.mutate(m.id); }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </td>
              </tr>
            ))}
            {catalog.materials.length === 0 && (
              <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">No materials yet. Add your blanks, film and packaging.</td></tr>
            )}
          </tbody>
        </table>
      </ListShell>

      <FormDialog title={form?.id ? "Edit material" : "Add material"} open={!!form} onClose={() => setForm(null)} onSubmit={submit} onFieldChange={() => setError("")} saving={saving.isPending}>
        {form && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. 2XL blank shirt, white" /></Field>
              <Field label="Unit" hint="What one unit is: pc, sheet, ml, metre. For a 100 m roll, use unit metre and 100 units per pack."><Input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="pc" /></Field>
              <Field label="Vendor price"><Input type="number" step="0.01" min="0" value={form.vendorPrice} onChange={(e) => setForm({ ...form, vendorPrice: e.target.value })} /></Field>
              <Field label="Delivery fee"><Input type="number" step="0.01" min="0" value={form.deliveryFee} onChange={(e) => setForm({ ...form, deliveryFee: e.target.value })} /></Field>
              <Field label="Packs per delivery" hint="How many packs one delivery fee covers, e.g. 10 shirts in one order"><Input type="number" step="1" min="1" value={form.packsPerDelivery} onChange={(e) => setForm({ ...form, packsPerDelivery: e.target.value })} /></Field>
              <Field label="Units per pack"><Input type="number" step="0.001" min="0" value={form.unitsPerPack} onChange={(e) => setForm({ ...form, unitsPerPack: e.target.value })} /></Field>
              <Field label="Pack price">
                <Input
                  type="number" step="0.01" min="0" readOnly={hasVendorPrice}
                  value={hasVendorPrice ? (computedPackPrice === null ? "" : String(computedPackPrice)) : form.packPrice}
                  onChange={(e) => setForm({ ...form, packPrice: e.target.value })}
                />
                {hasVendorPrice && computedPackPrice !== null && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {money(vendorPrice ?? 0)} + {money(deliveryFee ?? 0)} ÷ {packsPerDelivery ?? 1} = <strong>{money(computedPackPrice)}</strong>
                  </p>
                )}
              </Field>
            </div>
            {Number.isFinite(preview) && preview >= 0 && (
              <p className="text-sm">Cost per unit: <strong>{money(preview)}</strong></p>
            )}
            <Field label="Supplier"><Input value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })} /></Field>
            <Field label="Where to buy (link)" hint="Optional. The page where you order this, starting with https://">
              <Input type="url" inputMode="url" maxLength={2000} placeholder="https://" value={form.buyUrl} onChange={(e) => setForm({ ...form, buyUrl: e.target.value })} />
            </Field>
            <Field label="Notes"><Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
            <div className="flex items-center gap-3">
              <Switch checked={form.isActive} onCheckedChange={(v) => { setError(""); setForm({ ...form, isActive: v }); }} id="material-active" />
              <Label htmlFor="material-active">Active (can be picked for new recipes and products)</Label>
            </div>
            {error && <p role="alert" className="text-sm font-bold text-destructive">{error}</p>}
          </>
        )}
      </FormDialog>
    </>
  );
}

// -------------------------------------------------------------- labor rates

type LaborForm = { id?: string; activity: string; hourlyRate: string };

export function LaborRatesTab({ catalog }: { catalog: CostingCatalog }) {
  const money = useMoney();
  const currency = useCurrencyCode();
  const save = useServerFn(saveLaborRateFn);
  const remove = useServerFn(deleteLaborRateFn);
  const [form, setForm] = useState<LaborForm | null>(null);
  const [error, setError] = useState("");
  const saving = useCostingWrite((data: LaborRateInput) => save({ data }), "Labor rate saved", () => setForm(null));
  const deleting = useCostingWrite((id: string) => remove({ data: { id } }), "Labor rate deleted");

  const submit = () => {
    if (!form) return;
    const hourlyRate = toNumber(form.hourlyRate);
    if (!form.activity.trim()) return setError("Name the activity.");
    if (!(hourlyRate >= 0)) return setError("Enter the hourly rate.");
    setError("");
    saving.mutate({ ...(form.id ? { id: form.id } : {}), activity: form.activity, hourlyRate });
  };

  return (
    <>
      <CostingExportBar tab="labor" title="Labor rates" table={laborTable(catalog, currency)}>
        <CostingImport kind="labor" catalog={catalog} />
      </CostingExportBar>
      <ListShell
        title="Labor rates"
        hint="What an hour of each kind of work costs you. Recipes use these by the minute."
        addLabel="Add labor rate"
        onAdd={() => { setError(""); setForm({ activity: "", hourlyRate: "" }); }}
      >
        <table className="w-full text-sm">
          <thead><tr className="border-b border-border"><th className={th}>Activity</th><th className={th}>Hourly rate</th><th className={th}></th></tr></thead>
          <tbody>
            {catalog.laborRates.map((l: LaborRate) => (
              <tr key={l.id} className="border-b border-border last:border-0">
                <td className={`${td} font-bold`}>{l.activity}</td>
                <td className={td}>{money(l.hourlyRate)} / hour</td>
                <td className={`${td} whitespace-nowrap text-right`}>
                  <Button type="button" size="sm" variant="ghost" onClick={() => { setError(""); setForm({ id: l.id, activity: l.activity, hourlyRate: String(l.hourlyRate) }); }}>Edit</Button>
                  <Button
                    type="button" size="icon" variant="ghost" aria-label={`Delete ${l.activity}`} disabled={deleting.isPending}
                    onClick={() => { if (confirm(`Delete "${l.activity}"?`)) deleting.mutate(l.id); }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </td>
              </tr>
            ))}
            {catalog.laborRates.length === 0 && (
              <tr><td colSpan={3} className="p-8 text-center text-muted-foreground">No labor rates yet.</td></tr>
            )}
          </tbody>
        </table>
      </ListShell>

      <FormDialog title={form?.id ? "Edit labor rate" : "Add labor rate"} open={!!form} onClose={() => setForm(null)} onSubmit={submit} onFieldChange={() => setError("")} saving={saving.isPending}>
        {form && (
          <>
            <Field label="Activity"><Input value={form.activity} onChange={(e) => setForm({ ...form, activity: e.target.value })} placeholder="e.g. Pressing" /></Field>
            <Field label="Hourly rate"><Input type="number" step="0.01" min="0" value={form.hourlyRate} onChange={(e) => setForm({ ...form, hourlyRate: e.target.value })} /></Field>
            {error && <p role="alert" className="text-sm font-bold text-destructive">{error}</p>}
          </>
        )}
      </FormDialog>
    </>
  );
}

// ------------------------------------------------------------------ recipes

type LineForm =
  | { kind: "material"; materialId: string; quantity: string }
  | { kind: "labor"; laborRateId: string; minutes: string }
  | { kind: "other"; label: string; amount: string };
type RecipeForm = { id?: string; name: string; notes: string; isActive: boolean; lines: LineForm[] };

function recipeCost(recipe: Recipe, catalog: CostingCatalog): number {
  let total = 0;
  for (const line of recipe.lines) {
    if (line.kind === "material") {
      const m = catalog.materials.find((x) => x.id === line.materialId);
      if (m) total += materialUnitCost(m) * line.quantity;
    } else if (line.kind === "labor") {
      const l = catalog.laborRates.find((x) => x.id === line.laborRateId);
      if (l) total += (l.hourlyRate * line.minutes) / 60;
    } else total += line.amount;
  }
  return total;
}

function describeLine(line: Recipe["lines"][number], catalog: CostingCatalog): string {
  if (line.kind === "material") {
    const m = catalog.materials.find((x) => x.id === line.materialId);
    return `${line.quantity} ${m?.unit ?? ""} ${m?.name ?? "material"}`;
  }
  if (line.kind === "labor") {
    const l = catalog.laborRates.find((x) => x.id === line.laborRateId);
    return `${line.minutes} min ${l?.activity ?? "labor"}`;
  }
  return line.label;
}

export function RecipesTab({ catalog }: { catalog: CostingCatalog }) {
  const money = useMoney();
  const currency = useCurrencyCode();
  const save = useServerFn(saveRecipeFn);
  const remove = useServerFn(deleteRecipeFn);
  const [form, setForm] = useState<RecipeForm | null>(null);
  const [error, setError] = useState("");
  const saving = useCostingWrite((data: RecipeInput) => save({ data }), "Recipe saved", () => setForm(null));
  const deleting = useCostingWrite((id: string) => remove({ data: { id } }), "Recipe deleted");
  const firstMaterial = catalog.materials[0]?.id ?? "";
  const firstLabor = catalog.laborRates[0]?.id ?? "";

  const edit = (r: Recipe) => {
    setError("");
    setForm({
      id: r.id, name: r.name, notes: r.notes, isActive: r.isActive,
      lines: r.lines.map((l): LineForm =>
        l.kind === "material" ? { kind: "material", materialId: l.materialId, quantity: String(l.quantity) }
        : l.kind === "labor" ? { kind: "labor", laborRateId: l.laborRateId, minutes: String(l.minutes) }
        : { kind: "other", label: l.label, amount: String(l.amount) }),
    });
  };

  const setLine = (i: number, next: LineForm) => {
    setError("");
    setForm((f) => (f ? { ...f, lines: f.lines.map((l, j) => (j === i ? next : l)) } : f));
  };
  const addLine = (line: LineForm) => {
    setError("");
    setForm((f) => (f ? { ...f, lines: [...f.lines, line] } : f));
  };

  const submit = () => {
    if (!form) return;
    if (!form.name.trim()) return setError("Give the recipe a name.");
    const lines: RecipeInput["lines"] = [];
    for (const l of form.lines) {
      if (l.kind === "material") {
        const quantity = toNumber(l.quantity);
        if (!l.materialId || !(quantity > 0)) return setError("Each material line needs a material and a quantity above 0.");
        lines.push({ kind: "material", materialId: l.materialId, quantity });
      } else if (l.kind === "labor") {
        const minutes = toNumber(l.minutes);
        if (!l.laborRateId || !(minutes > 0)) return setError("Each labor line needs an activity and minutes above 0.");
        lines.push({ kind: "labor", laborRateId: l.laborRateId, minutes });
      } else {
        const amount = toNumber(l.amount);
        if (!l.label.trim() || !(amount >= 0)) return setError("Each other line needs a label and an amount.");
        lines.push({ kind: "other", label: l.label, amount });
      }
    }
    setError("");
    saving.mutate({ ...(form.id ? { id: form.id } : {}), name: form.name, notes: form.notes, isActive: form.isActive, lines });
  };

  return (
    <>
      <CostingExportBar tab="recipes" title="Recipes" table={recipesTable(catalog, currency)} />
      <ListShell
        title="Recipes"
        hint='Reusable building blocks, such as "A4 front DTF print": materials, minutes of work and other fixed amounts.'
        addLabel="Add recipe"
        onAdd={() => { setError(""); setForm({ name: "", notes: "", isActive: true, lines: [] }); }}
      >
        <table className="w-full text-sm">
          <thead><tr className="border-b border-border"><th className={th}>Recipe</th><th className={th}>What goes in</th><th className={th}>Cost</th><th className={th}></th></tr></thead>
          <tbody>
            {catalog.recipes.map((r) => (
              <tr key={r.id} className="border-b border-border last:border-0">
                <td className={td}>
                  <div className="font-bold">{r.name}</div>
                  {!r.isActive && <div className="text-xs text-muted-foreground">Inactive</div>}
                </td>
                <td className={td}>{r.lines.length === 0 ? "—" : r.lines.map((l) => describeLine(l, catalog)).join(", ")}</td>
                <td className={`${td} font-bold`}>{money(recipeCost(r, catalog))}</td>
                <td className={`${td} whitespace-nowrap text-right`}>
                  <Button type="button" size="sm" variant="ghost" onClick={() => edit(r)}>Edit</Button>
                  <Button
                    type="button" size="icon" variant="ghost" aria-label={`Delete ${r.name}`} disabled={deleting.isPending}
                    onClick={() => { if (confirm(`Delete "${r.name}"?`)) deleting.mutate(r.id); }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </td>
              </tr>
            ))}
            {catalog.recipes.length === 0 && (
              <tr><td colSpan={4} className="p-8 text-center text-muted-foreground">No recipes yet. Add materials and labor rates first.</td></tr>
            )}
          </tbody>
        </table>
      </ListShell>

      <FormDialog title={form?.id ? "Edit recipe" : "Add recipe"} open={!!form} onClose={() => setForm(null)} onSubmit={submit} onFieldChange={() => setError("")} saving={saving.isPending}>
        {form && (
          <>
            <Field label="Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. A4 front DTF print" /></Field>
            <div className="space-y-2">
              <Label>Lines</Label>
              {form.lines.length === 0 && <p className="text-sm text-muted-foreground">Nothing in this recipe yet.</p>}
              {form.lines.map((line, i) => (
                <div key={i} className="grid grid-cols-[minmax(0,1fr)_7rem_auto] items-center gap-2">
                  {line.kind === "material" && (
                    <>
                      <select aria-label="Material" className={selectClass} value={line.materialId} onChange={(e) => setLine(i, { ...line, materialId: e.target.value })}>
                        {catalog.materials.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>)}
                      </select>
                      <Input aria-label="Quantity" type="number" step="0.001" min="0" placeholder="Qty" value={line.quantity} onChange={(e) => setLine(i, { ...line, quantity: e.target.value })} />
                    </>
                  )}
                  {line.kind === "labor" && (
                    <>
                      <select aria-label="Activity" className={selectClass} value={line.laborRateId} onChange={(e) => setLine(i, { ...line, laborRateId: e.target.value })}>
                        {catalog.laborRates.map((l) => <option key={l.id} value={l.id}>{l.activity}</option>)}
                      </select>
                      <Input aria-label="Minutes" type="number" step="0.1" min="0" placeholder="Minutes" value={line.minutes} onChange={(e) => setLine(i, { ...line, minutes: e.target.value })} />
                    </>
                  )}
                  {line.kind === "other" && (
                    <>
                      <Input aria-label="Label" placeholder="e.g. Electricity" value={line.label} onChange={(e) => setLine(i, { ...line, label: e.target.value })} />
                      <Input aria-label="Amount" type="number" step="0.01" min="0" placeholder="Amount" value={line.amount} onChange={(e) => setLine(i, { ...line, amount: e.target.value })} />
                    </>
                  )}
                  <Button type="button" size="icon" variant="ghost" aria-label="Remove line" onClick={() => { setError(""); setForm({ ...form, lines: form.lines.filter((_, j) => j !== i) }); }}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <div className="flex flex-wrap gap-2 pt-1">
                <Button type="button" size="sm" variant="outline" disabled={!firstMaterial} onClick={() => addLine({ kind: "material", materialId: firstMaterial, quantity: "1" })}>
                  <Plus className="mr-1 h-3 w-3" /> Material
                </Button>
                <Button type="button" size="sm" variant="outline" disabled={!firstLabor} onClick={() => addLine({ kind: "labor", laborRateId: firstLabor, minutes: "" })}>
                  <Plus className="mr-1 h-3 w-3" /> Labor
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => addLine({ kind: "other", label: "", amount: "" })}>
                  <Plus className="mr-1 h-3 w-3" /> Other amount
                </Button>
              </div>
            </div>
            <Field label="Notes"><Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
            <div className="flex items-center gap-3">
              <Switch checked={form.isActive} onCheckedChange={(v) => { setError(""); setForm({ ...form, isActive: v }); }} id="recipe-active" />
              <Label htmlFor="recipe-active">Active (can be picked for products)</Label>
            </div>
            {error && <p role="alert" className="text-sm font-bold text-destructive">{error}</p>}
          </>
        )}
      </FormDialog>
    </>
  );
}
