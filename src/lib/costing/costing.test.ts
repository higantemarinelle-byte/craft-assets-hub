import { describe, expect, it } from "vitest";
import {
  marginLevel,
  marginReasons,
  packPriceFrom,
  priceCheck,
  priceForMargin,
  roundUpToStep,
  unitCostFor,
  type CostAssignment,
  type CostSettings,
  type CostingCatalog,
} from "./costing";

// Hand-worked example. Blank 180 + film 25 + ink 10 = 215 materials;
// x 1.05 waste = 225.75; labor 6 min at 120/h = 12; other 3; packaging 8;
// overhead 10,000 / 500 = 20. Unit cost = 268.75.
const settings: CostSettings = {
  targetMarginPct: 40,
  minMarginPct: 25,
  feePct: 3,
  fixedFee: 5,
  monthlyOverhead: 10000,
  unitsPerMonth: 500,
  wastePct: 5,
  vatRegistered: true,
  vatRatePct: 12,
};

const mat = (id: string, name: string, packPrice: number, unitsPerPack: number) => ({
  id, name, unit: "pc", packPrice, vendorPrice: null, deliveryFee: null, packsPerDelivery: null,
  unitsPerPack, supplier: "", buyUrl: null, notes: "", isActive: true, updatedAt: null,
});

describe("pack price from vendor and delivery", () => {
  it("adds the delivery fee divided across packs and rounds to cents", () => {
    expect(packPriceFrom(325.36, 38, 1)).toBe(363.36);
    expect(packPriceFrom(100, 1, 3)).toBe(100.33);
  });

  it("defaults a missing delivery fee to 0 and missing packs to 1", () => {
    expect(packPriceFrom(325.36, null, null)).toBe(325.36);
    expect(packPriceFrom(0, null, null)).toBe(0);
  });

  it("returns null without a vendor price so the manual pack price still applies", () => {
    expect(packPriceFrom(null, 38, 1)).toBeNull();
  });
});

const catalog: CostingCatalog = {
  materials: [
    mat("blank-m", "M blank shirt", 1800, 10),
    mat("blank-2xl", "2XL blank shirt", 2400, 10),
    mat("film", "A4 DTF film", 2500, 100),
    mat("ink", "Ink per A4", 1000, 100),
    mat("bag", "Poly bag", 400, 100),
  ],
  laborRates: [{ id: "press", activity: "Pressing", hourlyRate: 120 }],
  recipes: [
    {
      id: "a4-front", name: "A4 front DTF print", notes: "", isActive: true,
      lines: [
        { kind: "material", materialId: "film", quantity: 1 },
        { kind: "material", materialId: "ink", quantity: 1 },
        { kind: "labor", laborRateId: "press", minutes: 6 },
        { kind: "other", label: "Electricity", amount: 3 },
      ],
    },
  ],
};

const assignment: CostAssignment = {
  blankMaterialId: "blank-m",
  packagingMaterialId: "bag",
  packagingQuantity: 2,
  recipes: [{ recipeId: "a4-front", quantity: 1 }],
};

describe("unit cost", () => {
  it("adds materials with waste, labor, other, packaging and overhead", () => {
    expect(unitCostFor(catalog, assignment, settings).total).toBeCloseTo(268.75, 6);
  });

  it("applies waste to the blank and recipe materials only, not packaging", () => {
    const waste = unitCostFor(catalog, assignment, settings).lines.find((l) => l.group === "waste");
    expect(waste?.amount).toBeCloseTo(10.75, 6); // 5% of 215
  });

  it("uses a variant's own blank when it has one", () => {
    // 2XL blank is 240 instead of 180: +60 material, +3 waste.
    expect(unitCostFor(catalog, assignment, settings, "blank-2xl").total).toBeCloseTo(331.75, 6);
  });
});

describe("margin at a price", () => {
  it("is the true margin on net revenue when VAT registered", () => {
    const c = priceCheck(700, 268.75, settings);
    expect(c.net).toBeCloseTo(625, 6);
    expect(c.fees).toBeCloseTo(26, 6);
    expect(c.profit).toBeCloseTo(330.25, 6);
    expect(c.marginPct).toBeCloseTo(52.84, 2);
    expect(c.level).toBe("good");
  });

  it("uses the full price as net when not VAT registered", () => {
    const c = priceCheck(700, 268.75, { ...settings, vatRegistered: false });
    expect(c.net).toBe(700);
    expect(c.marginPct).toBeCloseTo(57.893, 2);
  });

  it("is green at target, amber between minimum and target, red below minimum", () => {
    expect(marginLevel(40, settings)).toBe("good");
    expect(marginLevel(39.9, settings)).toBe("warn");
    expect(marginLevel(25, settings)).toBe("warn");
    expect(marginLevel(24.9, settings)).toBe("bad");
    expect(marginLevel(null, settings)).toBe("none");
  });
});

describe("recommended and break-even price", () => {
  it("recommends the lowest price that meets the target margin", () => {
    const p = priceForMargin(268.75, 40, settings);
    expect(p).toBe(541.32);
    expect(priceCheck(p ?? 0, 268.75, settings).marginPct ?? 0).toBeGreaterThanOrEqual(40);
    expect(priceCheck(541.3, 268.75, settings).marginPct ?? 0).toBeLessThan(40);
  });

  it("break-even is the price for a margin of 0", () => {
    const p = priceForMargin(268.75, 0, settings);
    expect(p).toBe(317.26);
    expect(priceCheck(p ?? 0, 268.75, settings).profit).toBeGreaterThanOrEqual(0);
  });

  it("reports that no price works when fees and target leave nothing", () => {
    expect(priceForMargin(100, 40, { ...settings, feePct: 60 })).toBeNull();
  });
});

describe("suggested price rounding", () => {
  it("rounds up to the next 10", () => {
    expect(roundUpToStep(721)).toBe(730);
    expect(roundUpToStep(712.34)).toBe(720);
  });
  it("leaves a price already on a step alone, floating error included", () => {
    expect(roundUpToStep(720)).toBe(720);
    expect(roundUpToStep(720.0000001)).toBe(720);
    expect(roundUpToStep(0.1 + 0.2, 0.1)).toBeCloseTo(0.3, 10);
  });
  it("uses the step it is given", () => {
    expect(roundUpToStep(101, 50)).toBe(150);
    expect(roundUpToStep(99.5, 1)).toBe(100);
  });
});

describe("reasons", () => {
  const money = (n: number) => n.toFixed(2);

  it("says nothing when the price meets the target", () => {
    const cost = unitCostFor(catalog, assignment, settings);
    expect(marginReasons({ check: priceCheck(700, cost.total, settings), cost, settings, money })).toEqual([]);
  });

  it("explains a price below minimum: gap, biggest cost lines, lowest price", () => {
    const cost = unitCostFor(catalog, assignment, settings, "blank-2xl");
    const reasons = marginReasons({ check: priceCheck(450, cost.total, settings), cost, settings, money });
    // net 401.79, fees 18.5, profit 51.54, margin 12.8%
    expect(reasons[0]).toBe("Margin is 12.8%, 12.2 points below your minimum of 25%.");
    expect(reasons).toContain("2XL blank shirt is 72% of cost.");
    expect(reasons[reasons.length - 1]).toBe("Lowest price that meets your target: 665.89.");
  });
});
