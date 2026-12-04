"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Points } from "@/lib/intel";

const AXIS = { fill: "var(--muted-foreground)", fontSize: 10 } as const;
const GRID = { strokeDasharray: "2 4", stroke: "var(--border)", opacity: 0.4 } as const;
const TOOLTIP = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  fontSize: 12,
} as const;

function Empty({ height }: { height: number }) {
  return (
    <div style={{ height }} className="flex items-center justify-center text-xs text-muted-foreground">
      데이터 없음
    </div>
  );
}

/** Merge several `[date, value]` series on date (outer join, sorted). */
function merge(series: Record<string, Points>): Array<Record<string, string | number>> {
  const rows = new Map<string, Record<string, string | number>>();
  for (const [key, pts] of Object.entries(series)) {
    for (const [d, v] of pts) {
      const row = rows.get(d) ?? { date: d };
      row[key] = v;
      rows.set(d, row);
    }
  }
  return [...rows.values()].sort((a, b) => String(a.date).localeCompare(String(b.date)));
}

/** Liquidity vs overheat composite scores (0-100) over time. */
export function ScoreHistoryChart({
  liquidity,
  overheat,
  years = 5,
  height = 260,
}: {
  liquidity: Points;
  overheat: Points;
  years?: number;
  height?: number;
}) {
  const cutoff = new Date();
  cutoff.setFullYear(cutoff.getFullYear() - years);
  const c = cutoff.toISOString().slice(0, 10);
  const data = merge({
    liquidity: liquidity.filter((p) => p[0] >= c),
    overheat: overheat.filter((p) => p[0] >= c),
  });
  if (!data.length) return <Empty height={height} />;
  return (
    <div style={{ height, width: "100%" }}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -20 }}>
          <CartesianGrid {...GRID} />
          <ReferenceArea y1={65} y2={100} fill="oklch(0.704 0.191 22.216)" fillOpacity={0.05} />
          <ReferenceArea y1={0} y2={35} fill="oklch(0.623 0.214 259.815)" fillOpacity={0.05} />
          <XAxis dataKey="date" tick={AXIS} minTickGap={50} />
          <YAxis tick={AXIS} domain={[0, 100]} ticks={[0, 35, 50, 65, 100]} />
          <Tooltip contentStyle={TOOLTIP} />
          <Line type="monotone" dataKey="liquidity" name="유동성" stroke="var(--chart-2)" strokeWidth={1.8} dot={false} connectNulls />
          <Line type="monotone" dataKey="overheat" name="과열" stroke="var(--chart-5)" strokeWidth={1.8} dot={false} connectNulls />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Net liquidity (left, $T) vs S&P 500 (right). */
export function NetLiquidityOverlay({
  netLiq,
  spx,
  height = 260,
}: {
  netLiq: Points;
  spx: Points | null;
  height?: number;
}) {
  const data = merge({ net: netLiq, spx: spx ?? [] });
  if (!netLiq.length) return <Empty height={height} />;
  return (
    <div style={{ height, width: "100%" }}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -12 }}>
          <CartesianGrid {...GRID} />
          <XAxis dataKey="date" tick={AXIS} minTickGap={50} />
          <YAxis yAxisId="l" tick={AXIS} domain={["auto", "auto"]} tickFormatter={(v: number) => `$${v.toFixed(1)}T`} />
          <YAxis yAxisId="r" orientation="right" tick={AXIS} domain={["auto", "auto"]} tickFormatter={(v: number) => v.toFixed(0)} />
          <Tooltip contentStyle={TOOLTIP} />
          <Line yAxisId="l" type="monotone" dataKey="net" name="순유동성 ($T)" stroke="var(--chart-1)" strokeWidth={1.8} dot={false} connectNulls />
          <Line yAxisId="r" type="monotone" dataKey="spx" name="S&P 500" stroke="var(--chart-4)" strokeWidth={1.4} dot={false} connectNulls />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** % of stocks above their 200-day MA (S&P 1500 vs whole market). */
export function BreadthChart({
  core,
  all,
  height = 200,
}: {
  core: Points;
  all?: Points;
  height?: number;
}) {
  const data = merge({ core, ...(all ? { all } : {}) });
  if (!data.length) return <Empty height={height} />;
  return (
    <div style={{ height, width: "100%" }}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -20 }}>
          <CartesianGrid {...GRID} />
          <XAxis dataKey="date" tick={AXIS} minTickGap={50} />
          <YAxis tick={AXIS} domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} />
          <Tooltip contentStyle={TOOLTIP} />
          <Line type="monotone" dataKey="core" name="S&P 1500" stroke="var(--chart-1)" strokeWidth={1.8} dot={false} connectNulls />
          {all && (
            <Line type="monotone" dataKey="all" name="미국 전체" stroke="var(--chart-3)" strokeWidth={1.4} dot={false} connectNulls />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
