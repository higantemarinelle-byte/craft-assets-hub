// Server-only data access for costing. Every costing table has row-level
// security on with no policies, so reads and writes go through the admin
// client here, and only after the calling server function has passed
// requireCostingAccess. Nothing in this file is ever returned by a product,
// order or public function.

import {
  isEmptyAssignment,
  packPriceFrom,
  priceCheck,
  priceForMargin,
  unitCostFor,
  type CostAssignment,
  type CostSettings,
  type CostingCatalog,
  type MarginLevel,
  type RecipeLine,
} from "./costing";
import type {
  CostingImportInput,
  LaborRateInput,
  MaterialInput,
  ProductCostingInput,
  RecipeInput,
  SettingsInput,
} from "./costing.schemas";

async function adminClient() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // The costing tables are newer than the generated types.
  return supabaseAdmin as any;
}

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

function fail(action: string, error: unknown): never {
  console.error(`[costing] ${action} failed`, error);
  const code = (error as { code?: string } | null)?.code;
  if (code === "42P01" || code === "PGRST205") throw new Error("The costing tables have not been created yet.");
  if (code === "23503") throw new Error("This is still used by a recipe or a product, so it can't be deleted.");
  if (code === "23505") throw new Error("That name is already in use.");
  throw new Error(`Could not ${action}.`);
}

export type ProductCostingData = {
  product: CostAssignment | null;
  /** variant id -> that variant's own blank */
  variantBlanks: Record<string, string>;
};

export async function loadSettings(): Promise<CostSettings | null> {
  const admin = await adminClient();
  const { data, error } = await admin.from("cost_settings").select("*").limit(1).maybeSingle();
  if (error) fail("load the costing settings", error);
  if (!data) return null;
  return {
    targetMarginPct: num(data.target_margin_pct),
    minMarginPct: num(data.min_margin_pct),
    feePct: num(data.fee_pct),
    fixedFee: num(data.fixed_fee_per_order),
    monthlyOverhead: num(data.monthly_overhead),
    unitsPerMonth: num(data.expected_units_per_month),
    wastePct: num(data.waste_pct),
    vatRegistered: !!data.vat_registered,
    vatRatePct: num(data.vat_rate_pct),
  };
}

export async function loadCatalog(): Promise<CostingCatalog> {
  const admin = await adminClient();
  const [materials, labor, recipes, lines] = await Promise.all([
    admin.from("cost_materials").select("*").order("name"),
    admin.from("cost_labor_rates").select("*").order("activity"),
    admin.from("cost_recipes").select("*").order("name"),
    admin.from("cost_recipe_lines").select("*").order("sort_order"),
  ]);
  for (const r of [materials, labor, recipes, lines]) if (r.error) fail("load the costing lists", r.error);

  const linesByRecipe = new Map<string, RecipeLine[]>();
  for (const l of (lines.data ?? []) as any[]) {
    let line: RecipeLine | null = null;
    if (l.kind === "material" && l.material_id) line = { kind: "material", materialId: l.material_id, quantity: num(l.quantity) };
    else if (l.kind === "labor" && l.labor_rate_id) line = { kind: "labor", laborRateId: l.labor_rate_id, minutes: num(l.minutes) };
    else if (l.kind === "other") line = { kind: "other", label: String(l.label ?? ""), amount: num(l.amount) };
    if (!line) continue;
    const list = linesByRecipe.get(l.recipe_id) ?? [];
    list.push(line);
    linesByRecipe.set(l.recipe_id, list);
  }

  return {
    materials: ((materials.data ?? []) as any[]).map((m) => ({
      id: m.id,
      name: m.name,
      unit: m.unit,
      packPrice: num(m.pack_price),
      vendorPrice: m.vendor_price == null ? null : num(m.vendor_price),
      deliveryFee: m.delivery_fee == null ? null : num(m.delivery_fee),
      packsPerDelivery: m.packs_per_delivery == null ? null : num(m.packs_per_delivery),
      unitsPerPack: num(m.units_per_pack),
      supplier: m.supplier ?? "",
      buyUrl: m.buy_url ?? null,
      notes: m.notes ?? "",
      isActive: !!m.is_active,
      updatedAt: m.updated_at ?? null,
    })),
    laborRates: ((labor.data ?? []) as any[]).map((l) => ({ id: l.id, activity: l.activity, hourlyRate: num(l.hourly_rate) })),
    recipes: ((recipes.data ?? []) as any[]).map((r) => ({
      id: r.id,
      name: r.name,
      notes: r.notes ?? "",
      isActive: !!r.is_active,
      lines: linesByRecipe.get(r.id) ?? [],
    })),
  };
}

