"use client";

import { useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { OntoEdge, OntoFactor } from "@/lib/intel";
import { cn } from "@/lib/utils";
import { SECTOR_KO } from "../intel/format";
import { INDEX_KO, STATUS, fmtSigned } from "./labels";
import type { ClientStock } from "./types";

export function StockExplorer({
  selected,
  onSelect,
  stocks,
  factors,
  keys,
  tSig,
  edges,
}: {
  selected: string | null;
  onSelect: (t: string) => void;
  stocks: ClientStock[] | null;
  factors: OntoFactor[];
  keys: string[];
  tSig: number;
  edges: OntoEdge[];
}) {
  const [q, setQ] = useState("");
  const bySymbol = useMemo(() => new Map((stocks ?? []).map((s) => [s.ticker, s])), [stocks]);
  const fmap = new Map(factors.map((f) => [f.key, f]));

  const matches = useMemo(() => {
    const s = q.trim().toUpperCase();
    if (!s || !stocks) return [];
    const exact = stocks.filter((x) => x.ticker.startsWith(s));
    const byName = stocks.filter((x) => !x.ticker.startsWith(s) && x.name.toUpperCase().includes(s));
    return [...exact, ...byName].sort((a, b) => (b.dv ?? 0) - (a.dv ?? 0)).slice(0, 8);
  }, [q, stocks]);

  const st = selected ? bySymbol.get(selected) : undefined;
  const siblings = useMemo(
    () =>
      st?.industry && stocks
        ? stocks.filter((x) => x.industry === st.industry && x.ticker !== st.ticker).sort((a, b) => (b.dv ?? 0) - (a.dv ?? 0)).slice(0, 12)
        : [],
    [st, stocks],
  );
  // Ontology paths that reach this stock through its industry / sector.
  const paths = useMemo(() => {
    if (!st) return [];
    return edges.filter(
      (e) =>
        e.type === "SENSITIVE_TO" &&
        e.status !== "theory" &&
        (e.s === `industry:${st.industry}` || e.s === `sector:${st.sector}`),
    );
  }, [edges, st]);

  return (
    <Card>
      <CardContent className="flex flex-col gap-4 pt-4">
        <div className="relative max-w-sm">
          <Input
            placeholder={stocks ? "티커 또는 회사명 (예: NVDA, Delta)" : "종목 데이터 불러오는 중…"}
            disabled={!stocks}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {matches.length > 0 && (
            <ul className="absolute z-20 mt-1 w-full rounded-lg border bg-popover p-1 shadow-md">
              {matches.map((m) => (
                <li key={m.ticker}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(m.ticker);
                      setQ("");
                    }}
                    className="flex w-full gap-2 rounded px-2 py-1 text-left text-sm hover:bg-muted"
                  >
                    <span className="w-14 shrink-0 font-medium">{m.ticker}</span>
                    <span className="truncate text-muted-foreground">{m.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {!st && <p className="text-sm text-muted-foreground">종목을 검색하거나 위에서 티커를 클릭하세요.</p>}

        {st && (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="flex flex-col gap-3">
              <div>
                <div className="text-xl font-semibold">
                  {st.ticker} <span className="text-sm font-normal text-muted-foreground">{st.name}</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1 text-xs">
                  <Chip>{st.industry ?? "산업 미상"}</Chip>
                  <span className="text-muted-foreground">→</span>
                  <Chip>{SECTOR_KO[st.sector] ?? st.sector}</Chip>
                  {st.index && <Chip tone="primary">{INDEX_KO[st.index] ?? st.index}</Chip>}
                  <Chip>{st.core ? "핵심(S&P 1500)" : "확장 유니버스"}</Chip>
                  {st.dv !== null && <span className="text-muted-foreground">거래대금 ${st.dv.toFixed(0)}M/일</span>}
                </div>
              </div>

              {st.beta && st.t ? (
                <div>
                  <div className="mb-1 text-xs text-muted-foreground">
                    요인 민감도 (R² {st.r2?.toFixed(2)}) · 요인이 “큰 한 주”만큼 움직일 때 이 종목 수익률 · 굵은 값만 통계적으로 의미
                  </div>
                  <table className="w-full text-sm">
                    <tbody>
                      {keys.map((k, i) => {
                        const f = fmap.get(k)!;
                        const sig = Math.abs(st.t![i]) >= tSig;
                        const eff = k === "market" ? st.beta![i] : st.beta![i] * f.shock;
                        if (!sig && k !== "market" && Math.abs(eff) < 0.5) return null;
                        return (
                          <tr key={k} className="border-t border-border/50">
                            <td className="py-1">{f.label}</td>
                            <td className="py-1 text-xs text-muted-foreground">{k === "market" ? "시장 베타" : `${f.shock > 0 ? "+" : ""}${f.shock}${f.unit}일 때`}</td>
                            <td className={cn("py-1 text-right tabular-nums", sig ? "font-semibold" : "text-muted-foreground")}>
                              {k === "market" ? eff.toFixed(2) : `${fmtSigned(eff)}%`}
                            </td>
                            <td className="py-1 text-right text-xs tabular-nums text-muted-foreground">t {st.t![i]}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <p className="mt-1 text-[11px] text-muted-foreground">통계적으로 약하고 영향도 작은 요인은 숨겼습니다.</p>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">가격 이력이 짧아(2년 미만) 민감도를 계산하지 않았습니다.</p>
              )}
            </div>

            <div className="flex flex-col gap-3">
              {paths.length > 0 && (
                <div>
                  <div className="mb-1 text-xs text-muted-foreground">이 종목에 닿는 경로 (속한 산업·섹터 기준)</div>
                  <ul className="flex flex-col gap-0.5 text-xs">
                    {paths.map((e) => {
                      const f = fmap.get(e.t.slice(7));
                      const eff = (e.beta ?? 0) * (f?.shock ?? 1);
                      return (
                        <li key={`${e.s}-${e.t}`}>
                          <b>{f?.label}</b> → {e.s.startsWith("sector:") ? "섹터" : "산업"}{" "}
                          <span className={eff >= 0 ? "text-emerald-400" : "text-red-400"}>{fmtSigned(eff)}%</span>{" "}
                          <span className="text-muted-foreground">
                            [{STATUS[e.status!].label}] {e.why}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
              <div>
                <div className="mb-1 text-xs text-muted-foreground">함께 움직이는 종목 (모든 요인 영향을 뺀 뒤에도 같이 움직임 = 사업이 비슷)</div>
                <div className="flex flex-wrap gap-1">
                  {(st.peers ?? []).map(([p, c]) => (
                    <button key={p} type="button" onClick={() => onSelect(p)} title={bySymbol.get(p)?.name} className="rounded border px-1.5 py-0.5 text-xs hover:bg-muted">
                      {p} <span className="text-muted-foreground">{c.toFixed(2)}</span>
                    </button>
                  ))}
                  {!st.peers?.length && <span className="text-xs text-muted-foreground">뚜렷한 동조 종목 없음</span>}
                </div>
              </div>
              <div>
                <div className="mb-1 text-xs text-muted-foreground">같은 산업 (거래대금 순)</div>
                <div className="flex flex-wrap gap-1">
                  {siblings.map((s) => (
                    <button key={s.ticker} type="button" onClick={() => onSelect(s.ticker)} title={s.name} className="rounded border px-1.5 py-0.5 text-xs hover:bg-muted">
                      {s.ticker}
                    </button>
                  ))}
                  {siblings.length === 0 && <span className="text-xs text-muted-foreground">없음</span>}
                </div>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Chip({ children, tone }: { children: React.ReactNode; tone?: "primary" }) {
  return <span className={cn("rounded border px-1.5 py-0.5", tone === "primary" && "border-primary/50 text-primary")}>{children}</span>;
}
