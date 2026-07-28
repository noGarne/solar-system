// Artistic scaling.
//
// The real solar system cannot be shown to scale: Pluto sits ~100× further out
// than Mercury, so at any camera distance that frames the outer planets the
// inner ones collapse into a single pixel. Two independent transforms fix this:
//
//  * Distance uses a POWER-LAW compression, squashing the 0.39–39.5 AU range
//    from 100:1 down to ~5.8:1 on screen while strictly preserving ordering
//    and keeping neighbouring orbits visually distinct.
//  * Body radii are curated per-body in `bodyData.ts` (also compressed).
//
// Orbital PERIODS are left untouched (real values, in days), so relative
// speeds still obey Kepler's third law — the physics on display stays honest
// even though the geometry is stylised.

/** Scene units at 1 AU after compression. */
const BASE = 120;

/**
 * Strength of the compression. 0 → linear (true distances); 1 → pure log.
 * 0.62 keeps the inner system comfortably spread while pulling Neptune and
 * Pluto into frame.
 */
const COMPRESSION = 0.62;

/** Sun display radius in scene units. */
export const SUN_RADIUS = 12;

/**
 * Map a distance in AU to scene units.
 *
 * r(au) = BASE · au^(1 − COMPRESSION)
 *
 * A power law rather than a raw logarithm: it is exactly monotonic, has no
 * singularity at small AU, and turns the 100:1 Mercury→Pluto span into
 * 100^0.38 ≈ 5.8:1. It is also cheap and invertible, which the camera rig
 * uses when choosing framing distances.
 */
export const auToUnits = (au: number): number =>
  BASE * Math.pow(au, 1 - COMPRESSION);

/** Inverse of `auToUnits`, for camera framing math. */
export const unitsToAu = (units: number): number =>
  Math.pow(units / BASE, 1 / (1 - COMPRESSION));