function materialRow(input: MaterialInput) {
  const vendorPrice = input.vendorPrice ?? null;
  const deliveryFee = input.deliveryFee ?? null;
  const packsPerDelivery = input.packsPerDelivery ?? null;
  return {
    name: input.name,
    unit: input.unit,
    pack_price: packPriceFrom(vendorPrice, deliveryFee, packsPerDelivery) ?? input.packPrice,
    vendor_price: vendorPrice,
    delivery_fee: deliveryFee,
    packs_per_delivery: packsPerDelivery,
    units_per_pack: input.unitsPerPack,
    supplier: input.supplier || null,
    notes: input.notes || null,
    is_active: input.isActive,
  };
}

export async function saveMaterial(input: MaterialInput) {
  const admin = await adminClient();
  const { vendor_price, delivery_fee, packs_per_delivery, ...base } = materialRow(input);
  // A caller that does not send an optional field leaves the saved one alone.
  const row = {
    ...base,
    ...(input.vendorPrice === undefined ? {} : { vendor_price }),
    ...(input.deliveryFee === undefined ? {} : { delivery_fee }),
    ...(input.packsPerDelivery === undefined ? {} : { packs_per_delivery }),
    ...(input.buyUrl === undefined ? {} : { buy_url: input.buyUrl }),
  };
  const { error } = input.id
    ? await admin.from("cost_materials").update(row).eq("id", input.id)
    : await admin.from("cost_materials").insert(row);
  if (error) fail("save the material", error);
}

/**
 * Saves the new and changed rows of an uploaded sheet in one statement, so the
 * sheet is applied whole or not at all. Rows that are not in the list are
 * never touched, and nothing is ever deleted here.
 */
export async function applyCostingImport(input: CostingImportInput): Promise<{ created: number; updated: number }> {
  const admin = await adminClient();
  const action = "save the uploaded sheet";
  const table = input.kind === "materials" ? "cost_materials" : "cost_labor_rates";
  const ids = input.rows.flatMap((r) => (r.id ? [r.id] : []));
  if (new Set(ids).size !== ids.length) throw new Error("The sheet lists the same row twice.");
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    const { data, error } = await admin.from(table).select("id").in("id", chunk);
    if (error) fail(action, error);
    if ((data ?? []).length !== chunk.length) {
      throw new Error("Some rows in the sheet no longer exist. Download a fresh sheet and try again.");
    }
  }
  const rows =
    input.kind === "materials"
      ? input.rows.map((r) => ({ id: r.id ?? crypto.randomUUID(), ...materialRow(r), buy_url: r.buyUrl ?? null }))
      : input.rows.map((r) => ({ id: r.id ?? crypto.randomUUID(), activity: r.activity, hourly_rate: r.hourlyRate }));
  const { error } = await admin.from(table).upsert(rows, { onConflict: "id" });
  if (error) fail(action, error);
  return { created: input.rows.length - ids.length, updated: ids.length };
}

export async function deleteMaterial(id: string) {
  const admin = await adminClient();
  const { error } = await admin.from("cost_materials").delete().eq("id", id);
  if (error) fail("delete the material", error);
}

export async function saveLaborRate(input: LaborRateInput) {
  const admin = await adminClient();
  const row = { activity: input.activity, hourly_rate: input.hourlyRate };
  const { error } = input.id
    ? await admin.from("cost_labor_rates").update(row).eq("id", input.id)
    : await admin.from("cost_labor_rates").insert(row);
  if (error) fail("save the labor rate", error);
}

export async function deleteLaborRate(id: string) {
  const admin = await adminClient();
  const { error } = await admin.from("cost_labor_rates").delete().eq("id", id);
  if (error) fail("delete the labor rate", error);
}

