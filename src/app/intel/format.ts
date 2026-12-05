import type { MacroCard } from "@/lib/intel";

/** Display a macro card value in a compact, unit-aware way. */
export function fmtMacroValue(c: Pick<MacroCard, "value" | "unit">): string {
  const v = c.value;
  if (v === undefined || v === null || Number.isNaN(v)) return "-";
  switch (c.unit) {
    case "%":
      return `${v.toFixed(2)}%`;
    case "%p":
      return `${v >= 0 ? "+" : ""}${v.toFixed(2)}%p`;
    case "백만$":
      return `$${(v / 1e6).toFixed(2)}T`;
    case "십억$":
      return v >= 1000 ? `$${(v / 1e3).toFixed(2)}T` : `$${v.toFixed(1)}B`;
    case "건":
      return v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : `${(v / 1e3).toFixed(0)}K`;
    case "천명":
      return `${v >= 0 ? "+" : ""}${v.toFixed(0)}K`;
    case "천건":
      return `${(v / 1e3).toFixed(2)}M`;
    default:
      return v >= 1000 ? v.toLocaleString("en-US", { maximumFractionDigits: 0 }) : v.toFixed(2);
  }
}

/** Display a change in the card's unit (percentage-type units → %p). */
export function fmtMacroChange(c: Pick<MacroCard, "unit">, d: number | null | undefined): string {
  if (d === undefined || d === null || Number.isNaN(d)) return "-";
  const sign = d > 0 ? "+" : "";
  switch (c.unit) {
    case "%":
    case "%p":
      return `${sign}${d.toFixed(2)}%p`;
    case "백만$":
      return `${sign}$${(d / 1e3).toFixed(0)}B`;
    case "십억$":
      return `${sign}$${d.toFixed(1)}B`;
    case "건":
      return `${sign}${(d / 1e3).toFixed(0)}K`;
    case "천명":
    case "천건":
      return `${sign}${d.toFixed(0)}K`;
    default:
      return `${sign}${d.toFixed(2)}`;
  }
}

/** Price with sensible precision for indices, commodities and FX. */
export function fmtPrice(v: number | undefined): string {
  if (v === undefined || v === null) return "-";
  if (v >= 10000) return v.toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (v >= 100) return v.toLocaleString("en-US", { maximumFractionDigits: 2 });
  return v.toFixed(v >= 10 ? 2 : 3);
}

export function fmtPct(v: number | null | undefined, digits = 1): string {
  if (v === undefined || v === null || Number.isNaN(v)) return "-";
  return `${v > 0 ? "+" : ""}${v.toFixed(digits)}%`;
}

/** Tailwind text colour for a signed return. */
export function retColor(v: number | null | undefined): string {
  if (v === undefined || v === null || v === 0) return "text-muted-foreground";
  return v > 0 ? "text-success" : "text-destructive";
}

/**
 * Background for a heat cell: green for gains, red for losses, scaled to
 * `scale` (the move that reaches full intensity).
 */
export function heatBg(v: number | null | undefined, scale: number): string {
  if (v === undefined || v === null) return "transparent";
  const a = Math.min(Math.abs(v) / scale, 1) * 0.55 + 0.05;
  return v >= 0 ? `oklch(0.696 0.17 162.48 / ${a})` : `oklch(0.637 0.237 25.331 / ${a})`;
}

/**
 * Colour of a change arrow given which direction is "good" for the series.
 * Returns success/destructive/muted classes.
 */
export function changeTone(higherIs: MacroCard["higher_is"], d: number | null | undefined): string {
  if (d === undefined || d === null || d === 0 || higherIs === "neutral" || !higherIs) {
    return "text-muted-foreground";
  }
  const good = higherIs === "good" ? d > 0 : d < 0;
  return good ? "text-success" : "text-destructive";
}

export function fmtDate(iso: string | undefined): string {
  if (!iso) return "-";
  return iso.slice(0, 10);
}

/** Korean labels for the 11 GICS sectors (shared by /intel and /ontology). */
export const SECTOR_KO: Record<string, string> = {
  "Information Technology": "기술",
  "Communication Services": "커뮤니케이션",
  "Consumer Discretionary": "경기소비재",
  "Consumer Staples": "필수소비재",
  Financials: "금융",
  "Health Care": "헬스케어",
  Industrials: "산업재",
  Energy: "에너지",
  Materials: "소재",
  Utilities: "유틸리티",
  "Real Estate": "부동산",
  Unclassified: "미분류",
};

/**
 * Pipeline timestamps are UTC (some without an offset). Show them in Korean
 * time so a 07:50 KST run doesn't read as "yesterday": "2026-12-05 07:50 KST".
 */
export function fmtKst(iso: string | null | undefined): string {
  if (!iso) return "-";
  const s = /[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso}Z`;
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16).replace("T", " ");
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(d).map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute} KST`;
}
