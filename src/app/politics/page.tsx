import { Card, CardContent } from "@/components/ui/card";
import { getNews } from "@/lib/intel";
import { PoliticsView } from "./politics-view";

export const metadata = { title: "정치·뉴스 · AI Quant Lab" };
// Per-request render (fetch still cached 10 min) so a failed fetch is never frozen in ISR.
export const dynamic = "force-dynamic";

/**
 * Politics & news: policy / geopolitical uncertainty indices, which themes are
 * unusually in the news, and a daily headless-Claude reading of the headlines
 * mapped onto the market ontology.
 *
 * Data: market-intel-data `data/news.json`.
 */
export default async function PoliticsPage() {
  const data = await getNews();
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 sm:px-6">
      <header className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">정치·뉴스</h1>
        <p className="text-sm text-muted-foreground">
          정책·지정학 불확실성은 얼마나 높은가 · 무엇이 유난히 뉴스에 많이 나오나 · 그게 시장 어디에 닿나
        </p>
        {data && (
          <p className="text-xs text-muted-foreground">
            기준 {data.asof} · 갱신 {data.updated_at.slice(0, 16).replace("T", " ")} UTC
          </p>
        )}
      </header>
      {data && data.themes ? (
        <PoliticsView data={data} />
      ) : (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            정치·뉴스 데이터를 아직 불러올 수 없습니다. 잠시 후 새로고침해 주세요. 계속되면 맥북 수집 작업(매일 07:40 KST) 상태를 확인해 주세요.
          </CardContent>
        </Card>
      )}
    </div>
  );
}
