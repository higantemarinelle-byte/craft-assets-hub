// Small form pieces shared by the Events site editor tabs.

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

export function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-ink/10 bg-white p-4">
      <h2 className="text-base font-bold">{title}</h2>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

export function TextField({
  label,
  value,
  onChange,
  max = 120,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  max?: number;
}) {
  return (
    <div className="space-y-1">
      <Label className="text-xs font-semibold">{label}</Label>
      <Input value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function AreaField({
  label,
  value,
  onChange,
  max = 600,
  rows = 3,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  max?: number;
  rows?: number;
}) {
  return (
    <div className="space-y-1">
      <Label className="text-xs font-semibold">{label}</Label>
      <Textarea value={value} maxLength={max} rows={rows} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

/** A list of short lines, one per row of a text box. */
export function LinesField({
  label,
  value,
  onChange,
  maxLines,
  hint,
}: {
  label: string;
  value: string[];
  onChange: (v: string[]) => void;
  maxLines: number;
  hint?: string;
}) {
  return (
    <div className="space-y-1">
      <Label className="text-xs font-semibold">{label}</Label>
      <Textarea
        rows={Math.min(8, Math.max(3, value.length + 1))}
        value={value.join("\n")}
        onChange={(e) => onChange(e.target.value.split("\n").slice(0, maxLines))}
        onBlur={() => onChange(value.map((l) => l.trim()).filter(Boolean))}
      />
      <p className="text-xs text-muted-foreground">{hint ?? `One per line, up to ${maxLines}.`}</p>
    </div>
  );
}

export function SwitchRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between gap-3 rounded border border-ink/10 bg-white px-3 py-2 text-sm">
      <span>{label}</span>
      <Switch checked={checked} onCheckedChange={(v) => onChange(!!v)} />
    </label>
  );
}

export function move<T>(list: T[], index: number, delta: number): T[] {
  const target = index + delta;
  if (target < 0 || target >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(index, 1);
  if (item === undefined) return list;
  next.splice(target, 0, item);
  return next;
}

/** An ordered list of cards with move up/down, remove and add. */
export function ListEditor<T extends { id: string }>({
  items,
  onChange,
  render,
  onAdd,
  addLabel,
  max,
  title,
}: {
  items: T[];
  onChange: (items: T[]) => void;
  render: (item: T, patch: (p: Partial<T>) => void) => ReactNode;
  onAdd: () => T;
  addLabel: string;
  max: number;
  title: (item: T) => string;
}) {
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <div key={item.id} className="rounded-md border border-ink/15 bg-slate-50 p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="truncate text-sm font-semibold">{title(item) || "Untitled"}</div>
            <div className="flex shrink-0 gap-1">
              <Button type="button" variant="ghost" size="icon" aria-label="Move up" disabled={i === 0} onClick={() => onChange(move(items, i, -1))}>
                <ArrowUp className="h-4 w-4" />
              </Button>
              <Button type="button" variant="ghost" size="icon" aria-label="Move down" disabled={i === items.length - 1} onClick={() => onChange(move(items, i, 1))}>
                <ArrowDown className="h-4 w-4" />
              </Button>
              <Button type="button" variant="ghost" size="icon" aria-label="Remove" onClick={() => onChange(items.filter((x) => x.id !== item.id))}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <div className="space-y-3">
            {render(item, (p) => onChange(items.map((x) => (x.id === item.id ? { ...x, ...p } : x))))}
          </div>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" disabled={items.length >= max} onClick={() => onChange([...items, onAdd()])}>
        <Plus className="mr-1 h-4 w-4" /> {addLabel}
      </Button>
      {items.length >= max && <p className="text-xs text-muted-foreground">Limit of {max} reached.</p>}
    </div>
  );
}
