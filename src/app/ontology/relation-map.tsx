"use client";

import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { IntelExposures, IntelOntoFactors, IntelOntologyGraph, OntoEdge, OntoFactor } from "@/lib/intel";
import { cn } from "@/lib/utils";
import { SECTOR_KO } from "../intel/format";
import { CHANGE, NEG, POS, STATUS, fmtMove, fmtSigned } from "./labels";

type Mode = "direct" | "total";

const W = 880;
const ROW = 25;
const GROUP_GAP = 14;
const X_FACTOR = 240;
const X_SECTOR = 480;
const X_IND = 650;
const MAX_IND = 16;

/** Layout factors in group order; returns y per factor key and group header rows. */
function layoutFactors(factors: OntoFactor[], groups: Record<string, string>) {
  const y: Record<string, number> = {};
  const headers: Array<{ label: string; y: number }> = [];
  let cur = 24;
  for (const g of Object.keys(groups)) {
    const fs = factors.filter((f) => f.group === g);
    if (!fs.length) continue;
    headers.push({ label: groups[g], y: cur - 4 });
    cur += 10;
    for (const f of fs) {
      y[f.key] = cur;
      cur += ROW;
    }
    cur += GROUP_GAP;
  }
  return { y, headers, height: cur };
}

export function RelationMap({
  graph,
  exposures,
  factorData,
  focus,
  onFocus,
  mode,
  onMode,
}: {
  graph: IntelOntologyGraph;
  exposures: IntelExposures;
  factorData: IntelOntoFactors;
  focus: string;
  onFocus: (k: string) => void;
  mode: Mode;
  onMode: (m: Mode) => void;
}) {
  const factors = graph.factors.filter((f) => f.key !== "market");
  const keys = exposures.factors;
  const fi = keys.indexOf(focus);
  const ff = graph.factors.find((f) => f.key === focus)!;
  const { y: fy, headers, height: fh } = layoutFactors(factors, graph.groups);

  const sectors = exposures.sectors;
  const H = Math.max(fh, sectors.length * 34 + 40, MAX_IND * 26 + 40);
  const sy = (i: number) => 30 + (H - 60) * ((i + 0.5) / sectors.length);

  const sensitive = useMemo(() => graph.edges.filter((e) => e.type === "SENSITIVE_TO"), [graph.edges]);
  const edgeCount = useMemo(() => {
    const c: Record<string, number> = {};
    for (const e of sensitive) if (e.status !== "theory") c[e.t.slice(7)] = (c[e.t.slice(7)] ?? 0) + 1;
    return c;
  }, [sensitive]);

  // Sector links for the focused factor.
  const sectorLinks = sectors.flatMap((s, i) => {
    const e = sensitive.find((x) => x.s === `sector:${s.sector}` && x.t === `factor:${focus}`);
    const beta = mode === "direct" ? s.beta[fi] : s.total[fi];
    const effect = beta * ff.shock;
    if (mode === "direct" && !e) return [];
    if (mode === "total" && Math.abs(effect) < 0.25) return [];
    return [{ i, effect, edge: e }];
  });

  // Industry links: strongest edges for the focused factor, ordered by sector.
  const sectorIndex = new Map(sectors.map((s, i) => [s.sector, i]));
  const indRows = exposures.industries;
  const industryLinks = indRows
    .map((r) => {
      const e = sensitive.find((x) => x.s === `industry:${r.industry}` && x.t === `factor:${focus}`);
      const beta = mode === "direct" ? r.beta[fi] : r.total[fi];
      return { r, e, effect: beta * ff.shock };
    })
    .filter((x) => (mode === "direct" ? x.e && x.e.status !== "theory" : Math.abs(x.effect) >= 0.5))
    .sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect))
    .slice(0, MAX_IND)
    .sort((a, b) => (sectorIndex.get(a.r.sector) ?? 0) - (sectorIndex.get(b.r.sector) ?? 0) || b.effect - a.effect);
  const iy = (i: number) => 30 + (H - 60) * ((i + 0.5) / Math.max(industryLinks.length, 1));

  const links = graph.edges.filter((e) => e.type === "LINKED" && (e.s === `factor:${focus}` || e.t === `factor:${focus}`));
  const maxEff = Math.max(0.5, ...sectorLinks.map((l) => Math.abs(l.effect)), ...industryLinks.map((l) => Math.abs(l.effect)));
  const width = (eff: number) => 0.8 + (Math.abs(eff) / maxEff) * 5;

  return (
    <div className="grid gap-3 xl:grid-cols-[5fr_2fr]">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-0">
          <div className="text-xs text-muted-foreground">
            왼쪽 요인을 누르세요 · 선 굵기 = {ff.label} {fmtMove(ff, ff.shock)} 움직일 때 반응 크기
          </div>
          <ModeToggle mode={mode} onMode={onMode} />
        </CardHeader>
        <CardContent className="overflow-x-auto pt-2">
          <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full min-w-[720px]" role="img" aria-label="요인-섹터-산업 관계 지도">
            {/* column titles */}
            <text x={X_FACTOR} y={12} textAnchor="end" className="fill-muted-foreground text-[11px]">요인</text>
            <text x={X_SECTOR} y={12} className="fill-muted-foreground text-[11px]">섹터</text>
            <text x={X_IND} y={12} className="fill-muted-foreground text-[11px]">세부 산업 (반응 큰 순)</text>

            {/* factor ↔ factor links (left arcs) */}
            {links.map((e) => {
              const other = e.s === `factor:${focus}` ? e.t.slice(7) : e.s.slice(7);
              if (fy[other] === undefined || fy[focus] === undefined) return null;
              const y1 = fy[focus];
              const y2 = fy[other];
              const bulge = 40 + Math.abs(y2 - y1) * 0.25;
              const x0 = 92;
              return (
                <g key={`${e.s}-${e.t}`}>
                  <path
                    d={`M${x0},${y1} C${x0 - bulge},${y1} ${x0 - bulge},${y2} ${x0},${y2}`}
                    fill="none"
                    stroke={(e.pcorr ?? 0) >= 0 ? POS : NEG}
                    strokeWidth={0.6 + Math.abs(e.pcorr ?? 0) * 5}
                    strokeOpacity={0.6}
                  />
                </g>
              );
            })}

            {/* group headers */}
            {headers.map((h) => (
              <text key={h.label} x={100} y={h.y} className="fill-muted-foreground/70 text-[10px] tracking-wide">
                {h.label}
              </text>
            ))}

            {/* factor → sector */}
            {sectorLinks.map((l) => {
              const y1 = fy[focus];
              const y2 = sy(l.i);
              const st = l.edge?.status;
              const x1 = X_FACTOR + 7;
              const x2 = X_SECTOR - 7;
              return (
                <path
                  key={`s-${l.i}`}
                  d={`M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`}
                  fill="none"
                  stroke={st === "style" ? STATUS.style.color : l.effect >= 0 ? POS : NEG}
                  strokeWidth={width(l.effect)}
                  strokeOpacity={0.75}
                  strokeDasharray={st ? STATUS[st].dash : mode === "total" ? "3 3" : undefined}
                />
              );
            })}

            {/* sector → industry */}
            {industryLinks.map((l, k) => {
              const si = sectorIndex.get(l.r.sector) ?? 0;
              const x1 = X_SECTOR + 120;
              const x2 = X_IND - 7;
              const y1 = sy(si);
              const y2 = iy(k);
              const st = l.e?.status;
              return (
                <path
                  key={`i-${l.r.industry}`}
                  d={`M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`}
                  fill="none"
                  stroke={st === "style" ? STATUS.style.color : st === "statistical" ? STATUS.statistical.color : l.effect >= 0 ? POS : NEG}
                  strokeWidth={width(l.effect)}
                  strokeOpacity={0.7}
                  strokeDasharray={st ? STATUS[st].dash : "3 3"}
                />
              );
            })}

            {/* factor nodes */}
            {factors.map((f) => {
              const on = f.key === focus;
              const lt = factorData.latest.find((l) => l.key === f.key);
              const hot = lt?.z !== null && lt?.z !== undefined && Math.abs(lt.z) >= 2;
              return (
                <g key={f.key} onClick={() => onFocus(f.key)} className="cursor-pointer">
                  <rect x={96} y={fy[f.key] - 11} width={X_FACTOR - 90} height={22} rx={4} className={on ? "fill-primary/15" : "fill-transparent hover:fill-muted"} />
                  <circle cx={X_FACTOR} cy={fy[f.key]} r={on ? 6 : 4.5} className={on ? "fill-primary" : "fill-muted-foreground"} />
                  <text
                    x={X_FACTOR - 12}
                    y={fy[f.key]}
                    textAnchor="end"
                    dominantBaseline="middle"
                    className={cn("text-[12.5px]", on ? "fill-foreground font-semibold" : "fill-muted-foreground")}
                  >
                    {hot && <tspan className="fill-amber-400">● </tspan>}
                    {f.label}
                    <tspan className="fill-muted-foreground/60 text-[10px]"> {edgeCount[f.key] ?? 0}</tspan>
                  </text>
                </g>
              );
            })}

            {/* sector nodes */}
            {sectors.map((s, i) => {
              const l = sectorLinks.find((x) => x.i === i);
              return (
                <g key={s.sector}>
                  <rect x={X_SECTOR - 6} y={sy(i) - 6} width={12} height={12} rx={2} className="fill-muted-foreground/60" />
                  <text x={X_SECTOR + 12} y={sy(i)} dominantBaseline="middle" className="fill-foreground text-[12.5px]">
                    {SECTOR_KO[s.sector] ?? s.sector}
                    {l && (
                      <tspan className={l.effect >= 0 ? "fill-emerald-400" : "fill-red-400"} dx={4}>
                        {fmtSigned(l.effect)}%
                      </tspan>
                    )}
                  </text>
                </g>
              );
            })}

            {/* industry nodes */}
            {industryLinks.map((l, k) => (
              <g key={l.r.industry}>
                <circle cx={X_IND} cy={iy(k)} r={4} className="fill-muted-foreground/70" />
                <text x={X_IND + 10} y={iy(k)} dominantBaseline="middle" className="fill-foreground text-[12px]">
                  {l.r.industry.length > 26 ? `${l.r.industry.slice(0, 25)}…` : l.r.industry}
                  <tspan className={l.effect >= 0 ? "fill-emerald-400" : "fill-red-400"} dx={4}>
                    {fmtSigned(l.effect)}%
                  </tspan>
                </text>
              </g>
            ))}
            {industryLinks.length === 0 && (
              <text x={X_IND} y={H / 2} className="fill-muted-foreground text-[12px]">
                이 요인에 뚜렷하게 반응하는 산업이 없습니다
              </text>
            )}
          </svg>
          <Legend />
        </CardContent>
      </Card>
      <FocusPanel
        factor={ff}
        graph={graph}
        factorData={factorData}
        sensitive={sensitive}
        links={links}
      />
    </div>
  );
}

