"use client";

import { useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import type { IntelNews, NewsEvent, NewsImpact, NewsIndex, NewsTheme, Points } from "@/lib/intel";
import { cn } from "@/lib/utils";
import { SECTOR_KO } from "../intel/format";
import { fmtSigned } from "../ontology/labels";
import { fmtKst } from "../intel/format";

const TONE: Record<string, { label: string; cls: string }> = {
  risk_on: { label: "위험 선호", cls: "bg-emerald-500/15 text-emerald-400" },
  neutral: { label: "중립", cls: "bg-muted text-foreground" },
  risk_off: { label: "위험 회피", cls: "bg-red-500/15 text-red-400" },
};
const CONF: Record<string, string> = { high: "확신 높음", medium: "확신 중간", low: "확신 낮음" };
const HORIZON: Record<string, string> = { days: "며칠", weeks: "몇 주", months: "몇 달" };

function signCls(v: number) {
  return v > 0 ? "text-emerald-400" : v < 0 ? "text-red-400" : "text-muted-foreground";
}

function Spark({ points, w = 160, h = 34, color = "currentColor" }: { points: Points; w?: number; h?: number; color?: string }) {
  if (points.length < 2) return null;
  const vs = points.map((p) => p[1]);
  const lo = Math.min(...vs);
  const hi = Math.max(...vs);
  const d = points
    .map((p, i) => `${i ? "L" : "M"}${((i / (points.length - 1)) * w).toFixed(1)},${(h - 2 - ((p[1] - lo) / (hi - lo || 1)) * (h - 4)).toFixed(1)}`)
    .join("");
  return (
    <svg width={w} height={h} className="overflow-visible">
      <path d={d} fill="none" stroke={color} strokeWidth="1.3" />
    </svg>
  );
}

function ago(iso: string | null | undefined) {
  if (!iso) return "";
  const h = Math.round((Date.now() - Date.parse(iso)) / 36e5);
  if (Number.isNaN(h)) return "";
  return h < 1 ? "방금" : h < 48 ? `${h}시간 전` : `${Math.round(h / 24)}일 전`;
}

export function PoliticsView({ data }: { data: IntelNews }) {
  const r = data.reading;
  const fmap = useMemo(() => new Map(data.factors.map((f) => [f.key, f])), [data.factors]);
  const tmap = useMemo(() => new Map(data.themes.map((t) => [t.key, t])), [data.themes]);
  const [openTheme, setOpenTheme] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-6">
      {/* ═══ Today's reading ═══ */}
      <Card className="border-primary/40">
        <CardContent className="flex flex-col gap-3 pt-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold">오늘의 해석</h2>
            {r?.risk_tone && <span className={cn("rounded-md px-2 py-0.5 text-xs font-semibold", TONE[r.risk_tone].cls)}>{TONE[r.risk_tone].label}</span>}
            {r?.generated_at && (
              <span className="text-xs text-muted-foreground">
                {fmtKst(r.generated_at)} · Claude{r.model ? ` (${r.model})` : ""}
              </span>
            )}
            {r?.stale && <span className="rounded bg-amber-400/15 px-1.5 py-0.5 text-xs text-amber-400">이전 해석 (오늘 갱신 실패)</span>}
          </div>
          {r ? (
            <>
              <p className="leading-relaxed">{r.briefing}</p>
              {r.watch.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-muted-foreground">앞으로 볼 것</span>
                  {r.watch.map((w) => (
                    <span key={w} className="rounded border px-1.5 py-0.5">
                      {w}
                    </span>
                  ))}
                </div>
              )}
              <p className="text-[11px] text-muted-foreground">
                AI가 최근 이틀 헤드라인만 읽고 쓴 해석입니다. 기사 본문 확인이나 사실 검증을 거치지 않았으니 출처 링크로 확인하세요.
              </p>
            </>
          ) : (
            <p className="text-muted-foreground">
              아직 AI 해석이 없습니다. 맥북에서 Claude 헤드리스 설정(scripts/setup_claude.sh)을 마치면 다음 수집부터 표시됩니다.
            </p>
          )}
        </CardContent>
      </Card>

      {/* ═══ Uncertainty gauges ═══ */}
      <Section title="불확실성 지수" subtitle="신문 기사로 측정한 장기 지표 · 백분위는 2005년 이후 분포 기준">
        <div className="grid gap-3 md:grid-cols-2">
          {Object.entries(data.uncertainty).map(([k, u]) => (u ? <IndexCard key={k} u={u} /> : null))}
        </div>
      </Section>

      {/* ═══ Net impact ═══ */}
      {r?.net_impact && (
        <Section title="오늘 뉴스의 종합 방향" subtitle="아래 사건들의 요인 충격을 확신도로 가중해 합친 뒤 온톨로지로 계산 · 모두 일주일 안에 반영된다고 가정한 추정">
          <Card>
            <CardContent className="grid gap-4 pt-4 lg:grid-cols-[1fr_2fr]">
              <FactorChips moves={r.net_impact.factor_moves} shocks={r.net_shocks} fmap={fmap} />
              <div className="flex flex-col gap-1">
                <div className="text-xs text-muted-foreground">
                  S&P 500 추정 <b className={signCls(r.net_impact.factor_moves.market ?? 0)}>{fmtSigned(r.net_impact.factor_moves.market ?? 0)}%</b> · 섹터는 S&P 500 대비
                </div>
                <SectorBars impact={r.net_impact} relative />
              </div>
            </CardContent>
          </Card>
        </Section>
      )}

      {/* ═══ Events ═══ */}
      {r && r.events.length > 0 && (
        <Section title="시장에 닿을 만한 사건" subtitle="AI가 고른 사건 · 요인 충격은 AI 추정, 섹터·산업 효과는 그 충격을 온톨로지로 계산한 값">
          <div className="grid gap-3 lg:grid-cols-2">
            {r.events.map((e, i) => (
              <EventCard key={i} e={e} theme={tmap.get(e.theme)} fmap={fmap} />
            ))}
          </div>
        </Section>
      )}

      {/* ═══ Themes ═══ */}
      <Section title="테마별 보도량과 헤드라인" subtitle="보도량 = 미국 영문 온라인 기사 중 이 테마 비중의 7일 평균 (GDELT) · 지난 1년 평소 대비 · 누르면 최근 헤드라인">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {data.themes.map((t) => (
            <ThemeCard key={t.key} t={t} open={openTheme === t.key} onToggle={() => setOpenTheme(openTheme === t.key ? null : t.key)} />
          ))}
        </div>
        {openTheme && <Headlines t={tmap.get(openTheme)!} />}
      </Section>

      {data.llm_error && !r?.generated_at && <p className="text-xs text-amber-400">AI 해석 단계: {data.llm_error}</p>}
      <p className="text-xs text-muted-foreground">{data.method}</p>
    </div>
  );
}

