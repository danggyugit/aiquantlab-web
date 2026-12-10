import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  findCard,
  getIntelLiquidity,
  getIntelMacro,
  getIntelManifest,
  getIntelMarkets,
  getIntelOverheat,
  getSynthesis,
  type IntelBreadth,
  type MacroCard,
  type MarketCard,
  type PeriodKey,
  type Points,
  type ScoreComponent,
} from "@/lib/intel";
import Link from "next/link";
import { cn } from "@/lib/utils";
import {
  changeTone,
  fmtDate,
  fmtKst,
  fmtMacroChange,
  fmtMacroValue,
  fmtPct,
  fmtPrice,
  heatBg,
  retColor,
  SECTOR_KO,
} from "./format";
import { BreadthChart, GaugeTrend, NetLiquidityOverlay, ScoreHistoryChart } from "./intel-charts";
import { SynthesisSection } from "./synthesis";
import { ScoreBar, ScoreGauge, Sparkline, scoreColor } from "./visuals";

export const metadata = { title: "마켓 인텔리전스 · AI Quant Lab" };
// Per-request render (fetch still cached 10 min): ISR froze this page on 12-06
// while the data kept updating, same as the other intel pages avoid.
export const dynamic = "force-dynamic";

/**
 * One-screen market dashboard: liquidity, overheating and policy-risk gauges,
 * key macro, commodities/FX, sectors and breadth.
 *
 * Data: market-intel-data repo (`data/*.json`), refreshed daily at 07:40 KST
 * by the always-on MacBook. See src/lib/intel.ts.
 */

const KEY_MACRO = [
  "fed_funds", "ust_2y", "ust_10y", "spread_10y2y", "real_10y", "cpi",
  "core_pce", "unemployment", "payrolls", "claims", "hy_oas", "dollar_broad",
];
const KEY_MARKETS = [
  "spx", "ndx", "rut", "vix", "wti", "natgas", "gold", "silver", "copper", "dxy", "usdkrw", "usdjpy",
];

