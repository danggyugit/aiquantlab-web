"use client";

import type { Points, RegimeEpisode } from "@/lib/intel";

const W = 880;
const H = 170;
const PAD = { l: 34, r: 8, t: 10, b: 30 };
const QUAD_FILL: Record<string, string> = {
  goldilocks: "rgba(16,185,129,0.14)",
  reflation: "rgba(234,179,8,0.14)",
  stagflation: "rgba(239,68,68,0.14)",
  disinflation: "rgba(59,130,246,0.14)",
};
const QUAD_KO: Record<string, string> = {
  goldilocks: "경기↑ 물가↓",
  reflation: "경기↑ 물가↑",
  stagflation: "경기↓ 물가↑",
  disinflation: "경기↓ 물가↓",
};

/**
 * Distance of every past week to today (higher = more alike, so the y axis is
 * flipped), the growth/inflation quadrant as a background strip, and the 8
 * chosen analogs as numbered markers.
 */
export function Timeline({
  timeline,
  episodes,
  quadrants,
  selected,
  onSelect,
}: {
  timeline: Points;
  episodes: RegimeEpisode[];
  quadrants: Array<[string, string | null]>;
  selected: number;
  onSelect: (i: number) => void;
}) {
  if (timeline.length < 2) return null;
  const t0 = Date.parse(timeline[0][0]);
  const t1 = Date.parse(timeline[timeline.length - 1][0]) + 365 * 864e5; // room for the excluded last year
  const ds = timeline.map((p) => p[1]);
  const dMin = Math.min(...ds);
  const dMax = Math.min(Math.max(...ds), dMin + 3);
  const x = (d: string) => PAD.l + ((Date.parse(d) - t0) / (t1 - t0)) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + ((Math.min(v, dMax) - dMin) / (dMax - dMin)) * (H - PAD.t - PAD.b - 8);
  const path = timeline.map((p, i) => `${i ? "L" : "M"}${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join("");
  const years = Array.from(new Set(timeline.map((p) => p[0].slice(0, 4)))).filter((yy) => Number(yy) % 3 === 0);
  const qy = H - PAD.b + 2;

  return (
    <div className="flex flex-col gap-1">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        <text x={2} y={PAD.t + 8} fontSize="9" fill="currentColor" opacity="0.6">
          비슷
        </text>
        <text x={2} y={H - PAD.b - 4} fontSize="9" fill="currentColor" opacity="0.6">
          다름
        </text>
        {quadrants.map(([d, q], i) => {
          const next = quadrants[i + 1]?.[0];
          if (!q || !next) return null;
          return <rect key={d} x={x(d)} width={Math.max(0.5, x(next) - x(d))} y={qy} height={6} fill={QUAD_FILL[q]?.replace("0.14", "0.7")} />;
        })}
        <path d={path} fill="none" stroke="currentColor" strokeWidth="1" opacity="0.7" />
        {episodes.map((e, i) => {
          const pt = timeline.find((p) => p[0] === e.date);
          if (!pt) return null;
          const cx = x(e.date);
          const cy = y(pt[1]);
          return (
            <g key={e.date} onClick={() => onSelect(i)} className="cursor-pointer">
              <circle cx={cx} cy={cy} r={selected === i ? 7 : 5.5} fill={selected === i ? "rgb(99,102,241)" : "rgb(251,146,60)"} />
              <text x={cx} y={cy + 3} fontSize="8" textAnchor="middle" fill="white" fontWeight="bold">
                {i + 1}
              </text>
              <title>{`${e.date} ${e.label ?? ""}`}</title>
            </g>
          );
        })}
        <rect
          x={x(timeline[timeline.length - 1][0])}
          width={W - PAD.r - x(timeline[timeline.length - 1][0])}
          y={PAD.t}
          height={H - PAD.t - PAD.b}
          fill="currentColor"
          opacity="0.06"
        />
        <text x={W - PAD.r - 4} y={H - PAD.b - 4} fontSize="9" textAnchor="end" fill="currentColor" opacity="0.6">
          최근 1년 제외
        </text>
        {years.map((yy) => (
          <text key={yy} x={x(`${yy}-01-01`)} y={H - 4} fontSize="10" fill="currentColor" opacity="0.6" textAnchor="middle">
            {yy}
          </text>
        ))}
      </svg>
      <div className="flex flex-wrap gap-3 text-[11px] text-muted-foreground">
        <span>선이 위로 갈수록 지금과 닮은 주 · 아래 띠 = 그 시기의 경기·물가 국면</span>
        {Object.entries(QUAD_KO).map(([k, label]) => (
          <span key={k} className="flex items-center gap-1">
            <span className="inline-block h-2 w-3 rounded-sm" style={{ background: QUAD_FILL[k].replace("0.14", "0.7") }} />
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
