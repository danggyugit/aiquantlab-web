"use client";

import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { IntelExposures, IntelOntoFactors, OntoFactor } from "@/lib/intel";
import { cn } from "@/lib/utils";
import { SECTOR_KO } from "../intel/format";
import { fmtMove, fmtSigned } from "./labels";
import { corr, dot, propagate } from "./math";
import type { ClientStock } from "./types";

type Tab = "episode" | "custom";

/** Single-cause scenarios; the regime decides what else moves with them. */
const PRESETS: Array<{ label: string; desc: string; shock: Record<string, number> }> = [
  { label: "유가 공급 충격", desc: "WTI +20%, 지정학 리스크 +50%", shock: { oil: 20, geopol: 50 } },
  { label: "금리 급등", desc: "2년 +40bp, 10년 실질 +30bp", shock: { ust2y: 40, real10y: 30 } },
  { label: "인플레 재점화", desc: "기대인플레 +25bp, 유가 +10%", shock: { bei10y: 25, oil: 10 } },
  { label: "신용 경색", desc: "하이일드 스프레드 +150bp", shock: { credit: 150 } },
  { label: "달러 급등", desc: "달러 인덱스 +4%", shock: { dollar: 4 } },
  { label: "주도주 청산", desc: "모멘텀 −6%", shock: { momentum: -6 } },
  { label: "가치주 로테이션", desc: "가치 − 성장 +5%", shock: { value: 5 } },
  { label: "공포 확산", desc: "VIX +12pt", shock: { vix: 12 } },
];