export default async function IntelPage() {
  const [macro, liq, heat, markets, manifest, synth] = await Promise.all([
    getIntelMacro(),
    getIntelLiquidity(),
    getIntelOverheat(),
    getIntelMarkets(),
    getIntelManifest(),
    getSynthesis(),
  ]);

  if (!macro && !liq && !heat && !markets) {
    return (
      <Shell updatedAt={null} failed={[]}>
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            데이터를 아직 불러올 수 없습니다. 맥북 수집 작업(매일 07:40 KST) 이후 다시 확인해 주세요.
          </CardContent>
        </Card>
      </Shell>
    );
  }

  const epu = findCard(macro?.categories, "epu");
  const failed = Object.entries(manifest?.jobs ?? {})
    .filter(([, j]) => !j.ok)
    .map(([k]) => k);

  return (
    <Shell updatedAt={manifest?.finished_at ?? liq?.updated_at ?? null} failed={failed}>
      {/* ═══ 0. Synthesis ═══ */}
      {synth && synth.sectors?.length > 0 && <SynthesisSection data={synth} />}

      {/* ═══ 1. Gauges ═══ */}
      <div className="grid grid-cols-3 gap-2 md:gap-3">
        {liq && (
          <GaugeCard
            title="유동성"
            score={liq.score}
            label={liq.regime_label}
            change4w={liq.change_4w}
            summary={liq.summary}
            note="높을수록 돈이 풀리는 환경"
            history={liq.score_history}
            trendColor="var(--chart-2)"
          />
        )}
        {heat && (
          <GaugeCard
            title="시장 과열"
            score={heat.score}
            label={heat.level_label}
            change4w={heat.change_4w}
            summary={heat.summary}
            note="높을수록 과열 (낮으면 공포)"
            invert
            history={heat.score_history}
            trendColor="var(--chart-5)"
          />
        )}
        {epu && epu.pct_10y !== null && epu.pct_10y !== undefined && (
          <GaugeCard
            title="정책 불확실성"
            score={epu.pct_10y}
            label={epu.pct_10y >= 80 ? "매우 높음" : epu.pct_10y >= 60 ? "높음" : epu.pct_10y >= 40 ? "보통" : "낮음"}
            change4w={null}
            summary={`경제정책 불확실성 지수 30일 평균 ${epu.value?.toFixed(0)} · 최근 10년 중 상위 ${(100 - epu.pct_10y).toFixed(0)}%`}
            note="뉴스 기반 지수 (Baker·Bloom·Davis). 추이는 지수 원값"
            invert
            history={epu.history}
            trendColor="var(--chart-4)"
            trendScore={false}
            href="/politics"
            hrefLabel="정치·뉴스 분석 →"
          />
        )}
      </div>

      {/* ═══ 2. Trend charts ═══ */}
      <div className="grid gap-3 lg:grid-cols-2">
        {liq && heat && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">유동성 vs 과열 점수 (5년)</CardTitle>
              <p className="text-xs text-muted-foreground">
                유동성이 꺾이는데 과열이 높으면 경계 · 유동성이 살아나는데 과열이 낮으면 기회
              </p>
            </CardHeader>
            <CardContent>
              <ScoreHistoryChart liquidity={liq.score_history} overheat={heat.score_history} />
            </CardContent>
          </Card>
        )}
        {liq && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">순유동성 vs S&amp;P 500</CardTitle>
              <p className="text-xs text-muted-foreground">
                연준 자산 − TGA − 역레포 = ${liq.net_liquidity.latest.toFixed(2)}T (
                <span className={retColor(liq.net_liquidity.change_4w)}>
                  4주 {liq.net_liquidity.change_4w !== null ? `${liq.net_liquidity.change_4w >= 0 ? "+" : ""}${(liq.net_liquidity.change_4w * 1000).toFixed(0)}B` : "-"}
                </span>
                )
              </p>
            </CardHeader>
            <CardContent>
              <NetLiquidityOverlay netLiq={liq.net_liquidity.history} spx={liq.net_liquidity.spx_overlay} />
            </CardContent>
          </Card>
        )}
      </div>

      {/* ═══ 3. Key macro ═══ */}
      {macro && (
        <Section title="핵심 매크로" subtitle="FRED · 10년 백분위는 최근 10년 중 현재 위치">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {KEY_MACRO.map((slug) => findCard(macro.categories, slug))
              .filter((c): c is MacroCard => !!c && !c.error)
              .map((c) => <MacroTile key={c.slug} card={c} />)}
          </div>
        </Section>
      )}

      {/* ═══ 4. Markets: indices, commodities, FX ═══ */}
      {markets && (
        <Section title="지수 · 원자재 · 환율" subtitle="1일 / 1개월 변화율 · 최근 2년 추이">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {KEY_MARKETS.map((slug) => findCard(markets.groups, slug))
              .filter((c): c is MarketCard => !!c && !c.error)
              .map((c) => <MarketTile key={c.slug} card={c} />)}
          </div>
        </Section>
      )}

      {/* ═══ 5. Sectors + breadth ═══ */}
      <div className="grid gap-3 lg:grid-cols-5">
        {markets && (
          <Card className="lg:col-span-3">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">섹터 수익률</CardTitle>
              <p className="text-xs text-muted-foreground">SPDR 섹터 ETF · 1개월 수익률 순</p>
            </CardHeader>
            <CardContent>
              <SectorTable cards={markets.groups.find((g) => g.id === "sector")?.cards ?? []} />
            </CardContent>
          </Card>
        )}
        {heat?.breadth && (
          <Card className="lg:col-span-2">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">시장 폭: 200일선 위 종목 비율</CardTitle>
              <BreadthSummary core={heat.breadth} all={heat.breadth_all} />
            </CardHeader>
            <CardContent>
              <BreadthChart core={heat.breadth.history.above200} all={heat.breadth_all?.history.above200} />
              <SectorBreadth breadth={heat.breadth_all ?? heat.breadth} />
            </CardContent>
          </Card>
        )}
      </div>

      {/* ═══ 6. Score breakdowns ═══ */}
      <div className="grid gap-3 lg:grid-cols-2">
        {liq && (
          <ComponentsCard title="유동성 점수 구성" components={liq.components} method={liq.method} />
        )}
        {heat && (
          <ComponentsCard title="과열 점수 구성" components={heat.components} method={heat.method} invert />
        )}
      </div>

      <p className="text-[11px] leading-relaxed text-muted-foreground">
        출처: FRED(세인트루이스 연준), Yahoo Finance, SEC EDGAR, Nasdaq Trader, Wikipedia. 투자 참고용 지표이며 투자 권유가 아닙니다.
      </p>
    </Shell>
  );
}

