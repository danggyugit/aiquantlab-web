"use client";

import { useMemo, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { OntoFactor } from "@/lib/intel";
import { cn } from "@/lib/utils";
import { SECTOR_KO } from "../intel/format";

/** One stock as the page sends it: universe attributes + regression output. */
export type ClientStock = {
  ticker: string;
  name: string;
  sector: string;
  industry: string | null;
  index: string | null;
  core: boolean;
  dv: number | null;
  beta?: number[];
  t?: number[];
  r2?: number;
  peers?: Array<[string, number]>;
};
type SectorExposure = { sector: string; etf: string; beta: number[]; t: number[]; r2: number };

const INDEX_KO: Record<string, string> = { sp500: "S&P 500", sp400: "S&P 400", sp600: "S&P 600" };

/** Slider range per factor unit. */
const RANGE: Record<string, { min: number; max: number; step: number }> = {
  "%": { min: -30, max: 30, step: 1 },
  bp: { min: -150, max: 150, step: 5 },
};

const PRESETS: Array<{ label: string; desc: string; shock: Record<string, number> }> = [
  { label: "금리 급등", desc: "10년물 +50bp, 시장 -3%", shock: { ust10y: 50, market: -3 } },
  { label: "유가 쇼크", desc: "WTI +25%, 시장 -2%", shock: { oil: 25, market: -2 } },
  { label: "달러 강세", desc: "달러 +5%", shock: { dollar: 5 } },
  { label: "신용 경색", desc: "스프레드 +100bp, 시장 -10%", shock: { credit: 100, market: -10 } },
  { label: "리플레이션", desc: "구리 +15%, 유가 +10%, 금리 +30bp", shock: { copper: 15, oil: 10, ust10y: 30 } },
  { label: "안전자산 선호", desc: "금 +10%, 금리 -40bp, 시장 -5%", shock: { gold: 10, ust10y: -40, market: -5 } },
];

function fmtSigned(v: number, d = 1): string {
  return `${v > 0 ? "+" : ""}${v.toFixed(d)}`;
}

/** Diverging colour for a beta, opacity by significance. */
function betaStyle(beta: number, t: number, tSig: number, scale: number): React.CSSProperties {
  const a = Math.min(1, Math.abs(beta) / scale);
  const sig = Math.abs(t) >= tSig;
  const rgb = beta >= 0 ? "16,185,129" : "239,68,68";
  return { backgroundColor: `rgba(${rgb},${sig ? 0.15 + 0.55 * a : 0.06})` };
}

export function OntologyExplorer({
  factors,
  sectors,
  tSig,
  stocks,
  method,
}: {
  factors: OntoFactor[];
  sectors: SectorExposure[];
  tSig: number;
  stocks: ClientStock[];
  method: string;
}) {
  const [shock, setShock] = useState<Record<string, number>>({});
  const [focus, setFocus] = useState<string>("ust10y");
  const [selected, setSelected] = useState<string | null>(null);
  const [coreOnly, setCoreOnly] = useState(true);
  const explorerRef = useRef<HTMLDivElement>(null);

  const bySymbol = useMemo(() => new Map(stocks.map((s) => [s.ticker, s])), [stocks]);
  const keys = factors.map((f) => f.key);
  const macroFactors = factors.filter((f) => f.key !== "market");

  const impact = (beta: number[]) => keys.reduce((acc, k, i) => acc + beta[i] * (shock[k] ?? 0), 0);
  const active = keys.some((k) => (shock[k] ?? 0) !== 0);

  const sectorImpact = useMemo(
    () => sectors.map((s) => ({ ...s, est: impact(s.beta) })).sort((a, b) => b.est - a.est),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sectors, shock],
  );

  const stockImpact = useMemo(() => {
    if (!active) return { up: [], down: [] };
    const rows = stocks
      .filter((s) => s.beta && (s.r2 ?? 0) >= 0.1 && (!coreOnly || s.core))
      .map((s) => ({ s, est: impact(s.beta!) }))
      .sort((a, b) => b.est - a.est);
    return { up: rows.slice(0, 10), down: rows.slice(-10).reverse() };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stocks, shock, coreOnly, active]);

  const open = (ticker: string) => {
    setSelected(ticker);
    explorerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="flex flex-col gap-5">
      {/* ═══ 1. Relationship map ═══ */}
      <Section title="관계 지도" subtitle="매크로 요인 ↔ 섹터 · 초록 = 요인이 오르면 섹터도 오름, 빨강 = 반대 · 굵을수록 강함">
        <div className="grid gap-3 lg:grid-cols-[3fr_2fr]">
          <Card>
            <CardContent className="pt-4">
              <FactorSectorMap
                factors={macroFactors}
                keys={keys}
                sectors={sectors}
                tSig={tSig}
                focus={focus}
                onFocus={setFocus}
              />
            </CardContent>
          </Card>
          <FactorFocus
            factor={factors.find((f) => f.key === focus)!}
            idx={keys.indexOf(focus)}
            sectors={sectors}
            stocks={stocks}
            tSig={tSig}
            onOpen={open}
          />
        </div>
      </Section>

      {/* ═══ 2. Shock simulator ═══ */}
      <Section title="충격 시뮬레이터" subtitle="요인이 움직이면 섹터·종목이 얼마나 반응할지 (과거 2년 민감도 기준 추정)">
        <div className="grid gap-3 lg:grid-cols-[2fr_3fr]">
          <Card>
            <CardContent className="flex flex-col gap-3 pt-4">
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    title={p.desc}
                    onClick={() => setShock(p.shock)}
                    className="rounded-md border px-2 py-1 text-xs hover:bg-muted"
                  >
                    {p.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShock({})}
                  className="rounded-md border px-2 py-1 text-xs text-muted-foreground hover:bg-muted"
                >
                  초기화
                </button>
              </div>
              {factors.map((f) => {
                const r = RANGE[f.unit] ?? RANGE["%"];
                const v = shock[f.key] ?? 0;
                return (
                  <label key={f.key} className="flex flex-col gap-1 text-sm">
                    <span className="flex justify-between">
                      <span>{f.label}</span>
                      <span className={cn("tabular-nums", v > 0 ? "text-emerald-400" : v < 0 ? "text-red-400" : "text-muted-foreground")}>
                        {fmtSigned(v, 0)}
                        {f.unit}
                      </span>
                    </span>
                    <input
                      type="range"
                      min={r.min}
                      max={r.max}
                      step={r.step}
                      value={v}
                      onChange={(e) => setShock((s) => ({ ...s, [f.key]: Number(e.target.value) }))}
                      className="w-full accent-primary"
                    />
                  </label>
                );
              })}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">예상 반응</CardTitle>
              {!active && <p className="text-xs text-muted-foreground">위의 시나리오를 고르거나 슬라이더를 움직여 보세요.</p>}
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <ImpactBars rows={sectorImpact.map((s) => ({ label: SECTOR_KO[s.sector] ?? s.sector, sub: s.etf, v: s.est }))} />
              {active && (
                <div className="flex flex-col gap-2">
                  <label className="flex items-center gap-2 text-xs text-muted-foreground">
                    <input type="checkbox" checked={coreOnly} onChange={(e) => setCoreOnly(e.target.checked)} />
                    S&P 1500만 (해제 시 미국 전체 유동성 종목)
                  </label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <StockList title="수혜 예상" rows={stockImpact.up} onOpen={open} />
                    <StockList title="피해 예상" rows={stockImpact.down} onOpen={open} />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
        <p className="text-xs text-muted-foreground">
          추정 = Σ(민감도 × 충격). 선형 근사이며 과거 관계가 유지된다는 가정입니다. 투자 판단의 근거가 아니라 노출을 이해하는 도구로 쓰세요.
        </p>
      </Section>

      {/* ═══ 3. Sector sensitivity matrix ═══ */}
      <Section title="섹터 민감도 표" subtitle="섹터 ETF 주간 수익률 회귀 · 칸 = 요인 1단위 변화 시 섹터 수익률(%) · 흐린 칸은 통계적으로 약함">
        <Card>
          <CardContent className="overflow-x-auto pt-4">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="text-xs text-muted-foreground">
                  <th className="py-1 text-left font-normal">섹터</th>
                  {factors.map((f) => (
                    <th key={f.key} className="px-1 py-1 text-right font-normal">
                      {f.label}
                      <span className="block text-[10px]">1{f.unit}당</span>
                    </th>
                  ))}
                  <th className="px-1 py-1 text-right font-normal">R²</th>
                </tr>
              </thead>
              <tbody>
                {sectors.map((s) => (
                  <tr key={s.sector} className="border-t border-border/50">
                    <td className="py-1.5 pr-2">
                      {SECTOR_KO[s.sector] ?? s.sector} <span className="text-xs text-muted-foreground">{s.etf}</span>
                    </td>
                    {s.beta.map((b, i) => (
                      <td
                        key={keys[i]}
                        className="px-1 py-1.5 text-right tabular-nums"
                        style={keys[i] === "market" ? undefined : betaStyle(b, s.t[i], tSig, factors[i].unit === "bp" ? 0.15 : 0.6)}
                        title={`t = ${s.t[i]}`}
                      >
                        {b.toFixed(keys[i] === "market" || factors[i].unit === "%" ? 2 : 3)}
                      </td>
                    ))}
                    <td className="px-1 py-1.5 text-right tabular-nums text-muted-foreground">{s.r2.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </Section>

      {/* ═══ 4. Stock explorer ═══ */}
      <div ref={explorerRef} className="scroll-mt-4">
        <Section title="종목 탐색" subtitle="종목 → 산업 → 섹터 · 요인 민감도 · 시장 영향을 뺀 동조 종목">
          <StockExplorer
            selected={selected}
            onSelect={setSelected}
            bySymbol={bySymbol}
            stocks={stocks}
            factors={factors}
            tSig={tSig}
          />
        </Section>
      </div>

      <p className="text-xs text-muted-foreground">{method}</p>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────

function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        {subtitle && <span className="text-xs text-muted-foreground">{subtitle}</span>}
      </div>
      {children}
    </section>
  );
}

/** Bipartite SVG: macro factors (left) ↔ sectors (right), significant links only. */
function FactorSectorMap({
  factors,
  keys,
  sectors,
  tSig,
  focus,
  onFocus,
}: {
  factors: OntoFactor[];
  keys: string[];
  sectors: SectorExposure[];
  tSig: number;
  focus: string;
  onFocus: (k: string) => void;
}) {
  const W = 560;
  const rowH = 30;
  const H = Math.max(factors.length, sectors.length) * rowH + 20;
  const fy = (i: number) => 10 + (H - 20) * ((i + 0.5) / factors.length);
  const sy = (i: number) => 10 + (H - 20) * ((i + 0.5) / sectors.length);
  const xL = 130;
  const xR = W - 150;

  const links = sectors.flatMap((s, si) =>
    factors.flatMap((f, fi) => {
      const k = keys.indexOf(f.key);
      const t = s.t[k];
      if (Math.abs(t) < tSig) return [];
      return [{ fi, si, key: f.key, beta: s.beta[k], t }];
    }),
  );

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="매크로 요인과 섹터 관계 지도">
      {links.map((l) => {
        const on = l.key === focus;
        const x1 = xL + 6;
        const y1 = fy(l.fi);
        const x2 = xR - 6;
        const y2 = sy(l.si);
        return (
          <path
            key={`${l.key}-${l.si}`}
            d={`M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`}
            fill="none"
            stroke={l.beta >= 0 ? "rgb(16,185,129)" : "rgb(239,68,68)"}
            strokeWidth={Math.min(6, 0.6 + Math.abs(l.t) * 0.45)}
            strokeOpacity={on ? 0.85 : 0.12}
          />
        );
      })}
      {factors.map((f, i) => (
        <g key={f.key} onClick={() => onFocus(f.key)} className="cursor-pointer">
          <circle cx={xL} cy={fy(i)} r={6} className={f.key === focus ? "fill-primary" : "fill-muted-foreground"} />
          <text
            x={xL - 12}
            y={fy(i)}
            textAnchor="end"
            dominantBaseline="middle"
            className={cn("text-[13px]", f.key === focus ? "fill-foreground font-semibold" : "fill-muted-foreground")}
          >
            {f.label}
          </text>
        </g>
      ))}
      {sectors.map((s, i) => (
        <g key={s.sector}>
          <rect x={xR - 6} y={sy(i) - 6} width={12} height={12} rx={2} className="fill-muted-foreground/60" />
          <text x={xR + 12} y={sy(i)} dominantBaseline="middle" className="fill-foreground text-[13px]">
            {SECTOR_KO[s.sector] ?? s.sector}
            <tspan className="fill-muted-foreground text-[11px]"> {s.etf}</tspan>
          </text>
        </g>
      ))}
    </svg>
  );
}

/** Side panel: what a factor moves — sectors and the most sensitive stocks. */
function FactorFocus({
  factor,
  idx,
  sectors,
  stocks,
  tSig,
  onOpen,
}: {
  factor: OntoFactor;
  idx: number;
  sectors: SectorExposure[];
  stocks: ClientStock[];
  tSig: number;
  onOpen: (t: string) => void;
}) {
  const unitShock = factor.unit === "bp" ? 100 : 10;
  const sec = [...sectors].sort((a, b) => b.beta[idx] - a.beta[idx]);
  const sig = stocks.filter((s) => s.core && s.t && Math.abs(s.t[idx]) >= tSig && s.beta);
  const pos = [...sig].sort((a, b) => b.t![idx] - a.t![idx]).slice(0, 6);
  const neg = [...sig].sort((a, b) => a.t![idx] - b.t![idx]).slice(0, 6);
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{factor.label}</CardTitle>
        <p className="text-xs text-muted-foreground">
          {factor.desc} · {factor.label} {unitShock}
          {factor.unit} 상승 시 예상 반응 (시장 고정)
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <ImpactBars
          rows={sec.map((s) => ({
            label: SECTOR_KO[s.sector] ?? s.sector,
            sub: s.etf,
            v: s.beta[idx] * unitShock,
            dim: Math.abs(s.t[idx]) < tSig,
          }))}
        />
        <div className="grid grid-cols-2 gap-2 text-sm">
          <TickerChips title="가장 민감 (+)" rows={pos} onOpen={onOpen} />
          <TickerChips title="가장 민감 (−)" rows={neg} onOpen={onOpen} />
        </div>
        <p className="text-[11px] text-muted-foreground">종목은 S&P 1500 중 t값 기준 상위. 클릭하면 종목 탐색으로 이동.</p>
      </CardContent>
    </Card>
  );
}

function TickerChips({ title, rows, onOpen }: { title: string; rows: ClientStock[]; onOpen: (t: string) => void }) {
  return (
    <div>
      <div className="mb-1 text-xs text-muted-foreground">{title}</div>
      <div className="flex flex-wrap gap-1">
        {rows.map((s) => (
          <button
            key={s.ticker}
            type="button"
            onClick={() => onOpen(s.ticker)}
            title={s.name}
            className="rounded border px-1.5 py-0.5 text-xs hover:bg-muted"
          >
            {s.ticker}
          </button>
        ))}
        {rows.length === 0 && <span className="text-xs text-muted-foreground">없음</span>}
      </div>
    </div>
  );
}

function ImpactBars({ rows }: { rows: Array<{ label: string; sub?: string; v: number; dim?: boolean }> }) {
  const max = Math.max(0.5, ...rows.map((r) => Math.abs(r.v)));
  return (
    <div className="flex flex-col gap-1">
      {rows.map((r) => (
        <div key={r.label} className={cn("flex items-center gap-2 text-xs", r.dim && "opacity-50")}>
          <span className="w-24 shrink-0 truncate">
            {r.label} {r.sub && <span className="text-muted-foreground">{r.sub}</span>}
          </span>
          <div className="relative h-3 flex-1">
            <div className="absolute inset-y-0 left-1/2 w-px bg-border" />
            <div
              className={cn("absolute inset-y-0 rounded-sm", r.v >= 0 ? "left-1/2 bg-emerald-500/70" : "right-1/2 bg-red-500/70")}
              style={{ width: `${(Math.abs(r.v) / max) * 50}%` }}
            />
          </div>
          <span className={cn("w-14 shrink-0 text-right tabular-nums", r.v >= 0 ? "text-emerald-400" : "text-red-400")}>
            {fmtSigned(r.v)}%
          </span>
        </div>
      ))}
    </div>
  );
}

function StockList({
  title,
  rows,
  onOpen,
}: {
  title: string;
  rows: Array<{ s: ClientStock; est: number }>;
  onOpen: (t: string) => void;
}) {
  return (
    <div>
      <div className="mb-1 text-xs font-medium">{title}</div>
      <ul className="flex flex-col gap-0.5 text-xs">
        {rows.map(({ s, est }) => (
          <li key={s.ticker}>
            <button
              type="button"
              onClick={() => onOpen(s.ticker)}
              className="flex w-full items-center gap-2 rounded px-1 py-0.5 text-left hover:bg-muted"
            >
              <span className="w-14 shrink-0 font-medium">{s.ticker}</span>
              <span className="flex-1 truncate text-muted-foreground">{s.name}</span>
              <span className={cn("tabular-nums", est >= 0 ? "text-emerald-400" : "text-red-400")}>{fmtSigned(est)}%</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function StockExplorer({
  selected,
  onSelect,
  bySymbol,
  stocks,
  factors,
  tSig,
}: {
  selected: string | null;
  onSelect: (t: string) => void;
  bySymbol: Map<string, ClientStock>;
  stocks: ClientStock[];
  factors: OntoFactor[];
  tSig: number;
}) {
  const [q, setQ] = useState("");
  const matches = useMemo(() => {
    const s = q.trim().toUpperCase();
    if (!s) return [];
    const exact = stocks.filter((x) => x.ticker.startsWith(s));
    const byName = stocks.filter((x) => !x.ticker.startsWith(s) && x.name.toUpperCase().includes(s));
    return [...exact, ...byName].sort((a, b) => (b.dv ?? 0) - (a.dv ?? 0)).slice(0, 8);
  }, [q, stocks]);

  const st = selected ? bySymbol.get(selected) : undefined;
  const siblings = useMemo(
    () =>
      st?.industry
        ? stocks
            .filter((x) => x.industry === st.industry && x.ticker !== st.ticker)
            .sort((a, b) => (b.dv ?? 0) - (a.dv ?? 0))
            .slice(0, 12)
        : [],
    [st, stocks],
  );

  return (
    <Card>
      <CardContent className="flex flex-col gap-4 pt-4">
        <div className="relative max-w-sm">
          <Input placeholder="티커 또는 회사명 (예: NVDA, Exxon)" value={q} onChange={(e) => setQ(e.target.value)} />
          {matches.length > 0 && (
            <ul className="absolute z-10 mt-1 w-full rounded-lg border bg-popover p-1 shadow-md">
              {matches.map((m) => (
                <li key={m.ticker}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(m.ticker);
                      setQ("");
                    }}
                    className="flex w-full gap-2 rounded px-2 py-1 text-left text-sm hover:bg-muted"
                  >
                    <span className="w-14 shrink-0 font-medium">{m.ticker}</span>
                    <span className="truncate text-muted-foreground">{m.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {!st && <p className="text-sm text-muted-foreground">종목을 검색하거나 위에서 티커를 클릭하세요.</p>}

        {st && (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="flex flex-col gap-3">
              <div>
                <div className="text-xl font-semibold">
                  {st.ticker} <span className="text-sm font-normal text-muted-foreground">{st.name}</span>
                </div>
                {/* ontology path: Stock → Industry → Sector, + Index membership */}
                <div className="mt-1 flex flex-wrap items-center gap-1 text-xs">
                  <Chip>{st.industry ?? "산업 미상"}</Chip>
                  <span className="text-muted-foreground">→</span>
                  <Chip>{SECTOR_KO[st.sector] ?? st.sector}</Chip>
                  {st.index && <Chip tone="primary">{INDEX_KO[st.index] ?? st.index}</Chip>}
                  <Chip>{st.core ? "핵심(S&P 1500)" : "확장 유니버스"}</Chip>
                  {st.dv !== null && <span className="text-muted-foreground">거래대금 ${st.dv.toFixed(0)}M/일</span>}
                </div>
              </div>

              {st.beta && st.t ? (
                <div>
                  <div className="mb-1 text-xs text-muted-foreground">
                    요인 민감도 (R² {st.r2?.toFixed(2)}) · 굵은 값만 통계적으로 의미
                  </div>
                  <table className="w-full text-sm">
                    <tbody>
                      {factors.map((f, i) => {
                        const sig = Math.abs(st.t![i]) >= tSig;
                        const per = f.key === "market" ? 1 : f.unit === "bp" ? 100 : 10;
                        return (
                          <tr key={f.key} className="border-t border-border/50">
                            <td className="py-1">{f.label}</td>
                            <td className={cn("py-1 text-right tabular-nums", sig ? "font-semibold" : "text-muted-foreground")}>
                              {f.key === "market" ? st.beta![i].toFixed(2) : fmtSigned(st.beta![i] * per)}
                            </td>
                            <td className="py-1 pl-2 text-xs text-muted-foreground">
                              {f.key === "market" ? "시장 베타" : `% / ${per}${f.unit}`}
                            </td>
                            <td className="py-1 text-right text-xs tabular-nums text-muted-foreground">t {st.t![i].toFixed(1)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">가격 이력이 짧아(78주 미만) 민감도를 계산하지 않았습니다.</p>
              )}
            </div>

            <div className="flex flex-col gap-3">
              <div>
                <div className="mb-1 text-xs text-muted-foreground">함께 움직이는 종목 (시장 영향 제거 후 상관)</div>
                <div className="flex flex-wrap gap-1">
                  {(st.peers ?? []).map(([p, c]) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => onSelect(p)}
                      title={bySymbol.get(p)?.name}
                      className="rounded border px-1.5 py-0.5 text-xs hover:bg-muted"
                    >
                      {p} <span className="text-muted-foreground">{c.toFixed(2)}</span>
                    </button>
                  ))}
                  {!st.peers?.length && <span className="text-xs text-muted-foreground">뚜렷한 동조 종목 없음</span>}
                </div>
              </div>
              <div>
                <div className="mb-1 text-xs text-muted-foreground">같은 산업 (거래대금 순)</div>
                <div className="flex flex-wrap gap-1">
                  {siblings.map((s) => (
                    <button
                      key={s.ticker}
                      type="button"
                      onClick={() => onSelect(s.ticker)}
                      title={s.name}
                      className="rounded border px-1.5 py-0.5 text-xs hover:bg-muted"
                    >
                      {s.ticker}
                    </button>
                  ))}
                  {siblings.length === 0 && <span className="text-xs text-muted-foreground">없음</span>}
                </div>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Chip({ children, tone }: { children: React.ReactNode; tone?: "primary" }) {
  return (
    <span className={cn("rounded border px-1.5 py-0.5", tone === "primary" && "border-primary/50 text-primary")}>{children}</span>
  );
}