export function ScenarioLab({
  factors,
  exposures,
  factorData,
  stocks,
  onOpen,
}: {
  factors: OntoFactor[];
  exposures: IntelExposures;
  factorData: IntelOntoFactors;
  stocks: ClientStock[] | null;
  onOpen: (t: string) => void;
}) {
  const [tab, setTab] = useState<Tab>("episode");
  const episodes = useMemo(() => [...factorData.episodes].reverse(), [factorData.episodes]);
  const defaultEp = Math.max(0, episodes.findIndex((e) => e.date.startsWith("2026-10-16")));
  const [epIdx, setEpIdx] = useState(defaultEp);
  const [shock, setShock] = useState<Record<string, number>>({ oil: 20, geopol: 50 });
  const [regime, setRegime] = useState<string>("geopol" in factorData.regimes ? "geopol" : "long");

  const keys = exposures.factors;
  const fmap = new Map(factors.map((f) => [f.key, f]));
  const ordered = keys.map((k) => fmap.get(k)!).filter(Boolean);

  const moves: Array<number | null> = useMemo(() => {
    if (tab === "episode") return episodes[epIdx]?.factors ?? keys.map(() => 0);
    const cov = regime === "none" ? null : factorData.regimes[regime]?.cov ?? null;
    return propagate(keys, shock, cov);
  }, [tab, episodes, epIdx, shock, regime, factorData.regimes, keys]);

  const ep = tab === "episode" ? episodes[epIdx] : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-md border p-0.5 text-sm">
          {(
            [
              ["episode", "과거 사건 재현"],
              ["custom", "직접 시나리오"],
            ] as const
          ).map(([k, l]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={cn("rounded px-3 py-1", tab === k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}
            >
              {l}
            </button>
          ))}
        </div>
        <span className="text-xs text-muted-foreground">
          {tab === "episode"
            ? "실제로 요인이 그렇게 움직였던 주에 모델이 얼마나 맞았는지 — 어떤 요인 때문에 올랐고 내렸는지 분해"
            : "요인을 직접 움직이고, 과거에 함께 움직이던 다른 요인까지 연쇄로 반영"}
        </span>
      </div>

      <div className="grid gap-3 lg:grid-cols-[2fr_3fr]">
        {/* ── inputs ── */}
        <Card>
          <CardContent className="flex flex-col gap-3 pt-4">
            {tab === "episode" ? (
              <>
                <ul className="flex max-h-[260px] flex-col gap-0.5 overflow-y-auto text-sm">
                  {episodes.map((e, i) => (
                    <li key={e.date}>
                      <button
                        type="button"
                        onClick={() => setEpIdx(i)}
                        className={cn("w-full rounded px-2 py-1 text-left hover:bg-muted", i === epIdx && "bg-primary/15")}
                      >
                        <span className="tabular-nums text-muted-foreground">{e.date.slice(0, 10)}</span>{" "}
                        {e.name && <b>{e.name} </b>}
                        <span className="text-xs text-muted-foreground">{e.label}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                {ep && (
                  <>
                    <FactorMoves factors={ordered} moves={ep.factors} />
                    <p className="text-[11px] text-muted-foreground">
                      {ep.in_window
                        ? "모델 추정 기간 안의 사건 — 맞추기 쉬운 조건(표본 내)입니다."
                        : "모델 추정 기간 밖의 사건 — 모델이 보지 못한 데이터로 검증(표본 외)."}
                    </p>
                    <button
                      type="button"
                      className="self-start rounded-md border px-2 py-1 text-xs hover:bg-muted"
                      onClick={() => {
                        const s: Record<string, number> = {};
                        keys.forEach((k, i) => {
                          const v = ep.factors[i];
                          if (v !== null && Math.abs(v) > 1e-9) s[k] = v;
                        });
                        setShock(s);
                        setRegime("none");
                        setTab("custom");
                      }}
                    >
                      이 사건을 직접 시나리오로 가져와 조정하기 →
                    </button>
                  </>
                )}
              </>
            ) : (
              <CustomInputs
                factors={ordered}
                groups={factorData.groups}
                shock={shock}
                setShock={setShock}
                moves={moves}
                regime={regime}
                setRegime={setRegime}
                regimes={factorData.regimes}
              />
            )}
          </CardContent>
        </Card>

        {/* ── outputs ── */}
        <Results
          factors={ordered}
          exposures={exposures}
          moves={moves}
          actual={ep ? { sectors: ep.sectors, industries: ep.industries } : null}
          stocks={stocks}
          onOpen={onOpen}
        />
      </div>
    </div>
  );
}

function FactorMoves({ factors, moves }: { factors: OntoFactor[]; moves: Array<number | null> }) {
  const rows = factors
    .map((f, i) => ({ f, v: moves[i] }))
    .filter((r): r is { f: OntoFactor; v: number } => r.v !== null && Math.abs(r.v) > 1e-6)
    .sort((a, b) => Math.abs(b.v / b.f.shock) - Math.abs(a.v / a.f.shock));
  return (
    <div className="flex flex-wrap gap-1 text-xs">
      {rows.map(({ f, v }) => {
        const big = Math.abs(v / f.shock) >= 1;
        return (
          <span key={f.key} className={cn("rounded border px-1.5 py-0.5", big && "border-amber-400/60")}>
            {f.label} <b className={v >= 0 ? "text-emerald-400" : "text-red-400"}>{fmtMove(f, v)}</b>
          </span>
        );
      })}
    </div>
  );
}

function CustomInputs({
  factors,
  groups,
  shock,
  setShock,
  moves,
  regime,
  setRegime,
  regimes,
}: {
  factors: OntoFactor[];
  groups: Record<string, string>;
  shock: Record<string, number>;
  setShock: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  moves: Array<number | null>;
  regime: string;
  setRegime: (r: string) => void;
  regimes: IntelOntoFactors["regimes"];
}) {
  return (
    <>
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
        <button type="button" onClick={() => setShock({})} className="rounded-md border px-2 py-1 text-xs text-muted-foreground hover:bg-muted">
          초기화
        </button>
      </div>
      <label className="flex flex-col gap-1 text-xs">
        <span className="text-muted-foreground">연쇄 효과 — 건드리지 않은 요인을 어떻게 움직일지</span>
        <select
          value={regime}
          onChange={(e) => setRegime(e.target.value)}
          className="h-8 rounded-md border bg-background px-2 text-sm"
        >
          <option value="none">연쇄 없음 (설정한 요인만, 나머지는 고정)</option>
          {Object.entries(regimes).map(([k, r]) => (
            <option key={k} value={k}>
              {r.label}의 동조 관계 ({r.weeks}주)
            </option>
          ))}
        </select>
      </label>
      <div className="flex max-h-[420px] flex-col gap-2 overflow-y-auto pr-1">
        {Object.keys(groups).map((g) => {
          const fs = factors.filter((f) => f.group === g);
          if (!fs.length) return null;
          return (
            <div key={g} className="flex flex-col gap-1.5">
              <div className="text-[11px] text-muted-foreground">{groups[g]}</div>
              {fs.map((f) => {
                const i = factors.indexOf(f);
                const set = shock[f.key] ?? 0;
                const chained = set === 0 ? (moves[i] ?? 0) : 0;
                const step = f.shock >= 10 ? 1 : f.shock >= 3 ? 0.5 : 0.1;
                return (
                  <label key={f.key} className="flex flex-col text-sm">
                    <span className="flex justify-between gap-2">
                      <span>{f.label}</span>
                      <span className="tabular-nums text-xs">
                        {set !== 0 ? (
                          <b className={set > 0 ? "text-emerald-400" : "text-red-400"}>{fmtMove(f, set)}</b>
                        ) : Math.abs(chained) >= f.shock * 0.05 ? (
                          <span className="text-muted-foreground">연쇄 {fmtMove(f, chained)}</span>
                        ) : (
                          <span className="text-muted-foreground">0</span>
                        )}
                      </span>
                    </span>
                    <input
                      type="range"
                      min={-f.shock * 4}
                      max={f.shock * 4}
                      step={step}
                      value={set}
                      onChange={(e) => setShock((s) => ({ ...s, [f.key]: Number(e.target.value) }))}
                      className="w-full accent-primary"
                    />
                  </label>
                );
              })}
            </div>
          );
        })}
      </div>
    </>
  );
}

function Results({
  factors,
  exposures,
  moves,
  actual,
  stocks,
  onOpen,
}: {
  factors: OntoFactor[];
  exposures: IntelExposures;
  moves: Array<number | null>;
  actual: { sectors: Array<number | null>; industries: Array<number | null> } | null;
  stocks: ClientStock[] | null;
  onOpen: (t: string) => void;
}) {
  const [pick, setPick] = useState<string>("Information Technology");
  const [coreOnly, setCoreOnly] = useState(true);

  const sec = exposures.sectors.map((s, i) => ({
    key: s.sector,
    label: SECTOR_KO[s.sector] ?? s.sector,
    sub: s.etf,
    pred: dot(s.beta, moves),
    act: actual?.sectors[i] ?? null,
    beta: s.beta,
  }));
  const ind = exposures.industries.map((r, i) => ({
    key: r.industry,
    label: r.industry,
    sub: SECTOR_KO[r.sector] ?? r.sector,
    pred: dot(r.beta, moves),
    act: actual?.industries[i] ?? null,
    beta: r.beta,
  }));
  const active = moves.some((v) => v !== null && Math.abs(v) > 1e-9);

  const fit = (() => {
    if (!actual) return null;
    const both = [...sec, ...ind].filter((r) => r.act !== null) as Array<{ pred: number; act: number }>;
    if (both.length < 3) return null;
    const c = corr(both.map((r) => r.pred), both.map((r) => r.act));
    const mae = both.reduce((a, r) => a + Math.abs(r.pred - r.act), 0) / both.length;
    return { c, mae, n: both.length };
  })();

  const sortedInd = [...ind].sort((a, b) => (actual ? (b.act ?? 0) - (a.act ?? 0) : b.pred - a.pred));
  const target = [...sec, ...ind].find((r) => r.key === pick) ?? sec[0];

  const stockMoves = useMemo(() => {
    if (!stocks || !active) return null;
    const rows = stocks
      .filter((s) => s.beta && (s.r2 ?? 0) >= 0.15 && (!coreOnly || s.core))
      .map((s) => ({ s, est: dot(s.beta!, moves) }))
      .sort((a, b) => b.est - a.est);
    return { up: rows.slice(0, 8), down: rows.slice(-8).reverse() };
  }, [stocks, moves, coreOnly, active]);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex flex-wrap items-baseline gap-2 text-base">
          {actual ? "모델 예측 vs 실제 (주간 수익률)" : "예상 반응 (주간 수익률)"}
          {fit && fit.c !== null && (
            <span className="text-xs font-normal text-muted-foreground">
              섹터·산업 {fit.n}개 · 예측-실제 상관 <b className="text-foreground">{fit.c.toFixed(2)}</b> · 평균 오차 {fit.mae.toFixed(1)}%p
            </span>
          )}
        </CardTitle>
        {!active && <p className="text-xs text-muted-foreground">시나리오를 고르거나 요인을 움직여 보세요.</p>}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
          <PredBars rows={sec} actualMode={!!actual} pick={pick} onPick={setPick} />
          <Contribution factors={factors} beta={target.beta} moves={moves} title={target.label} actual={target.act} />
        </div>

        <div>
          <div className="mb-1 text-xs text-muted-foreground">
            세부 산업 {actual ? "(실제 수익률 순 · 상하위 6)" : "(상하위 6)"} — 누르면 왼쪽 분해에 표시
          </div>
          <div className="grid gap-x-4 sm:grid-cols-2">
            <PredBars rows={sortedInd.slice(0, 6)} actualMode={!!actual} pick={pick} onPick={setPick} compact />
            <PredBars rows={sortedInd.slice(-6).reverse()} actualMode={!!actual} pick={pick} onPick={setPick} compact />
          </div>
        </div>

        {!actual && active && (
          <div>
            <label className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
              <input type="checkbox" checked={coreOnly} onChange={(e) => setCoreOnly(e.target.checked)} />
              S&P 1500만 (해제 시 미국 전체 유동성 종목)
            </label>
            {!stockMoves ? (
              <p className="text-xs text-muted-foreground">종목 데이터를 불러오는 중…</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <StockList title="수혜 예상" rows={stockMoves.up} onOpen={onOpen} />
                <StockList title="피해 예상" rows={stockMoves.down} onOpen={onOpen} />
              </div>
            )}
          </div>
        )}
        <p className="text-[11px] text-muted-foreground">
          예측 = Σ(민감도 × 요인 변화). 선형 근사이며 과거 3년 관계가 유지된다는 가정입니다. 노출을 이해하는 도구로 쓰세요.
        </p>
      </CardContent>
    </Card>
  );
}

type Row = { key: string; label: string; sub?: string; pred: number; act: number | null };

function PredBars({
  rows,
  actualMode,
  pick,
  onPick,
  compact,
}: {
  rows: Row[];
  actualMode: boolean;
  pick: string;
  onPick: (k: string) => void;
  compact?: boolean;
}) {
  const max = Math.max(1, ...rows.flatMap((r) => [Math.abs(r.pred), Math.abs(r.act ?? 0)]));
  const bar = (v: number, cls: string, h: string) => (
    <div
      className={cn("absolute rounded-sm", h, cls, v >= 0 ? "left-1/2" : "right-1/2")}
      style={{ width: `${(Math.abs(v) / max) * 50}%` }}
    />
  );
  return (
    <div className="flex flex-col gap-1">
      {rows.map((r) => (
        <button
          key={r.key}
          type="button"
          onClick={() => onPick(r.key)}
          className={cn("flex items-center gap-2 rounded px-1 text-left text-xs hover:bg-muted", pick === r.key && "bg-primary/10")}
        >
          <span className={cn("shrink-0 truncate", compact ? "w-40" : "w-24")} title={r.label}>
            {r.label} {r.sub && !compact && <span className="text-muted-foreground">{r.sub}</span>}
          </span>
          <div className="relative h-4 flex-1">
            <div className="absolute inset-y-0 left-1/2 w-px bg-border" />
            {actualMode && r.act !== null
              ? (
                <>
                  {bar(r.act, r.act >= 0 ? "bg-emerald-500/80" : "bg-red-500/80", "top-0 h-2")}
                  {bar(r.pred, "bg-sky-400/70", "bottom-0 h-1.5")}
                </>
              )
              : bar(r.pred, r.pred >= 0 ? "bg-emerald-500/70" : "bg-red-500/70", "inset-y-0.5")}
          </div>
          <span className="w-24 shrink-0 text-right tabular-nums">
            {actualMode && r.act !== null ? (
              <>
                <span className={r.act >= 0 ? "text-emerald-400" : "text-red-400"}>{fmtSigned(r.act)}</span>
                <span className="text-sky-400"> / {fmtSigned(r.pred)}</span>
              </>
            ) : (
              <span className={r.pred >= 0 ? "text-emerald-400" : "text-red-400"}>{fmtSigned(r.pred)}%</span>
            )}
          </span>
        </button>
      ))}
      {actualMode && !compact && (
        <div className="text-[11px] text-muted-foreground">
          <span className="text-emerald-400">■</span>/<span className="text-red-400">■</span> 실제 · <span className="text-sky-400">■</span> 모델 예측
        </div>
      )}
    </div>
  );
}

/** Why did the target move: Σ beta_k × move_k, largest terms first. */
function Contribution({
  factors,
  beta,
  moves,
  title,
  actual,
}: {
  factors: OntoFactor[];
  beta: number[];
  moves: Array<number | null>;
  title: string;
  actual: number | null;
}) {
  const parts = factors
    .map((f, i) => ({ f, v: beta[i] * (moves[i] ?? 0) }))
    .filter((p) => Math.abs(p.v) >= 0.05)
    .sort((a, b) => Math.abs(b.v) - Math.abs(a.v))
    .slice(0, 8);
  const total = dot(beta, moves);
  const max = Math.max(0.5, ...parts.map((p) => Math.abs(p.v)));
  return (
    <div className="rounded-md border border-border/60 p-2">
      <div className="mb-1 text-xs">
        <b>{title}</b> 분해 — 예측 {fmtSigned(total)}%
        {actual !== null && <span className="text-muted-foreground"> (실제 {fmtSigned(actual)}%, 설명 안 된 부분 {fmtSigned(actual - total)}%p)</span>}
      </div>
      <div className="flex flex-col gap-0.5">
        {parts.map(({ f, v }) => (
          <div key={f.key} className="flex items-center gap-2 text-xs">
            <span className="w-28 shrink-0 truncate">{f.label}</span>
            <div className="relative h-2.5 flex-1">
              <div className="absolute inset-y-0 left-1/2 w-px bg-border" />
              <div
                className={cn("absolute inset-y-0 rounded-sm", v >= 0 ? "left-1/2 bg-emerald-500/70" : "right-1/2 bg-red-500/70")}
                style={{ width: `${(Math.abs(v) / max) * 50}%` }}
              />
            </div>
            <span className={cn("w-12 shrink-0 text-right tabular-nums", v >= 0 ? "text-emerald-400" : "text-red-400")}>{fmtSigned(v)}</span>
          </div>
        ))}
        {parts.length === 0 && <span className="text-xs text-muted-foreground">움직인 요인 없음</span>}
      </div>
    </div>
  );
}

function StockList({ title, rows, onOpen }: { title: string; rows: Array<{ s: ClientStock; est: number }>; onOpen: (t: string) => void }) {
  return (
    <div>
      <div className="mb-1 text-xs font-medium">{title}</div>
      <ul className="flex flex-col gap-0.5 text-xs">
        {rows.map(({ s, est }) => (
          <li key={s.ticker}>
            <button type="button" onClick={() => onOpen(s.ticker)} className="flex w-full items-center gap-2 rounded px-1 py-0.5 text-left hover:bg-muted">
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