// ─────────────────────────────────────────────────────────────

function Shell({
  updatedAt,
  failed,
  children,
}: {
  updatedAt: string | null;
  failed: string[];
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 sm:px-6">
      <header className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">마켓 인텔리전스</h1>
        <p className="text-sm text-muted-foreground">
          유동성 · 과열 · 정책 리스크 · 매크로 · 원자재 · 섹터를 한 화면에
          {updatedAt && <> · 갱신 {fmtKst(updatedAt)}</>}
        </p>
        {failed.length > 0 && (
          <p className="text-xs text-amber-400">일부 데이터({failed.join(", ")})가 오늘 갱신되지 않아 이전 값을 표시합니다.</p>
        )}
      </header>
      {children}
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

function GaugeCard({
  title,
  score,
  label,
  change4w,
  summary,
  note,
  invert = false,
  history,
  trendColor,
  trendScore = true,
  href,
  hrefLabel,
}: {
  title: string;
  score: number;
  label: string;
  change4w: number | null;
  summary: string;
  note: string;
  invert?: boolean;
  history?: Points;
  trendColor?: string;
  trendScore?: boolean;
  href?: string;
  hrefLabel?: string;
}) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-1 px-2 pt-3 text-center md:px-4 md:pt-5">
        <div className="text-xs font-medium text-muted-foreground md:text-sm">{title}</div>
        <ScoreGauge score={score} invert={invert} />
        <div className="text-sm font-bold md:text-lg" style={{ color: scoreColor(score, invert) }}>
          {label}
        </div>
        {change4w !== null && (
          <div className="text-[10px] text-muted-foreground md:text-xs">
            4주 전 대비{" "}
            <span className="font-semibold tabular-nums text-foreground">
              {change4w >= 0 ? "+" : ""}
              {change4w.toFixed(1)}
            </span>
          </div>
        )}
        <p className="mt-1 hidden text-xs leading-relaxed text-muted-foreground md:block">{summary}</p>
        <p className="hidden text-[10px] text-muted-foreground/70 md:block">{note}</p>
        {history && history.length > 1 && (
          <GaugeTrend points={history} color={trendColor ?? "var(--chart-1)"} score={trendScore} />
        )}
        {href && (
          <Link href={href} className="mt-0.5 text-[10px] text-primary hover:underline md:text-xs">
            {hrefLabel}
          </Link>
        )}
      </CardContent>
    </Card>
  );
}

function MacroTile({ card }: { card: MacroCard }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-border/50 bg-card/40 px-3 py-2.5">
      <div className="flex items-center justify-between gap-1">
        <span className="truncate text-[11px] font-medium text-muted-foreground">{card.label}</span>
        {card.stale && <span className="text-[9px] text-amber-400">지연</span>}
      </div>
      <div className="flex items-end justify-between gap-2">
        <div>
          <div className="text-base font-bold tabular-nums">{fmtMacroValue(card)}</div>
          <div className={cn("text-[11px] tabular-nums", changeTone(card.higher_is, card.change_1y))}>
            1년 {fmtMacroChange(card, card.change_1y)}
          </div>
        </div>
        <Sparkline points={card.history} color="var(--chart-1)" width={64} height={26} />
      </div>
      <div className="flex justify-between text-[10px] text-muted-foreground">
        <span>{fmtDate(card.date)}</span>
        {card.pct_10y !== null && card.pct_10y !== undefined && <span>10년 {card.pct_10y.toFixed(0)}%</span>}
      </div>
    </div>
  );
}

function MarketTile({ card }: { card: MarketCard }) {
  const r1d = card.returns?.["1d"];
  const r1m = card.returns?.["1m"];
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-border/50 bg-card/40 px-3 py-2.5">
      <span className="truncate text-[11px] font-medium text-muted-foreground">{card.label}</span>
      <div className="flex items-end justify-between gap-2">
        <div>
          <div className="text-base font-bold tabular-nums">{fmtPrice(card.value)}</div>
          <div className="flex gap-2 text-[11px] tabular-nums">
            <span className={retColor(r1d)}>{fmtPct(r1d, 2)}</span>
            <span className={retColor(r1m)}>1M {fmtPct(r1m)}</span>
          </div>
        </div>
        <Sparkline
          points={card.history}
          color={(r1m ?? 0) >= 0 ? "var(--success)" : "var(--destructive)"}
          width={64}
          height={26}
        />
      </div>
    </div>
  );
}

