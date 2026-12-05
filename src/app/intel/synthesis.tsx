/**
 * 종합 판단: where the other menus meet, sector by sector. Server component.
 *
 * Four signals side by side, each with its reliability spelled out — no
 * combined score. "일치" only when the three non-analog signals agree.
 */
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { IntelSynthesis, SynthSector, SynthSignalKey } from "@/lib/intel";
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
  if (a === "up") return <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-400">모두 우호</span>;
  if (a === "down") return <span className="rounded bg-red-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-red-400">모두 불리</span>;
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
