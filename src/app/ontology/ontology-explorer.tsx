"use client";

import { useEffect, useRef, useState } from "react";
import type { IntelExposures, IntelOntoFactors, IntelOntologyGraph } from "@/lib/intel";
import { cn } from "@/lib/utils";
import type { StockRow } from "../api/ontology/stocks/route";
import { fmtMove } from "./labels";
import { RelationMap } from "./relation-map";
import { ScenarioLab } from "./scenario";
import { SensitivityTable } from "./sensitivity-table";
import { StockExplorer } from "./stock-explorer";
import { fromRow, type ClientStock } from "./types";

export function OntologyExplorer({
  graph,
  exposures,
  factorData,
}: {
  graph: IntelOntologyGraph;
  exposures: IntelExposures;
  factorData: IntelOntoFactors;
}) {
  const [focus, setFocus] = useState<string>(() => {
    // Start on the factor that moved most (in its own typical-week units) this week.
    const top = [...factorData.latest]
      .filter((l) => l.key !== "market" && l.z !== null)
      .sort((a, b) => Math.abs(b.z ?? 0) - Math.abs(a.z ?? 0))[0];
    return top?.key ?? "oil";
  });
  const [mode, setMode] = useState<"direct" | "total">("direct");
  const [selected, setSelected] = useState<string | null>(null);
  const [stocks, setStocks] = useState<ClientStock[] | null>(null);
  const explorerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/ontology/stocks")
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { rows: StockRow[] } | null) => {
        if (alive && j) setStocks(j.rows.map(fromRow));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const open = (ticker: string) => {
    setSelected(ticker);
    explorerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const fmap = new Map(graph.factors.map((f) => [f.key, f]));
  const movers = [...factorData.latest]
    .filter((l) => l.week !== null && l.z !== null)
    .sort((a, b) => Math.abs(b.z ?? 0) - Math.abs(a.z ?? 0))
    .slice(0, 8);

  return (
    <div className="flex flex-col gap-6">
      {/* ═══ 0. What is moving now ═══ */}
      <Section title="지금 움직이는 요인" subtitle={`최근 1주 (${factorData.window.end.slice(0, 10)}) · 평소 변동 대비 크기 순 · 누르면 관계 지도에서 보기`}>
        <div className="flex flex-wrap gap-1.5">
          {movers.map((l) => {
            const f = fmap.get(l.key);
            if (!f) return null;
            const z = Math.abs(l.z ?? 0);
            return (
              <button
                key={l.key}
                type="button"
                onClick={() => l.key !== "market" && setFocus(l.key)}
                className={cn(
                  "rounded-md border px-2 py-1 text-left text-xs hover:bg-muted",
                  z >= 2 && "border-amber-400/70",
                  focus === l.key && "bg-primary/10",
                )}
              >
                <div>{f.label}</div>
                <div className="tabular-nums">
                  <b className={(l.week ?? 0) >= 0 ? "text-emerald-400" : "text-red-400"}>{fmtMove(f, l.week ?? 0)}</b>
                  <span className="text-muted-foreground"> · 평소의 {z.toFixed(1)}배</span>
                </div>
              </button>
            );
          })}
        </div>
      </Section>

      {/* ═══ 1. Relationship map ═══ */}
      <Section title="관계 지도" subtitle="요인 → 섹터 → 세부 산업 · 왼쪽 곡선은 요인끼리의 연결 · 실선 = 경제적 이유와 통계가 모두 확인된 경로">
        <RelationMap
          graph={graph}
          exposures={exposures}
          factorData={factorData}
          focus={focus}
          onFocus={setFocus}
          mode={mode}
          onMode={setMode}
        />
      </Section>

      {/* ═══ 2. Scenario lab ═══ */}
      <Section title="시나리오 실험실" subtitle="과거 사건 재현으로 모델을 검증하고, 직접 충격을 줘서 연쇄 반응을 봅니다">
        <ScenarioLab factors={graph.factors} exposures={exposures} factorData={factorData} stocks={stocks} onOpen={open} />
      </Section>

      {/* ═══ 3. Sensitivity matrix ═══ */}
      <Section title="민감도 표" subtitle="섹터·세부 산업 × 요인 전체">
        <SensitivityTable factors={graph.factors} exposures={exposures} tSig={graph.t_significant} />
      </Section>

      {/* ═══ 4. Stock explorer ═══ */}
      <div ref={explorerRef} className="scroll-mt-4">
        <Section title="종목 탐색" subtitle="종목 → 산업 → 섹터 · 닿는 경로 · 요인 민감도 · 사업이 비슷한 종목">
          <StockExplorer
            selected={selected}
            onSelect={setSelected}
            stocks={stocks}
            factors={graph.factors}
            keys={exposures.factors}
            tSig={graph.t_significant}
            edges={graph.edges}
          />
        </Section>
      </div>

      <p className="text-xs text-muted-foreground">{graph.method}</p>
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
