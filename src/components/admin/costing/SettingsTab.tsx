import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useMoney } from "@/lib/format";
import type { CostSettings } from "@/lib/costing/costing";
import { saveCostSettingsFn } from "@/lib/costing/costing.functions";
import type { SettingsInput } from "@/lib/costing/costing.schemas";
import { toNumber, useCostingWrite } from "./queries";
import { settingsTable } from "@/lib/costing/costing-export";
import { useCurrencyCode } from "./CatalogTabs";
import { CostingExportBar } from "./CostingExportBar";

type Form = Record<"targetMarginPct" | "minMarginPct" | "feePct" | "fixedFee" | "monthlyOverhead" | "unitsPerMonth" | "wastePct" | "vatRatePct", string> & { vatRegistered: boolean };

const FIELDS: Array<{ key: keyof Omit<Form, "vatRegistered">; label: string; hint: string; step: string }> = [
  { key: "targetMarginPct", label: "Target margin (%)", hint: "Prices at or above this show green.", step: "0.1" },
  { key: "minMarginPct", label: "Minimum margin (%)", hint: "Prices below this show red.", step: "0.1" },
  { key: "feePct", label: "Payment or marketplace fee (%)", hint: "Percent of the selling price.", step: "0.01" },
  { key: "fixedFee", label: "Fixed fee per order", hint: "Counted once per unit.", step: "0.01" },
  { key: "monthlyOverhead", label: "Monthly overhead", hint: "Rent, power, subscriptions and so on.", step: "0.01" },
  { key: "unitsPerMonth", label: "Expected units per month", hint: "Overhead is spread over this many units.", step: "1" },
  { key: "wastePct", label: "Waste (%)", hint: "Added to blanks and recipe materials, not packaging.", step: "0.1" },
];

export function SettingsTab({ settings }: { settings: CostSettings | null }) {
  const money = useMoney();
  const currency = useCurrencyCode();
  const save = useServerFn(saveCostSettingsFn);
  const s = (n: number | undefined, fallback = "") => (n === undefined ? fallback : String(n));
  const [form, setForm] = useState<Form>({
    targetMarginPct: s(settings?.targetMarginPct),
    minMarginPct: s(settings?.minMarginPct),
    feePct: s(settings?.feePct, "0"),
    fixedFee: s(settings?.fixedFee, "0"),
    monthlyOverhead: s(settings?.monthlyOverhead, "0"),
    unitsPerMonth: s(settings?.unitsPerMonth, "1"),
    wastePct: s(settings?.wastePct, "0"),
    vatRatePct: s(settings?.vatRatePct, "12"),
    vatRegistered: settings?.vatRegistered ?? false,
  });
  const [error, setError] = useState("");
  const saving = useCostingWrite((data: SettingsInput) => save({ data }), "Costing settings saved");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = {
      targetMarginPct: toNumber(form.targetMarginPct),
      minMarginPct: toNumber(form.minMarginPct),
      feePct: toNumber(form.feePct),
      fixedFee: toNumber(form.fixedFee),
      monthlyOverhead: toNumber(form.monthlyOverhead),
      unitsPerMonth: toNumber(form.unitsPerMonth),
      wastePct: toNumber(form.wastePct),
      vatRatePct: toNumber(form.vatRatePct),
    };
    if (Object.values(v).some((n) => !Number.isFinite(n) || n < 0)) return setError("Fill in every field with a number of 0 or more.");
    if (v.targetMarginPct >= 100 || v.minMarginPct >= 100) return setError("Margins must be below 100%.");
    if (v.minMarginPct > v.targetMarginPct) return setError("The minimum margin can't be higher than the target margin.");
    if (!(v.unitsPerMonth > 0)) return setError("Expected units per month must be more than 0.");
    setError("");
    saving.mutate({ ...v, vatRegistered: form.vatRegistered });
  };

  const overhead = toNumber(form.monthlyOverhead) / toNumber(form.unitsPerMonth);

  return (
    <section>
      <CostingExportBar tab="settings" title="Settings" table={settingsTable(settings, currency)} />
      <h2 className="text-lg font-black">Settings</h2>
      <p className="text-sm text-muted-foreground">These apply to every product. Margin is profit divided by net revenue, not markup.</p>
      {!settings && (
        <p className="mt-3 rounded-md border border-border bg-card p-3 text-sm">
          Nothing saved yet. Margins appear on products once you save your target and minimum.
        </p>
      )}
      <form onSubmit={submit} className="mt-4 max-w-3xl space-y-5 rounded-lg border border-border bg-card p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          {FIELDS.map((f) => (
            <div key={f.key}>
              <Label htmlFor={`cs-${f.key}`}>{f.label}</Label>
              <Input
                id={`cs-${f.key}`} className="mt-1" type="number" min="0" step={f.step}
                value={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
              />
              <p className="mt-1 text-xs text-muted-foreground">{f.hint}</p>
            </div>
          ))}
          <div>
            <Label>Overhead per unit</Label>
            <div className="mt-1 py-2 text-sm font-bold">{Number.isFinite(overhead) ? money(overhead) : "—"}</div>
          </div>
        </div>
        <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
          <div className="flex items-center gap-3">
            <Switch id="cs-vat" checked={form.vatRegistered} onCheckedChange={(v) => setForm({ ...form, vatRegistered: v })} />
            <Label htmlFor="cs-vat">VAT registered (prices include VAT)</Label>
          </div>
          <div>
            <Label htmlFor="cs-vatRatePct">VAT rate (%)</Label>
            <Input
              id="cs-vatRatePct" className="mt-1" type="number" min="0" step="0.01" disabled={!form.vatRegistered}
              value={form.vatRatePct} onChange={(e) => setForm({ ...form, vatRatePct: e.target.value })}
            />
          </div>
        </div>
        {error && <p role="alert" className="text-sm font-bold text-destructive">{error}</p>}
        <Button type="submit" disabled={saving.isPending}>{saving.isPending ? "Saving…" : "Save settings"}</Button>
      </form>
    </section>
  );
}
