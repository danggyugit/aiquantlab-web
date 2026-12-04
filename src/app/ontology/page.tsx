import { Card, CardContent } from "@/components/ui/card";
import { getIntelUniverse, getOntologyExposures, getOntologyGraph } from "@/lib/intel";
import { OntologyExplorer, type ClientStock } from "./ontology-explorer";

export const metadata = { title: "마켓 온톨로지 · AI Quant Lab" };
export const revalidate = 600;

/**
 * Market ontology: how macro factors connect to sectors, industries and
 * stocks, with a shock simulator and a stock explorer.
 *
 * Data: market-intel-data `data/ontology/{graph,exposures}.json` joined with
 * `data/universe.json` (stock attributes). Betas come from a 2-year weekly
 * regression on S&P 500 + macro factor changes (see that repo's README).
 */
export default async function OntologyPage() {
  const [graph, exposures, universe] = await Promise.all([
    getOntologyGraph(),
    getOntologyExposures(),
    getIntelUniverse(),
  ]);

  if (!graph || !exposures || !universe) {
    return (
      <Shell>
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            온톨로지 데이터를 아직 불러올 수 없습니다. 맥북 수집 작업(매일 07:40 KST) 이후 다시 확인해 주세요.
          </CardContent>
        </Card>
      </Shell>
    );
  }

  // Join stock attributes (universe) with betas/peers (exposures), trimmed to
  // what the client needs so the page payload stays small.
  const exp = new Map(exposures.stocks.map((s) => [s.ticker, s]));
  const stocks: ClientStock[] = universe.members.map((m) => {
    const e = exp.get(m.ticker);
    return {
      ticker: m.ticker,
      name: m.name.length > 48 ? `${m.name.slice(0, 47)}…` : m.name,
      sector: m.sector,
      industry: m.industry,
      index: m.index,
      core: m.tier === "core",
      dv: m.dollar_volume_m,
      beta: e?.beta,
      t: e?.t,
      r2: e?.r2,
      peers: e?.peers,
    };
  });

  return (
    <Shell
      subtitle={`요인 ${graph.factors.length} · 섹터 ${exposures.sectors.length} · 산업 ${
        graph.nodes.filter((n) => n.type === "Industry").length
      } · 종목 ${stocks.length.toLocaleString()} · 분석 기간 ${exposures.window.start.slice(0, 10)} ~ ${exposures.window.end.slice(0, 10)} (${exposures.window.weeks}주) · 갱신 ${exposures.updated_at.slice(0, 16).replace("T", " ")} UTC`}
    >
      <OntologyExplorer
        factors={exposures.factors}
        sectors={exposures.sectors}
        tSig={exposures.t_significant}
        stocks={stocks}
        method={exposures.method}
      />
    </Shell>
  );
}

function Shell({ subtitle, children }: { subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 sm:px-6">
      <header className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">마켓 온톨로지</h1>
        <p className="text-sm text-muted-foreground">
          매크로 요인 → 섹터 → 산업 → 종목이 어떻게 연결되어 있는지, 충격이 오면 어디로 번지는지
        </p>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      </header>
      {children}
    </div>
  );
}