const SECTOR_PERIODS: Array<[PeriodKey, string, number]> = [
  ["1d", "1일", 2],
  ["1w", "1주", 4],
  ["1m", "1개월", 8],
  ["3m", "3개월", 15],
  ["ytd", "연초", 25],
];

function SectorTable({ cards }: { cards: MarketCard[] }) {
  const rows = [...cards].filter((c) => !c.error).sort((a, b) => (b.returns?.["1m"] ?? -99) - (a.returns?.["1m"] ?? -99));
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs tabular-nums">
        <thead>
          <tr className="text-muted-foreground">
            <th className="py-1 text-left font-medium">섹터</th>
            {SECTOR_PERIODS.map(([k, l]) => (
              <th key={k} className="py-1 text-right font-medium">{l}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => (
            <tr key={c.slug} className="border-t border-border/30">
              <td className="py-1.5 pr-2">
                {c.label} <span className="text-muted-foreground">{c.symbol}</span>
              </td>
              {SECTOR_PERIODS.map(([k, , scale]) => {
                const v = c.returns?.[k];
                return (
                  <td key={k} className="px-1 py-1 text-right" style={{ background: heatBg(v, scale) }}>
                    {fmtPct(v)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function BreadthSummary({ core, all }: { core: IntelBreadth; all?: IntelBreadth }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      <span>
        S&amp;P 1500 <b className="text-foreground tabular-nums">{core.above200.toFixed(0)}%</b>
      </span>
      {all && (
        <span>
          미국 전체 {all.members.toLocaleString()}종목{" "}
          <b className="text-foreground tabular-nums">{all.above200.toFixed(0)}%</b>
        </span>
      )}
      <span>
        신고가−신저가{" "}
        <b className={cn("tabular-nums", retColor((all ?? core).net_highs))}>{fmtPct((all ?? core).net_highs)}</b>
      </span>
    </div>
  );
}

function SectorBreadth({ breadth }: { breadth: IntelBreadth }) {
  if (!breadth.by_sector?.length) return null;
  return (
    <div className="mt-3 flex flex-col gap-1">
      <div className="text-[11px] text-muted-foreground">섹터별 200일선 위 비율 · {breadth.members.toLocaleString()}종목</div>
      {breadth.by_sector
        .filter((s) => s.sector !== "Unclassified")
        .map((s) => (
          <div key={s.sector} className="flex items-center gap-2 text-[11px]">
            <span className="w-20 shrink-0 truncate text-muted-foreground">{SECTOR_KO[s.sector] ?? s.sector}</span>
            <div className="relative h-2 flex-1 rounded-full bg-border/40">
              <div
                className="absolute left-0 top-0 h-2 rounded-full"
                style={{ width: `${s.above200}%`, background: scoreColor(s.above200) }}
              />
            </div>
            <span className="w-9 text-right tabular-nums">{s.above200.toFixed(0)}%</span>
          </div>
        ))}
    </div>
  );
}

function fmtComponentValue(c: ScoreComponent): string {
  if (c.value === null) return "-";
  if (c.unit === "%" || c.unit === "%p") return `${c.value >= 0 && c.key.endsWith("w") ? "+" : ""}${c.value.toFixed(2)}${c.unit}`;
  if (c.unit === "x") return c.value.toFixed(2);
  return c.value.toFixed(2);
}

function ComponentsCard({
  title,
  components,
  method,
  invert = false,
}: {
  title: string;
  components: ScoreComponent[];
  method: string;
  invert?: boolean;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
        <p className="text-[11px] leading-relaxed text-muted-foreground">{method}</p>
      </CardHeader>
      <CardContent className="flex flex-col gap-2.5">
        {components.map((c) => (
          <div key={c.key} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-medium" title={c.desc}>
                {c.label} <span className="text-muted-foreground">· {Math.round(c.weight * 100)}%</span>
              </span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                {fmtComponentValue(c)} ·{" "}
                <b style={{ color: c.score === null ? undefined : scoreColor(c.score, invert) }}>
                  {c.score === null ? "n/a" : c.score.toFixed(0)}
                </b>
              </span>
            </div>
            <ScoreBar score={c.score} invert={invert} />
            <p className="text-[10px] text-muted-foreground/80">{c.desc}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
