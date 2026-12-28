import type { MarginLevel } from "@/lib/costing/costing";

const WORDS: Record<MarginLevel, string> = {
  good: "On target",
  warn: "Below target",
  bad: "Below minimum",
  none: "No price",
};

/** Green / amber / red margin chip; colours are in src/styles.css under .craft-admin. */
export function MarginChip({ marginPct, level }: { marginPct: number | null; level: MarginLevel }) {
  return (
    <span className="margin-chip" data-level={level}>
      {marginPct === null ? WORDS[level] : `${marginPct.toFixed(1)}% · ${WORDS[level]}`}
    </span>
  );
}
