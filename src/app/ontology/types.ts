import type { StockRow } from "../api/ontology/stocks/route";

/** One stock on the client: universe attributes + factor regression output. */
export type ClientStock = {
  ticker: string;
  name: string;
  sector: string;
  industry: string | null;
  index: string | null;
  core: boolean;
  dv: number | null;
  beta: number[] | null;
  t: number[] | null;
  r2: number | null;
  peers: Array<[string, number]> | null;
};

export function fromRow(r: StockRow): ClientStock {
  return {
    ticker: r[0],
    name: r[1],
    sector: r[2],
    industry: r[3],
    index: r[4],
    core: r[5] === 1,
    dv: r[6],
    beta: r[7],
    t: r[8],
    r2: r[9],
    peers: r[10],
  };
}
