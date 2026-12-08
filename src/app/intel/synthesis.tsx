/**
 * 종합 판단: where the other menus meet, sector by sector. Server component.
 *
 * Four signals side by side, each with its reliability spelled out — no
 * combined score. "일치" only when the three non-analog signals agree.
 */
import Link from "next/link";
import { Fragment } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { IntelSynthesis, SynthBacktest, SynthSector, SynthSignalKey } from "@/lib/intel";
import { cn } from "@/lib/utils";
import { fmtKst, SECTOR_KO } from "./format";

const COLS: SynthSignalKey[] = ["recent", "factors", "news", "analog"];
const LINK: Record<SynthSignalKey, string | null> = {
  recent: null,
  factors: "/ontology",
  news: "/politics",
  analog: "/regime",
};
const KIND_TONE: Record<SynthSignalKey, string> = {
  recent: "bg-emerald-500/10 text-emerald-400",
  factors: "bg-sky-500/10 text-sky-400",
  news: "bg-amber-500/10 text-amber-400",
  analog: "bg-muted text-muted-foreground",
};

function order(r: SynthSector): number {
  return r.agree === "up" ? 0 : r.agree === "mixed" ? 1 : r.agree === "down" ? 2 : 3;
}

function Cell({ v, dir, dim, digits = 1 }: { v: number | null; dir: -1 | 0 | 1 | null; dim?: boolean; digits?: number }) {
  if (v === null || dir === null) return <span className="text-muted-foreground/50">–</span>;
  const tone = dir > 0 ? "text-emerald-400" : dir < 0 ? "text-red-400" : "text-muted-foreground";
  return (
    <span className={cn("inline-flex items-center gap-1 tabular-nums", tone, dim && "opacity-55")}>
      <span aria-hidden>{dir > 0 ? "▲" : dir < 0 ? "▼" : "•"}</span>
      {v >= 0 ? "+" : ""}
      {v.toFixed(digits)}
    </span>
  );
}

function Agree({ a }: { a: SynthSector["agree"] }) {
  if (a === "up") return <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-400">모두 강세</span>;
  if (a === "down") return <span className="rounded bg-red-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-red-400">모두 약세</span>;
  if (a === "mixed") return <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">엇갈림</span>;
  return <span className="text-[11px] text-muted-foreground/60">신호 부족</span>;
}

