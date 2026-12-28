// Costing maths: the one shared, pure place for unit cost, true margin on net
// revenue, and recommended / break-even prices. Used by the server (products
// under margin) and by the admin screens. No I/O and no React in here.

export type CostSettings = {
  /** Whole percents: 40 means 40%. */
  targetMarginPct: number;
  minMarginPct: number;
  /** Payment or marketplace fee, percent of the selling price. */
  feePct: number;
  fixedFee: number;
  monthlyOverhead: number;
  unitsPerMonth: number;
  /** Applies to the blank and recipe materials, not to packaging. */
  wastePct: number;
  vatRegistered: boolean;
  vatRatePct: number;
};

export type Material = {
  id: string;
  name: string;
  unit: string;
  packPrice: number;
  vendorPrice: number | null;
  deliveryFee: number | null;
  packsPerDelivery: number | null;
  unitsPerPack: number;
  supplier: string;
  /** Where to buy it: an http(s) link, or null. */
  buyUrl: string | null;
  notes: string;
  isActive: boolean;
  updatedAt: string | null;
};

export type LaborRate = { id: string; activity: string; hourlyRate: number };

export type RecipeLine =
  | { kind: "material"; materialId: string; quantity: number }
  | { kind: "labor"; laborRateId: string; minutes: number }
  | { kind: "other"; label: string; amount: number };

export type Recipe = { id: string; name: string; notes: string; isActive: boolean; lines: RecipeLine[] };

export type CostingCatalog = { materials: Material[]; laborRates: LaborRate[]; recipes: Recipe[] };

/** What a product is made of. A variant may swap only the blank. */
export type CostAssignment = {
  blankMaterialId: string | null;
  packagingMaterialId: string | null;
  packagingQuantity: number;
  recipes: Array<{ recipeId: string; quantity: number }>;
};

export type CostGroup = "blank" | "material" | "labor" | "other" | "waste" | "packaging" | "overhead";
export type CostLine = { group: CostGroup; label: string; amount: number };
export type UnitCost = { lines: CostLine[]; total: number };

export type MarginLevel = "good" | "warn" | "bad" | "none";
export type PriceCheck = {
  price: number;
  net: number;
  fees: number;
  profit: number;
  /** True margin on net revenue, as a percent. Null when there is no net revenue. */
  marginPct: number | null;
  level: MarginLevel;
};

/** Pack price from its parts. Null vendor price means the pack price is typed by hand. */
export function packPriceFrom(
  vendorPrice: number | null,
  deliveryFee: number | null,
  packsPerDelivery: number | null,
): number | null {
  if (vendorPrice === null) return null;
  const total = vendorPrice + (deliveryFee ?? 0) / (packsPerDelivery ?? 1);
  return Math.round((total + Number.EPSILON) * 100) / 100;
}

export function materialUnitCost(m: Pick<Material, "packPrice" | "unitsPerPack">): number {
  return m.unitsPerPack > 0 ? m.packPrice / m.unitsPerPack : 0;
}

export function vatRate(s: Pick<CostSettings, "vatRegistered" | "vatRatePct">): number {
  return s.vatRegistered ? s.vatRatePct / 100 : 0;
}

export function isEmptyAssignment(a: CostAssignment): boolean {
  return !a.blankMaterialId && !a.packagingMaterialId && a.recipes.length === 0;
}

/**
 * unit_cost = (materials x (1 + waste) + labor + other) + packaging + overhead per unit.
 * The blank counts as a material. `blankOverrideId` is a variant's own blank.
 */
export function unitCostFor(
  catalog: CostingCatalog,
  assignment: CostAssignment,
  settings: CostSettings,
  blankOverrideId?: string | null,
): UnitCost {
  const materials = new Map(catalog.materials.map((m) => [m.id, m]));
  const laborRates = new Map(catalog.laborRates.map((l) => [l.id, l]));
  const recipes = new Map(catalog.recipes.map((r) => [r.id, r]));
  const lines: CostLine[] = [];
  let wasteBase = 0;

  const blank = materials.get(blankOverrideId || assignment.blankMaterialId || "");
  if (blank) {
    const amount = materialUnitCost(blank);
    lines.push({ group: "blank", label: blank.name, amount });
    wasteBase += amount;
  }

  for (const used of assignment.recipes) {
    const recipe = recipes.get(used.recipeId);
    if (!recipe) continue;
    for (const line of recipe.lines) {
      if (line.kind === "material") {
        const m = materials.get(line.materialId);
        if (!m) continue;
        const amount = materialUnitCost(m) * line.quantity * used.quantity;
        lines.push({ group: "material", label: `${m.name} (${recipe.name})`, amount });
        wasteBase += amount;
      } else if (line.kind === "labor") {
        const rate = laborRates.get(line.laborRateId);
        if (!rate) continue;
        const amount = (rate.hourlyRate * line.minutes * used.quantity) / 60;
        lines.push({ group: "labor", label: `${rate.activity} (${recipe.name})`, amount });
      } else {
        lines.push({ group: "other", label: `${line.label} (${recipe.name})`, amount: line.amount * used.quantity });
      }
    }
  }

  if (wasteBase > 0 && settings.wastePct > 0) {
    lines.push({
      group: "waste",
      label: `Waste allowance (${settings.wastePct}%)`,
      amount: (wasteBase * settings.wastePct) / 100,
    });
  }

  const packaging = materials.get(assignment.packagingMaterialId ?? "");
  if (packaging && assignment.packagingQuantity > 0) {
    lines.push({
      group: "packaging",
      label: `${packaging.name} (packaging)`,
      amount: materialUnitCost(packaging) * assignment.packagingQuantity,
    });
  }

  if (settings.monthlyOverhead > 0 && settings.unitsPerMonth > 0) {
    lines.push({ group: "overhead", label: "Overhead per unit", amount: settings.monthlyOverhead / settings.unitsPerMonth });
  }

  return { lines, total: lines.reduce((sum, l) => sum + l.amount, 0) };
}