function IndexCard({ u }: { u: NewsIndex }) {
  const hot = u.pct >= 90;
  return (
    <Card>
      <CardContent className="flex items-center justify-between gap-3 pt-4">
        <div className="flex flex-col gap-0.5">
          <div className="text-sm font-semibold">{u.label}</div>
          <div className="text-2xl font-bold tabular-nums">
            {u.value.toFixed(0)} <span className={cn("text-sm font-normal", hot ? "text-amber-400" : "text-muted-foreground")}>상위 {100 - u.pct}%</span>
          </div>
          <div className="text-xs text-muted-foreground">
            2005년 이후 평균 {u.avg.toFixed(0)} · 30일 전 {u.ago30?.toFixed(0) ?? "–"} · {u.date}
          </div>
          <div className="text-[11px] text-muted-foreground">{u.desc}</div>
        </div>
        <div className="flex flex-col items-end text-[10px] text-muted-foreground">
          <Spark points={u.history} color={hot ? "rgb(251,191,36)" : "currentColor"} />
          최근 1년
        </div>
      </CardContent>
    </Card>
  );
}

function FactorChips({
  moves,
  shocks,
  fmap,
}: {
  moves: Record<string, number>;
  shocks: Record<string, number>;
  fmap: Map<string, { label: string; unit: string }>;
}) {
  const direct = Object.keys(shocks);
  const knock = Object.entries(moves)
    .filter(([k, v]) => !direct.includes(k) && Math.abs(v) >= 0.3 && fmap.has(k))
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
    .slice(0, 5);
  const chip = (k: string, v: number, dim?: boolean) => {
    const f = fmap.get(k);
    if (!f) return null;
    return (
      <span key={k} className={cn("rounded border px-1.5 py-0.5 text-xs", dim && "border-dashed text-muted-foreground")}>
        {f.label} <b className={signCls(v)}>{`${fmtSigned(v, f.unit === "%" ? 1 : 0)}${f.unit}`}</b>
      </span>
    );
  };
  return (
    <div className="flex flex-col gap-1.5 text-xs">
      <div className="text-muted-foreground">직접 충격</div>
      <div className="flex flex-wrap gap-1">{direct.map((k) => chip(k, moves[k] ?? 0))}</div>
      {knock.length > 0 && (
        <>
          <div className="text-muted-foreground">따라 움직일 요인 (과거 연동 기준)</div>
          <div className="flex flex-wrap gap-1">{knock.map(([k, v]) => chip(k, v, true))}</div>
        </>
      )}
    </div>
  );
}