export function SynthesisSection({ data }: { data: IntelSynthesis }) {
  const rows = [...data.sectors].sort(
    (a, b) => order(a) - order(b) || (b.signals.recent ?? -999) - (a.signals.recent ?? -999),
  );
  const ev = data.evaluation;
  const [ctxLine, ...agreeLines] = data.headline;
  return (
    <Card className="border-primary/30">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <CardTitle className="text-base">종합 판단</CardTitle>
          <span className="text-[11px] text-muted-foreground">
            갱신 {fmtKst(data.updated_at)}
            {data.context.news_stale && " · 뉴스 해석은 이전 값"}
          </span>
        </div>
        {ctxLine && <p className="text-sm leading-relaxed">{ctxLine}</p>}
        {agreeLines.map((l) => (
          <p key={l} className="text-sm font-medium leading-relaxed text-foreground/90">
            {l}
          </p>
        ))}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="-mx-2 overflow-x-auto">
          <table className="w-full min-w-[640px] border-separate border-spacing-y-0.5 text-sm">
            <thead>
              <tr className="text-left align-bottom text-[11px] text-muted-foreground">
                <th className="px-2 py-1 font-medium">섹터</th>
                {COLS.map((k) => {
                  const info = data.signal_info[k];
                  const href = LINK[k];
                  return (
                    <th key={k} className={cn("px-2 py-1 font-medium", k === "analog" && "border-l border-border/50")}>
                      <div className="flex flex-col gap-0.5">
                        {href ? (
                          <Link href={href} className="hover:text-foreground hover:underline">
                            {info.label}
                          </Link>
                        ) : (
                          <span>{info.label}</span>
                        )}
                        <span className={cn("w-fit rounded px-1 text-[9px] font-normal", KIND_TONE[k])}>{info.kind}</span>
                      </div>
                    </th>
                  );
                })}
                <th className="px-2 py-1 font-medium">세 신호</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.etf} className="bg-card/40">
                  <td className="whitespace-nowrap rounded-l-md px-2 py-1.5">
                    <span className="font-medium">{SECTOR_KO[r.sector] ?? r.sector}</span>{" "}
                    <span className="text-[10px] text-muted-foreground">{r.etf}</span>
                  </td>
                  <td className="whitespace-nowrap px-2 py-1.5">
                    <Cell v={r.signals.recent} dir={r.dirs.recent} />
                    {r.recent_26w !== null && (
                      <span className="ml-1.5 text-[10px] tabular-nums text-muted-foreground">
                        6개월 {r.recent_26w >= 0 ? "+" : ""}
                        {r.recent_26w.toFixed(1)}
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-1.5">
                    <Cell v={r.signals.factors} dir={r.dirs.factors} />
                  </td>
                  <td className="px-2 py-1.5">
                    <Cell v={r.signals.news} dir={r.dirs.news} digits={2} />
                  </td>
                  <td className="whitespace-nowrap border-l border-border/50 px-2 py-1.5">
                    <Cell v={r.signals.analog} dir={r.dirs.analog} dim />
                    {r.analog_hit !== null && (
                      <span className="ml-1.5 text-[10px] text-muted-foreground/60">상승 {r.analog_hit}%</span>
                    )}
                  </td>
                  <td className="rounded-r-md px-2 py-1.5">
                    <Agree a={r.agree} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <ul className="grid gap-x-4 gap-y-0.5 text-[11px] leading-relaxed text-muted-foreground sm:grid-cols-2">
          {COLS.map((k) => (
            <li key={k}>
              <span className="font-medium text-foreground/80">{data.signal_info[k].label}</span> —{" "}
              {data.signal_info[k].desc}. 단위 %p (S&P 500 대비), ±{data.deadband[k]} 미만은 중립(•).
            </li>
          ))}
        </ul>

        {data.backtest && <BacktestBox bt={data.backtest} />}

        <div className="rounded-md border border-dashed border-border/60 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
          <p>{data.method}</p>
          {ev.ready && ev.signals ? (
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              {COLS.map((k) => {
                const c = ev.signals?.[k]?.["4"];
                return (
                  <span key={k}>
                    {data.signal_info[k].label} 4주 순위상관{" "}
                    {c ? (
                      <b className={cn("tabular-nums", c.ic > 0.05 ? "text-emerald-400" : c.ic < -0.05 ? "text-red-400" : "text-foreground")}>
                        {c.ic >= 0 ? "+" : ""}
                        {c.ic.toFixed(2)}
                      </b>
                    ) : (
                      "–"
                    )}
                    {c && <span> (맞힌 날 {c.hit}% · {c.n}일)</span>}
                  </span>
                );
              })}
            </div>
          ) : (
            <p className="mt-1">
              신호 기록 <b className="text-foreground">{ev.dates}일째</b>
              {ev.first && <> ({ev.first}부터)</>} — {ev.min_dates ?? 40}일 이상 쌓이고 4주가 지나면 각 신호의 적중도를 여기 공개합니다.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

const BT_ORDER = ["recent", "mom26", "mom12_1", "rev4", "factors", "agree"];

function icTone(ic: number, t: number | null): string {
  const sig = t !== null && Math.abs(t) >= 2;
  if (!sig) return "text-muted-foreground";
  return ic > 0 ? "text-emerald-400 font-semibold" : "text-red-400 font-semibold";
}

/** 2008-now point-in-time test of the sector signals. */
function BacktestBox({ bt }: { bt: SynthBacktest }) {
  const rows = BT_ORDER.filter((k) => bt.signals[k]);
  const any = rows.some((k) => bt.horizons.some((h) => {
    const c = bt.signals[k][String(h)]?.all;
    return c && c.t !== null && c.ic > 0 && c.t >= 2;
  }));
  const first = bt.signals[rows[0]]?.[String(bt.horizons[0])]?.all?.first?.slice(0, 4);
  return (
    <div className="rounded-md border border-amber-500/30 bg-amber-500/5 px-3 py-2.5">
      <p className="text-xs font-semibold text-amber-300">
        검증: 이 신호들로 다음에 오를 섹터를 고를 수 있었나? ({first}년~ 매주, 그 시점 데이터만 사용)
      </p>
      <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
        {any
          ? "일부 신호가 우연 이상으로 맞혔습니다(초록). 그래도 효과 크기를 함께 보세요."
          : "어느 신호도 우연 이상으로 맞히지 못했습니다. 강한 섹터가 다음 달에도 강하다는 근거는 이 데이터에서 찾을 수 없었습니다. 표는 '지금의 흐름'으로만 보세요."}{" "}
        <Link href="/guide?tab=intel" className="text-primary hover:underline">
          무엇을 알 수 있고 없는지 →
        </Link>
      </p>
      <div className="-mx-1 mt-2 overflow-x-auto">
        <table className="w-full min-w-[560px] text-[11px]">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="px-1 py-1 font-medium">신호</th>
              {bt.horizons.map((h) => (
                <th key={h} className="px-1 py-1 font-medium" colSpan={3}>
                  다음 {h === 4 ? "1개월" : h === 13 ? "3개월" : `${h}주`}
                </th>
              ))}
            </tr>
            <tr className="text-left text-[10px] text-muted-foreground/80">
              <th />
              {bt.horizons.map((h) => (
                <Fragment key={h}>
                  <th className="px-1 font-normal">순위상관</th>
                  <th className="px-1 font-normal">맞힌 주</th>
                  <th className="px-1 font-normal">상위{bt.top}−하위{bt.top} (연)</th>
                </Fragment>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((k) => (
              <tr key={k} className="border-t border-border/30">
                <td className="whitespace-nowrap px-1 py-1">{bt.labels[k] ?? k}</td>
                {bt.horizons.map((h) => {
                  const c = bt.signals[k][String(h)]?.all;
                  if (!c) return <td key={h} colSpan={3} className="px-1 text-muted-foreground/50">–</td>;
                  return (
                    <Fragment key={h}>
                      <td className={cn("px-1 tabular-nums", icTone(c.ic, c.t))}>
                        {c.ic >= 0 ? "+" : ""}
                        {c.ic.toFixed(2)}
                      </td>
                      <td className="px-1 tabular-nums text-muted-foreground">{c.hit}%</td>
                      <td className="px-1 tabular-nums text-muted-foreground">
                        {c.spread_ann >= 0 ? "+" : ""}
                        {c.spread_ann.toFixed(1)}%p
                      </td>
                    </Fragment>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-1.5 text-[10px] leading-relaxed text-muted-foreground/80">
        순위상관: 신호 순위와 실제 다음 성과 순위의 상관 (0 = 무관, 1 = 완벽). 맞힌 주: 상관이 양(+)이었던 주의 비율 (50% = 동전).
        상위−하위: 신호 상위 {bt.top}개 섹터와 하위 {bt.top}개 섹터의 다음 성과 차이를 1년으로 환산. 색은 통계적으로 의미 있을 때만
        (중복 없는 표본 t ≥ 2) 표시합니다. 뉴스 해석은 과거 기록이 없어 매일 기록 중입니다.
      </p>
    </div>
  );
}
