import { NextResponse } from "next/server";
import { getIntelUniverse, getOntologyStocks } from "@/lib/intel";

export const revalidate = 600;

/**
 * Stock layer of the ontology for the /ontology client: universe attributes
 * (name, sector, industry, index) joined with factor betas and peers.
 *
 * Served separately so the page's first load stays small; the browser fetches
 * this (~0.5 MB gzip-friendly JSON) only once the page is open.
 *
 * Row: [ticker, name, sector, industry, index, core(0/1), dollarVolumeM,
 *       betas | null, tstats | null, r2 | null, peers | null]
 */
export type StockRow = [
  string,
  string,
  string,
  string | null,
  string | null,
  0 | 1,
  number | null,
  number[] | null,
  number[] | null,
  number | null,
  Array<[string, number]> | null,
];

export async function GET() {
  const [universe, stocks] = await Promise.all([getIntelUniverse(), getOntologyStocks()]);
  if (!universe || !stocks) {
    return NextResponse.json({ error: "data not ready" }, { status: 503 });
  }
  const exp = new Map(stocks.stocks.map((s) => [s.ticker, s]));
  const rows: StockRow[] = universe.members.map((m) => {
    const e = exp.get(m.ticker);
    return [
      m.ticker,
      m.name.length > 48 ? `${m.name.slice(0, 47)}…` : m.name,
      m.sector,
      m.industry,
      m.index,
      m.tier === "core" ? 1 : 0,
      m.dollar_volume_m,
      e?.b ?? null,
      e?.t ?? null,
      e?.r2 ?? null,
      e?.peers ?? null,
    ];
  });
  return NextResponse.json(
    { factors: stocks.factors, t_significant: stocks.t_significant, rows },
    { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=86400" } },
  );
}
