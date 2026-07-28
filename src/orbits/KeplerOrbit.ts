import * as THREE from 'three';
import { solveKepler } from '../utils/kepler';
import { auToUnits } from '../utils/scale';

export interface OrbitParams {
  /** Semi-major axis, in AU. */
  semiMajorAxisAU: number;
  /** Eccentricity (0 ≤ e < 1). */
  eccentricity: number;
  /** Inclination, radians (tilt of the orbital plane from the ecliptic). */
  inclination: number;
  /** Longitude of the ascending node Ω, radians. */
  longitudeAscendingNode: number;
  /** Argument of periapsis ω, radians. */
  argumentOfPeriapsis: number;
  /** Sidereal orbital period, in days. */
  periodDays: number;
  /** Epoch t0 (days) at which `meanAnomalyAtEpoch` applies. */
  epoch: number;
  /** Mean anomaly at epoch, radians. */
  meanAnomalyAtEpoch: number;
}

/**
 * Position of a body on a Kepler orbit at simulation time `tDays`.
 *
 * Algorithm:
 *   M = M0 + n·(t − t0),            n = 2π/T            (mean anomaly)
 *   E = solveKepler(M, e)                                (eccentric anomaly)
 *   ν = 2·atan2(√(1+e)·sin(E/2), √(1−e)·cos(E/2))        (true anomaly)
 *   r = a·(1 − e·cosE)                                   (radial distance, AU)
 *   perifocal → ecliptic via rotate-by-ω, rotate-by-i, rotate-by-Ω
 *
 * The result is written into `target` (in scene units = AU × AU_UNIT) and
 * returned, so callers can pass `mesh.position` to avoid allocations.
 */
export class KeplerOrbit {
  public readonly params: OrbitParams;
  /**
   * Scene units per AU for THIS orbit. Derived from the compressed radius of
   * the semi-major axis, then applied uniformly to every point on the ellipse.
   *
   * Applying the non-linear map per-point would warp the ellipse into a
   * non-elliptical curve and move the sun off the focus; scaling the whole
   * ellipse by one factor keeps its shape (and eccentricity) exact while still
   * compressing the spacing *between* orbits.
   */
  public readonly unitsPerAU: number;
  /** Semi-major axis in scene units — handy for camera framing. */
  public readonly displayRadius: number;
  private readonly n: number; // mean motion, rad/day
  private readonly cosΩ: number;
  private readonly sinΩ: number;
  private readonly cosi: number;
  private readonly sini: number;

  constructor(params: OrbitParams) {
    this.params = params;
    this.n = (Math.PI * 2) / params.periodDays;
    this.displayRadius = auToUnits(params.semiMajorAxisAU);
    this.unitsPerAU = this.displayRadius / params.semiMajorAxisAU;
    this.cosΩ = Math.cos(params.longitudeAscendingNode);
    this.sinΩ = Math.sin(params.longitudeAscendingNode);
    this.cosi = Math.cos(params.inclination);
    this.sini = Math.sin(params.inclination);
  }

  positionAt(tDays: number, target = new THREE.Vector3()): THREE.Vector3 {
    const p = this.params;
    const e = p.eccentricity;

    const M = p.meanAnomalyAtEpoch + this.n * (tDays - p.epoch);
    const E = solveKepler(M, e);
    const cosE = Math.cos(E);

    // True anomaly ν.
    const nu = 2 * Math.atan2(
      Math.sqrt(1 + e) * Math.sin(E / 2),
      Math.sqrt(1 - e) * Math.cos(E / 2),
    );

    // Radial distance (AU).
    const r = p.semiMajorAxisAU * (1 - e * cosE);

    // Angle from ascending node in the orbital plane.
    const theta = nu + p.argumentOfPeriapsis;
    const xp = r * Math.cos(theta);
    const yp = r * Math.sin(theta);

    // Apply inclination (tilt about the node line), then rotate by Ω within
    // the ecliptic plane. This yields standard heliocentric ecliptic
    // coordinates with the ecliptic as the XY plane and +Z as the north pole.
    const xi = xp;
    const yi = yp * this.cosi;
    const zi = yp * this.sini;
    const X = xi * this.cosΩ - yi * this.sinΩ;
    const Y = xi * this.sinΩ + yi * this.cosΩ;
    const Z = zi;

    // Map into Three.js world axes. Three's convention is +Y up with the
    // horizontal plane in XZ, so the ecliptic (XY here) becomes XZ and the
    // orbital north pole (+Z) becomes +Y. Without this the whole system would
    // stand on edge and OrbitControls' up-axis would fight the ecliptic.
    const s = this.unitsPerAU;
    return target.set(X * s, Z * s, -Y * s);
  }
}
