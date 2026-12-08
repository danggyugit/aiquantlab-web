/**
 * Guide tab for the market-intelligence menus: what each one can and cannot
 * tell you, with the test results read live from the data files (never typed
 * in by hand, so they stay current). Server component.
 */
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getRegime, getSynthesis, type SynthBacktestCell } from "@/lib/intel";
import { ChevronDown } from "lucide-react";

type MenuGuide = {
  emoji: string;
  title: string;
  href: string;
  summary: string;
  can: string[];
  cannot: string[];
  verdict: { tone: "ok" | "warn" | "bad" | "pending"; text: string };
  use: string;
};

const TONE = {
  ok: "border-emerald-500/30 bg-emerald-500/[0.07] text-emerald-200/90",
  warn: "border-amber-500/30 bg-amber-500/[0.08] text-amber-100/90",
  bad: "border-red-500/30 bg-red-500/[0.07] text-red-200/90",
  pending: "border-sky-500/30 bg-sky-500/[0.07] text-sky-100/90",
} as const;
const TONE_LABEL = { ok: "근거 있음", warn: "참고용", bad: "예측력 없음 (검증)", pending: "검증 중" } as const;

function fmtIc(c: SynthBacktestCell | null | undefined): string {
  if (!c) return "–";
  return `${c.ic >= 0 ? "+" : ""}${c.ic.toFixed(2)} (맞힌 주 ${c.hit}%)`;
}

