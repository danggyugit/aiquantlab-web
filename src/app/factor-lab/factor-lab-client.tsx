"use client";

import { useState } from "react";
import { AlertCircle, Loader2, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { FACTOR_CACHE_BASE, factorVariantId, type FactorIndex } from "@/lib/data";
import { FactorEquityChart, type EquityPoint } from "./factor-equity-chart";

// ── Full strategy registry mirroring streamlit_app/services/factor_strategies.py ──

type StrategyMeta = {
  key: string;
  name: string;
  short: string;
  long?: string;
  category: "price" | "fundamentals" | "hybrid";
};

export const STRATEGIES: StrategyMeta[] = [
  // Price-based
  { key: "rs_momentum", name: "RS 모멘텀 (스크리너 기준)", short: "SPY 대비 3M 초과수익 상위 — 1M·3M·6M 모두 SPY보다 강한 종목만", category: "price",
    long: "스크리너 RS 모멘텀 탭과 같은 기준입니다. 각 리밸런싱 시점에 1M·3M·6M 수익률이 모두 SPY를 앞서는 종목('Rising Leader')만 남기고, 그중 3M 초과수익이 가장 큰 종목을 보유합니다." },
  { key: "ibd_rs", name: "IBD RS (12M 가중)", short: "O'Neil 방식 12개월 가중 상대강도 상위 (최근 분기 40%)", category: "price",
    long: "스크리너의 IBD RS 컬럼과 같은 계산입니다. 최근 3개월 40%, 그 이전 3개월 30%, 나머지 6개월 30% 가중치의 12개월 가격 변화율로 순위를 매깁니다." },
  { key: "rs_momentum_broad", name: "RS 모멘텀 확장 (매수 패턴 3종)", short: "Rising Leader + Hot 3M + Recovery 패턴 중 3M 초과수익 상위", category: "price",
    long: "RS 모멘텀과 같은 순위를 쓰되, 패턴 가이드가 매수 쪽으로 읽는 세 패턴을 모두 허용합니다. 1M은 SPY를 앞서고 3M 또는 6M 중 하나 이상 앞서면 후보입니다." },
  { key: "rs_3m", name: "RS 3M 초과수익 (패턴 무관)", short: "패턴 필터 없이 SPY 대비 3M 초과수익 상위", category: "price",
    long: "스크리너 RS 모멘텀 탭의 기본 화면(패턴 '전체')과 같습니다. RS 모멘텀·확장판과 나란히 보면 패턴 필터의 효과가 드러납니다." },
  { key: "momentum_1m", name: "1개월 모멘텀", short: "지난 1개월 수익률 상위 종목", category: "price",
    long: "최근 1개월 동안 가장 많이 오른 종목을 보유합니다. 1개월 구간은 단기 반전 경향이 강해 회전율과 변동성이 큽니다." },
  { key: "momentum_3m", name: "3개월 모멘텀", short: "지난 3개월 수익률 상위 종목", category: "price",
    long: "최근 3개월 동안 가장 많이 오른 종목을 보유합니다. 스크리너 RS의 기준 기간과 같은 단기 모멘텀입니다." },
  { key: "momentum_6m", name: "6개월 모멘텀", short: "지난 6개월 수익률 상위 종목", category: "price",
    long: "최근 6개월 동안 가장 많이 오른 종목을 보유합니다. 12개월보다 추세 전환에 빠르게 반응합니다." },
  { key: "momentum_3_1m", name: "3-1개월 모멘텀", short: "최근 1개월을 뺀 3개월 수익률 상위 (단기 반전 제거)", category: "price",
    long: "3개월 수익률에서 최근 1개월을 제외해 2개월 전부터 1개월 전까지의 상승을 봅니다." },
  { key: "momentum_6_1m", name: "6-1개월 모멘텀", short: "최근 1개월을 뺀 6개월 수익률 상위 (단기 반전 제거)", category: "price",
    long: "6개월 수익률에서 최근 1개월을 제외해 5개월 전부터 1개월 전까지의 상승을 봅니다. 12-1개월 모멘텀의 짧은 버전입니다." },
  { key: "momentum_12m", name: "12개월 모멘텀", short: "지난 12개월 수익률 상위 종목", category: "price",
    long: "최근 12개월 동안 가장 많이 오른 종목을 보유하는 전략입니다. 단기 평균회귀(t-1월)를 포함한 원시 12개월 수익률 기준." },
  { key: "momentum_3_12m", name: "12-1개월 모멘텀", short: "최근 1개월을 뺀 12개월 수익률 상위 (단기 반전 제거)", category: "price",
    long: "Jegadeesh-Titman(1993)의 표준 모멘텀. 13개월 전부터 1개월 전까지의 수익률로 순위를 매겨, 최근 1개월의 단기 반전을 제거하고 중기 모멘텀만 포착합니다." },
  { key: "low_volatility", name: "로우볼", short: "변동성 낮은 종목 보유", category: "price",
    long: "학술적으로 리스크 대비 수익률이 뛰어난 저변동성 종목 프리미엄을 활용." },
  { key: "mean_reversion_1m", name: "단기 평균회귀", short: "최근 1개월 하락 폭이 큰 종목 매수 (역발상)", category: "price" },
  { key: "high_52w", name: "52주 신고가 근접", short: "12개월 최고가에 가까운 종목 (강세 지속)", category: "price" },
  { key: "risk_adj_momentum", name: "리스크조정 모멘텀", short: "변동성 대비 12개월 수익률 상위", category: "price" },
  { key: "momentum_lowvol", name: "모멘텀 × 로우볼", short: "모멘텀 상위 + 저변동성 결합", category: "price" },
  { key: "dual_momentum", name: "듀얼 모멘텀", short: "모멘텀 상위 + 절대수익 음수면 현금 보유", category: "price" },
  // Fundamentals
  { key: "low_per", name: "저PER", short: "PER 하위 종목 (저평가 대형주)", category: "fundamentals" },
  { key: "high_roe", name: "고ROE", short: "자기자본이익률 상위 종목 (퀄리티)", category: "fundamentals" },
  { key: "magic_formula", name: "Magic Formula (변형)", short: "저PER × 고ROE — Greenblatt 아이디어 변형", category: "fundamentals",
    long: "Joel Greenblatt의 Magic Formula를 PER·ROE 조합으로 간소화." },
  { key: "magic_formula_ev", name: "Magic Formula (정통)", short: "EBIT/EV 수익수익률 + ROIC (Greenblatt 원전)", category: "fundamentals" },
  { key: "deep_value", name: "딥밸류", short: "저PBR × 저PSR (심리적 저평가주)", category: "fundamentals" },
  { key: "value_composite", name: "밸류 컴포지트", short: "PER·PBR·PSR 종합 저평가", category: "fundamentals" },
  { key: "eps_growth", name: "EPS 성장", short: "연간 EPS 성장률 상위 (성장주)", category: "fundamentals" },
  { key: "garp", name: "GARP (합리가격 성장)", short: "저PER + EPS 성장 결합", category: "fundamentals" },
  { key: "margin_trend", name: "마진 개선", short: "순이익률 YoY 개선 상위", category: "fundamentals" },
  { key: "mini_fscore", name: "미니 F-Score", short: "Piotroski 간소화 퀄리티 스코어 (0~4점)", category: "fundamentals" },
  { key: "quality_low_debt", name: "퀄리티 + 저부채", short: "고ROE + 낮은 부채비율", category: "fundamentals" },
  { key: "high_div_safe", name: "안전 고배당", short: "고배당 + 저부채 (배당 지속 가능성)", category: "fundamentals" },
  { key: "low_pbr_high_div", name: "저PBR 고배당", short: "순자산 대비 싸고 배당 주는 종목", category: "fundamentals" },
  { key: "shareholder_yield", name: "주주환원 수익률", short: "배당 + 자사주매입 총 주주환원 상위", category: "fundamentals" },
  { key: "buyback_yield", name: "자사주 매입", short: "발행주식수 감소율 상위 (바이백)", category: "fundamentals" },
];

const REBAL_OPTS = [
  { value: 1, label: "월별" },
  { value: 3, label: "분기" },
];


const CATEGORY_LABEL: Record<StrategyMeta["category"], string> = {
  price: "가격",
  fundamentals: "펀더멘털",
  hybrid: "복합",
};
const CATEGORY_COLOR: Record<StrategyMeta["category"], string> = {
  price: "bg-success/20 text-success",
  fundamentals: "bg-primary/15 text-primary",
  hybrid: "bg-premium/20 text-premium",
};

// One cell of the precomputed grid. The nightly script computes every
// combination of these, so the form offers exactly these choices.
type VariantForm = {
  rebalance: number;   // 1 | 3
  nStocks: number;     // 5 | 10 | 20
  cap: string;         // "all" | "large"
};

// Result shape — FactorBacktestResult in api/factor_backtest.py, as written
// by run_factor_backtests.py (equity curve stored as parallel arrays and
// expanded here).
type FactorBacktestResponse = {
  strategy_name: string;
  strategy_category: string;
  equity_curve: EquityPoint[];
  rebalance_history: Array<{
    date: string;
    period_return_pct: number;
    portfolio_equity: number;
    picks: string[];
    n_picks: number;
  }>;
  metrics: {
    total_return_pct?: number;
    cagr_pct?: number;
    sharpe?: number;
    volatility_pct?: number;
    max_drawdown_pct?: number;
    period_win_rate_pct?: number;
  };
  benchmark_metrics: Record<string, Record<string, number>>;
  universe_size: number;
  final_picks: string[];
  final_picks_date: string | null;
  warnings: string[];
};

/** Strategies the nightly grid actually produced results for. A strategy whose
 *  features the batch engine can't compute (some Tier-B PIT factors) is in the
 *  registry but has no usable variants, so it is hidden rather than 404-ing. */
function availableStrategies(index: FactorIndex | null): StrategyMeta[] {
  if (!index) return STRATEGIES;
  return STRATEGIES.filter((s) => {
    const entry = index.strategies[s.key];
    return entry && Object.values(entry.variants).some((v) => v.n_rebalances > 0);
  });
}

type StoredResult = Omit<FactorBacktestResponse, "equity_curve"> & {
  equity: { dates: string[]; portfolio: (number | null)[]; spy: (number | null)[] };
};

async function loadFactorResult(strategyKey: string, form: VariantForm): Promise<FactorBacktestResponse> {
  const vid = factorVariantId(form.cap, form.rebalance, form.nStocks);
  const res = await fetch(`${FACTOR_CACHE_BASE}/${strategyKey}/${vid}.json`, {
    cache: "no-store",
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) {
    throw new Error(res.status === 404
      ? "이 조합은 아직 계산되지 않았습니다. 다음 야간 갱신 후 다시 확인하세요."
      : `결과 파일을 불러오지 못했습니다 (${res.status})`);
  }
  const stored = (await res.json()) as StoredResult;
  const { equity, ...rest } = stored;
  const equity_curve: EquityPoint[] = equity.dates.map((date, i) => ({
    date,
    portfolio: equity.portfolio[i] ?? 0,
    spy: equity.spy[i] ?? undefined,
  }));
  return { ...rest, equity_curve };
}

function VariantSelectors({
  form, setForm, index,
}: { form: VariantForm; setForm: (f: VariantForm) => void; index: FactorIndex | null }) {
  const caps = index?.variants.cap_tiers ?? [{ id: "all", label: "전체" }, { id: "large", label: "Large Cap" }];
  const nOpts = index?.variants.n_stocks ?? [5, 10, 20];
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <div>
        <Label className="mb-1 block text-xs text-muted-foreground">리밸런싱</Label>
        <Select value={String(form.rebalance)} onValueChange={(v) => setForm({ ...form, rebalance: parseInt((v as string) ?? "1") })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            {REBAL_OPTS.map((r) => <SelectItem key={r.value} value={String(r.value)}>{r.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label className="mb-1 block text-xs text-muted-foreground">보유 종목 수</Label>
        <Select value={String(form.nStocks)} onValueChange={(v) => setForm({ ...form, nStocks: parseInt((v as string) ?? "5") })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            {nOpts.map((n) => <SelectItem key={n} value={String(n)}>{n}종목</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label className="mb-1 block text-xs text-muted-foreground">시총 구간</Label>
        <Select value={form.cap} onValueChange={(v) => setForm({ ...form, cap: (v as string) ?? "all" })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            {caps.map((c) => <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

function GridInfo({ index }: { index: FactorIndex | null }) {
  if (!index) {
    return (
      <div className="text-xs text-warning">
        사전 계산 결과 인덱스를 불러오지 못했습니다. 첫 야간 계산이 끝나면 표시됩니다.
      </div>
    );
  }
  const updated = new Date(index.updated_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "medium", timeStyle: "short" });
  const sd = index.start_dates;
  const period = sd
    ? `시작일 — 가격 전략: Large Cap ${sd.price_large.slice(0, 4)}년 · 전체 ${sd.price_all.slice(0, 4)}년 / 펀더멘털 전략: ${sd.fundamentals.slice(0, 4)}년 · 종료 ${index.end_date}`
    : `기간 ${index.start_date} ~ ${index.end_date}`;
  return (
    <div className="text-xs text-muted-foreground">
      {period} · 거래비용 {index.tc_pct}% · 전 섹터 · 데이터 기준일 {index.data_as_of} · 갱신 {updated} KST
    </div>
  );
}

export function FactorLabClient({ factorIndex }: { factorIndex: FactorIndex | null }) {
  return (
    <Tabs defaultValue="single">
      <TabsList className="flex flex-wrap gap-1 bg-transparent p-0">
        <TabsTrigger value="single" className="rounded-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
          🎯 단일 전략
        </TabsTrigger>
        <TabsTrigger value="compare" className="rounded-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
          🔀 전략 비교
        </TabsTrigger>
        <TabsTrigger value="guide" className="rounded-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
          📖 전략 설명
        </TabsTrigger>
      </TabsList>

      <TabsContent value="single" className="mt-4">
        <SingleTab index={factorIndex} />
      </TabsContent>

      <TabsContent value="compare" className="mt-4">
        <CompareTab index={factorIndex} />
      </TabsContent>

      <TabsContent value="guide" className="mt-4">
        <GuideTab />
      </TabsContent>
    </Tabs>
  );
}

// ─────────────── Tab 1: Single Strategy ───────────────

function SingleTab({ index }: { index: FactorIndex | null }) {
  const [strategy, setStrategy] = useState("rs_momentum");
  const [form, setForm] = useState<VariantForm>({ rebalance: 1, nStocks: 5, cap: "all" });
  const [result, setResult] = useState<FactorBacktestResponse | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const strategies = availableStrategies(index);
  const selected = strategies.find((s) => s.key === strategy);

  async function handleRun() {
    setIsRunning(true);
    setError(null);
    setResult(null);
    try {
      const data = await loadFactorResult(strategy, form);
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setIsRunning(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">백테스트 설정</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {/* Row 1: Strategy + category */}
          <div className="grid gap-3 sm:grid-cols-[3fr_2fr]">
            <div>
              <Label className="mb-1 block text-xs text-muted-foreground">전략</Label>
              <Select value={strategy} onValueChange={(v) => setStrategy((v as string) ?? "rs_momentum")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {strategies.map((s) => (
                    <SelectItem key={s.key} value={s.key}>
                      {s.name} ({s.short})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              {selected && (
                <div className="text-xs text-muted-foreground">
                  {selected.category === "price"
                    ? "🟢 가격 기반 · 장기 백테스트 가능"
                    : "🔵 펀더멘털 PIT · 최대 4년 권장 (yfinance 연간 데이터 한도)"}
                </div>
              )}
            </div>
          </div>

          <VariantSelectors form={form} setForm={setForm} index={index} />
          <GridInfo index={index} />

          <Button onClick={handleRun} disabled={isRunning} className="gap-1.5">
            {isRunning ? <><Loader2 className="h-4 w-4 animate-spin" /> 불러오는 중...</> : <><Play className="h-4 w-4" /> 결과 보기</>}
          </Button>
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
          <AlertCircle className="mr-1 inline h-3 w-3" />
          <strong>에러:</strong> {error}
        </div>
      )}

      {result && <SingleResult data={result} />}
    </div>
  );
}

function SingleResult({ data }: { data: FactorBacktestResponse }) {
  const m = data.metrics;
  const spy = data.benchmark_metrics.SPY ?? {};
  return (
    <div className="flex flex-col gap-3">
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <CardTitle className="text-base">{data.strategy_name}</CardTitle>
              <CardDescription className="text-xs">
                유니버스 {data.universe_size}종목 · 리밸런싱 {data.rebalance_history.length}회
                {data.final_picks_date && ` · 최종 리밸런스 ${data.final_picks_date}`}
              </CardDescription>
            </div>
            <Badge variant="secondary" className="text-[10px]">
              {data.strategy_category === "price" ? "가격" : data.strategy_category === "fundamentals" ? "펀더멘털" : "복합"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
            <Metric label="누적 수익률" value={fmtPct(m.total_return_pct)} tone={tone(m.total_return_pct)} />
            <Metric label="CAGR" value={fmtPct(m.cagr_pct)} tone={tone(m.cagr_pct)} />
            <Metric label="Sharpe" value={m.sharpe?.toFixed(2) ?? "-"} tone={(m.sharpe ?? 0) > 1 ? "success" : "neutral"} />
            <Metric label="변동성" value={fmtPct(m.volatility_pct, false)} />
            <Metric label="최대 낙폭" value={fmtPct(m.max_drawdown_pct, false)} tone={(m.max_drawdown_pct ?? 0) > -20 ? "success" : "danger"} />
            <Metric label="승률" value={fmtPct(m.period_win_rate_pct, false)} />
          </div>

          {data.equity_curve.length > 1 && (
            <div>
              <div className="mb-1.5 text-xs font-semibold text-muted-foreground">누적 수익 곡선 (SPY 대비)</div>
              <FactorEquityChart data={data.equity_curve} />
              {spy.cagr_pct !== undefined && (
                <div className="mt-1 text-[11px] text-muted-foreground">
                  SPY 벤치마크 — CAGR {fmtPct(spy.cagr_pct)} · Sharpe {spy.sharpe?.toFixed(2) ?? "-"} · MDD {fmtPct(spy.max_drawdown_pct, false)}
                </div>
              )}
            </div>
          )}

          {data.equity_curve.length > 1 && <YearlyTable curve={data.equity_curve} />}

          {data.final_picks.length > 0 && (
            <div>
              <div className="mb-1.5 text-xs font-semibold text-muted-foreground">최종 편입 종목</div>
              <div className="flex flex-wrap gap-1.5">
                {data.final_picks.map((t) => (
                  <Badge key={t} variant="secondary" className="font-mono">{t}</Badge>
                ))}
              </div>
            </div>
          )}

          {data.rebalance_history.length > 0 && (
            <details>
              <summary className="cursor-pointer text-xs font-semibold text-muted-foreground hover:text-foreground">
                리밸런싱 이력 ({data.rebalance_history.length}회)
              </summary>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="border-b border-border/60 bg-muted/20 text-left text-muted-foreground">
                    <tr>
                      <th className="px-2 py-1.5">일자</th>
                      <th className="px-2 py-1.5 text-right">기간 수익률</th>
                      <th className="px-2 py-1.5 text-right">누적</th>
                      <th className="px-2 py-1.5">편입 종목</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.rebalance_history.map((r) => (
                      <tr key={r.date} className="border-b border-border/30">
                        <td className="px-2 py-1.5 font-mono">{r.date}</td>
                        <td className={cn(
                          "px-2 py-1.5 text-right tabular-nums",
                          r.period_return_pct >= 0 ? "text-success" : "text-destructive",
                        )}>
                          {r.period_return_pct >= 0 ? "+" : ""}{r.period_return_pct.toFixed(2)}%
                        </td>
                        <td className="px-2 py-1.5 text-right tabular-nums">{r.portfolio_equity.toFixed(3)}</td>
                        <td className="px-2 py-1.5 font-mono text-[10px]">{r.picks.join(", ")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}

          {data.warnings.length > 0 && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-2 text-[11px] text-amber-100/90">
              {data.warnings.map((w, i) => (
                <div key={i}>⚠️ {w}</div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ─────────────── Tab 2: Compare Strategies ───────────────

function CompareTab({ index }: { index: FactorIndex | null }) {
  const [selectedKeys, setSelectedKeys] = useState<string[]>(["rs_momentum", "rs_momentum_broad", "rs_3m", "momentum_12m"]);
  const [form, setForm] = useState<VariantForm>({ rebalance: 1, nStocks: 5, cap: "all" });
  const strategies = availableStrategies(index);
  const [results, setResults] = useState<Array<{ key: string; data?: FactorBacktestResponse; error?: string }>>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggle(key: string) {
    if (selectedKeys.includes(key)) {
      setSelectedKeys(selectedKeys.filter((k) => k !== key));
    } else if (selectedKeys.length < 5) {
      setSelectedKeys([...selectedKeys, key]);
    }
  }

  async function handleRun() {
    setIsRunning(true);
    setError(null);
    setResults([]);

    const promises = selectedKeys.map(async (key) => {
      try {
        const data = await loadFactorResult(key, form);
        return { key, data };
      } catch (e) {
        return { key, error: e instanceof Error ? e.message : String(e) };
      }
    });
    const settled = await Promise.all(promises);
    setResults(settled);
    setIsRunning(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">복수 전략 비교</CardTitle>
          <CardDescription className="text-xs">
            최대 5개 전략을 같은 조건으로 나란히 비교
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div>
            <Label className="mb-1.5 block text-xs text-muted-foreground">
              비교할 전략 (최대 5개, 현재 {selectedKeys.length}개)
            </Label>
            <div className="flex flex-wrap gap-1.5">
              {strategies.map((s) => {
                const on = selectedKeys.includes(s.key);
                return (
                  <button
                    key={s.key}
                    onClick={() => toggle(s.key)}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-xs transition-colors",
                      on
                        ? "border-primary/60 bg-primary/15 text-primary font-semibold"
                        : "border-border/40 text-muted-foreground hover:bg-muted/40",
                    )}
                  >
                    {s.name}
                  </button>
                );
              })}
            </div>
          </div>

          <VariantSelectors form={form} setForm={setForm} index={index} />
          <GridInfo index={index} />

          <Button onClick={handleRun} disabled={isRunning || selectedKeys.length === 0} className="gap-1.5">
            {isRunning ? <><Loader2 className="h-4 w-4 animate-spin" /> 불러오는 중...</> : <><Play className="h-4 w-4" /> 비교 보기</>}
          </Button>
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
          <AlertCircle className="mr-1 inline h-3 w-3" />
          <strong>에러:</strong> {error}
        </div>
      )}

      {results.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">비교 결과</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border/60 bg-muted/20 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">전략</th>
                  <th className="px-3 py-2 text-right">누적</th>
                  <th className="px-3 py-2 text-right">CAGR</th>
                  <th className="px-3 py-2 text-right">Sharpe</th>
                  <th className="px-3 py-2 text-right">MDD</th>
                  <th className="px-3 py-2 text-right">변동성</th>
                </tr>
              </thead>
              <tbody>
                {results.map((r) => {
                  const meta = STRATEGIES.find((s) => s.key === r.key);
                  if (r.error) {
                    return (
                      <tr key={r.key} className="border-b border-border/30">
                        <td className="px-3 py-2 font-semibold">{meta?.name ?? r.key}</td>
                        <td colSpan={5} className="px-3 py-2 text-xs text-destructive">에러: {r.error}</td>
                      </tr>
                    );
                  }
                  const m = r.data!.metrics;
                  return (
                    <tr key={r.key} className="border-b border-border/30">
                      <td className="px-3 py-2 font-semibold">{meta?.name ?? r.key}</td>
                      <td className={cn("px-3 py-2 text-right tabular-nums", (m.total_return_pct ?? 0) >= 0 ? "text-success" : "text-destructive")}>
                        {fmtPct(m.total_return_pct)}
                      </td>
                      <td className={cn("px-3 py-2 text-right tabular-nums", (m.cagr_pct ?? 0) >= 0 ? "text-success" : "text-destructive")}>
                        {fmtPct(m.cagr_pct)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{m.sharpe?.toFixed(2) ?? "-"}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-destructive">{fmtPct(m.max_drawdown_pct, false)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{fmtPct(m.volatility_pct, false)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      <GridRanking index={index} form={form} />
    </div>
  );
}

/** Every strategy's metrics for one grid cell — straight from _index.json, no fetch. */
function GridRanking({ index, form }: { index: FactorIndex | null; form: VariantForm }) {
  if (!index) return null;
  const vid = factorVariantId(form.cap, form.rebalance, form.nStocks);
  const rows = Object.entries(index.strategies)
    .map(([key, s]) => ({ key, name: s.name, category: s.category, v: s.variants[vid] }))
    .filter((r) => r.v && r.v.n_rebalances > 0)
    // Cells start on different dates (price × Large Cap reaches 2010,
    // fundamentals 2012/2023), so rank within each start date rather than
    // across them — a 2023-only CAGR is not comparable to a 16-year one.
    .sort((a, b) => {
      const sa = a.v.start_date ?? "", sb = b.v.start_date ?? "";
      if (sa !== sb) return sa < sb ? -1 : 1;
      return (b.v.metrics.cagr_pct ?? -Infinity) - (a.v.metrics.cagr_pct ?? -Infinity);
    });
  if (rows.length === 0) return null;
  const spy = rows[0].v.spy;
  const multiStart = new Set(rows.map((r) => r.v.start_date ?? "")).size > 1;
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">전체 전략 순위 (CAGR)</CardTitle>
        <CardDescription className="text-xs">
          같은 조건의 {rows.length}개 전략 · SPY(최장 구간 기준): CAGR {fmtPct(spy.cagr_pct)} · MDD {fmtPct(spy.max_drawdown_pct, false)}
          {multiStart && " · 시작 연도가 다른 전략끼리는 CAGR을 직접 비교할 수 없어 시작 연도별로 묶어 정렬"}
        </CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-border/60 bg-muted/20 text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2">#</th>
              <th className="px-3 py-2">전략</th>
              <th className="px-3 py-2">시작</th>
              <th className="px-3 py-2 text-right">CAGR</th>
              <th className="px-3 py-2 text-right">Sharpe</th>
              <th className="px-3 py-2 text-right">MDD</th>
              <th className="hidden px-3 py-2 text-right sm:table-cell">변동성</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.key} className={cn("border-b border-border/30", i > 0 && rows[i - 1].v.start_date !== r.v.start_date && "border-t-2 border-t-border")}>
                <td className="px-3 py-2 text-muted-foreground tabular-nums">{i + 1}</td>
                <td className="px-3 py-2">
                  <span className="font-semibold">{r.name}</span>
                  <Badge className={cn("ml-2 text-[10px]", CATEGORY_COLOR[(r.category as StrategyMeta["category"]) ?? "price"])}>
                    {r.category === "price" ? "가격" : r.category === "fundamentals" ? "펀더멘털" : "복합"}
                  </Badge>
                </td>
                <td className="px-3 py-2 tabular-nums text-muted-foreground">{r.v.start_date?.slice(0, 4) ?? "-"}~</td>
                <td className={cn("px-3 py-2 text-right tabular-nums", (r.v.metrics.cagr_pct ?? 0) >= 0 ? "text-success" : "text-destructive")}>
                  {fmtPct(r.v.metrics.cagr_pct)}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{r.v.metrics.sharpe?.toFixed(2) ?? "-"}</td>
                <td className="px-3 py-2 text-right tabular-nums text-destructive">{fmtPct(r.v.metrics.max_drawdown_pct, false)}</td>
                <td className="hidden px-3 py-2 text-right tabular-nums sm:table-cell">{fmtPct(r.v.metrics.volatility_pct, false)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

// ─────────────── Tab 3: Strategy Guide ───────────────

function GuideTab() {
  const price = STRATEGIES.filter((s) => s.category === "price");
  const fund = STRATEGIES.filter((s) => s.category === "fundamentals");

  return (
    <div className="flex flex-col gap-6">
      <StrategyGroup title="🟢 가격 기반 전략 (Price-based)" strategies={price} />
      <StrategyGroup title="🔵 펀더멘털 전략 (Fundamentals)" strategies={fund} />

      <div className="rounded-lg border border-border/40 bg-muted/20 p-4 text-xs text-muted-foreground">
        <div className="mb-1 font-semibold text-foreground">📌 전략 선택 팁</div>
        <ul className="space-y-1">
          <li>• <strong className="text-foreground">가격 기반</strong>: yfinance 일봉만 필요 → 장기 백테스트 (15년+) 가능</li>
          <li>• <strong className="text-foreground">펀더멘털</strong>: PIT 재무 필요 → SEC EDGAR + 캐시 필요, 4년 권장</li>
          <li>• <strong className="text-foreground">모멘텀 vs 로우볼</strong>: 상승장 = 모멘텀, 하락장 = 로우볼 유리</li>
          <li>• <strong className="text-foreground">가치 vs 성장</strong>: 금리 사이클과 반대. 저금리 = 성장, 고금리 = 가치</li>
        </ul>
      </div>
    </div>
  );
}

function StrategyGroup({ title, strategies }: { title: string; strategies: StrategyMeta[] }) {
  return (
    <section>
      <h3 className="mb-3 text-base font-semibold">{title}</h3>
      <div className="grid gap-2 sm:grid-cols-2">
        {strategies.map((s) => (
          <Card key={s.key}>
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between gap-2">
                <CardTitle className="text-sm">{s.name}</CardTitle>
                <Badge variant="secondary" className={cn("text-[10px]", CATEGORY_COLOR[s.category])}>
                  {CATEGORY_LABEL[s.category]}
                </Badge>
              </div>
              <CardDescription className="text-xs">{s.short}</CardDescription>
            </CardHeader>
            {s.long && (
              <CardContent className="pt-0 text-xs text-muted-foreground">{s.long}</CardContent>
            )}
          </Card>
        ))}
      </div>
    </section>
  );
}

// ─────────────── Utility ───────────────

// ── Year-by-year view ─────────────────────────────────────────
// A 16-year CAGR hides which regimes made it. Per calendar year: strategy
// return, SPY return, excess, and the worst drawdown inside that year; plus
// the longest peak-to-recovery stretch over the whole curve.

type YearRow = { year: string; port: number; spy?: number; excess?: number; mdd: number };

function yearlyStats(curve: EquityPoint[]): { rows: YearRow[]; longestDD: { days: number; from: string; to: string } | null } {
  const byYear = new Map<string, EquityPoint[]>();
  for (const pt of curve) {
    const y = pt.date.slice(0, 4);
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y)!.push(pt);
  }
  const rows: YearRow[] = [];
  let prevPort: number | null = null;
  let prevSpy: number | null | undefined = null;
  for (const [year, pts] of byYear) {
    const first = prevPort ?? pts[0].portfolio;
    const last = pts[pts.length - 1].portfolio;
    const port = (last / first - 1) * 100;
    const spyFirst = prevSpy ?? pts[0].spy;
    const spyLast = pts[pts.length - 1].spy;
    const spy = spyFirst && spyLast ? (spyLast / spyFirst - 1) * 100 : undefined;
    let peak = first;
    let mdd = 0;
    for (const pt of pts) {
      if (pt.portfolio > peak) peak = pt.portfolio;
      const dd = (pt.portfolio / peak - 1) * 100;
      if (dd < mdd) mdd = dd;
    }
    rows.push({ year, port, spy, excess: spy !== undefined ? port - spy : undefined, mdd });
    prevPort = last;
    prevSpy = spyLast;
  }
  // Longest underwater stretch (peak → new high)
  let longestDD: { days: number; from: string; to: string } | null = null;
  let peakVal = -Infinity;
  let peakDate = curve[0].date;
  const dayMs = 86_400_000;
  for (const pt of curve) {
    if (pt.portfolio >= peakVal) {
      const days = Math.round((Date.parse(pt.date) - Date.parse(peakDate)) / dayMs);
      if (!longestDD || days > longestDD.days) longestDD = { days, from: peakDate, to: pt.date };
      peakVal = pt.portfolio;
      peakDate = pt.date;
    }
  }
  // Still underwater at the end counts too
  const lastPt = curve[curve.length - 1];
  const tail = Math.round((Date.parse(lastPt.date) - Date.parse(peakDate)) / dayMs);
  if (lastPt.portfolio < peakVal && (!longestDD || tail > longestDD.days)) {
    longestDD = { days: tail, from: peakDate, to: `${lastPt.date} (미회복)` };
  }
  return { rows, longestDD };
}

function YearlyTable({ curve }: { curve: EquityPoint[] }) {
  const { rows, longestDD } = yearlyStats(curve);
  if (rows.length < 2) return null;
  return (
    <div>
      <div className="mb-1.5 text-xs font-semibold text-muted-foreground">연도별 수익률</div>
      <div className="overflow-x-auto rounded-lg border border-border/40">
        <table className="w-full text-xs">
          <thead className="border-b border-border/60 bg-muted/20 text-left text-muted-foreground">
            <tr>
              <th className="px-2 py-1.5">연도</th>
              <th className="px-2 py-1.5 text-right">전략</th>
              <th className="px-2 py-1.5 text-right">SPY</th>
              <th className="px-2 py-1.5 text-right">초과</th>
              <th className="px-2 py-1.5 text-right">연중 MDD</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.year} className="border-b border-border/30">
                <td className="px-2 py-1.5 tabular-nums">{r.year}</td>
                <td className={cn("px-2 py-1.5 text-right tabular-nums", r.port >= 0 ? "text-success" : "text-destructive")}>{fmtPct(r.port)}</td>
                <td className="px-2 py-1.5 text-right tabular-nums text-muted-foreground">{fmtPct(r.spy)}</td>
                <td className={cn("px-2 py-1.5 text-right tabular-nums font-semibold", (r.excess ?? 0) >= 0 ? "text-success" : "text-destructive")}>{fmtPct(r.excess)}</td>
                <td className="px-2 py-1.5 text-right tabular-nums text-destructive">{fmtPct(r.mdd, false)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-1 text-[11px] text-muted-foreground">
        SPY 초과 연도 {rows.filter((r) => (r.excess ?? 0) > 0).length}/{rows.filter((r) => r.excess !== undefined).length}
        {longestDD && ` · 최장 낙폭 회복 ${longestDD.days}일 (${longestDD.from} → ${longestDD.to})`}
      </div>
    </div>
  );
}

function fmtPct(v: number | undefined, withSign = true): string {
  if (v === undefined || v === null || Number.isNaN(v)) return "-";
  const sign = withSign && v >= 0 ? "+" : "";
  return `${sign}${v.toFixed(2)}%`;
}

function tone(v: number | undefined): "success" | "danger" | "neutral" {
  if (v === undefined || v === null) return "neutral";
  return v >= 0 ? "success" : "danger";
}

function Metric({
  label,
  value,
  tone,
}: { label: string; value: string; tone?: "success" | "danger" | "neutral" }) {
  const color = tone === "success" ? "text-success" : tone === "danger" ? "text-destructive" : "text-foreground";
  return (
    <div className="rounded-lg border border-border/40 bg-card/40 px-3 py-2">
      <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className={cn("mt-0.5 text-lg font-bold tabular-nums", color)}>{value}</div>
    </div>
  );
}
