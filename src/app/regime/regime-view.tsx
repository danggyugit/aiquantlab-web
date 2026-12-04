"use client";

import { useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import type { IntelRegime, RegimeFeature, RegimePick, RegimeStat, RegimeValidation } from "@/lib/intel";
import { cn } from "@/lib/utils";
import { SECTOR_KO } from "../intel/format";
import { fmtSigned } from "../ontology/labels";
import { Timeline } from "./timeline";

const H_LABEL: Record<number, string> = { 13: "3개월", 26: "6개월", 52: "12개월" };
const QUAD_COLOR: Record<string, string> = {
  goldilocks: "rgba(16,185,129,0.18)",
  reflation: "rgba(234,179,8,0.18)",
  stagflation: "rgba(239,68,68,0.18)",
  disinflation: "rgba(59,130,246,0.18)",
};

function signCls(v: number | null | undefined) {
  if (v === null || v === undefined) return "text-muted-foreground";
  return v > 0 ? "text-emerald-400" : v < 0 ? "text-red-400" : "";
}

function fmtVal(f: RegimeFeature, v: number | null) {
  if (v === null || v === undefined) return "–";
  return `${v.toFixed(f.digits)}${f.unit === "점" ? "" : f.unit === "천명" ? "천" : f.unit === "pt" ? "" : f.unit}`;
}

/** Validation verdict in plain words — computed, not hard-coded. */
function verdict(v: RegimeValidation | null) {
  if (!v || !v.sector_ic) return null;
  const sectorSkill = v.sector_ic.mean >= 0.05 && v.sector_ic.hit >= 55;
  const pickSkill = !!v.picks && !!v.avoid && v.picks.mean > 0.5 && v.picks.hit >= 55 && v.picks.mean > v.avoid.mean;
  const spxSkill = v.spx_direction_hit > v.spx_up_share + 3;
  return { sectorSkill, pickSkill, spxSkill, any: sectorSkill || pickSkill || spxSkill };
}

export function RegimeView({ data }: { data: IntelRegime }) {
  const [h, setH] = useState<number>(data.main_horizon);
  const [sel, setSel] = useState<number>(0);
  const fmap = useMemo(() => new Map(data.features.map((f) => [f.key, f])), [data.features]);
  const val = (data.validation && "tests" in data.validation ? data.validation : null) as RegimeValidation | null;
  const vd = verdict(val);
  const spx = data.assets.find((a) => a.key === "spx");

  return (
    <div className="flex flex-col gap-6">
      {/* ═══ Summary ═══ */}
      <Card className="border-primary/40">
        <CardContent className="flex flex-col gap-3 pt-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">지금 국면</span>
            {data.quadrant && (
              <span className="rounded-md px-2 py-0.5 font-semibold" style={{ background: QUAD_COLOR[data.quadrant.key] }}>
                {data.quadrant.label}
              </span>
            )}
            <span className="text-xs text-muted-foreground">{data.quadrant?.desc}</span>
          </div>
          <Highlights features={data.features} />
          <div>
            <span className="text-xs text-muted-foreground">가장 닮은 과거 </span>
            {data.episodes.slice(0, 4).map((e, i) => (
              <span key={e.date} className="mr-2">
                <b>{e.date.slice(0, 7)}</b>
                {e.label && <span className="text-muted-foreground"> ({e.label})</span>}
                {i < 3 ? "," : ""}
              </span>
            ))}
          </div>
          {spx?.stats[String(data.main_horizon)] && (
            <div>
              <span className="text-xs text-muted-foreground">그 뒤 6개월 S&P 500 </span>
              평균 <b className={signCls(spx.stats["26"]!.mean)}>{fmtSigned(spx.stats["26"]!.mean)}%</b> · 상승 {spx.stats["26"]!.hit}% ·
              범위 {fmtSigned(spx.stats["26"]!.min)} ~ {fmtSigned(spx.stats["26"]!.max)}%
            </div>
          )}
          {vd && val && (
            <div className={cn("rounded-md border px-3 py-2 text-xs", vd.any ? "border-emerald-500/40" : "border-amber-400/60 bg-amber-400/5")}>
              <b>먼저 알아둘 점 — </b>
              {vd.any ? (
                <>과거 검증에서 일부 예측력이 확인됐습니다. 아래 검증 섹션의 숫자를 함께 보세요.</>
              ) : (
                <>
                  {val.start.slice(0, 4)}년 이후 {val.tests}번, 그때 알 수 있던 정보만으로 이 방법을 다시 돌려 본 결과{" "}
                  <b>섹터 순위·종목 선정 모두 예측력이 확인되지 않았습니다</b> (섹터 순위 상관 {val.sector_ic!.mean.toFixed(2)}, 추천 종목 초과수익{" "}
                  {fmtSigned(val.picks?.mean ?? 0)}%p). 아래 섹터·종목은 &ldquo;닮은 시기 뒤에 실제로 무슨 일이 있었나&rdquo;를 보여주는{" "}
                  <b>역사 기록</b>이지 매수 신호가 아닙니다.
                </>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ═══ 1. Where are we ═══ */}
      <Section title="1. 지금 어디에 있나" subtitle={`${data.features.length}개 지표의 현재 값과 2005년 이후 분포에서의 위치(백분위) · 6개월 전 대비`}>
        <FeatureGrid data={data} />
      </Section>

      {/* ═══ 2. Analogs ═══ */}
      <Section title="2. 과거 어느 때와 비슷한가" subtitle={`${data.groups.length}개 그룹(주도주 흐름 포함)을 같은 비중으로 비교한 거리 · 최근 1년은 제외 · 서로 6개월 이상 떨어진 ${data.episodes.length}개 시점`}>
        <Card>
          <CardContent className="pt-4">
            <Timeline timeline={data.timeline} episodes={data.episodes} quadrants={data.quadrant_history} selected={sel} onSelect={setSel} />
          </CardContent>
        </Card>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {data.episodes.map((e, i) => (
            <button
              key={e.date}
              type="button"
              onClick={() => setSel(i)}
              className={cn("rounded-lg border p-3 text-left text-xs hover:bg-muted", sel === i && "border-primary bg-primary/5")}
            >
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-semibold">
                  {i + 1}. {e.date}
                </span>
                <span className="text-muted-foreground">상위 {(100 - e.closeness_pct).toFixed(1)}%</span>
              </div>
              <div className="text-muted-foreground">{e.label ?? "–"} · {e.quadrant ?? ""}</div>
              <div className="mt-1 tabular-nums">
                S&P 3/6/12개월{" "}
                {data.horizons.map((hh) => (
                  <b key={hh} className={cn("mr-1", signCls(e.spx_after[String(hh)]))}>
                    {e.spx_after[String(hh)] === null ? "–" : fmtSigned(e.spx_after[String(hh)]!)}
                  </b>
                ))}
                <span className="text-muted-foreground">· 6개월 내 최대 낙폭 {e.spx_mdd ?? "–"}%</span>
              </div>
            </button>
          ))}
        </div>
        <EpisodeCompare data={data} idx={sel} fmap={fmap} />
      </Section>

      {/* ═══ 3. What followed ═══ */}
      <Section
        title="3. 그때 이후 무엇이 올랐나"
        subtitle="먼저 최근 실제 흐름, 그다음 과거 유사 시점 이후의 기록 · 섹터·스타일은 S&P 500 대비, 산업은 S&P 1500 동일가중 대비 초과수익"
      >
        {data.recent && <RecentMoves recent={data.recent} />}
        <p className="rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">
          아래 표들은 <b className="text-foreground">최근이 아니라</b>, 과거 유사 시점 {data.episodes.length}곳 <b className="text-foreground">이후</b> 실제로
          일어난 일입니다. 위 &ldquo;최근 실제 흐름&rdquo;과 방향이 반대일 수 있고, 그 자체가 &ldquo;앞으로 그렇게 된다&rdquo;는 뜻은 아닙니다.
        </p>
        <div className="flex gap-1">
          {data.horizons.map((hh) => (
            <button
              key={hh}
              type="button"
              onClick={() => setH(hh)}
              className={cn("rounded-md border px-3 py-1 text-sm", h === hh && "border-primary bg-primary/10")}
            >
              {H_LABEL[hh] ?? `${hh}주`}
            </button>
          ))}
        </div>
        <AssetTables data={data} h={h} />
        <IndustryTables data={data} h={h} />
      </Section>

      {/* ═══ 4. Stocks ═══ */}
      <Section
        title="4. 종목 추출 — 유사 국면 뒤 6개월 동안 강했던 종목"
        subtitle="S&P 1500 현재 구성 종목 · 점수 50 = 평균 · 종목 자신의 기록 50% + 소속 산업 기록 50% · 점수는 과거 유사 국면 뒤의 기록, '최근 6개월'은 이미 일어난 일"
      >
        {vd && !vd.pickSkill && (
          <p className="text-xs text-amber-400">
            검증 결과 이 점수 상위 30종목은 과거에 평균 {fmtSigned(val?.picks?.mean ?? 0)}%p (동일가중 대비)로 시장을 이기지 못했습니다. 후보 탐색용으로만 쓰세요.
          </p>
        )}
        <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
          <PickTable title="강했던 종목 상위 30" rows={data.picks} />
          <PickTable title="약했던 종목 하위 15" rows={data.avoid} compact />
        </div>
      </Section>

      {/* ═══ 5. Validation ═══ */}
      {val && (
        <Section
          title="5. 이 방법은 과거에 통했나 (워크포워드 검증)"
          subtitle={`${val.start} ~ ${val.end}, ${val.step_weeks}주마다 ${val.tests}회 — 각 시점에 그때까지의 데이터만 써서 유사 국면을 다시 찾고 이후 ${val.horizon_weeks}주 실제 결과와 비교`}
        >
          <Validation v={val} />
        </Section>
      )}

      <p className="text-xs text-muted-foreground">{data.method}</p>
    </div>
  );
}

function Highlights({ features }: { features: RegimeFeature[] }) {
  const ext = features
    .filter((f) => f.pct !== null && (f.pct >= 90 || f.pct <= 10))
    .sort((a, b) => Math.abs(50 - (b.pct ?? 50)) - Math.abs(50 - (a.pct ?? 50)));
  if (!ext.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-xs text-muted-foreground">역사적으로 극단인 지표</span>
      {ext.map((f) => (
        <span key={f.key} className="rounded border border-amber-400/60 px-1.5 py-0.5 text-xs">
          {f.label} <b>{fmtVal(f, f.value)}</b>{" "}
          <span className="text-muted-foreground">{(f.pct ?? 0) >= 50 ? `상위 ${100 - (f.pct ?? 0)}%` : `하위 ${f.pct}%`}</span>
        </span>
      ))}
    </div>
  );
}

function FeatureGrid({ data }: { data: IntelRegime }) {
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {data.groups.map((g) => (
        <Card key={g.key}>
          <CardContent className="flex flex-col gap-1.5 pt-3">
            <div className="text-sm font-semibold">{g.label}</div>
            {data.features
              .filter((f) => f.group === g.key)
              .map((f) => {
                const p = f.pct;
                const extreme = p !== null && (p >= 90 || p <= 10);
                return (
                  <div key={f.key} title={f.desc} className="grid grid-cols-[1fr_auto] items-center gap-x-2 text-xs">
                    <span className="truncate">{f.label}</span>
                    <span className={cn("tabular-nums", extreme && "font-semibold text-amber-400")}>{fmtVal(f, f.value)}</span>
                    <div className="relative h-1.5 rounded bg-muted">
                      {p !== null && (
                        <div
                          className={cn("absolute top-[-2px] h-2.5 w-1 rounded", extreme ? "bg-amber-400" : "bg-primary")}
                          style={{ left: `calc(${p}% - 2px)` }}
                        />
                      )}
                    </div>
                    <span className="text-[10px] tabular-nums text-muted-foreground">
                      {p === null ? "" : `${p}백분위`} · 6개월 전 {fmtVal(f, f.ago26)}
                    </span>
                  </div>
                );
              })}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function EpisodeCompare({ data, idx, fmap }: { data: IntelRegime; idx: number; fmap: Map<string, RegimeFeature> }) {
  const e = data.episodes[idx];
  if (!e) return null;
  return (
    <Card>
      <CardContent className="grid gap-4 pt-4 lg:grid-cols-[1fr_2fr]">
        <div className="flex flex-col gap-2 text-xs">
          <div className="text-sm font-semibold">
            지금 vs {e.date} {e.label && <span className="font-normal text-muted-foreground">({e.label})</span>}
          </div>
          <div>
            <span className="text-muted-foreground">닮은 점 </span>
            {e.similar.map((k) => fmap.get(k)?.label).join(", ")}
          </div>
          <div>
            <span className="text-muted-foreground">다른 점 </span>
            {e.different.map((k) => fmap.get(k)?.label).join(", ")}
          </div>
          <div className="mt-1 text-muted-foreground">그룹별 차이 (0 = 같음, 1 = 표준편차 1만큼 다름)</div>
          {data.groups.map((g) => {
            const d = e.groups[g.key];
            return (
              <div key={g.key} className="grid grid-cols-[6rem_1fr_2.5rem] items-center gap-2">
                <span>{g.label}</span>
                <div className="h-1.5 rounded bg-muted">
                  <div className="h-1.5 rounded bg-primary/70" style={{ width: `${Math.min(100, ((d ?? 0) / 2) * 100)}%` }} />
                </div>
                <span className="text-right tabular-nums">{d === null ? "–" : d.toFixed(2)}</span>
              </div>
            );
          })}
        </div>
        <div className="max-h-80 overflow-auto">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-card text-muted-foreground">
              <tr>
                <th className="py-1 text-left font-normal">지표</th>
                <th className="py-1 text-right font-normal">지금</th>
                <th className="py-1 text-right font-normal">{e.date.slice(0, 7)}</th>
              </tr>
            </thead>
            <tbody>
              {data.features.map((f) => {
                const then = e.values[f.key];
                const diff = e.different.includes(f.key);
                const same = e.similar.includes(f.key);
                return (
                  <tr key={f.key} className="border-t border-border/40">
                    <td className={cn("py-0.5", diff && "text-amber-400", same && "text-emerald-400")}>{f.label}</td>
                    <td className="py-0.5 text-right tabular-nums">{fmtVal(f, f.value)}</td>
                    <td className="py-0.5 text-right tabular-nums">{fmtVal(f, then ?? null)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

function Dots({ values }: { values: Array<number | null> }) {
  const vs = values.filter((v): v is number => v !== null);
  if (!vs.length) return null;
  const m = Math.max(10, ...vs.map((v) => Math.abs(v)));
  return (
    <svg width="120" height="14" className="inline-block align-middle">
      <line x1="60" x2="60" y1="0" y2="14" stroke="currentColor" opacity="0.25" />
      {vs.map((v, i) => (
        <circle key={i} cx={60 + (v / m) * 56} cy="7" r="2.5" fill={v >= 0 ? "rgb(16,185,129)" : "rgb(239,68,68)"} opacity="0.8" />
      ))}
    </svg>
  );
}

function StatCells({ s, excess }: { s: RegimeStat | null; excess: boolean }) {
  if (!s) return <td colSpan={4} className="py-1 text-muted-foreground">데이터 없음</td>;
  return (
    <>
      <td className={cn("py-1 text-right font-semibold tabular-nums", signCls(s.mean))}>
        {fmtSigned(s.mean)}
        {excess ? "%p" : "%"}
      </td>
      <td className={cn("py-1 text-right tabular-nums", signCls(s.median))}>{fmtSigned(s.median)}</td>
      <td className="py-1 text-right tabular-nums">
        {s.hit}% <span className="text-muted-foreground">({s.n})</span>
      </td>
      <td className="py-1 text-right tabular-nums text-muted-foreground">
        {fmtSigned(s.min, 0)} ~ {fmtSigned(s.max, 0)}
      </td>
    </>
  );
}

function AssetTables({ data, h }: { data: IntelRegime; h: number }) {
  const key = String(h);
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {Object.entries(data.asset_groups).map(([g, label]) => {
        const rows = data.assets
          .filter((a) => a.group === g && a.stats[key])
          .sort((a, b) => (g === "index" || g === "other" ? 0 : (b.stats[key]!.mean ?? 0) - (a.stats[key]!.mean ?? 0)));
        if (!rows.length) return null;
        return (
          <Card key={g}>
            <CardContent className="pt-3">
              <div className="mb-1 text-sm font-semibold">{label}</div>
              <table className="w-full text-xs">
                <thead className="text-muted-foreground">
                  <tr>
                    <th className="py-1 text-left font-normal" />
                    <th className="py-1 text-right font-normal">평균</th>
                    <th className="py-1 text-right font-normal">중앙값</th>
                    <th className="py-1 text-right font-normal">{g === "sector" || g === "style" ? "이긴 비율" : "상승 비율"}</th>
                    <th className="py-1 text-right font-normal">범위</th>
                    <th className="py-1 pl-2 text-left font-normal">국면별</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((a) => (
                    <tr key={a.key} className="border-t border-border/40">
                      <td className="py-1">{a.label}</td>
                      <StatCells s={a.stats[key]} excess={a.excess} />
                      <td className="py-1 pl-2">
                        <Dots values={a.episodes[key] ?? []} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

function IndustryTables({ data, h }: { data: IntelRegime; h: number }) {
  const key = String(h);
  const ranked = useMemo(() => {
    const score = (s: RegimeStat) => (s.mean * s.n) / (s.n + 3);
    return data.industries.filter((r) => r.stats[key] && r.stats[key]!.n >= 4).sort((a, b) => score(b.stats[key]!) - score(a.stats[key]!));
  }, [data.industries, key]);
  const table = (title: string, rows: typeof ranked) => (
    <Card>
      <CardContent className="pt-3">
        <div className="mb-1 text-sm font-semibold">{title}</div>
        <table className="w-full text-xs">
          <thead className="text-muted-foreground">
            <tr>
              <th className="py-1 text-left font-normal">세부 산업</th>
              <th className="py-1 text-right font-normal">평균</th>
              <th className="py-1 text-right font-normal">중앙값</th>
              <th className="py-1 text-right font-normal">이긴 비율</th>
              <th className="py-1 text-right font-normal">범위</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name} className="border-t border-border/40">
                <td className="py-1">
                  {r.name} <span className="text-muted-foreground">· {SECTOR_KO[r.sector] ?? r.sector} · {r.members}종목</span>
                </td>
                <StatCells s={r.stats[key]} excess />
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {table("강했던 세부 산업", ranked.slice(0, 12))}
      {table("약했던 세부 산업", ranked.slice(-10).reverse())}
    </div>
  );
}

function PickTable({ title, rows, compact }: { title: string; rows: RegimePick[]; compact?: boolean }) {
  return (
    <Card>
      <CardContent className="overflow-x-auto pt-3">
        <div className="mb-1 text-sm font-semibold">{title}</div>
        <table className="w-full text-xs">
          <thead className="text-muted-foreground">
            <tr>
              <th className="py-1 text-left font-normal">종목</th>
              {!compact && <th className="py-1 text-left font-normal">세부 산업</th>}
              <th className="py-1 text-right font-normal" title="0~100, 50 = 평균">점수</th>
              <th className="py-1 text-right font-normal" title="유사 국면 이후 S&P 1500 내 평균 순위 백분위">평균 순위</th>
              <th className="py-1 text-right font-normal" title="S&P 1500 동일가중 대비 6개월 초과수익 평균">초과수익</th>
              <th className="py-1 text-right font-normal">이긴 비율</th>
              {!compact && <th className="py-1 text-right font-normal" title="소속 세부 산업의 유사 국면 순위 점수">산업</th>}
              <th className="py-1 text-right font-normal" title="최근 6개월 주가 변화">최근 6개월</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.ticker} className="border-t border-border/40">
                <td className="py-1">
                  <b>{p.ticker}</b> <span className="text-muted-foreground">{compact ? "" : p.name}</span>
                </td>
                {!compact && <td className="max-w-[12rem] truncate py-1 text-muted-foreground">{p.industry}</td>}
                <td className="py-1 text-right font-semibold tabular-nums">{p.score.toFixed(0)}</td>
                <td className="py-1 text-right tabular-nums">상위 {100 - p.rank}%</td>
                <td className={cn("py-1 text-right tabular-nums", signCls(p.mean))}>{p.mean === null ? "–" : `${fmtSigned(p.mean, 0)}%p`}</td>
                <td className="py-1 text-right tabular-nums">
                  {p.hit ?? "–"}% <span className="text-muted-foreground">({p.n})</span>
                </td>
                {!compact && <td className="py-1 text-right tabular-nums">{p.ind ?? "–"}</td>}
                <td className={cn("py-1 text-right tabular-nums", signCls(p.now_6m))}>{p.now_6m === null ? "–" : `${fmtSigned(p.now_6m, 0)}%`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

function RecentMoves({ recent }: { recent: NonNullable<IntelRegime["recent"]> }) {
  const groups: Array<[string, string]> = [
    ["index", "지수 (수익률)"],
    ["sector", "섹터 (S&P 500 대비)"],
    ["style", "스타일 (S&P 500 대비)"],
  ];
  const cell = (v: number | null | undefined, unit: string) => (
    <td className={cn("py-0.5 text-right tabular-nums", signCls(v))}>{v === null || v === undefined ? "–" : `${fmtSigned(v)}${unit}`}</td>
  );
  const sm = recent.semis;
  return (
    <Card className="border-sky-500/40">
      <CardContent className="flex flex-col gap-3 pt-3">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-sm font-semibold">최근 실제 흐름</span>
          <span className="text-xs text-muted-foreground">이미 일어난 일 · 예측 아님 · 최근 3개월 / 6개월</span>
        </div>
        {sm && (
          <p className="text-xs">
            반도체·장비(S&P 1500 동일가중): {sm.peak_date} 고점 이후 <b className={signCls(sm.from_peak)}>{fmtSigned(sm.from_peak ?? 0)}%</b> · 최근 3개월{" "}
            <b className={signCls(sm.ret_13)}>{fmtSigned(sm.ret_13 ?? 0)}%</b> · 6개월 <b className={signCls(sm.ret_26)}>{fmtSigned(sm.ret_26 ?? 0)}%</b> · 1년{" "}
            <b className={signCls(sm.ret_52)}>{fmtSigned(sm.ret_52 ?? 0)}%</b>
          </p>
        )}
        <div className="grid gap-3 lg:grid-cols-3">
          {groups.map(([g, label]) => {
            const rows = recent.assets.filter((a) => a.group === g);
            if (!rows.length) return null;
            const sorted = g === "index" ? rows : [...rows].sort((a, b) => (b["26"] ?? -999) - (a["26"] ?? -999));
            const unit = g === "index" ? "%" : "%p";
            return (
              <table key={g} className="w-full self-start text-xs">
                <thead className="text-muted-foreground">
                  <tr>
                    <th className="py-0.5 text-left font-normal">{label}</th>
                    <th className="py-0.5 text-right font-normal">3개월</th>
                    <th className="py-0.5 text-right font-normal">6개월</th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((r) => (
                    <tr key={r.key} className="border-t border-border/40">
                      <td className="py-0.5">{r.label}</td>
                      {cell(r["13"], unit)}
                      {cell(r["26"], unit)}
                    </tr>
                  ))}
                </tbody>
              </table>
            );
          })}
        </div>
        {recent.industries_top && recent.industries_bottom && (
          <div className="grid gap-3 lg:grid-cols-2">
            {(
              [
                ["최근 6개월 강했던 세부 산업", recent.industries_top],
                ["최근 6개월 약했던 세부 산업", recent.industries_bottom],
              ] as const
            ).map(([title, rows]) => (
              <table key={title} className="w-full self-start text-xs">
                <thead className="text-muted-foreground">
                  <tr>
                    <th className="py-0.5 text-left font-normal">{title} (S&P 1500 동일가중 대비)</th>
                    <th className="py-0.5 text-right font-normal">3개월</th>
                    <th className="py-0.5 text-right font-normal">6개월</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.name} className="border-t border-border/40">
                      <td className="py-0.5">
                        {r.name} <span className="text-muted-foreground">· {SECTOR_KO[r.sector ?? ""] ?? r.sector}</span>
                      </td>
                      {cell(r["13"], "%p")}
                      {cell(r["26"], "%p")}
                    </tr>
                  ))}
                </tbody>
              </table>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Kpi({ title, main, sub, good }: { title: string; main: string; sub: string; good: boolean | null }) {
  return (
    <div className={cn("rounded-lg border p-3", good === true && "border-emerald-500/40", good === false && "border-amber-400/50")}>
      <div className="text-xs text-muted-foreground">{title}</div>
      <div className="text-lg font-semibold tabular-nums">{main}</div>
      <div className="text-[11px] text-muted-foreground">{sub}</div>
    </div>
  );
}

function Validation({ v }: { v: RegimeValidation }) {
  const ic = v.sector_ic!;
  const series = v.series.filter((r) => r[3] !== null && r[4] !== null);
  const W = 880;
  const H = 110;
  const diffs = series.map((r) => (r[3] as number) - (r[4] as number));
  const m = Math.max(10, ...diffs.map((d) => Math.abs(d)));
  const bw = W / Math.max(diffs.length, 1);
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          title="섹터 순위 예측 (순위 상관)"
          main={ic.mean.toFixed(2)}
          sub={`0이면 무작위 · 0보다 큰 비율 ${ic.hit}% · 비교: 단순 모멘텀 ${v.sector_ic_momentum?.mean.toFixed(2)}`}
          good={ic.mean >= 0.05 && ic.hit >= 55}
        />
        <Kpi
          title="예측 상위3 − 하위3 섹터"
          main={`${fmtSigned(v.sector_spread?.mean ?? 0)}%p`}
          sub={`6개월 실제 성과 차 · 플러스였던 비율 ${v.sector_spread?.hit}%`}
          good={(v.sector_spread?.mean ?? 0) > 1}
        />
        <Kpi
          title="상위 30종목 vs 하위 30종목"
          main={`${fmtSigned(v.picks?.mean ?? 0)} / ${fmtSigned(v.avoid?.mean ?? 0)}%p`}
          sub={`동일가중 대비 6개월 초과수익 · 상위가 이긴 비율 ${v.picks?.hit}%`}
          good={(v.picks?.mean ?? 0) > 0.5 && (v.picks?.mean ?? 0) > (v.avoid?.mean ?? 0)}
        />
        <Kpi
          title="S&P 500 방향 적중"
          main={`${v.spx_direction_hit}%`}
          sub={`비교: '항상 오른다'고 했으면 ${v.spx_up_share}% · 예측-실제 상관 ${v.spx_pred_corr}`}
          good={v.spx_direction_hit > v.spx_up_share + 3}
        />
      </div>
      <Card>
        <CardContent className="pt-3">
          <div className="mb-1 text-xs text-muted-foreground">
            검증 시점별 (상위 30종목 − 하위 30종목) 6개월 성과 차 · 초록 = 점수가 맞음, 빨강 = 반대
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
            <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="currentColor" opacity="0.3" />
            {diffs.map((d, i) => {
              const hgt = (Math.abs(d) / m) * (H / 2 - 4);
              return (
                <rect
                  key={i}
                  x={i * bw}
                  width={Math.max(1, bw - 0.5)}
                  y={d >= 0 ? H / 2 - hgt : H / 2}
                  height={hgt}
                  fill={d >= 0 ? "rgb(16,185,129)" : "rgb(239,68,68)"}
                  opacity="0.75"
                >
                  <title>{`${series[i][0]}: ${fmtSigned(d)}%p`}</title>
                </rect>
              );
            })}
            {series
              .map((r, i) => [r[0].slice(0, 4), i] as const)
              .filter(([y], i, arr) => i === 0 || arr[i - 1][0] !== y)
              .filter(([y]) => Number(y) % 2 === 0)
              .map(([y, i]) => (
                <text key={y} x={i * bw} y={H - 2} fontSize="10" fill="currentColor" opacity="0.6">
                  {y}
                </text>
              ))}
          </svg>
        </CardContent>
      </Card>
      {v.feature_sets && v.feature_sets.length > 1 && (
        <Card>
          <CardContent className="overflow-x-auto pt-3">
            <div className="mb-1 text-xs text-muted-foreground">
              주도주 흐름(기술주 상대 성과·반도체 추세 등)을 비교 지표에 넣기 전과 후 — 같은 설정({v.episodes}개 국면, {H_LABEL[v.horizon_weeks]})
            </div>
            <table className="w-full text-xs">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="py-1 text-left font-normal">비교 지표</th>
                  <th className="py-1 text-right font-normal">섹터 순위 상관</th>
                  <th className="py-1 text-right font-normal">상위3−하위3</th>
                  <th className="py-1 text-right font-normal">상위 30종목</th>
                  <th className="py-1 text-right font-normal">하위 30종목</th>
                  <th className="py-1 text-right font-normal">S&P 방향 적중</th>
                </tr>
              </thead>
              <tbody>
                {v.feature_sets.map((x) => (
                  <tr key={x.label} className="border-t border-border/40">
                    <td className="py-1">{x.label}</td>
                    <td className="py-1 text-right tabular-nums">{x.sector_ic?.mean.toFixed(2)}</td>
                    <td className={cn("py-1 text-right tabular-nums", signCls(x.sector_spread?.mean))}>{fmtSigned(x.sector_spread?.mean ?? 0)}%p</td>
                    <td className={cn("py-1 text-right tabular-nums", signCls(x.picks?.mean))}>{fmtSigned(x.picks?.mean ?? 0)}%p</td>
                    <td className={cn("py-1 text-right tabular-nums", signCls(x.avoid?.mean))}>{fmtSigned(x.avoid?.mean ?? 0)}%p</td>
                    <td className="py-1 text-right tabular-nums">{x.spx_direction_hit}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-[11px] text-muted-foreground">
              주도주 흐름을 넣으면 &ldquo;주도주가 꺾인 시기&rdquo;를 더 잘 찾지만, 그것이 예측력으로 이어졌는지는 위 숫자로 판단하세요.
            </p>
          </CardContent>
        </Card>
      )}
      <Card>
        <CardContent className="overflow-x-auto pt-3">
          <div className="mb-1 text-xs text-muted-foreground">설정을 바꿔도 결론이 같은지 (하나의 운 좋은 설정만 고르지 않기 위해 모두 공개)</div>
          <table className="w-full text-xs">
            <thead className="text-muted-foreground">
              <tr>
                <th className="py-1 text-left font-normal">설정</th>
                <th className="py-1 text-right font-normal">섹터 순위 상관</th>
                <th className="py-1 text-right font-normal">상위3−하위3</th>
                <th className="py-1 text-right font-normal">상위 30종목</th>
                <th className="py-1 text-right font-normal">하위 30종목</th>
              </tr>
            </thead>
            <tbody>
              {[v, ...v.variants].map((x, i) => (
                <tr key={i} className="border-t border-border/40">
                  <td className="py-1">
                    유사 국면 {x.episodes}개 · {H_LABEL[x.horizon_weeks] ?? `${x.horizon_weeks}주`} {i === 0 && <span className="text-primary">(화면 기준)</span>}
                  </td>
                  <td className="py-1 text-right tabular-nums">{x.sector_ic?.mean.toFixed(2)}</td>
                  <td className={cn("py-1 text-right tabular-nums", signCls(x.sector_spread?.mean))}>{fmtSigned(x.sector_spread?.mean ?? 0)}%p</td>
                  <td className={cn("py-1 text-right tabular-nums", signCls(x.picks?.mean))}>{fmtSigned(x.picks?.mean ?? 0)}%p</td>
                  <td className={cn("py-1 text-right tabular-nums", signCls(x.avoid?.mean))}>{fmtSigned(x.avoid?.mean ?? 0)}%p</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-[11px] text-muted-foreground">
            검증 구간은 6개월씩 겹치므로 {v.tests}회가 서로 독립적인 시행은 아닙니다. 종목은 현재 S&P 1500 구성 종목이라 과거 탈락 종목이 빠져 있고(생존 편향),
            초과수익은 같은 종목군의 동일가중 대비라 이 편향이 일부 상쇄됩니다.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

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
