import * as THREE from 'three';
import { Body } from './Body';
import { KeplerOrbit } from '../orbits/KeplerOrbit';
import type { BodyDatum } from '../ui/bodyData';
import { loadPlanetTexture } from '../utils/textures';
import {
  gasGiantVertexShader,
  gasGiantFragmentShader,
} from '../shaders/gasGiant.glsl';

const DEG = Math.PI / 180;

/**
 * Cap on apparent spin, in turns per real second.
 *
 * Spin angle is a pure function of simulated time, so at high time-warp it
 * outruns the frame rate: at 10 days/sec Jupiter turns ~145° per frame, and
 * past 180°/frame (Nyquist) a rotating sphere aliases into strobing or
 * apparent reverse rotation. Once the true rate exceeds this cap we stop
 * tracking simulated time exactly and integrate at the cap instead, so the
 * planet keeps turning smoothly and in the correct direction.
 *
 * 10 turns/sec is 60°/frame at 60fps — a 3× margin under Nyquist. Chosen so
 * that nothing is clamped at the default 1 day/sec (the fastest spinner,
 * Jupiter, runs at 2.4 turns/sec there), keeping spin physically exact during
 * normal viewing; the cap only engages at 10 days/sec and above.
 */
const MAX_TURNS_PER_SECOND = 10;

/**
 * A planet. Rocky bodies use a MeshStandardMaterial with a real texture (or a
 * procedural fallback); gas giants use a custom banded-turbulence shader.
 *
 * The mesh is wrapped in a pivot Object3D: the pivot carries the orbital
 * position while the inner mesh carries the axial tilt and spin, so tilt is
 * not disturbed by orbital motion.
 */
export class Planet extends Body {
  public readonly datum: BodyDatum;
  public readonly surface: THREE.Mesh;
  /** Attach moons here so they inherit orbital position but not axial spin. */
  public readonly satelliteAnchor: THREE.Object3D;
  private readonly shaderMaterial?: THREE.ShaderMaterial;
  private realTime = 0;
  /** Accumulated spin angle, and last simulated time, for rate-limited spin. */
  private spin = 0;
  private prevTDays: number | null = null;

  constructor(datum: BodyDatum) {
    const pivot = new THREE.Object3D();
    const orbit = new KeplerOrbit({
      semiMajorAxisAU: datum.semiMajorAxisAU,
      eccentricity: datum.eccentricity,
      inclination: datum.inclination * DEG,
      longitudeAscendingNode: datum.longitudeAscendingNode * DEG,
      argumentOfPeriapsis: datum.argumentOfPeriapsis * DEG,
      periodDays: datum.periodDays,
      epoch: 0,
      meanAnomalyAtEpoch: datum.meanAnomalyAtEpoch * DEG,
    });
    super({ name: datum.name, mesh: pivot, orbit });
    this.datum = datum;

    const geometry = new THREE.SphereGeometry(datum.displayRadius, 48, 48);
    let material: THREE.Material;

    if (datum.kind === 'gas') {
      const palette = Planet.gasPalette(datum.id, datum.color);
      this.shaderMaterial = new THREE.ShaderMaterial({
        vertexShader: gasGiantVertexShader,
        fragmentShader: gasGiantFragmentShader,
        uniforms: {
          uTime: { value: 0 },
          uColorA: { value: palette.a },
          uColorB: { value: palette.b },
          uColorC: { value: palette.c },
          uBandCount: { value: palette.bandCount },
          uTurbulence: { value: palette.turbulence },
          uStormStrength: { value: palette.stormStrength },
          uStormColor: { value: palette.stormColor },
          uLightDir: { value: new THREE.Vector3(0, 0, 0) }, // sun sits at origin
        },
      });
      material = this.shaderMaterial;
    } else {
      const std = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.92,
        metalness: 0.0,
      });
      std.map = loadPlanetTexture(datum.id, datum.color, std, {
        seed: datum.id.length * 7 + datum.diameterKm,
        variance: datum.id === 'earth' ? 0.5 : 0.35,
        craters: datum.id === 'mercury' || datum.id === 'pluto' ? 28 : 0,
      });
      material = std;
    }

    this.surface = new THREE.Mesh(geometry, material);
    this.surface.rotation.z = datum.axialTilt * DEG;
    // Raycast hits land on the surface mesh; point them back at this Body.
    this.surface.userData.body = this;
    pivot.add(this.surface);

    this.satelliteAnchor = new THREE.Object3D();
    pivot.add(this.satelliteAnchor);
  }

  protected tick(tDays: number, dt: number): void {
    this.realTime += dt;

    // Spin: rotationHours may be negative (retrograde). Integrated from the
    // per-frame change in simulated time rather than set from absolute time,
    // so the rate can be clamped without the angle snapping back.
    const rotationsPerDay = 24 / this.datum.rotationHours;
    if (this.prevTDays === null) {
      this.spin = tDays * rotationsPerDay * Math.PI * 2;
    } else {
      const turns = (tDays - this.prevTDays) * rotationsPerDay;
      // Clamp magnitude, keep sign, so retrograde planets still spin backwards.
      const maxTurns = MAX_TURNS_PER_SECOND * dt;
      const limited =
        Math.abs(turns) > maxTurns ? Math.sign(turns) * maxTurns : turns;
      this.spin += limited * Math.PI * 2;
    }
    this.prevTDays = tDays;
    this.surface.rotation.y = this.spin;

    if (this.shaderMaterial) {
      this.shaderMaterial.uniforms.uTime.value = this.realTime;
    }
  }

  /** Per-planet band tuning for the gas-giant shader. */
  private static gasPalette(id: string, base: number) {
    switch (id) {
      case 'jupiter':
        return {
          a: new THREE.Color(0xa8763e),
          b: new THREE.Color(0xe8d9b5),
          c: new THREE.Color(0xfff1d0),
          bandCount: 26,
          turbulence: 0.055,
          stormStrength: 0.9,
          stormColor: new THREE.Color(0xc4552f),
        };
      case 'saturn':
        return {
          a: new THREE.Color(0xc4a86a),
          b: new THREE.Color(0xf0e4bd),
          c: new THREE.Color(0xfff6df),
          bandCount: 18,
          turbulence: 0.03,
          stormStrength: 0.0,
          stormColor: new THREE.Color(0xffffff),
        };
      case 'uranus':
        return {
          a: new THREE.Color(0x7fc4d8),
          b: new THREE.Color(0xbfe9f2),
          c: new THREE.Color(0xe8fbff),
          bandCount: 9,
          turbulence: 0.015,
          stormStrength: 0.0,
          stormColor: new THREE.Color(0xffffff),
        };
      case 'neptune':
        return {
          a: new THREE.Color(0x2d4fa8),
          b: new THREE.Color(0x5c86e0),
          c: new THREE.Color(0xa9c6ff),
          bandCount: 12,
          turbulence: 0.045,
          stormStrength: 0.55,
          stormColor: new THREE.Color(0x16255c), // Great Dark Spot
        };
      default:
        return {
          a: new THREE.Color(base).multiplyScalar(0.7),
          b: new THREE.Color(base),
          c: new THREE.Color(0xffffff),
          bandCount: 14,
          turbulence: 0.03,
          stormStrength: 0.0,
          stormColor: new THREE.Color(0xffffff),
        };
    }
  }
}
