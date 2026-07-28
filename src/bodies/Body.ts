import * as THREE from 'three';
import type { KeplerOrbit } from '../orbits/KeplerOrbit';

/**
 * Base class for every body in the system. Owns its mesh and (optionally) a
 * Kepler orbit. Each frame, `update` places the body on its orbit at the
 * current simulation time, then delegates to `tick` for body-specific work
 * (spin, shader uniforms, ring animations, …). Simple bodies can be used
 * directly; bodies with custom visuals subclass and override `tick`.
 */
export class Body {
  public readonly name: string;
  public readonly mesh: THREE.Object3D;
  public readonly orbit?: KeplerOrbit;

  constructor(opts: { name: string; mesh: THREE.Object3D; orbit?: KeplerOrbit }) {
    this.name = opts.name;
    this.mesh = opts.mesh;
    this.orbit = opts.orbit;
    this.mesh.name = opts.name;
    this.mesh.userData.body = this; // so Raycaster hits can resolve back to the Body
  }

  /** Advance the body by one frame at simulation time `tDays` (days). */
  update(tDays: number, dt: number): void {
    if (this.orbit) {
      this.orbit.positionAt(tDays, this.mesh.position);
    }
    this.tick(tDays, dt);
  }

  protected tick(_tDays: number, _dt: number): void {
    // overridden by subclasses
  }
}