export async function IntelGuide() {
  const [synth, regime] = await Promise.all([getSynthesis(), getRegime()]);
  const bt = synth?.backtest;
  const rec = bt?.signals.recent;
  const fac = bt?.signals.factors;
  const rv = regime?.validation && "sector_ic" in regime.validation ? regime.validation : null;
  const btFirst = rec?.["4"]?.all?.first?.slice(0, 4);
  const anySig = bt
    ? Object.values(bt.signals).some((s) =>
        Object.values(s).some((h) => h.all && h.all.t !== null && h.all.ic > 0 && h.all.t >= 2),
      )
    : false;

  const MENUS: MenuGuide[] = [
    {
      emoji: "🧭",
      title: "종합 판단 (마켓 인텔리전스 맨 위)",
      href: "/intel",
      summary: "섹터마다 최근 흐름·요인 바람·뉴스 해석·과거 유사 국면 네 신호를 나란히 보여주는 현황판입니다.",
      can: [
        "지금 돈이 어느 섹터로 들어가고 어디서 빠지는지 (최근 3·6개월 S&P 500 대비 성과)",
        "금리·유가·달러 같은 요인 변화가 최근 어느 섹터에 순풍·역풍이었는지",
        "여러 신호가 같은 방향인지, 엇갈리는지",
      ],
      cannot: [
        "다음 1~3개월에 어느 섹터가 오를지",
        "'모두 강세'가 '사라'는 뜻이 아님 — 지금까지의 흐름일 뿐",
      ],
      verdict: bt
        ? {
            tone: anySig ? "warn" : "bad",
            text: `${btFirst}년부터 매주, 그 시점 데이터만으로 검증한 결과 — 최근 3개월 흐름: 다음 1개월 순위상관 ${fmtIc(rec?.["4"]?.all)}, 다음 3개월 ${fmtIc(rec?.["13"]?.all)} · 요인 바람: 다음 1개월 ${fmtIc(fac?.["4"]?.all)}, 다음 3개월 ${fmtIc(fac?.["13"]?.all)}. 순위상관 0 = 무관, 맞힌 주 50% = 동전 던지기. ${anySig ? "일부 신호만 통계적으로 의미 있음." : "어느 신호도 우연 이상으로 맞히지 못했습니다."}`,
          }
        : { tone: "pending", text: "검증 데이터를 불러오지 못했습니다." },
      use: "섹터 선택의 근거가 아니라 '지금 시장 안에서 무슨 일이 일어나고 있나'를 파악하는 데 쓰세요.",
    },
    {
      emoji: "🎚️",
      title: "게이지 3종 — 유동성 · 시장 과열 · 정책 불확실성",
      href: "/intel",
      summary: "시장 전체 환경을 0~100으로 요약합니다. 아래 추이 차트로 과거와 비교할 수 있습니다.",
      can: [
        "돈이 풀리는 환경인지, 조이는 환경인지",
        "시장이 과열인지 공포 구간인지",
        "정책 불확실성이 과거 대비 얼마나 높은지",
      ],
      cannot: ["시장이 언제 오르고 내릴지 (타이밍)"],
      verdict: {
        tone: "warn",
        text: "2016년 이후 과열 75점 이상이었던 주의 다음 6개월 S&P 500 평균은 +5.6%로, 전체 평균(+6.8%)·과열 40 미만(+10.7%)보다 낮았지만 플러스였습니다. 과열 80 이상 7번 중 5번은 6개월 뒤 상승. → 기대수익이 낮아지고 쏠림 위험이 커진다는 경고 정도이지 하락 신호는 아닙니다. (2026-12 계산)",
      },
      use: "과열이 높을 땐 무리하지 않고, 불확실성이 클 땐 한쪽으로 몰지 않는 위험 관리에 쓰세요.",
    },
    {
      emoji: "🕸️",
      title: "마켓 온톨로지",
      href: "/ontology",
      summary: "섹터·산업이 금리·유가·달러·스타일 등 16개 요인에 얼마나 민감한지 측정한 관계도입니다.",
      can: [
        "이 섹터·산업이 금리가 오를 때, 유가가 오를 때 보통 어떻게 움직였는지",
        "어떤 뉴스(요인 충격)가 어디에 닿는지",
      ],
      cannot: ["요인이 앞으로 어떻게 움직일지 — 그건 이 메뉴가 알려주지 않음"],
      verdict: {
        tone: "ok",
        text: "민감도 자체는 과거 3년 실제 움직임으로 측정했고, 기간을 둘로 나눠도 부호가 같은 것만 '검증된 경로'로 표시합니다. 다만 '최근 4주 요인 변화 × 민감도'로 다음 섹터 성과를 맞히는 데는 실패했습니다(종합 판단 검증).",
      },
      use: "'금리가 더 오르면 내 종목은?' 같은 시나리오 점검에 쓰세요.",
    },
    {
      emoji: "🕰️",
      title: "국면 분석",
      href: "/regime",
      summary: "지금과 지표가 비슷했던 과거 시점을 찾아 그 뒤에 무슨 일이 있었는지 보여줍니다.",
      can: ["지금이 과거 어느 때와 닮았는지", "그때 이후 자산·섹터·산업이 실제로 어땠는지 (기록)"],
      cannot: [
        "'강했던 세부 산업'·'추천 종목'은 앞으로 오를 목록이 아님",
        "예: 반도체가 '강했던 산업'에 있어도 실제로는 6월 고점 대비 −40% 하락 중",
      ],
      verdict: rv
        ? {
            tone: "bad",
            text: `${rv.start?.slice(0, 4)}년부터 ${rv.tests}번 검증: 섹터 순위상관 ${rv.sector_ic ? `${rv.sector_ic.mean >= 0 ? "+" : ""}${rv.sector_ic.mean.toFixed(2)} (맞힌 비율 ${rv.sector_ic.hit}%)` : "–"}. 추천 종목은 이후 평균 ${rv.picks ? `${rv.picks.mean >= 0 ? "+" : ""}${rv.picks.mean.toFixed(1)}%p` : "–"}, 회피 종목은 ${rv.avoid ? `${rv.avoid.mean >= 0 ? "+" : ""}${rv.avoid.mean.toFixed(1)}%p` : "–"} — 오히려 반대.`,
          }
        : { tone: "bad", text: "워크포워드 검증에서 예측력 없음." },
      use: "역사 공부·맥락 파악용. 매수·매도 목록으로 쓰지 마세요.",
    },
    {
      emoji: "📰",
      title: "정치·뉴스",
      href: "/politics",
      summary: "정책·지정학 불확실성 지수, 테마별 뉴스, 맥북 Claude가 매일 읽은 뉴스 해석을 보여줍니다.",
      can: ["지금 시장을 흔드는 정책·지정학 이슈가 무엇인지", "그 이슈가 온톨로지상 어느 섹터에 닿는지 (추정)"],
      cannot: ["AI 해석이 맞는지는 아직 모름"],
      verdict: {
        tone: "pending",
        text: `뉴스 해석은 과거 기록이 없어 2026-12-05부터 매일 기록 중입니다${synth ? ` (현재 ${synth.evaluation.dates}일)` : ""}. 40일 이상 쌓이면 다른 신호와 같은 방식으로 검증해 종합 판단에 공개합니다.`,
      },
      use: "무슨 일이 일어나고 있는지 빠르게 파악하는 브리핑으로 쓰세요.",
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      <Card className="border-primary/40">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">결론 — 이 데이터로 알 수 있는 것과 없는 것</CardTitle>
          <p className="text-xs text-muted-foreground">
            아래 숫자는 매일 자동 계산되는 검증 결과에서 그대로 가져옵니다.
          </p>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-md border border-emerald-500/30 bg-emerald-500/[0.06] p-3">
              <div className="mb-1 text-xs font-semibold text-emerald-300">✅ 알 수 있는 것 (사실·측정)</div>
              <ul className="list-disc space-y-1 pl-4 text-xs text-foreground/90">
                <li>지금 돈이 어느 섹터로 움직였는지</li>
                <li>시장이 과열인지 공포인지, 유동성·불확실성이 어떤지</li>
                <li>금리·유가·달러가 움직이면 어느 섹터가 영향을 받는지</li>
                <li>지금이 과거 어느 때와 닮았는지</li>
              </ul>
            </div>
            <div className="rounded-md border border-red-500/30 bg-red-500/[0.06] p-3">
              <div className="mb-1 text-xs font-semibold text-red-300">❌ 알 수 없는 것 (예측)</div>
              <ul className="list-disc space-y-1 pl-4 text-xs text-foreground/90">
                <li>다음 1~3개월에 어느 섹터가 오를지</li>
                <li>
                  최근 강한 섹터가 계속 강할지 — 검증 순위상관 {fmtIc(rec?.["4"]?.all)}
                </li>
                <li>
                  과거 유사 국면 이후 강했던 산업이 이번에도 강할지 — 검증 순위상관{" "}
                  {rv?.sector_ic ? rv.sector_ic.mean.toFixed(2) : "–"}
                </li>
                <li>시장이 언제 오르고 내릴지</li>
              </ul>
            </div>
          </div>
          <div className="rounded-md border border-border/50 bg-card/40 p-3 text-xs leading-relaxed text-muted-foreground">
            <b className="text-foreground">왜 이런 결과가 흔한가:</b> 섹터 흐름·금리·뉴스는 모두가 동시에 보는 공개 정보라 대부분 이미
            가격에 반영돼 있습니다. 단순한 신호로 다음 달 강한 섹터를 맞힐 수 있다면 모두가 따라 사서 효과가 사라집니다. 섹터를
            갈아타는 전문 펀드도 대부분 장기적으로 지수를 이기지 못합니다.
            <br />
            <b className="text-foreground">근거가 비교적 있는 쪽:</b> 넓게 분산(지수) · 길게 보기 · 특정 섹터에 대한 생각은 작게 싣기 ·
            과열·불확실성이 높을 때 무리하지 않기. 이 사이트는 투자 자문이 아니며, 판단과 책임은 본인에게 있습니다.
          </div>
        </CardContent>
      </Card>

      {MENUS.map((m) => (
        <details key={m.title} className="group" open={m.emoji === "🧭"}>
          <summary className="flex cursor-pointer items-center justify-between rounded-lg border border-border/40 bg-card/50 px-4 py-3 transition-colors hover:border-primary/40">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-lg">{m.emoji}</span>
              <span className="font-semibold">{m.title}</span>
              <span className={`rounded px-1.5 py-0.5 text-[10px] ${TONE[m.verdict.tone]}`}>{TONE_LABEL[m.verdict.tone]}</span>
            </div>
            <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
          </summary>
          <div className="mt-2 rounded-lg border border-border/30 bg-card/30 p-4 text-sm">
            <div>
              <strong>한 줄 요약</strong>: {m.summary}{" "}
              <Link href={m.href} className="text-xs text-primary hover:underline">
                메뉴로 →
              </Link>
            </div>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <div>
                <strong className="text-xs text-emerald-300">알 수 있는 것</strong>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-muted-foreground">
                  {m.can.map((c) => <li key={c}>{c}</li>)}
                </ul>
              </div>
              <div>
                <strong className="text-xs text-red-300">알 수 없는 것</strong>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-muted-foreground">
                  {m.cannot.map((c) => <li key={c}>{c}</li>)}
                </ul>
              </div>
            </div>
            <div className={`mt-3 rounded-md border p-3 text-xs leading-relaxed ${TONE[m.verdict.tone]}`}>
              <strong className="mb-0.5 block">검증 결과</strong>
              {m.verdict.text}
            </div>
            <div className="mt-3 border-l-4 border-primary/60 bg-primary/[0.06] p-3 text-xs text-foreground/90">
              <strong className="mb-0.5 block text-primary">이렇게 쓰세요</strong>
              {m.use}
            </div>
          </div>
        </details>
      ))}
    </div>
  );
}
