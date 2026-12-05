import { Card, CardContent } from "@/components/ui/card";
import { getRegime } from "@/lib/intel";
import { RegimeView } from "./regime-view";
import { fmtKst } from "../intel/format";

export const metadata = { title: "국면 분석 · AI Quant Lab" };
// Per-request render (fetch still cached 10 min) so a failed fetch is never frozen in ISR.
export const dynamic = "force-dynamic";

/**
 * Market regime: where the market is now on 26 macro/market gauges, which past
 * weeks looked most alike, what did well after them — and a walk-forward test
 * of whether that has ever been a usable signal.
 *
 * Data: market-intel-data `data/regime.json`.
 */
export default async function RegimePage() {
  const data = await getRegime();
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 sm:px-6">
      <header className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">국면 분석</h1>
        <p className="text-sm text-muted-foreground">
          지금 시장은 어디쯤인가 · 과거 언제와 닮았나 · 그 뒤에 무엇이 올랐나 · 그리고 이 방법이 실제로 통했었나
        </p>
        {data && (
          <p className="text-xs text-muted-foreground">
            미국 장 기준 {data.asof} · 갱신 {fmtKst(data.updated_at)}
          </p>
        )}
      </header>
      {data && data.features ? (
        <RegimeView data={data} />
      ) : (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            국면 분석 데이터를 아직 불러올 수 없습니다. 잠시 후 새로고침해 주세요. 계속되면 맥북 수집 작업(매일 07:40 KST) 상태를 확인해 주세요.
          </CardContent>
        </Card>
      )}
    </div>
  );
}
