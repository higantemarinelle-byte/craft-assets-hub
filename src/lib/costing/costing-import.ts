// Reads an uploaded Materials or Labor rates sheet and works out what it would
// change, before anything is saved. Pure: no I/O, no React. Rows are matched by
// ID, then by name; a row that matches nothing is new. Rows that are missing
// from the sheet are never part of the result, so they are never touched.

import type { ZodTypeAny } from "zod";
import { packPriceFrom, type LaborRate, type Material } from "./costing";
import { LABOR_HEADERS, MATERIAL_HEADERS } from "./costing-export";
import { IMPORT_MAX_ROWS, laborRateSchema, materialSchema, type LaborRateInput, type MaterialInput } from "./costing.schemas";
import { parseCsv, parseSheetBoolean, parseSheetNumber, unguardFormula } from "./csv";

export const IMPORT_MAX_BYTES = 1024 * 1024;

type Value = string | number | boolean | null;
type FieldKind = "text" | "number" | "optionalNumber" | "active" | "link";
type Field = {
  key: string;
  header: string;
  kind: FieldKind;
  /** Used for a new row when the sheet has no such column. Without it the column is required for new rows. */
  fallback?: Value;
  /** Computed after the other fields are read; undefined means read this field normally. */
  compute?: (values: Record<string, Value>) => Value | undefined;
};

export type ImportChange = { field: string; from: string; to: string };
export type ImportRow<T> = {
  /** Row number in the sheet; the header is row 1. */
  rowNumber: number;
  status: "new" | "changed" | "unchanged" | "error";
  label: string;
  changes: ImportChange[];
  error?: string;
  /** What will be saved. Only on new and changed rows. */
  input?: T;
};
export type ImportCounts = { new: number; changed: number; unchanged: number; errors: number };
export type ImportPlan<T> =
  | { ok: false; error: string }
  | { ok: true; rows: ImportRow<T>[]; counts: ImportCounts };

/** "Pack price (PHP)" and " pack PRICE " are the same column. */
const normalizeHeader = (h: string) => h.replace(/\s*\([^)]*\)\s*$/, "").trim().toLowerCase();
const nameKey = (v: Value) => String(v ?? "").trim().toLowerCase();

function show(value: Value, kind: FieldKind): string {
  if (kind === "active") return value ? "yes" : "no";
  if (value === null || value === "") return "—";
  return String(value);
}

function same(a: Value, b: Value, kind: FieldKind): boolean {
  if (kind === "number" || kind === "optionalNumber") {
    const aEmpty = a === null || a === "";
    const bEmpty = b === null || b === "";
    if (aEmpty || bEmpty) return aEmpty && bEmpty;
    return Math.abs(Number(a) - Number(b)) < 1e-9;
  }
  if (kind === "active") return !!a === !!b;
  return String(a ?? "").trim() === String(b ?? "").trim();
}

type Existing = { id: string; values: Record<string, Value> };