function SectorBars({ impact, compact, relative }: { impact: NewsImpact; compact?: boolean; relative?: boolean }) {
  // relative: sector move minus the S&P 500 move (what wins / loses vs the market).
  const base = relative ? (impact.factor_moves.market ?? 0) : 0;
  const all = impact.sectors.map((s) => ({ ...s, move: s.move - base })).sort((a, b) => b.move - a.move);
  const rows = compact ? [...all.slice(0, 3), ...all.slice(-3)] : all;
  const m = Math.max(1, ...all.map((s) => Math.abs(s.move)));
  return (
    <div className="flex flex-col gap-0.5 text-xs">
      {rows.map((s) => (
        <div key={s.name} className="grid grid-cols-[5.5rem_1fr_3rem] items-center gap-2">
          <span className="truncate">{SECTOR_KO[s.name] ?? s.name}</span>
          <div className="relative h-2.5">
            <div className="absolute left-1/2 top-0 h-full w-px bg-border" />
            <div
              className={cn("absolute top-0 h-full rounded-sm", s.move >= 0 ? "bg-emerald-500/70" : "bg-red-500/70")}
              style={s.move >= 0 ? { left: "50%", width: `${(s.move / m) * 50}%` } : { right: "50%", width: `${(-s.move / m) * 50}%` }}
            />
          </div>
          <span className={cn("text-right tabular-nums", signCls(s.move))}>
            {fmtSigned(s.move)}
            {relative ? "%p" : "%"}
          </span>
        </div>
      ))}
    </div>
  );
}