export async function saveRecipe(input: RecipeInput) {
  const admin = await adminClient();
  const row = { name: input.name, notes: input.notes || null, is_active: input.isActive };
  let recipeId = input.id;
  if (recipeId) {
    const { error } = await admin.from("cost_recipes").update(row).eq("id", recipeId);
    if (error) fail("save the recipe", error);
  } else {
    const { data, error } = await admin.from("cost_recipes").insert(row).select("id").single();
    if (error || !data) fail("save the recipe", error);
    recipeId = data.id as string;
  }
  const { error: clearError } = await admin.from("cost_recipe_lines").delete().eq("recipe_id", recipeId);
  if (clearError) fail("save the recipe lines", clearError);
  if (input.lines.length > 0) {
    const rows = input.lines.map((l, i) => ({
      recipe_id: recipeId,
      kind: l.kind,
      sort_order: i,
      material_id: l.kind === "material" ? l.materialId : null,
      quantity: l.kind === "material" ? l.quantity : null,
      labor_rate_id: l.kind === "labor" ? l.laborRateId : null,
      minutes: l.kind === "labor" ? l.minutes : null,
      label: l.kind === "other" ? l.label : null,
      amount: l.kind === "other" ? l.amount : null,
    }));
    const { error } = await admin.from("cost_recipe_lines").insert(rows);
    if (error) fail("save the recipe lines", error);
  }
}

export async function deleteRecipe(id: string) {
  const admin = await adminClient();
  const { error } = await admin.from("cost_recipes").delete().eq("id", id);
  if (error) fail("delete the recipe", error);
}

export async function saveSettings(input: SettingsInput, userId: string) {
  const admin = await adminClient();
  const row = {
    target_margin_pct: input.targetMarginPct,
    min_margin_pct: input.minMarginPct,
    fee_pct: input.feePct,
    fixed_fee_per_order: input.fixedFee,
    monthly_overhead: input.monthlyOverhead,
    expected_units_per_month: input.unitsPerMonth,
    waste_pct: input.wastePct,
    vat_registered: input.vatRegistered,
    vat_rate_pct: input.vatRatePct,
    updated_by: userId,
  };
  const { data: existing, error: findError } = await admin.from("cost_settings").select("id").limit(1).maybeSingle();
  if (findError) fail("save the costing settings", findError);
  const { error } = existing
    ? await admin.from("cost_settings").update(row).eq("id", existing.id)
    : await admin.from("cost_settings").insert({ ...row, singleton: true });
  if (error) fail("save the costing settings", error);
}

function toCostingData(rows: any[], recipeRows: any[]): ProductCostingData {
  const result: ProductCostingData = { product: null, variantBlanks: {} };
  for (const row of rows) {
    if (row.variant_id) {
      if (row.blank_material_id) result.variantBlanks[row.variant_id] = row.blank_material_id;
      continue;
    }
    result.product = {
      blankMaterialId: row.blank_material_id ?? null,
      packagingMaterialId: row.packaging_material_id ?? null,
      packagingQuantity: num(row.packaging_quantity),
      recipes: recipeRows
        .filter((r) => r.product_costing_id === row.id)
        .map((r) => ({ recipeId: r.recipe_id as string, quantity: num(r.quantity) })),
    };
  }
  return result;
}

export async function loadProductCosting(productId: string): Promise<ProductCostingData> {
  const admin = await adminClient();
  const { data: rows, error } = await admin.from("product_costing").select("*").eq("product_id", productId);
  if (error) fail("load this product's costing", error);
  const ids = ((rows ?? []) as any[]).map((r) => r.id);
  let recipeRows: any[] = [];
  if (ids.length > 0) {
    const res = await admin.from("product_costing_recipes").select("*").in("product_costing_id", ids);
    if (res.error) fail("load this product's costing", res.error);
    recipeRows = res.data ?? [];
  }
  return toCostingData(rows ?? [], recipeRows);
}