function ModeToggle({ mode, onMode }: { mode: Mode; onMode: (m: Mode) => void }) {
  return (
    <div className="flex rounded-md border p-0.5 text-xs">
      {(
        [
          ["direct", "직접 효과", "다른 요인(시장 포함)을 고정했을 때"],
          ["total", "전체 동행", "시장·다른 요인을 거친 간접 효과까지"],
        ] as const
      ).map(([k, label, title]) => (
        <button
          key={k}
          type="button"
          title={title}
          onClick={() => onMode(k)}
          className={cn("rounded px-2 py-0.5", mode === k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function Legend() {
  return (
    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
      <span><Line color={POS} /> 요인↑ → 같이 오름</span>
      <span><Line color={NEG} /> 요인↑ → 내림</span>
      {(["style", "statistical", "contrary"] as const).map((s) => (
        <span key={s} title={STATUS[s].desc}>
          <Line color={STATUS[s].color} dash={STATUS[s].dash} /> {STATUS[s].label}
        </span>
      ))}
      <span>왼쪽 곡선 = 함께 움직이는 요인</span>
      <span><span className="text-amber-400">●</span> 이번 주 평소보다 2배 이상 움직인 요인</span>
    </div>
  );
}

function Line({ color, dash }: { color: string; dash?: string }) {
  return (
    <svg width="22" height="8" className="mr-1 inline-block align-middle">
      <line x1="0" y1="4" x2="22" y2="4" stroke={color} strokeWidth="2.5" strokeDasharray={dash} />
    </svg>
  );
}

function FocusPanel({
  factor,
  graph,
  factorData,
  sensitive,
  links,
}: {
  factor: OntoFactor;
  graph: IntelOntologyGraph;
  factorData: IntelOntoFactors;
  sensitive: OntoEdge[];
  links: OntoEdge[];
}) {
  const fmap = new Map(graph.factors.map((f) => [f.key, f]));
  const lt = factorData.latest.find((l) => l.key === factor.key);
  const rows = sensitive
    .filter((e) => e.t === `factor:${factor.key}` && e.status !== "theory")
    .sort((a, b) => Math.abs(b.beta ?? 0) - Math.abs(a.beta ?? 0));
  const theory = sensitive.filter((e) => e.t === `factor:${factor.key}` && e.status === "theory");

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{factor.label}</CardTitle>
        <p className="text-xs text-muted-foreground">{factor.desc}</p>
        {lt && lt.week !== null && (
          <p className="text-xs">
            이번 주 <b className={lt.week >= 0 ? "text-emerald-400" : "text-red-400"}>{fmtMove(factor, lt.week)}</b>
            {lt.four_weeks !== null && <> · 4주 {fmtMove(factor, lt.four_weeks)}</>}
            {lt.z !== null && Math.abs(lt.z) >= 1.5 && <span className="text-amber-400"> · 평소 변동의 {Math.abs(lt.z).toFixed(1)}배</span>}
          </p>
        )}
      </CardHeader>
      <CardContent className="flex max-h-[640px] flex-col gap-3 overflow-y-auto text-sm">
        {links.length > 0 && (
          <div>
            <div className="mb-1 text-xs text-muted-foreground">함께 움직이는 요인 (다른 요인 영향 제거 후)</div>
            <div className="flex flex-wrap gap-1">
              {links
                .sort((a, b) => Math.abs(b.pcorr ?? 0) - Math.abs(a.pcorr ?? 0))
                .map((e) => {
                  const other = e.s === `factor:${factor.key}` ? e.t.slice(7) : e.s.slice(7);
                  const p = e.pcorr ?? 0;
                  return (
                    <span key={other} className="rounded border px-1.5 py-0.5 text-xs">
                      {fmap.get(other)?.label ?? other}{" "}
                      <span className={p >= 0 ? "text-emerald-400" : "text-red-400"}>{p >= 0 ? "같이 ↑" : "반대"} {Math.abs(p).toFixed(2)}</span>
                    </span>
                  );
                })}
            </div>
          </div>
        )}
        <div>
          <div className="mb-1 text-xs text-muted-foreground">
            반응하는 섹터·산업 ({fmtMove(factor, factor.shock)} 기준, 직접 효과 → 전체 동행)
          </div>
          <ul className="flex flex-col gap-1.5">
            {rows.map((e) => {
              const [kind, name] = [e.s.split(":")[0], e.s.slice(e.s.indexOf(":") + 1)];
              const d = (e.beta ?? 0) * factor.shock;
              const t = (e.total ?? 0) * factor.shock;
              const st = STATUS[e.status!];
              return (
                <li key={e.s} className="rounded border border-border/50 px-2 py-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className={cn("truncate", kind === "sector" && "font-semibold")}>
                      {kind === "sector" ? SECTOR_KO[name] ?? name : name}
                    </span>
                    <span className="shrink-0 tabular-nums text-xs">
                      <span className={d >= 0 ? "text-emerald-400" : "text-red-400"}>{fmtSigned(d)}%</span>
                      <span className="text-muted-foreground"> → {fmtSigned(t)}%</span>
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground">
                    <span className="rounded px-1" style={{ color: st.color === "currentColor" ? undefined : st.color, border: "1px solid" }} title={st.desc}>
                      {st.label}
                    </span>
                    {e.change && <span className="text-amber-400">{CHANGE[e.change]}</span>}
                    {e.why && <span>{e.why}</span>}
                    {e.status === "statistical" && <span>원인 불명 — 우연일 수 있음</span>}
                  </div>
                </li>
              );
            })}
            {rows.length === 0 && <li className="text-xs text-muted-foreground">최근 3년 기준 뚜렷한 관계 없음</li>}
          </ul>
        </div>
        {theory.length > 0 && (
          <div>
            <div className="mb-1 text-xs text-muted-foreground">이론상 경로 (최근엔 약함)</div>
            <ul className="flex flex-col gap-0.5 text-xs text-muted-foreground">
              {theory.map((e) => (
                <li key={e.s}>
                  {e.s.startsWith("sector:") ? SECTOR_KO[e.s.slice(7)] ?? e.s.slice(7) : e.s.slice(9)} — {e.why}
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
