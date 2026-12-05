"use client";

import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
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

const GAUGE_PERIODS = [
  { key: "1y", label: "1년", years: 1 },
  { key: "3y", label: "3년", years: 3 },
  { key: "all", label: "전체", years: 0 },
] as const;

/**
 * Small history chart under a gauge: how the gauge's value moved over time,
 * with a 1y / 3y / all toggle. `score` charts are fixed to 0-100 with the
 * 50 midline; otherwise the axis fits the data (e.g. raw EPU index).
 */
export function GaugeTrend({
  points,
  color,
  score = true,
  unit = "",
  height = 72,
}: {
  points: Points;
  color: string;
  score?: boolean;
  unit?: string;
  height?: number;
}) {
  const [period, setPeriod] = useState<(typeof GAUGE_PERIODS)[number]["key"]>("1y");
  const years = GAUGE_PERIODS.find((p) => p.key === period)!.years;
  const last = points.length ? points[points.length - 1][0] : "";
  let cut = "";
  if (years && last) {
    const d = new Date(last);
    d.setFullYear(d.getFullYear() - years);
    cut = d.toISOString().slice(0, 10);
  }
  const data = points.filter((p) => p[0] >= cut).map(([date, v]) => ({ date, v }));
  const first = points[0]?.[0]?.slice(0, 4);
  const id = `gt-${color.replace(/[^a-z0-9]/gi, "")}`;
  return (
    <div className="mt-1 w-full">
      <div className="flex items-center justify-between gap-1">
        <span className="hidden text-[10px] text-muted-foreground md:inline">추이{period === "all" && first ? ` (${first}~)` : ""}</span>
        <div className="mx-auto flex gap-0.5 whitespace-nowrap md:mx-0">
          {GAUGE_PERIODS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setPeriod(p.key)}
              className={
                "rounded px-1 py-px text-[9px] md:px-1.5 md:text-[10px] " +
                (p.key === period ? "bg-muted font-semibold text-foreground" : "text-muted-foreground hover:text-foreground")
              }
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
      {data.length < 2 ? (
        <Empty height={height} />
      ) : (
        <div style={{ height, width: "100%" }}>
          <ResponsiveContainer>
            <AreaChart data={data} margin={{ top: 4, right: 2, bottom: 0, left: 2 }}>
              <defs>
                <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={color} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <XAxis dataKey="date" hide />
              <YAxis hide domain={score ? [0, 100] : ["auto", "auto"]} />
              {score && <ReferenceLine y={50} stroke="var(--border)" strokeDasharray="2 3" />}
              <Tooltip
                contentStyle={{ ...TOOLTIP, fontSize: 11, padding: "4px 8px" }}
                labelStyle={{ fontSize: 10, color: "var(--muted-foreground)" }}
                formatter={(v) => [`${Number(v).toFixed(score ? 1 : 0)}${unit}`, score ? "점수" : "지수"]}
              />
              <Area type="monotone" dataKey="v" stroke={color} strokeWidth={1.5} fill={`url(#${id})`} dot={false} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
      {data.length >= 2 && (
        <div className="flex justify-between text-[9px] tabular-nums text-muted-foreground md:text-[10px]">
          <span>{data[0].date.slice(0, 7)}~</span>
          <span className="hidden md:inline">
            최저 {Math.min(...data.map((d) => d.v)).toFixed(0)} · 최고 {Math.max(...data.map((d) => d.v)).toFixed(0)}
          </span>
        </div>
      )}
    </div>
  );
}
