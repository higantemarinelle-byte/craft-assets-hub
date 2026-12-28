// What each Costing tab exports: one table of headers and rows, used for the
// CSV download and for the printed (PDF) sheet. Pure: no I/O, no React.
// The Materials and Labor rates headers are also what an upload is matched to.

import { materialUnitCost, type CostSettings, type CostingCatalog, type MarginLevel } from "./costing";
import type { CsvCell, CsvTable } from "./csv";

export type CostingExportTab = "under-margin" | "materials" | "labor" | "recipes" | "settings";

const FILE_SLUG: Record<CostingExportTab, string> = {
  "under-margin": "products-under-margin",
  materials: "materials",
  labor: "labor-rates",
  recipes: "recipes",
  settings: "settings",
};

/** Today's date in Manila as YYYY-MM-DD. */
export function manilaDate(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function exportFileName(tab: CostingExportTab, now: Date = new Date()): string {
  return `craft-and-cling-costing-${FILE_SLUG[tab]}-${manilaDate(now)}.csv`;
}

/** Calculated amounts are rounded to 4 decimals; saved values are written as they are. */
const calc = (n: number) => (Number.isFinite(n) ? Number(n.toFixed(4)) : null);
const yesNo = (v: boolean) => (v ? "yes" : "no");

export const MATERIAL_HEADERS = {
  id: "ID",
  name: "Name",
  unit: "Unit",
  packPrice: "Pack price",
  vendorPrice: "Vendor price",
  deliveryFee: "Delivery fee",
  packsPerDelivery: "Packs per delivery",
  unitsPerPack: "Units per pack",
  unitCost: "Cost per unit",
  supplier: "Supplier",
  buyUrl: "Where to buy",
  notes: "Notes",
  isActive: "Active (yes/no)",
} as const;

export const LABOR_HEADERS = { id: "ID", activity: "Activity", hourlyRate: "Hourly rate" } as const;

export function materialsTable(catalog: Pick<CostingCatalog, "materials">, currency = "PHP"): CsvTable {
  const h = MATERIAL_HEADERS;
  return {
    headers: [
      h.id, h.name, h.unit, `${h.packPrice} (${currency})`, `${h.vendorPrice} (${currency})`,
      `${h.deliveryFee} (${currency})`, h.packsPerDelivery, h.unitsPerPack, `${h.unitCost} (${currency})`,
      h.supplier, h.buyUrl, h.notes, h.isActive,
    ],
    rows: catalog.materials.map((m) => [
      m.id, m.name, m.unit, m.packPrice, m.vendorPrice, m.deliveryFee, m.packsPerDelivery,
      m.unitsPerPack, calc(materialUnitCost(m)),
      m.supplier, m.buyUrl ?? "", m.notes, yesNo(m.isActive),
    ]),
  };
}

export function laborTable(catalog: Pick<CostingCatalog, "laborRates">, currency = "PHP"): CsvTable {
  const h = LABOR_HEADERS;
  return {
    headers: [h.id, h.activity, `${h.hourlyRate} (${currency})`],
    rows: catalog.laborRates.map((l) => [l.id, l.activity, l.hourlyRate]),
  };
}

/** One row per recipe line; a recipe with no lines still gets one row. */
export function recipesTable(catalog: CostingCatalog, currency = "PHP"): CsvTable {
  const rows: CsvCell[][] = [];
  for (const r of catalog.recipes) {
    const base = [r.name, yesNo(r.isActive)];
    if (r.lines.length === 0) rows.push([...base, "", "", null, null, null, null, r.notes]);
    for (const line of r.lines) {
      if (line.kind === "material") {
        const m = catalog.materials.find((x) => x.id === line.materialId);
        rows.push([...base, "Material", m?.name ?? "(deleted material)", line.quantity, null, null,
          m ? calc(materialUnitCost(m) * line.quantity) : null, r.notes]);
      } else if (line.kind === "labor") {
        const l = catalog.laborRates.find((x) => x.id === line.laborRateId);
        rows.push([...base, "Labor", l?.activity ?? "(deleted labor rate)", null, line.minutes, null,
          l ? calc((l.hourlyRate * line.minutes) / 60) : null, r.notes]);
      } else {
        rows.push([...base, "Other", line.label, null, null, line.amount, line.amount, r.notes]);
      }
    }
  }
  return {
    headers: ["Recipe", "Recipe active", "Line type", "Item", "Quantity", "Minutes", `Amount (${currency})`, `Line cost (${currency})`, "Recipe notes"],
    rows,
  };
}

export function settingsTable(s: CostSettings | null, currency = "PHP"): CsvTable {
  const rows: CsvCell[][] = s
    ? [
        ["Target margin (%)", s.targetMarginPct],
        ["Minimum margin (%)", s.minMarginPct],
        ["Payment or marketplace fee (%)", s.feePct],
        [`Fixed fee per order (${currency})`, s.fixedFee],
        [`Monthly overhead (${currency})`, s.monthlyOverhead],
        ["Expected units per month", s.unitsPerMonth],
        [`Overhead per unit (${currency})`, s.unitsPerMonth > 0 ? calc(s.monthlyOverhead / s.unitsPerMonth) : null],
        ["Waste (%)", s.wastePct],
        ["VAT registered", yesNo(s.vatRegistered)],
        ["VAT rate (%)", s.vatRatePct],
      ]
    : [];
  return { headers: ["Setting", "Value"], rows };
}

export const MARGIN_STATUS: Record<MarginLevel, string> = {
  good: "On target",
  warn: "Below target",
  bad: "Below minimum",
  none: "No price",
};

export type UnderMarginExportRow = {
  productName: string;
  variantLabel: string;
  price: number;
  unitCost: number;
  marginPct: number | null;
  level: MarginLevel;
  recommended: number | null;
};

export function underMarginTable(rows: UnderMarginExportRow[], currency = "PHP"): CsvTable {
  return {
    headers: ["Product", "Size", `Price (${currency})`, `Unit cost (${currency})`, "Margin (%)", "Status", `Lowest price for target (${currency})`],
    rows: rows.map((r) => [
      r.productName, r.variantLabel, r.price, calc(r.unitCost),
      r.marginPct === null ? null : Number(r.marginPct.toFixed(1)), MARGIN_STATUS[r.level],
      r.recommended === null ? "Not reachable" : r.recommended,
    ]),
  };
}
