import { describe, expect, it } from "vitest";
import type { LaborRate, Material } from "./costing";
import { exportFileName, laborTable, materialsTable } from "./costing-export";
import { planLaborImport, planMaterialsImport } from "./costing-import";
import { costingImportSchema, isHttpUrl, materialSchema } from "./costing.schemas";
import { CSV_BOM, parseCsv, parseSheetBoolean, parseSheetNumber, toCsv } from "./csv";

const ID_A = "11111111-1111-4111-8111-111111111111";
const ID_B = "22222222-2222-4222-8222-222222222222";
const ID_L = "33333333-3333-4333-8333-333333333333";

const materials: Material[] = [
  {
    id: ID_A, name: "Soft Premium tee (XS-XL)", unit: "pc", packPrice: 363.36, unitsPerPack: 1,
    vendorPrice: 325.36, deliveryFee: 38, packsPerDelivery: 1,
    supplier: "Lazada, LazMall", buyUrl: "https://www.lazada.com.ph/products/tee?a=1,2", isActive: true, updatedAt: null,
    notes: 'Sale price ₱325.36 + ₱38 shipping.\nSize "L" was out of stock.',
  },
  {
    id: ID_B, name: "DTF A4 print", unit: "A4 print", packPrice: 180, unitsPerPack: 6,
    vendorPrice: null, deliveryFee: null, packsPerDelivery: null,
    supplier: "", buyUrl: null, notes: "-10% at 25+ sheets", isActive: false, updatedAt: null,
  },
];
const labor: LaborRate[] = [{ id: ID_L, activity: "Pressing and packing", hourlyRate: 80 }];

const sheet = (lines: string[]) => lines.join("\r\n");
const ready = <T,>(p: { ok: boolean }) => {
  if (!p.ok) throw new Error("expected a plan");
  return p as Extract<T, { ok: true }>;
};

describe("writing CSV", () => {
  it("starts with a BOM, uses CRLF and quotes commas, quotes and line breaks", () => {
    const csv = toCsv({ headers: ["Name", "Price (PHP)"], rows: [['He said "hi", twice', 12.5], ["two\nlines", 3]] });
    expect(csv.startsWith(CSV_BOM)).toBe(true);
    expect(csv.slice(1)).toBe('Name,Price (PHP)\r\n"He said ""hi"", twice",12.5\r\n"two\nlines",3\r\n');
  });

  it("writes numbers plain and empty cells empty", () => {
    expect(toCsv({ headers: ["a", "b", "c"], rows: [[1234.5, null, "₱"]] }).slice(1)).toBe("a,b,c\r\n1234.5,,₱\r\n");
  });

  it("puts an apostrophe before text a spreadsheet would run as a formula", () => {
    const csv = toCsv({ headers: ["t"], rows: [["=1+1"], ["+63 917"], ["-5%"], ["@user"], ["\tx"], ["\rx"], ["safe = fine"], [-5]] });
    expect(parseCsv(csv).slice(1).map((r) => r[0])).toEqual(["'=1+1", "'+63 917", "'-5%", "'@user", "'\tx", "'\rx", "safe = fine", "-5"]);
  });

  it("names the file after the tab and the Manila date", () => {
    // 28 Dec 2026 17:30 UTC is already 29 Dec in Manila.
    expect(exportFileName("labor", new Date("2026-12-28T17:30:00Z"))).toBe("craft-and-cling-costing-labor-rates-2026-12-29.csv");
  });
});

describe("reading CSV", () => {
  it("handles a BOM, quoted commas, doubled quotes and line breaks inside quotes", () => {
    expect(parseCsv('\uFEFFa,b\r\n"x, y","say ""hi"""\n"line 1\r\nline 2",z')).toEqual([
      ["a", "b"], ["x, y", 'say "hi"'], ["line 1\r\nline 2", "z"],
    ]);
  });

  it("keeps empty cells and ignores one trailing line break", () => {
    expect(parseCsv("a,,c\r\n,,\r\n")).toEqual([["a", "", "c"], ["", "", ""]]);
  });

  it("refuses a quote that is never closed", () => {
    expect(() => parseCsv('a\n"open')).toThrow();
  });

  it("reads prices and yes/no the way people type them", () => {
    expect(parseSheetNumber("1,234.50")).toBe(1234.5);
    expect(parseSheetNumber("₱363.36")).toBe(363.36);
    expect(parseSheetNumber("PHP 20")).toBe(20);
    expect(parseSheetNumber("abc")).toBeNaN();
    expect(parseSheetNumber("-5")).toBeNaN();
    expect(parseSheetNumber("")).toBeNaN();
    expect(["yes", "TRUE", "1", "no", "False", "0", "maybe"].map(parseSheetBoolean)).toEqual([true, true, true, false, false, false, null]);
  });
});

