import type { OntoFactor, OntoStatus } from "@/lib/intel";

export const STATUS: Record<OntoStatus, { label: string; desc: string; dash?: string; color: string }> = {
  verified: { label: "검증된 경로", desc: "통계와 경제적 이유가 모두 있음", color: "currentColor" },
  style: { label: "스타일 성격", desc: "그 종목군 자체가 가치·성장·모멘텀·소형 성격", dash: "2 3", color: "rgb(129,140,248)" },
  statistical: { label: "통계적 동조", desc: "꾸준히 같이 움직였지만 알려진 원인 없음 — 우연일 수 있음", dash: "6 4", color: "rgb(148,163,184)" },
  contrary: { label: "예상과 반대", desc: "경제적으로 예상한 방향과 반대로 움직임", dash: "1 3", color: "rgb(251,146,60)" },
  theory: { label: "이론상 경로", desc: "경제적 이유는 있으나 최근 3년엔 뚜렷하지 않음", dash: "1 4", color: "rgb(100,116,139)" },
};

export const CHANGE: Record<string, string> = {
  flipped: "최근 방향 반전",
  stronger: "최근 강해짐",
  weaker: "최근 약해짐",
};

export const POS = "rgb(16,185,129)";
export const NEG = "rgb(239,68,68)";

export function fmtSigned(v: number, d = 1): string {
  const r = v.toFixed(d);
  return `${v > 0 && Number(r) !== 0 ? "+" : ""}${r}`;
}

/** "WTI 원유 +10%" — a factor move in its own unit. */
export function fmtMove(f: OntoFactor, v: number): string {
  return `${fmtSigned(v, f.unit === "%" ? 1 : 0)}${f.unit}`;
}

/** Effect of a "typical big week" of factor f on a target with beta b (in %). */
export function typicalEffect(f: OntoFactor, b: number): number {
  return b * f.shock;
}

export const INDEX_KO: Record<string, string> = { sp500: "S&P 500", sp400: "S&P 400", sp600: "S&P 600" };
