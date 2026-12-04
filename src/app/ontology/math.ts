/**
 * Scenario maths for the ontology simulator.
 *
 * Shock propagation: given shocks on a subset S of factors, the expected moves
 * of all factors under a zero-mean Gaussian with covariance Σ are
 *     E[f | f_S = s] = Σ[:, S] · Σ[S, S]⁻¹ · s
 * (same as mi.analytics.ontology.conditional_moves in market-intel-data).
 * Predicted return of a sector/industry/stock = Σ_k beta_k · move_k.
 */

/** Solve A x = b for small dense systems (Gaussian elimination, partial pivoting). */
export function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    const d = M[c][c] || 1e-12;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / d;
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row[n] / (row[i] || 1e-12));
}

/**
 * Full factor move vector.
 * @param shock   user-set factor moves (key → value); zero/absent = not shocked
 * @param cov     regime covariance (null = direct effects only, others stay 0)
 */
export function propagate(keys: string[], shock: Record<string, number>, cov: number[][] | null): number[] {
  const S = keys.map((k, i) => [k, i] as const).filter(([k]) => (shock[k] ?? 0) !== 0);
  if (S.length === 0) return keys.map(() => 0);
  if (!cov) return keys.map((k) => shock[k] ?? 0);
  const idx = S.map(([, i]) => i);
  const s = S.map(([k]) => shock[k]);
  const w = solve(
    idx.map((i) => idx.map((j) => cov[i][j])),
    s,
  );
  return keys.map((k, r) => {
    if ((shock[k] ?? 0) !== 0) return shock[k];
    return idx.reduce((acc, j, c) => acc + cov[r][j] * w[c], 0);
  });
}

export function dot(beta: number[], moves: Array<number | null>): number {
  let s = 0;
  for (let i = 0; i < beta.length; i++) s += beta[i] * (moves[i] ?? 0);
  return s;
}

export function corr(a: number[], b: number[]): number | null {
  const n = a.length;
  if (n < 3) return null;
  const ma = a.reduce((x, y) => x + y, 0) / n;
  const mb = b.reduce((x, y) => x + y, 0) / n;
  let sab = 0;
  let saa = 0;
  let sbb = 0;
  for (let i = 0; i < n; i++) {
    sab += (a[i] - ma) * (b[i] - mb);
    saa += (a[i] - ma) ** 2;
    sbb += (b[i] - mb) ** 2;
  }
  return saa && sbb ? sab / Math.sqrt(saa * sbb) : null;
}
