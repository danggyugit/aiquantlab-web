"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import type { IntelExposures, OntoFactor } from "@/lib/intel";
import { cn } from "@/lib/utils";
import { SECTOR_KO } from "../intel/format";
import { fmtSigned } from "./labels";

/**
 * Sector / industry × factor matrix. Each cell = % return for a "typical big
 * week" of the factor (factor.shock), so columns are comparable.
 */
export function SensitivityTable({
  factors,
  exposures,
  tSig,
}: {
  factors: OntoFactor[];
  exposures: IntelExposures;
  tSig: number;
}) {
  const [level, setLevel] = useState<"sector" | "industry">("sector");
  const [mode, setMode] = useState<"beta" | "total">("beta");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const keys = exposures.factors;
  const cols = keys.map((k) => factors.find((f) => f.key === k)!).filter((f) => f && f.key !== "market");

  const rows = (level === "sector"
    ? exposures.sectors.map((s) => ({ ...s, name: SECTOR_KO[s.sector] ?? s.sector, sub: s.etf }))
    : exposures.industries.map((r) => ({ ...r, name: r.industry, sub: SECTOR_KO[r.sector] ?? r.sector }))
  ).map((r) => ({ ...r, vals: (mode === "beta" ? r.beta : r.total) }));

  if (sortKey) {
    const i = keys.indexOf(sortKey);
    const f = cols.find((c) => c.key === sortKey)!;
    rows.sort((a, b) => b.vals[i] * f.shock - a.vals[i] * f.shock);
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-2 pt-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Toggle
            value={level}
            onChange={(v) => setLevel(v as "sector" | "industry")}
            options={[["sector", "섹터 11"], ["industry", `세부 산업 ${exposures.industries.length}`]]}
          />
          <Toggle
            value={mode}
            onChange={(v) => setMode(v as "beta" | "total")}
            options={[["beta", "직접 효과"], ["total", "전체 동행"]]}
          />
          <span className="text-muted-foreground">
            칸 = 요인이 “큰 한 주”만큼 움직일 때 수익률(%) · 열 제목을 누르면 정렬 ·
            {mode === "beta" ? " 흐린 칸은 통계적으로 약함" : " 전체 동행은 시장 등을 거친 간접 효과 포함"}
          </span>
        </div>
        <div className="max-h-[560px] overflow-auto">
          <table className="w-full min-w-[980px] text-xs">
            <thead className="sticky top-0 z-10 bg-card">
              <tr className="text-muted-foreground">
                <th className="py-1 text-left font-normal">{level === "sector" ? "섹터" : "산업"}</th>
                <th className="px-1 py-1 text-right font-normal">시장 베타</th>
                {cols.map((f) => (
                  <th key={f.key} className="px-1 py-1 text-right font-normal">
                    <button type="button" onClick={() => setSortKey(sortKey === f.key ? null : f.key)} className={cn("hover:text-foreground", sortKey === f.key && "text-primary")}>
                      {f.label.replace(/ \(.*\)/, "")}
                      <span className="block text-[10px]">
                        {f.unit === "%" ? "+" : "+"}
                        {f.shock}
                        {f.unit}
                      </span>
                    </button>
                  </th>
                ))}
                <th className="px-1 py-1 text-right font-normal">R²</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.name} className="border-t border-border/40">
                  <td className="max-w-[220px] truncate py-1 pr-2" title={r.name}>
                    {r.name} <span className="text-muted-foreground">{r.sub}</span>
                  </td>
                  <td className="px-1 text-right tabular-nums">{r.vals[keys.indexOf("market")]?.toFixed(2)}</td>
                  {cols.map((f) => {
                    const i = keys.indexOf(f.key);
                    const eff = r.vals[i] * f.shock;
                    const sig = mode === "total" || Math.abs(r.t[i]) >= tSig;
                    const a = Math.min(1, Math.abs(eff) / 3);
                    const rgb = eff >= 0 ? "16,185,129" : "239,68,68";
                    return (
                      <td
                        key={f.key}
                        className={cn("px-1 text-right tabular-nums", !sig && "text-muted-foreground/60")}
                        style={{ backgroundColor: `rgba(${rgb},${sig ? 0.08 + 0.55 * a : 0.04})` }}
                        title={mode === "beta" ? `t = ${r.t[i]}` : undefined}
                      >
                        {fmtSigned(eff)}
                      </td>
                    );
                  })}
                  <td className="px-1 text-right tabular-nums text-muted-foreground">{r.r2.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

function Toggle({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: Array<[string, string]> }) {
  return (
    <div className="flex rounded-md border p-0.5">
      {options.map(([k, l]) => (
        <button
          key={k}
          type="button"
          onClick={() => onChange(k)}
          className={cn("rounded px-2 py-0.5", value === k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
