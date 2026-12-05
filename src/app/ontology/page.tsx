import { Card, CardContent } from "@/components/ui/card";
import { getOntologyExposures, getOntologyFactors, getOntologyGraph } from "@/lib/intel";
import { OntologyExplorer } from "./ontology-explorer";
import { fmtKst } from "../intel/format";

export const metadata = { title: "마켓 온톨로지 · AI Quant Lab" };
// Render per request (the JSON fetches are still cached for 10 min in the data
// cache). With static ISR a single failed or out-of-date fetch at build time
// froze the "not ready" page in regional edge caches for 10+ minutes.
export const dynamic = "force-dynamic";

/**
 * Market ontology: how 16 macro / risk / style / geopolitical factors reach
 * sectors, industries and stocks — with the reason for each link, replay of
 * real market episodes and a shock simulator with knock-on effects.
 *
 * Data: market-intel-data `data/ontology/{graph,exposures,factors}.json`
 * (server) and `/api/ontology/stocks` (client, stock layer).
 */
export default async function OntologyPage() {
  const [graph, exposures, factorData] = await Promise.all([
    getOntologyGraph(),
    getOntologyExposures(),
    getOntologyFactors(),
  ]);

  // `groups` only exists in the v2 schema — an older graph.json shows the "not ready" state.
  if (!graph || !exposures || !factorData || !graph.groups) {
    return (
      <Shell>
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            온톨로지 데이터를 아직 불러올 수 없습니다. 잠시 후 새로고침해 주세요. 계속되면 맥북 수집 작업(매일 07:40 KST) 상태를 확인해 주세요.
          </CardContent>
        </Card>
      </Shell>
    );
  }

  const industries = graph.nodes.filter((n) => n.type === "Industry").length;
  const counts = graph.edges.reduce<Record<string, number>>((acc, e) => {
    if (e.type === "SENSITIVE_TO" && e.status) acc[e.status] = (acc[e.status] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <Shell
      subtitle={`요인 ${graph.factors.length} · 섹터 ${exposures.sectors.length} · 분석 산업 ${exposures.industries.length} (전체 ${industries}) · 검증된 경로 ${
        counts.verified ?? 0
      } · 원인 불명 동조 ${counts.statistical ?? 0} · 분석 기간 ${exposures.window.start.slice(0, 10)} ~ ${exposures.window.end.slice(0, 10)} (${exposures.window.weeks}주) · 갱신 ${fmtKst(graph.updated_at)}`}
    >
      <OntologyExplorer graph={graph} exposures={exposures} factorData={factorData} />
    </Shell>
  );
}

function Shell({ subtitle, children }: { subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 sm:px-6">
      <header className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">마켓 온톨로지</h1>
        <p className="text-sm text-muted-foreground">
          금리·유가·달러·공포·스타일·지정학 요인이 어떤 경로로 섹터·산업·종목에 번지는지 — 왜 그런지까지
        </p>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      </header>
      {children}
    </div>
  );
}