describe("where-to-buy link", () => {
  const base = { name: "Tee", unit: "pc", packPrice: 1, unitsPerPack: 1, supplier: "", notes: "", isActive: true };

  it("accepts http and https links", () => {
    expect(isHttpUrl("https://www.lazada.com.ph/x?y=1")).toBe(true);
    expect(isHttpUrl("http://example.com")).toBe(true);
    expect(materialSchema.parse({ ...base, buyUrl: " https://example.com/a " }).buyUrl).toBe("https://example.com/a");
  });

  it("turns an empty link into null and allows leaving it out", () => {
    expect(materialSchema.parse({ ...base, buyUrl: "  " }).buyUrl).toBeNull();
    expect(materialSchema.parse(base).buyUrl).toBeUndefined();
  });

  it("rejects javascript:, ftp:, plain text and links over 2000 characters", () => {
    for (const bad of ["javascript:alert(1)", "ftp://example.com/file", "lazada.com", "just some text", "https://", `https://example.com/${"a".repeat(2000)}`]) {
      expect(materialSchema.safeParse({ ...base, buyUrl: bad }).success, bad).toBe(false);
    }
  });

  it("caps an upload at 500 rows", () => {
    const rows = Array.from({ length: 501 }, (_, i) => ({ ...base, name: `Tee ${i}` }));
    expect(costingImportSchema.safeParse({ kind: "materials", rows }).success).toBe(false);
    expect(costingImportSchema.safeParse({ kind: "materials", rows: rows.slice(0, 500) }).success).toBe(true);
  });

  it("validates nullable vendor and delivery parts", () => {
    expect(materialSchema.parse({ ...base, vendorPrice: null, deliveryFee: null, packsPerDelivery: null })).toMatchObject({
      vendorPrice: null, deliveryFee: null, packsPerDelivery: null,
    });
    expect(materialSchema.safeParse({ ...base, vendorPrice: -1 }).success).toBe(false);
    expect(materialSchema.safeParse({ ...base, deliveryFee: -1 }).success).toBe(false);
    expect(materialSchema.safeParse({ ...base, packsPerDelivery: 0 }).success).toBe(false);
  });
});

