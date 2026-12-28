// "Costing" panel in the product editor. It is its own piece with its own
// data and its own save, so the product itself saves exactly as before, and
// staff without costing access get nothing: no panel and no costing request.
import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMoney } from "@/lib/format";
import {
  isEmptyAssignment,
  marginReasons,
  priceCheck,
  priceForMargin,
  roundUpToStep,
  unitCostFor,
  type CostAssignment,
} from "@/lib/costing/costing";
import { getProductCosting, saveProductCostingFn } from "@/lib/costing/costing.functions";
import type { ProductCostingInput } from "@/lib/costing/costing.schemas";
import { costingKeys, toNumber, useCostingAccess, useCostingCatalog, useCostingWrite } from "./queries";
import { MarginChip } from "./MarginChip";

type PanelVariant = { id?: string; label: string; price: number };
type UsePrice = (variantIndex: number, price: number) => void;
type Props = {
  productId: string | undefined;
  basePrice: number;
  variants: PanelVariant[];
  /** Fills a size's Price box in the product form. Nothing is saved by it. */
  onUsePrice?: UsePrice;
};

const EMPTY: CostAssignment = { blankMaterialId: null, packagingMaterialId: null, packagingQuantity: 1, recipes: [] };
const selectClass = "w-full rounded-md border border-input bg-card px-3 py-2 text-sm";
const th = "p-2 text-left text-xs font-bold uppercase tracking-wide text-muted-foreground";
const td = "p-2 align-top";

export function ProductCostingPanel(props: Props) {
  const access = useCostingAccess();
  if (!access.data?.allowed) return null;
  return (
    <section
      className="rounded-lg border border-border bg-card p-5"
      aria-labelledby="costing-heading"
      // The panel sits inside the product form: Enter here must not save the product.
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault();
      }}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="costing-heading" className="text-sm font-bold uppercase tracking-widest">Costing</h2>
        <p className="text-xs text-muted-foreground">Private. Only the owner and staff the owner allows can see this.</p>
      </div>
      {props.productId ? (
        <PanelBody productId={props.productId} basePrice={props.basePrice} variants={props.variants} {...(props.onUsePrice ? { onUsePrice: props.onUsePrice } : {})} />
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">Save the product first, then choose its blank and recipes here.</p>
      )}
    </section>
  );
}

