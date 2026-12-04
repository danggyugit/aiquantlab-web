/**
 * Server-rendered SVG visuals (no client JS): score gauge, sparkline, score bar.
 */
import { cn } from "@/lib/utils";
import type { Points } from "@/lib/intel";

/** Colour along a 0-100 scale. `invert` makes high = red (e.g. overheating). */
export function scoreColor(score: number, invert = false): string {
  const s = invert ? 100 - score : score;
  if (s >= 65) return "oklch(0.777 0.152 163.223)"; // emerald
  if (s >= 50) return "oklch(0.8 0.15 130)";        // lime
  if (s >= 35) return "oklch(0.828 0.189 84.429)";  // amber
  if (s >= 20) return "oklch(0.75 0.18 50)";        // orange
  return "oklch(0.704 0.191 22.216)";               // red
}

/** Semicircle gauge 0-100. */
export function ScoreGauge({
  score,
  invert = false,
  className,
}: {
  score: number;
  invert?: boolean;
  className?: string;
}) {
  const r = 70;
  const cx = 90;
  const cy = 86;
  const clamped = Math.max(0, Math.min(100, score));
  const angle = Math.PI * (1 - clamped / 100);
  const x = cx + r * Math.cos(angle);
  const y = cy - r * Math.sin(angle);
  const largeArc = 0;
  const color = scoreColor(clamped, invert);
  return (
    <svg viewBox="0 0 180 100" className={cn("h-auto w-full max-w-[180px]", className)} role="img" aria-label={`${clamped.toFixed(0)}점`}>
      <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`} fill="none" stroke="var(--border)" strokeWidth={14} strokeLinecap="round" />
      {clamped > 0 && (
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 ${largeArc} 1 ${x.toFixed(2)} ${y.toFixed(2)}`}
          fill="none"
          stroke={color}
          strokeWidth={14}
          strokeLinecap="round"
        />
      )}
      <text x={cx} y={cy - 12} textAnchor="middle" className="fill-foreground" fontSize={34} fontWeight={700}>
        {clamped.toFixed(0)}
      </text>
      <text x={cx - r} y={cy + 12} textAnchor="middle" className="fill-muted-foreground" fontSize={9}>0</text>
      <text x={cx + r} y={cy + 12} textAnchor="middle" className="fill-muted-foreground" fontSize={9}>100</text>
    </svg>
  );
}

/** Tiny trend line. Uses the trailing `last` points. */
export function Sparkline({
  points,
  last = 104,
  width = 96,
  height = 28,
  color = "var(--chart-1)",
  className,
}: {
  points: Points | undefined;
  last?: number;
  width?: number;
  height?: number;
  color?: string;
  className?: string;
}) {
  const pts = (points ?? []).slice(-last);
  if (pts.length < 2) return <div style={{ width, height }} className={className} />;
  const vals = pts.map((p) => p[1]);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const d = pts
    .map((p, i) => {
      const x = (i / (pts.length - 1)) * width;
      const y = height - 2 - ((p[1] - min) / span) * (height - 4);
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} className={className} aria-hidden>
      <path d={d} fill="none" stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
    </svg>
  );
}

/** Horizontal 0-100 bar for a score component. */
export function ScoreBar({ score, invert = false }: { score: number | null; invert?: boolean }) {
  if (score === null) return <div className="h-2 w-full rounded-full bg-border/40" />;
  return (
    <div className="relative h-2 w-full rounded-full bg-border/40">
      <div
        className={cn("absolute left-0 top-0 h-2 rounded-full")}
        style={{ width: `${Math.max(2, score)}%`, background: scoreColor(score, invert) }}
      />
      <div className="absolute top-[-2px] h-3 w-px bg-muted-foreground/60" style={{ left: "50%" }} />
    </div>
  );
}