describe("uploading a sheet", () => {
  type MaterialPlan = ReturnType<typeof planMaterialsImport>;

  it("exporting Materials and uploading the same file changes nothing", () => {
    const table = materialsTable({ materials });
    expect(table.headers.slice(3, 7)).toEqual([
      "Pack price (PHP)", "Vendor price (PHP)", "Delivery fee (PHP)", "Packs per delivery",
    ]);
    const plan = ready<MaterialPlan>(planMaterialsImport(toCsv(table), materials));
    expect(plan.counts).toEqual({ new: 0, changed: 0, unchanged: 2, errors: 0 });
  });

  it("computes pack price from the parts and ignores the sheet's pack price", () => {
    const plan = ready<MaterialPlan>(planMaterialsImport(sheet([
      "ID,Name,Unit,Pack price (PHP),Vendor price (PHP),Delivery fee (PHP),Packs per delivery,Units per pack",
      `${ID_A},Soft Premium tee (XS-XL),pc,not-a-price,325.36,38,2,1`,
    ]), materials));
    const row = plan.rows[0]!;
    expect(row.input).toMatchObject({ packPrice: 344.36, vendorPrice: 325.36, deliveryFee: 38, packsPerDelivery: 2 });
    expect(row.changes).toContainEqual({ field: "Pack price", from: "363.36", to: "344.36" });
  });

  it("keeps the saved vendor and delivery parts when those columns are missing", () => {
    const plan = ready<MaterialPlan>(planMaterialsImport(sheet([
      "ID,Name,Unit,Pack price (PHP),Units per pack",
      `${ID_A},Soft Premium tee renamed,pc,363.36,1`,
    ]), materials));
    expect(plan.rows[0]!.input).toMatchObject({ vendorPrice: 325.36, deliveryFee: 38, packsPerDelivery: 1 });
  });

  it("exporting Labor rates and uploading the same file changes nothing", () => {
    const plan = ready<ReturnType<typeof planLaborImport>>(planLaborImport(toCsv(laborTable({ laborRates: labor })), labor));
    expect(plan.counts).toEqual({ new: 0, changed: 0, unchanged: 1, errors: 0 });
  });

  it("matches by ID first, so a renamed row is a change and not a new row", () => {
    const plan = ready<MaterialPlan>(planMaterialsImport(sheet([
      "ID,Name,Unit,Pack price (PHP),Units per pack",
      `${ID_B},DTF A4 transfer,A4 print,"₱1,180.00",6`,
    ]), materials));
    const row = plan.rows[0]!;
    expect(row.status).toBe("changed");
    expect(row.changes).toEqual([
      { field: "Name", from: "DTF A4 print", to: "DTF A4 transfer" },
      { field: "Pack price", from: "180", to: "1180" },
    ]);
    // Columns missing from the sheet keep what is saved, the inactive flag included.
    expect(row.input).toMatchObject({ id: ID_B, name: "DTF A4 transfer", packPrice: 1180, notes: "-10% at 25+ sheets", isActive: false });
  });

  it("matches by name without an ID, ignoring case and header case", () => {
    const plan = ready<MaterialPlan>(planMaterialsImport(sheet([
      " name ,UNIT,pack price,units per pack,Cost per unit (PHP),Extra column,Active",
      "dtf a4 PRINT,A4 print,180,6,999,ignored,",
    ]), materials));
    // Matched to the saved row: only the spelling of the name differs. Blank Active keeps
    // the saved "no", and the computed and unknown columns are ignored.
    expect(plan.rows[0]!.changes).toEqual([{ field: "Name", from: "DTF A4 print", to: "dtf a4 PRINT" }]);
    expect(plan.rows[0]!.input).toMatchObject({ id: ID_B, isActive: false, packPrice: 180 });
  });

  it("treats an unknown name as a new, active row", () => {
    const plan = ready<MaterialPlan>(planMaterialsImport(sheet([
      "ID,Name,Unit,Pack price (PHP),Units per pack,Where to buy",
      ",Poly mailer,pc,10,1,https://shopee.ph/mailer",
    ]), materials));
    expect(plan.counts).toMatchObject({ new: 1, errors: 0 });
    const input = plan.rows[0]!.input!;
    expect(input).toMatchObject({ name: "Poly mailer", packPrice: 10, supplier: "", notes: "", isActive: true, buyUrl: "https://shopee.ph/mailer" });
    expect(input.id).toBeUndefined();
  });

  it("reports duplicate names, bad numbers, bad links and bad yes/no with the sheet's row number", () => {
    const plan = ready<MaterialPlan>(planMaterialsImport(sheet([
      "Name,Unit,Pack price (PHP),Units per pack,Where to buy,Active (yes/no)",
      "Twin,pc,10,1,,",
      "twin,pc,12,1,,",
      "Bad number,pc,abc,1,,",
      "DTF A4 print,A4 print,180,6,javascript:alert(1),",
      "Mailer,pc,10,1,,maybe",
      "Zero pack,pc,10,0,,",
      ",pc,10,1,,",
    ]), materials));
    expect(plan.counts).toEqual({ new: 0, changed: 0, unchanged: 0, errors: 7 });
    expect(plan.rows.map((r) => r.rowNumber)).toEqual([2, 3, 4, 5, 6, 7, 8]);
    expect(plan.rows.every((r) => r.input === undefined)).toBe(true);
    expect(plan.rows[0]!.error).toContain("more than once");
    expect(plan.rows[2]!.error).toContain("not a number");
    expect(plan.rows[3]!.error).toContain("http");
    expect(plan.rows[4]!.error).toContain("yes or no");
    expect(plan.rows[6]!.error).toContain("empty");
  });

  it("refuses two rows that point at the same saved row, and a rename onto another row's name", () => {
    const plan = ready<MaterialPlan>(planMaterialsImport(sheet([
      "ID,Name,Unit,Pack price (PHP),Units per pack",
      `${ID_A},Soft Premium tee v2,pc,363.36,1`,
      ",Soft Premium tee (XS-XL),pc,363.36,1",
      `${ID_B},Soft Premium tee (XS-XL) ,A4 print,180,6`,
    ]), materials));
    expect(plan.rows.map((r) => r.status)).toEqual(["error", "error", "error"]);
  });

  it("refuses a sheet without the name column, an empty sheet and more than 500 rows", () => {
    expect(planMaterialsImport("Unit,Pack price\r\npc,1", materials).ok).toBe(false);
    expect(planMaterialsImport("Name,Unit\r\n", materials).ok).toBe(false);
    const big = ["Activity,Hourly rate (PHP)", ...Array.from({ length: 501 }, (_, i) => `Job ${i},80`)];
    expect(planLaborImport(sheet(big), labor).ok).toBe(false);
    expect(planLaborImport(sheet(big.slice(0, 501)), labor).ok).toBe(true);
  });

  it("only lists the rows in the sheet: saved rows that are missing are left out", () => {
    const plan = ready<MaterialPlan>(planMaterialsImport(sheet(["Name,Unit,Pack price,Units per pack", "DTF A4 print,A4 print,200,6"]), materials));
    expect(plan.rows).toHaveLength(1);
    expect(plan.rows[0]!.input).toMatchObject({ id: ID_B, isActive: false });
  });
});