export async function saveProductCosting(input: ProductCostingInput) {
  const admin = await adminClient();
  const action = "save this product's costing";
  const assignment: CostAssignment = {
    blankMaterialId: input.blankMaterialId,
    packagingMaterialId: input.packagingMaterialId,
    packagingQuantity: input.packagingQuantity,
    recipes: input.recipes,
  };

  const { data: existing, error: findError } = await admin
    .from("product_costing").select("id").eq("product_id", input.productId).is("variant_id", null).maybeSingle();
  if (findError) fail(action, findError);

  if (isEmptyAssignment(assignment)) {
    // Nothing chosen: remove the product's costing, variant blanks included.
    const { error } = await admin.from("product_costing").delete().eq("product_id", input.productId);
    if (error) fail(action, error);
    return;
  }

  const row = {
    product_id: input.productId,
    variant_id: null,
    blank_material_id: assignment.blankMaterialId,
    packaging_material_id: assignment.packagingMaterialId,
    packaging_quantity: assignment.packagingQuantity,
  };
  let costingId = existing?.id as string | undefined;
  if (costingId) {
    const { error } = await admin.from("product_costing").update(row).eq("id", costingId);
    if (error) fail(action, error);
  } else {
    const { data, error } = await admin.from("product_costing").insert(row).select("id").single();
    if (error || !data) fail(action, error);
    costingId = data.id as string;
  }

  const { error: clearError } = await admin.from("product_costing_recipes").delete().eq("product_costing_id", costingId);
  if (clearError) fail(action, clearError);
  if (assignment.recipes.length > 0) {
    const { error } = await admin.from("product_costing_recipes").insert(
      assignment.recipes.map((r) => ({ product_costing_id: costingId, recipe_id: r.recipeId, quantity: r.quantity })),
    );
    if (error) fail(action, error);
  }

  // Variant blanks: only sizes that belong to this product are accepted.
  const { data: variants, error: variantError } = await admin
    .from("product_variants").select("id").eq("product_id", input.productId);
  if (variantError) fail(action, variantError);
  const own = new Set(((variants ?? []) as any[]).map((v) => v.id as string));
  const { error: wipeError } = await admin
    .from("product_costing").delete().eq("product_id", input.productId).not("variant_id", "is", null);
  if (wipeError) fail(action, wipeError);
  const blanks = input.variantBlanks.filter((v) => v.blankMaterialId && own.has(v.variantId));
  if (blanks.length > 0) {
    const { error } = await admin.from("product_costing").insert(
      blanks.map((v) => ({ product_id: input.productId, variant_id: v.variantId, blank_material_id: v.blankMaterialId })),
    );
    if (error) fail(action, error);
  }
}

export type MarginRow = {
  productId: string;
  productName: string;
  variantLabel: string;
  price: number;
  unitCost: number;
  marginPct: number | null;
  level: MarginLevel;
  recommended: number | null;
};

/** Calculated on every call from current prices, so a changed material price shows at once. */
export async function loadMarginReport(): Promise<{ settingsMissing: boolean; rows: MarginRow[]; uncosted: number }> {
  const admin = await adminClient();
  const settings = await loadSettings();
  const [catalog, products, costing, costingRecipes] = await Promise.all([
    loadCatalog(),
    admin.from("products").select("id, name, base_price, product_variants(id, label, price, sort_order)").order("name"),
    admin.from("product_costing").select("*"),
    admin.from("product_costing_recipes").select("*"),
  ]);
  for (const r of [products, costing, costingRecipes]) if (r.error) fail("load the margin list", r.error);
  const all = (products.data ?? []) as any[];
  const costingRows = (costing.data ?? []) as any[];
  const rows: MarginRow[] = [];
  let uncosted = 0;

  for (const p of all) {
    const data = toCostingData(costingRows.filter((r) => r.product_id === p.id), (costingRecipes.data ?? []) as any[]);
    if (!data.product) {
      uncosted += 1;
      continue;
    }
    if (!settings) continue;
    const variants = ((p.product_variants ?? []) as any[]).slice().sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    for (const v of variants.length > 0 ? variants : [{ id: "", label: "", price: 0 }]) {
      const price = num(v.price) > 0 ? num(v.price) : num(p.base_price);
      const cost = unitCostFor(catalog, data.product, settings, data.variantBlanks[v.id] ?? null);
      const check = priceCheck(price, cost.total, settings);
      rows.push({
        productId: p.id,
        productName: p.name,
        variantLabel: v.label ?? "",
        price,
        unitCost: cost.total,
        marginPct: check.marginPct,
        level: check.level,
        recommended: priceForMargin(cost.total, settings.targetMarginPct, settings),
      });
    }
  }
  return { settingsMissing: !settings, rows, uncosted };
}