function plan<T>(args: {
  text: string;
  existing: Existing[];
  fields: Field[];
  /** The field rows are matched on when there is no ID. */
  nameField: string;
  noun: string;
  schema: ZodTypeAny;
}): ImportPlan<T> {
  const { existing, fields, nameField, noun, schema } = args;
  let cells: string[][];
  try {
    cells = parseCsv(args.text);
  } catch {
    return { ok: false, error: "This file could not be read as a spreadsheet (a quoted cell is never closed)." };
  }
  const header = (cells[0] ?? []).map(normalizeHeader);
  const column = (name: string) => header.indexOf(normalizeHeader(name));
  const nameSpec = fields.find((f) => f.key === nameField);
  if (!nameSpec || column(nameSpec.header) < 0) {
    return { ok: false, error: `This sheet has no "${nameSpec?.header ?? nameField}" column. Start from a sheet downloaded on this tab.` };
  }
  const idColumn = column("ID");
  const dataRows = cells
    .slice(1)
    .map((row, i) => ({ row, rowNumber: i + 2 }))
    .filter(({ row }) => row.some((c) => c.trim() !== ""));
  if (dataRows.length === 0) return { ok: false, error: "This sheet has no rows." };
  if (dataRows.length > IMPORT_MAX_ROWS) {
    return { ok: false, error: `This sheet has ${dataRows.length} rows. The most you can upload at once is ${IMPORT_MAX_ROWS}.` };
  }

  const byId = new Map(existing.map((e) => [e.id.toLowerCase(), e]));
  const byName = new Map<string, Existing>();
  for (const e of existing) if (!byName.has(nameKey(e.values[nameField] ?? null))) byName.set(nameKey(e.values[nameField] ?? null), e);

  const read = (row: string[], index: number) => unguardFormula((row[index] ?? "").trim()).trim();
  const nameColumn = column(nameSpec.header);
  const sheetNames = new Map<string, number>();
  const targets = new Map<string, number>();
  const matched = dataRows.map(({ row, rowNumber }) => {
    const name = read(row, nameColumn);
    const id = idColumn >= 0 ? read(row, idColumn).toLowerCase() : "";
    const target = (id ? byId.get(id) : undefined) ?? byName.get(nameKey(name)) ?? null;
    sheetNames.set(nameKey(name), (sheetNames.get(nameKey(name)) ?? 0) + 1);
    if (target) targets.set(target.id, (targets.get(target.id) ?? 0) + 1);
    return { row, rowNumber, name, target };
  });

  const readFields = [...fields.filter((f) => !f.compute), ...fields.filter((f) => f.compute)];
  const rows: ImportRow<T>[] = matched.map(({ row, rowNumber, name, target }) => {
    const bad = (error: string): ImportRow<T> => ({ rowNumber, status: "error", label: name || "(no name)", changes: [], error });
    if (!name) return bad(`${nameSpec.header} is empty.`);
    if ((sheetNames.get(nameKey(name)) ?? 0) > 1) return bad(`"${name}" appears more than once in the sheet.`);
    if (target && (targets.get(target.id) ?? 0) > 1) return bad(`More than one row in the sheet points at this ${noun}.`);
    const clash = byName.get(nameKey(name));
    if (clash && target && clash.id !== target.id) return bad(`Another ${noun} is already called "${name}".`);

    const values: Record<string, Value> = {};
    for (const f of readFields) {
      if (f.compute) {
        const computed = f.compute(values);
        if (computed !== undefined) {
          values[f.key] = computed;
          continue;
        }
      }
      const index = column(f.header);
      const current = target ? (target.values[f.key] ?? null) : undefined;
      if (index < 0) {
        if (current !== undefined) values[f.key] = current;
        else if (f.fallback !== undefined) values[f.key] = f.fallback;
        else return bad(`A new ${noun} needs the "${f.header}" column.`);
        continue;
      }
      const raw = read(row, index);
      if (f.kind === "number" || f.kind === "optionalNumber") {
        if (raw === "") {
          if (f.kind === "optionalNumber") {
            values[f.key] = null;
            continue;
          }
          return bad(`${f.header} is empty.`);
        }
        const n = parseSheetNumber(raw);
        if (Number.isNaN(n)) return bad(`${f.header} is not a number: "${raw}".`);
        values[f.key] = n;
      } else if (f.kind === "active") {
        if (raw === "") values[f.key] = current !== undefined ? current : true;
        else {
          const b = parseSheetBoolean(raw);
          if (b === null) return bad(`${f.header} must be yes or no, not "${raw}".`);
          values[f.key] = b;
        }
      } else values[f.key] = raw;
    }

    const parsed = schema.safeParse({ ...(target ? { id: target.id } : {}), ...values });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const field = fields.find((f) => f.key === issue?.path[0]);
      return bad(`${field ? `${field.header}: ` : ""}${issue?.message ?? "This row is not valid."}`);
    }
    const input = parsed.data as T;
    const clean = parsed.data as Record<string, Value>;
    if (!target) {
      const changes = fields
        .filter((f) => show(clean[f.key] ?? null, f.kind) !== "—")
        .map((f) => ({ field: f.header, from: "—", to: show(clean[f.key] ?? null, f.kind) }));
      return { rowNumber, status: "new", label: name, changes, input };
    }
    const changes = fields
      .filter((f) => !same(target.values[f.key] ?? null, clean[f.key] ?? null, f.kind))
      .map((f) => ({ field: f.header, from: show(target.values[f.key] ?? null, f.kind), to: show(clean[f.key] ?? null, f.kind) }));
    return changes.length === 0
      ? { rowNumber, status: "unchanged", label: name, changes }
      : { rowNumber, status: "changed", label: name, changes, input };
  });

  const count = (s: ImportRow<T>["status"]) => rows.filter((r) => r.status === s).length;
  return { ok: true, rows, counts: { new: count("new"), changed: count("changed"), unchanged: count("unchanged"), errors: count("error") } };
}