function EventCard({ e, theme, fmap }: { e: NewsEvent; theme?: NewsTheme; fmap: Map<string, { label: string; unit: string }> }) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-2 pt-4 text-sm">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {theme && <span className="rounded bg-primary/10 px-1.5 py-0.5 text-primary">{theme.label}</span>}
          {e.confidence && <span className="rounded border px-1.5 py-0.5">{CONF[e.confidence]}</span>}
          {e.horizon && <span className="rounded border px-1.5 py-0.5">영향 기간: {HORIZON[e.horizon]}</span>}
        </div>
        <div className="font-semibold">{e.title}</div>
        <p className="text-muted-foreground">{e.summary}</p>
        <p>
          <span className="text-xs text-muted-foreground">시장 경로 · </span>
          {e.market_path}
        </p>
        {e.impact && (
          <div className="grid gap-3 rounded-md border p-2 sm:grid-cols-[1fr_1.4fr]">
            <FactorChips moves={e.impact.factor_moves} shocks={e.shocks} fmap={fmap} />
            <div className="flex flex-col gap-1.5">
              <SectorBars impact={e.impact} compact />
              <div className="text-[11px] text-muted-foreground">
                산업 ▲ {e.impact.industries_up.slice(0, 3).map((x) => x.name).join(", ")}
                <br />
                산업 ▼ {e.impact.industries_down.slice(0, 3).map((x) => x.name).join(", ")}
              </div>
            </div>
          </div>
        )}
        {e.tickers.length > 0 && (
          <div className="flex flex-wrap gap-1 text-xs">
            <span className="text-muted-foreground">관련 종목</span>
            {e.tickers.map((t) => (
              <span key={t} className="rounded border px-1.5 py-0.5 font-medium">
                {t}
              </span>
            ))}
          </div>
        )}
        {e.sources.length > 0 && (
          <ul className="flex flex-col gap-0.5 border-t border-border/50 pt-1.5 text-xs">
            {e.sources.map((s) => (
              <li key={s.url} className="truncate">
                <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="hover:underline">
                  {s.title}
                </a>{" "}
                <span className="text-muted-foreground">
                  · {s.source} {ago(s.published)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function ThemeCard({ t, open, onToggle }: { t: NewsTheme; open: boolean; onToggle: () => void }) {
  const a = t.attention;
  const hot = a?.z !== null && a?.z !== undefined && a.z >= 1.5;
  return (
    <button
      type="button"
      onClick={onToggle}
      className={cn("flex flex-col gap-1 rounded-lg border p-3 text-left text-xs hover:bg-muted", open && "border-primary bg-primary/5", hot && !open && "border-amber-400/60")}
    >
      <div className="flex items-baseline justify-between">
        <span className="text-sm font-semibold">{t.label}</span>
        <span className="text-muted-foreground">헤드라인 {t.headline_count}</span>
      </div>
      <div className="text-muted-foreground">{t.desc}</div>
      {a ? (
        <div className="flex items-end justify-between gap-2">
          <div className="tabular-nums">
            보도량{" "}
            <b className={cn(hot && "text-amber-400")}>
              {a.z === null ? "–" : `평소 대비 ${fmtSigned(a.z)}σ`}
            </b>
            <div className="text-muted-foreground">
              30일 {a.chg30 === null ? "–" : `${fmtSigned(a.chg30, 0)}%`}
              {a.tone7 !== undefined && ` · 논조 ${a.tone7.toFixed(1)}`}
              {a.stale && " · 이전 자료"}
            </div>
          </div>
          <Spark points={a.history} w={90} h={26} color={hot ? "rgb(251,191,36)" : "currentColor"} />
        </div>
      ) : (
        <div className="text-muted-foreground">보도량 자료 없음 (GDELT 응답 실패)</div>
      )}
    </button>
  );
}

function Headlines({ t }: { t: NewsTheme }) {
  return (
    <Card>
      <CardContent className="pt-3">
        <div className="mb-1 text-sm font-semibold">
          {t.label} — 최근 이틀 헤드라인 {t.stale && <span className="text-xs font-normal text-amber-400">(이전 수집분)</span>}
        </div>
        <ul className="flex flex-col gap-1 text-xs">
          {t.headlines.map((h) => (
            <li key={h.url} className="flex gap-2">
              <span className="w-16 shrink-0 text-muted-foreground">{ago(h.published)}</span>
              <a href={h.url} target="_blank" rel="noopener noreferrer nofollow" className="hover:underline">
                {h.title}
              </a>
              <span className="shrink-0 text-muted-foreground">{h.source}</span>
            </li>
          ))}
          {t.headlines.length === 0 && <li className="text-muted-foreground">헤드라인 없음</li>}
        </ul>
      </CardContent>
    </Card>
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
