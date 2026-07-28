// Solve Kepler's equation  M = E - e·sin(E)  for the eccentric anomaly E,
// given mean anomaly M (radians) and eccentricity e (0 ≤ e < 1).
// Newton-Raphson; for planetary eccentricities it converges in ≤ 8 iterations.

export function solveKepler(M: number, e: number, tol = 1e-6): number {
  // Normalize M into [-π, π] to keep the initial guess well-behaved.
  let m = M % (2 * Math.PI);
  if (m > Math.PI) m -= 2 * Math.PI;
  if (m < -Math.PI) m += 2 * Math.PI;

  let E = m + e * Math.sin(m); // good starting point
  for (let i = 0; i < 8; i++) {
    const f = E - e * Math.sin(E) - m;
    const fp = 1 - e * Math.cos(E);
    const dE = f / fp;
    E -= dE;
    if (Math.abs(dE) < tol) break;
  }
  return E;
}