const MATERIAL_FIELDS: Field[] = [
  { key: "name", header: MATERIAL_HEADERS.name, kind: "text" },
  { key: "unit", header: MATERIAL_HEADERS.unit, kind: "text" },
  {
    key: "packPrice", header: MATERIAL_HEADERS.packPrice, kind: "number",
    compute: (values) => {
      if (typeof values.vendorPrice !== "number") return undefined;
      return packPriceFrom(
        values.vendorPrice,
        typeof values.deliveryFee === "number" ? values.deliveryFee : null,
        typeof values.packsPerDelivery === "number" ? values.packsPerDelivery : null,
      ) ?? undefined;
    },
  },
  { key: "vendorPrice", header: MATERIAL_HEADERS.vendorPrice, kind: "optionalNumber", fallback: null },
  { key: "deliveryFee", header: MATERIAL_HEADERS.deliveryFee, kind: "optionalNumber", fallback: null },
  { key: "packsPerDelivery", header: MATERIAL_HEADERS.packsPerDelivery, kind: "optionalNumber", fallback: null },
  { key: "unitsPerPack", header: MATERIAL_HEADERS.unitsPerPack, kind: "number" },
  { key: "supplier", header: MATERIAL_HEADERS.supplier, kind: "text", fallback: "" },
  { key: "buyUrl", header: MATERIAL_HEADERS.buyUrl, kind: "link", fallback: null },
  { key: "notes", header: MATERIAL_HEADERS.notes, kind: "text", fallback: "" },
  { key: "isActive", header: MATERIAL_HEADERS.isActive, kind: "active", fallback: true },
];

const LABOR_FIELDS: Field[] = [
  { key: "activity", header: LABOR_HEADERS.activity, kind: "text" },
  { key: "hourlyRate", header: LABOR_HEADERS.hourlyRate, kind: "number" },
];

export function planMaterialsImport(text: string, materials: Material[]): ImportPlan<MaterialInput> {
  return plan<MaterialInput>({
    text,
    existing: materials.map((m) => ({
      id: m.id,
      values: {
        name: m.name, unit: m.unit, packPrice: m.packPrice, unitsPerPack: m.unitsPerPack,
        vendorPrice: m.vendorPrice, deliveryFee: m.deliveryFee, packsPerDelivery: m.packsPerDelivery,
        supplier: m.supplier, buyUrl: m.buyUrl, notes: m.notes, isActive: m.isActive,
      },
    })),
    fields: MATERIAL_FIELDS,
    nameField: "name",
    noun: "material",
    schema: materialSchema,
  });
}

export function planLaborImport(text: string, laborRates: LaborRate[]): ImportPlan<LaborRateInput> {
  return plan<LaborRateInput>({
    text,
    existing: laborRates.map((l) => ({ id: l.id, values: { activity: l.activity, hourlyRate: l.hourlyRate } })),
    fields: LABOR_FIELDS,
    nameField: "activity",
    noun: "labor rate",
    schema: laborRateSchema,
  });
}