function PanelBody({ productId, basePrice, variants, onUsePrice }: { productId: string; basePrice: number; variants: PanelVariant[]; onUsePrice?: UsePrice }) {
  const money = useMoney();
  const catalogQuery = useCostingCatalog();
  const load = useServerFn(getProductCosting);
  const save = useServerFn(saveProductCostingFn);
  const productQuery = useQuery({
    queryKey: costingKeys.product(productId),
    queryFn: () => load({ data: { id: productId } }),
    retry: false,
  });

  const [assignment, setAssignment] = useState<CostAssignment>(EMPTY);
  const [packagingQty, setPackagingQty] = useState("1");
  const [variantBlanks, setVariantBlanks] = useState<Record<string, string>>({});
  const [changed, setChanged] = useState(false);

  useEffect(() => {
    if (!productQuery.data) return;
    const saved = productQuery.data.product ?? EMPTY;
    setAssignment(saved);
    setPackagingQty(String(saved.packagingQuantity));
    setVariantBlanks(productQuery.data.variantBlanks);
    setChanged(false);
  }, [productQuery.data]);

  const saving = useCostingWrite((data: ProductCostingInput) => save({ data }), "Costing saved");
  const patch = (next: Partial<CostAssignment>) => {
    setAssignment((a) => ({ ...a, ...next }));
    setChanged(true);
  };

  const catalog = catalogQuery.data?.catalog;
  const settings = catalogQuery.data?.settings ?? null;
  const qty = toNumber(packagingQty);
  const live: CostAssignment = useMemo(
    () => ({ ...assignment, packagingQuantity: Number.isFinite(qty) && qty >= 0 ? qty : 0 }),
    [assignment, qty],
  );

  if (catalogQuery.isLoading || productQuery.isLoading) return <p className="mt-3 text-sm text-muted-foreground">Loading costing…</p>;
  const failure = catalogQuery.error ?? productQuery.error;
  if (failure || !catalog) {
    return <p role="alert" className="mt-3 text-sm">{failure instanceof Error ? failure.message : "Costing could not be loaded."}</p>;
  }

  const pickable = (selected: string | null) => catalog.materials.filter((m) => m.isActive || m.id === selected);
  const unusedRecipes = catalog.recipes.filter((r) => r.isActive && !live.recipes.some((x) => x.recipeId === r.id));
  const hasCosting = !isEmptyAssignment(live);

  const submit = () => {
    if (live.recipes.some((r) => !(r.quantity > 0))) return;
    saving.mutate({
      productId,
      blankMaterialId: live.blankMaterialId,
      packagingMaterialId: live.packagingMaterialId,
      packagingQuantity: live.packagingQuantity,
      recipes: live.recipes,
      variantBlanks: variants
        .filter((v): v is PanelVariant & { id: string } => !!v.id)
        .map((v) => ({ variantId: v.id, blankMaterialId: variantBlanks[v.id] || null })),
    });
  };

  const rows = settings && hasCosting
    ? variants.map((v) => {
        const price = v.price > 0 ? v.price : basePrice;
        const cost = unitCostFor(catalog, live, settings, v.id ? variantBlanks[v.id] : null);
        const check = priceCheck(price, cost.total, settings);
        const target = priceForMargin(cost.total, settings.targetMarginPct, settings);
        return {
          v, price, cost, check, target,
          suggested: target === null ? null : roundUpToStep(target),
          breakEven: priceForMargin(cost.total, 0, settings),
          reasons: marginReasons({ check, cost, settings, money }),
        };
      })
    : [];

  return (
    <div className="mt-4 space-y-5">
      {catalog.materials.length === 0 && catalog.recipes.length === 0 && (
        <p className="text-sm">
          No materials or recipes yet.{" "}
          <Link to="/portal-admin/costing" search={{ tab: "materials" }} className="font-bold underline underline-offset-2">Add them in Costing</Link>.
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <div>
          <Label htmlFor="costing-blank">Blank</Label>
          <select
            id="costing-blank" className={`${selectClass} mt-1`} value={live.blankMaterialId ?? ""}
            onChange={(e) => patch({ blankMaterialId: e.target.value || null })}
          >
            <option value="">— none —</option>
            {pickable(live.blankMaterialId).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </div>
        <div>
          <Label htmlFor="costing-packaging">Packaging</Label>
          <select
            id="costing-packaging" className={`${selectClass} mt-1`} value={live.packagingMaterialId ?? ""}
            onChange={(e) => patch({ packagingMaterialId: e.target.value || null })}
          >
            <option value="">— none —</option>
            {pickable(live.packagingMaterialId).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </div>
        <div>
          <Label htmlFor="costing-packaging-qty">Packaging quantity</Label>
          <Input
            id="costing-packaging-qty" className="mt-1" type="number" min="0" step="0.001" value={packagingQty}
            onChange={(e) => { setPackagingQty(e.target.value); setChanged(true); }}
          />
        </div>
      </div>

      <div>
        <Label>Recipes</Label>
        <div className="mt-1 space-y-2">
          {live.recipes.length === 0 && <p className="text-sm text-muted-foreground">No recipes chosen.</p>}
          {live.recipes.map((used) => {
            const recipe = catalog.recipes.find((r) => r.id === used.recipeId);
            return (
              <div key={used.recipeId} className="grid grid-cols-[minmax(0,1fr)_6rem_auto] items-center gap-2">
                <div className="min-w-0 truncate text-sm font-bold">{recipe?.name ?? "Recipe"}</div>
                <Input
                  aria-label={`How many: ${recipe?.name ?? "recipe"}`} type="number" min="0" step="0.001" value={used.quantity}
                  onChange={(e) => patch({
                    recipes: live.recipes.map((r) => (r.recipeId === used.recipeId ? { ...r, quantity: Number(e.target.value) } : r)),
                  })}
                />
                <Button
                  type="button" size="icon" variant="ghost" aria-label={`Remove ${recipe?.name ?? "recipe"}`}
                  onClick={() => patch({ recipes: live.recipes.filter((r) => r.recipeId !== used.recipeId) })}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            );
          })}
          {unusedRecipes.length > 0 && (
            <div className="flex items-center gap-2">
              <Plus className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <select
                aria-label="Add a recipe" className={selectClass} value=""
                onChange={(e) => { if (e.target.value) patch({ recipes: [...live.recipes, { recipeId: e.target.value, quantity: 1 }] }); }}
              >
                <option value="">Add a recipe…</option>
                {unusedRecipes.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </div>
          )}
        </div>
      </div>

      {!settings && (
        <p className="rounded-md border border-border bg-background p-3 text-sm">
          To see margins, save your target and minimum margin in{" "}
          <Link to="/portal-admin/costing" search={{ tab: "settings" }} className="font-bold underline underline-offset-2">Costing settings</Link>.
        </p>
      )}

      {rows.length > 0 && (
        <>
          {onUsePrice && rows.some((r) => r.suggested !== null) && (
            <div>
              <Button
                type="button" size="sm" variant="outline"
                onClick={() => rows.forEach((r, i) => { if (r.suggested !== null) onUsePrice(i, r.suggested); })}
              >
                Use suggested prices for all sizes
              </Button>
              <p className="mt-1 text-xs text-muted-foreground">
                This fills the Price boxes above. The shop changes only when you press Save.
              </p>
            </div>
          )}
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className={th}>Size</th><th className={th}>Blank for this size</th><th className={th}>Unit cost</th>
                  <th className={th}>Price</th><th className={th}>Margin</th><th className={th}>Price for target</th><th className={th}>Break-even</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ v, price, cost, check, target, suggested, breakEven }, i) => (
                  <tr key={v.id ?? `new-${i}`} className="border-b border-border last:border-0">
                    <td className={`${td} font-bold`}>{v.label || "(unnamed)"}</td>
                    <td className={td}>
                      {v.id ? (
                        <select
                          aria-label={`Blank for ${v.label}`} className={selectClass} value={variantBlanks[v.id] ?? ""}
                          onChange={(e) => {
                            const id = v.id as string;
                            setVariantBlanks((prev) => {
                              const next = { ...prev };
                              if (e.target.value) next[id] = e.target.value;
                              else delete next[id];
                              return next;
                            });
                            setChanged(true);
                          }}
                        >
                          <option value="">Same as product</option>
                          {pickable(variantBlanks[v.id] ?? null).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                        </select>
                      ) : (
                        <span className="text-xs text-muted-foreground">Save the product to set</span>
                      )}
                    </td>
                    <td className={td}>{money(cost.total)}</td>
                    <td className={td}>{money(price)}</td>
                    <td className={td}><MarginChip marginPct={check.marginPct} level={check.level} /></td>
                    <td className={td}>
                      {target === null ? "Not reachable" : money(target)}
                      {onUsePrice && suggested !== null && v.price !== suggested && (
                        <Button
                          type="button" size="sm" variant="outline" className="mt-1 block h-7 px-2 text-xs"
                          aria-label={`Use suggested price ${money(suggested)} for ${v.label || "this size"}`}
                          onClick={() => onUsePrice(i, suggested)}
                        >
                          Use {money(suggested)}
                        </Button>
                      )}
                    </td>
                    <td className={td}>{breakEven === null ? "Not reachable" : money(breakEven)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">
            Margins use the prices typed above, saved or not. A size with price 0 uses the base price.
          </p>

          {rows.filter((r) => r.reasons.length > 0).map(({ v, check, reasons }, i) => (
            <div key={`why-${v.id ?? i}`} className="margin-note" data-level={check.level}>
              <div className="text-sm font-bold">{v.label || "(unnamed)"}</div>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">
                {reasons.map((reason) => <li key={reason}>{reason}</li>)}
              </ul>
            </div>
          ))}

          <details className="rounded-md border border-border p-3">
            <summary className="cursor-pointer text-sm font-bold">Cost breakdown</summary>
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              {rows.map(({ v, cost }, i) => (
                <div key={`lines-${v.id ?? i}`}>
                  <div className="text-sm font-bold">{v.label || "(unnamed)"}</div>
                  <table className="mt-1 w-full text-sm">
                    <tbody>
                      {cost.lines.map((line, j) => (
                        <tr key={j} className="border-b border-border last:border-0">
                          <td className="py-1 pr-2">{line.label}</td>
                          <td className="py-1 pr-2 text-right">{money(line.amount)}</td>
                          <td className="py-1 text-right text-muted-foreground">
                            {cost.total > 0 ? `${Math.round((line.amount / cost.total) * 100)}%` : ""}
                          </td>
                        </tr>
                      ))}
                      <tr>
                        <td className="py-1 pr-2 font-bold">Unit cost</td>
                        <td className="py-1 pr-2 text-right font-bold">{money(cost.total)}</td>
                        <td />
                      </tr>
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          </details>
        </>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={submit} disabled={saving.isPending || !changed}>
          {saving.isPending ? "Saving…" : "Save costing"}
        </Button>
        {changed && <span className="text-xs text-muted-foreground">Costing changes are saved separately from the product.</span>}
      </div>
    </div>
  );
}