export function marginLevel(marginPct: number | null, s: Pick<CostSettings, "targetMarginPct" | "minMarginPct">): MarginLevel {
  if (marginPct === null) return "none";
  if (marginPct >= s.targetMarginPct) return "good";
  if (marginPct >= s.minMarginPct) return "warn";
  return "bad";
}

/**
 * For a selling price P (VAT-inclusive when VAT registered):
 * net = P / (1 + VAT); fees = fee% x P + fixed fee; profit = net - fees - unit cost;
 * margin = profit / net.
 */
export function priceCheck(price: number, unitCost: number, s: CostSettings): PriceCheck {
  const net = price / (1 + vatRate(s));
  const fees = (s.feePct / 100) * price + s.fixedFee;
  const profit = net - fees - unitCost;
  const marginPct = price > 0 && net > 0 ? (profit / net) * 100 : null;
  return { price, net, fees, profit, marginPct, level: marginLevel(marginPct, s) };
}

/**
 * Lowest selling price that reaches a margin (percent). Break-even is margin 0.
 * net = (unit cost + fixed fee) / (1 - m - fee% x (1 + VAT)); P = net x (1 + VAT).
 * Rounded up to the next cent. Null when no price can reach that margin.
 */
export function priceForMargin(unitCost: number, marginPct: number, s: CostSettings): number | null {
  const vat = vatRate(s);
  const divisor = 1 - marginPct / 100 - (s.feePct / 100) * (1 + vat);
  if (!(divisor > 0)) return null;
  const price = ((unitCost + s.fixedFee) / divisor) * (1 + vat);
  return Math.ceil(price * 100 - 1e-7) / 100;
}

/** Rounds a price up to the next step (10 by default): 721 -> 730, 720 stays 720. */
export function roundUpToStep(price: number, step = 10): number {
  if (!(step > 0) || !Number.isFinite(price)) return price;
  // 720.0000001 is 720 with floating error, not a reason to jump to 730.
  return Math.ceil(price / step - 1e-6) * step;
}

const one = (n: number) => (Math.round(n * 10) / 10).toFixed(1);

/** Plain reasons shown when a price is below target. Empty when the price is fine. */
export function marginReasons(args: {
  check: PriceCheck;
  cost: UnitCost;
  settings: CostSettings;
  money: (n: number) => string;
}): string[] {
  const { check, cost, settings, money } = args;
  if (check.level === "good" || check.level === "none" || check.marginPct === null) return [];
  const reasons: string[] = [];
  const m = check.marginPct;
  if (check.level === "bad") {
    reasons.push(
      `Margin is ${one(m)}%, ${one(settings.minMarginPct - m)} points below your minimum of ${settings.minMarginPct}%.`,
    );
  } else {
    reasons.push(
      `Margin is ${one(m)}%, ${one(settings.targetMarginPct - m)} points below your target of ${settings.targetMarginPct}%.`,
    );
  }
  if (check.profit < 0) reasons.push(`At this price each unit loses ${money(-check.profit)}.`);
  if (cost.total > 0) {
    const biggest = cost.lines.slice().sort((a, b) => b.amount - a.amount).slice(0, 2);
    for (const line of biggest) {
      reasons.push(`${line.label} is ${Math.round((line.amount / cost.total) * 100)}% of cost.`);
    }
  }
  const target = priceForMargin(cost.total, settings.targetMarginPct, settings);
  reasons.push(
    target === null
      ? "No price can reach your target with the current fee and VAT settings."
      : `Lowest price that meets your target: ${money(target)}.`,
  );
  return reasons;
}
