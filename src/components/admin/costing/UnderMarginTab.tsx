import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useMoney } from "@/lib/format";
import { getMarginReport } from "@/lib/costing/costing.functions";
import { costingKeys } from "./queries";
import { MarginChip } from "./MarginChip";
import { underMarginTable } from "@/lib/costing/costing-export";
import { useCurrencyCode } from "./CatalogTabs";
import { CostingExportBar } from "./CostingExportBar";

const th = "p-3 text-left text-xs font-bold uppercase tracking-wide text-muted-foreground";
const td = "p-3 align-top";

/** Recalculated from today's material prices every time it loads; nothing is stored. */
export function UnderMarginTab() {
  const money = useMoney();
  const currency = useCurrencyCode();
  const load = useServerFn(getMarginReport);
  const { data, isLoading, error } = useQuery({ queryKey: costingKeys.report, queryFn: () => load(), retry: false });

  if (isLoading) return <p className="text-sm text-muted-foreground">Working out margins…</p>;
  if (error || !data) {
    return <p role="alert" className="rounded-md border border-border bg-card p-3 text-sm">{error instanceof Error ? error.message : "The margin list could not be loaded."}</p>;
  }

  const under = data.rows
    .filter((r) => r.level === "bad" || r.level === "warn" || r.level === "none")
    .sort((a, b) => (a.marginPct ?? -Infinity) - (b.marginPct ?? -Infinity));

  return (
    <section>
      <CostingExportBar tab="under-margin" title="Products under margin" table={underMarginTable(data.settingsMissing ? [] : under, currency)} />
      <h2 className="text-lg font-black">Products under margin</h2>
      <p className="text-sm text-muted-foreground">
        Worked out from today&apos;s material prices each time you open this page.
        {data.rows.length > 0 && ` ${under.length} of ${data.rows.length} costed sizes are under target.`}
        {data.uncosted > 0 && ` ${data.uncosted} ${data.uncosted === 1 ? "product has" : "products have"} no costing yet.`}
      </p>
      {data.settingsMissing ? (
        <p className="mt-4 rounded-md border border-border bg-card p-3 text-sm">
          Save your target and minimum margin in Settings first.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className={th}>Product</th><th className={th}>Size</th><th className={th}>Price</th>
                <th className={th}>Unit cost</th><th className={th}>Margin</th><th className={th}>Price for target</th>
              </tr>
            </thead>
            <tbody>
              {under.map((r, i) => (
                <tr key={`${r.productId}-${i}`} className="border-b border-border last:border-0">
                  <td className={td}>
                    <Link to="/portal-admin/products/$id" params={{ id: r.productId }} className="font-bold underline underline-offset-2">
                      {r.productName}
                    </Link>
                  </td>
                  <td className={td}>{r.variantLabel || "—"}</td>
                  <td className={td}>{money(r.price)}</td>
                  <td className={td}>{money(r.unitCost)}</td>
                  <td className={td}><MarginChip marginPct={r.marginPct} level={r.level} /></td>
                  <td className={td}>{r.recommended === null ? "Not reachable" : money(r.recommended)}</td>
                </tr>
              ))}
              {under.length === 0 && (
                <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">
                  {data.rows.length === 0 ? "No product has costing yet. Add it in the product editor." : "Every costed product meets your target."}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
