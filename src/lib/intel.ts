/**
 * Market-intelligence data from the market-intel-data repo (GitHub raw).
 *
 * The always-on MacBook runs `python -m mi.pipeline` daily (launchd, 07:40 KST)
 * and commits `data/*.json`. Schemas mirror that repo's README.
 *
 * Override the base with MARKET_INTEL_BASE (e.g. a branch or a local server).
 * Every loader returns `null` on failure so the page can render a
 * "data not ready" state instead of erroring.
 */

const DEFAULT_BASE = "https://raw.githubusercontent.com/danggyugit/market-intel-data/main/data";
const BASE = (process.env.MARKET_INTEL_BASE ?? DEFAULT_BASE).replace(/\/$/, "");

/** `[date, value]` pairs — compact chart history. */
export type Points = Array<[string, number]>;

async function load<T>(file: string): Promise<T | null> {
  try {
    // No Next.js data cache: with a 10-min revalidate the first visit after a
    // quiet stretch got the previous day's file (stale-while-revalidate).
    // GitHub raw already caches for 5 minutes.
    const res = await fetch(`${BASE}/${file}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

// ── macro.json ────────────────────────────────────────────────
export type MacroCard = {
  slug: string;
  fred_id?: string;
  label: string;
  unit?: string;
  freq?: string;
  higher_is?: "good" | "bad" | "neutral";
  date?: string;
  value?: number;
  prev?: number | null;
  change?: number | null;
  change_1y?: number | null;
  pct_10y?: number | null;
  stale: boolean;
  error?: string;
  history?: Points;
};
export type IntelMacro = {
  updated_at: string;
  categories: Array<{ id: string; label: string; cards: MacroCard[] }>;
};

// ── liquidity.json / overheat.json ────────────────────────────
export type ScoreComponent = {
  key: string;
  label: string;
  group?: string;
  unit: string;
  weight: number;
  desc: string;
  value: number | null;
  score: number | null;
  signal: string;
};
export type IntelLiquidity = {
  updated_at: string;
  asof: string;
  score: number;
  regime: string;
  regime_label: string;
  change_4w: number | null;
  change_13w: number | null;
  summary: string;
  components: ScoreComponent[];
  net_liquidity: {
    unit: string;
    latest: number;
    date: string;
    change_4w: number | null;
    change_13w: number | null;
    history: Points;
    spx_overlay: Points | null;
  };
  score_history: Points;
  method: string;
};
export type IntelBreadth = {
  date: string;
  members: number;
  above200: number;
  above50: number;
  net_highs: number;
  history: { above200: Points; above50: Points; net_highs: Points };
  note: string;
  by_sector?: Array<{ sector: string; above200: number; members: number }>;
};
export type IntelOverheat = {
  updated_at: string;
  asof: string;
  score: number;
  level: string;
  level_label: string;
  change_4w: number | null;
  change_13w: number | null;
  summary: string;
  components: ScoreComponent[];
  score_history: Points;
  method: string;
  /** S&P 1500 (feeds the score). */
  breadth?: IntelBreadth;
  /** Liquidity-filtered whole US market (display only). */
  breadth_all?: IntelBreadth;
};

// ── markets.json ──────────────────────────────────────────────
export type PeriodKey = "1d" | "1w" | "1m" | "3m" | "ytd" | "1y";
export type MarketCard = {
  slug: string;
  symbol: string;
  label: string;
  unit?: string;
  date?: string;
  value?: number;
  returns?: Partial<Record<PeriodKey, number | null>>;
  high_52w?: number;
  low_52w?: number;
  history?: Points;
  error?: string;
};
export type IntelMarkets = {
  updated_at: string;
  stale: boolean;
  groups: Array<{ id: string; label: string; cards: MarketCard[] }>;
};

// ── _manifest.json ────────────────────────────────────────────
export type IntelManifest = {
  started_at: string;
  finished_at: string;
  jobs: Record<string, { ok: boolean; bytes?: number | Record<string, number>; error?: string }>;
};

export const getIntelMacro = () => load<IntelMacro>("macro.json");
export const getIntelLiquidity = () => load<IntelLiquidity>("liquidity.json");
export const getIntelOverheat = () => load<IntelOverheat>("overheat.json");
export const getIntelMarkets = () => load<IntelMarkets>("markets.json");
export const getIntelManifest = () => load<IntelManifest>("_manifest.json");

// ── ontology/*.json + universe.json ───────────────────────────
export type OntoWindow = { start: string; end: string; weeks: number; recent_weeks: number };
export type OntoFactor = {
  key: string;
  label: string;
  group: string;
  unit: "%" | "bp" | "pt";
  desc: string;
  /** A "typical big week" — default slider step and label scale. */
  shock: number;
};
/**
 * verified    statistics + known economic channel agree
 * style       the target *is* that style (value/growth, momentum, size)
 * statistical significant and stable, but no known cause (may be coincidence)
 * contrary    significant, opposite to the expected channel
 * theory      expected channel, not visible in recent data
 */
export type OntoStatus = "verified" | "style" | "statistical" | "contrary" | "theory";
export type OntoNode = {
  id: string;
  type: "Factor" | "Sector" | "Industry" | "Index";
  label: string;
  group?: string;
  desc?: string;
  unit?: string;
  etf?: string;
  sector?: string;
  members?: number;
};
export type OntoEdge = {
  s: string;
  t: string;
  type: "PART_OF" | "SENSITIVE_TO" | "LINKED";
  status?: OntoStatus;
  beta?: number;
  tstat?: number;
  total?: number;
  recent?: number;
  change?: "flipped" | "stronger" | "weaker";
  why?: string;
  pcorr?: number;
  corr?: number;
};
export type IntelOntologyGraph = {
  updated_at: string;
  window: OntoWindow;
  groups: Record<string, string>;
  factors: OntoFactor[];
  t_significant: number;
  node_count: number;
  edge_count: number;
  nodes: OntoNode[];
  edges: OntoEdge[];
  method: string;
};
export type ExposureRow = { beta: number[]; t: number[]; total: number[]; r2: number; recent?: number[] };
export type IntelExposures = {
  updated_at: string;
  window: OntoWindow;
  factors: string[];
  sectors: Array<ExposureRow & { sector: string; etf: string }>;
  industries: Array<ExposureRow & { industry: string; sector: string; members: number }>;
};
export type OntoEpisode = {
  date: string;
  name: string | null;
  label: string;
  in_window: boolean;
  factors: Array<number | null>;
  sectors: Array<number | null>;
  industries: Array<number | null>;
};
export type IntelOntoFactors = {
  updated_at: string;
  window: OntoWindow;
  groups: Record<string, string>;
  factors: OntoFactor[];
  latest: Array<{ key: string; week: number | null; four_weeks: number | null; z: number | null }>;
  regimes: Record<string, { label: string; weeks: number; cov: number[][] }>;
  sector_order: string[];
  industry_order: string[];
  episodes: OntoEpisode[];
};
export type IntelOntoStocks = {
  updated_at: string;
  factors: string[];
  t_significant: number;
  stocks: Array<{ ticker: string; b?: number[]; t?: number[]; r2?: number; peers?: Array<[string, number]> }>;
};
export type UniverseMember = {
  ticker: string;
  name: string;
  tier: "core" | "extended";
  index: string | null;
  sector: string;
  industry: string | null;
  sector_source: "GICS" | "SIC";
  exchange: string | null;
  is_adr: boolean;
  price: number | null;
  dollar_volume_m: number | null;
};
export type IntelUniverse = {
  updated_at: string;
  count: number;
  core: number;
  extended: number;
  filter: string;
  members: UniverseMember[];
};

/* ── Regime / historical analogs (data/regime.json) ── */
export type RegimeStat = { mean: number; median: number; hit: number; n: number; min: number; max: number };
export type RegimeFeature = {
  key: string;
  label: string;
  group: string;
  unit: string;
  desc: string;
  digits: number;
  value: number | null;
  pct: number | null;
  z: number | null;
  ago26: number | null;
};
export type RegimeEpisode = {
  date: string;
  label: string | null;
  distance: number;
  closeness_pct: number;
  quadrant: string | null;
  groups: Record<string, number | null>;
  similar: string[];
  different: string[];
  values: Record<string, number | null>;
  spx_after: Record<string, number | null>;
  spx_mdd: number | null;
};
export type RegimeAsset = {
  key: string;
  label: string;
  group: string;
  excess: boolean;
  stats: Record<string, RegimeStat | null>;
  episodes: Record<string, Array<number | null>>;
};
export type RegimeIndustry = { name: string; sector: string; members: number; stats: Record<string, RegimeStat | null> };
export type RegimePick = {
  ticker: string;
  name: string | null;
  sector: string | null;
  industry: string | null;
  index: string | null;
  score: number;
  rank: number;
  mean: number | null;
  hit: number | null;
  n: number;
  ind: number | null;
  now_6m: number | null;
  ext: number | null;
  dv: number | null;
  episodes: Array<number | null>;
};
export type RegimeTestStat = { mean: number; hit: number; n: number } | null;
export type RegimeVariant = {
  horizon_weeks: number;
  episodes: number;
  sector_ic: RegimeTestStat;
  sector_spread: RegimeTestStat;
  picks: RegimeTestStat;
  avoid: RegimeTestStat;
  spx_pred_corr: number;
};
export type RegimeFeatureSet = {
  label: string;
  tests: number;
  sector_ic: RegimeTestStat;
  sector_spread: RegimeTestStat;
  picks: RegimeTestStat;
  avoid: RegimeTestStat;
  spx_pred_corr: number;
  spx_direction_hit: number;
};
export type RegimeRecentRow = { key: string; label: string; group: string; "13": number | null; "26": number | null };
export type RegimeRecentIndustry = { name: string; sector: string | null; members: number | null; "13": number | null; "26": number | null };
/** What actually happened in the last 3/6 months (not a forecast). */
export type RegimeRecent = {
  horizons: number[];
  assets: RegimeRecentRow[];
  industries_top?: RegimeRecentIndustry[];
  industries_bottom?: RegimeRecentIndustry[];
  semis?: { peak_date: string; from_peak: number | null; ret_13: number | null; ret_26: number | null; ret_52: number | null };
};
export type RegimeValidation = RegimeVariant & {
  step_weeks: number;
  start: string;
  end: string;
  tests: number;
  sector_ic_momentum: RegimeTestStat;
  spx_direction_hit: number;
  spx_up_share: number;
  /** [date, sector IC, top3−bottom3 spread, picks excess, avoid excess] */
  series: Array<[string, number | null, number | null, number | null, number | null]>;
  variants: RegimeVariant[];
  /** Same test with and without the market-leadership features. */
  feature_sets?: RegimeFeatureSet[];
};
export type IntelRegime = {
  updated_at: string;
  asof: string;
  groups: Array<{ key: string; label: string }>;
  features: RegimeFeature[];
  quadrant: { key: string; label: string; desc: string; growth: number | null; inflation: number | null } | null;
  quadrant_history: Array<[string, string | null]>;
  horizons: number[];
  main_horizon: number;
  episodes: RegimeEpisode[];
  timeline: Points;
  asset_groups: Record<string, string>;
  assets: RegimeAsset[];
  industries: RegimeIndustry[];
  picks: RegimePick[];
  avoid: RegimePick[];
  validation: RegimeValidation | Record<string, never>;
  recent?: RegimeRecent;
  method: string;
};

export const getRegime = () => load<IntelRegime>("regime.json");

/* ── Politics & news (data/news.json) ── */
export type NewsIndex = {
  label: string;
  desc: string;
  date: string;
  value: number;
  pct: number;
  avg: number;
  ago30: number | null;
  history: Points;
};
export type NewsHeadline = { title: string; url: string; source: string | null; published: string | null };
export type NewsAttention = {
  share7: number;
  z: number | null;
  pct: number;
  chg30: number | null;
  history: Points;
  stale: boolean;
  tone7?: number;
  tone_prev?: number;
};
export type NewsTheme = {
  key: string;
  label: string;
  desc: string;
  attention: NewsAttention | null;
  headline_count: number;
  stale: boolean;
  headlines: NewsHeadline[];
};
export type NewsImpact = {
  factor_moves: Record<string, number>;
  sectors: Array<{ name: string; etf: string | null; move: number }>;
  industries_up: Array<{ name: string; sector: string; move: number }>;
  industries_down: Array<{ name: string; sector: string; move: number }>;
};
export type NewsEvent = {
  title: string;
  theme: string;
  summary: string;
  market_path: string;
  horizon: "days" | "weeks" | "months" | null;
  confidence: "high" | "medium" | "low" | null;
  shocks: Record<string, number>;
  tickers: string[];
  sources: NewsHeadline[];
  impact: NewsImpact | null;
};
export type NewsReading = {
  briefing: string;
  risk_tone: "risk_on" | "neutral" | "risk_off" | null;
  events: NewsEvent[];
  watch: string[];
  net_shocks: Record<string, number>;
  net_impact: NewsImpact | null;
  generated_at?: string;
  model?: string | null;
  stale: boolean;
};
export type IntelNews = {
  updated_at: string;
  asof: string;
  uncertainty: Record<string, NewsIndex | null>;
  themes: NewsTheme[];
  reading: NewsReading | null;
  llm_error: string | null;
  factors: Array<{ key: string; label: string; unit: string; shock: number }>;
  method: string;
};

export const getNews = () => load<IntelNews>("news.json");

export const getOntologyGraph = () => load<IntelOntologyGraph>("ontology/graph.json");
export const getOntologyExposures = () => load<IntelExposures>("ontology/exposures.json");
export const getOntologyFactors = () => load<IntelOntoFactors>("ontology/factors.json");
export const getOntologyStocks = () => load<IntelOntoStocks>("ontology/stocks.json");
export const getIntelUniverse = () => load<IntelUniverse>("universe.json");

/** Find a card by slug across all groups/categories. */
export function findCard<T extends { slug: string }>(
  groups: Array<{ cards: T[] }> | undefined,
  slug: string,
): T | undefined {
  for (const g of groups ?? []) {
    const c = g.cards.find((x) => x.slug === slug);
    if (c) return c;
  }
  return undefined;
}

// ── 종합 판단 (synthesis.json) ─────────────────────────────────
export type SynthSignalKey = "recent" | "factors" | "news" | "analog";

export interface SynthSector {
  sector: string;
  etf: string;
  signals: Record<SynthSignalKey, number | null>;
  dirs: Record<SynthSignalKey, -1 | 0 | 1 | null>;
  recent_26w: number | null;
  analog_hit: number | null;
  agree: "up" | "down" | "mixed" | null;
}

export interface SynthEvalCell {
  ic: number;
  hit: number;
  n: number;
}

export interface IntelSynthesis {
  updated_at: string;
  asof: string;
  headline: string[];
  context: {
    liquidity: { score: number; label: string; change_4w: number | null } | null;
    overheat: { score: number; label: string; change_4w: number | null } | null;
    uncertainty: { value: number; pct: number } | null;
    quadrant: { label: string } | null;
    risk_tone: "risk_on" | "neutral" | "risk_off" | null;
    news_stale: boolean | null;
    news_generated_at: string | null;
    analog_episodes: Array<{ date: string; label: string | null }>;
  };
  signal_info: Record<SynthSignalKey, { label: string; desc: string; kind: string }>;
  deadband: Record<SynthSignalKey, number>;
  sectors: SynthSector[];
  evaluation: {
    dates: number;
    first?: string | null;
    min_dates?: number;
    ready: boolean;
    signals?: Record<SynthSignalKey, Record<string, SynthEvalCell | null>>;
  };
  backtest?: SynthBacktest | null;
  method: string;
}

export interface SynthBacktestCell {
  ic: number;
  t: number | null;
  hit: number;
  spread: number;
  spread_ann: number;
  n: number;
  n_indep: number;
  first: string;
  last: string;
}

export interface SynthBacktest {
  labels: Record<string, string>;
  horizons: number[];
  periods: string[];
  top: number;
  signals: Record<string, Record<string, { all: SynthBacktestCell | null; periods: Record<string, SynthBacktestCell | null> }>>;
}

export const getSynthesis = () => load<IntelSynthesis>("synthesis.json");
