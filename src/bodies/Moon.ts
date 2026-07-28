import * as THREE from 'three';
import { Body } from './Body';
import type { MoonDatum } from '../ui/bodyData';
import { makeRockyTexture } from '../utils/textures';

const DEG = Math.PI / 180;

/**
 * A moon. Unlike planets, moons orbit their parent on a simple inclined
 * circle in the parent's local frame — the parent's `satelliteAnchor` supplies
 * the heliocentric position, so no Kepler solve is needed here.
 */
export class Moon extends Body {
  public readonly datum: MoonDatum;

  constructor(datum: MoonDatum) {
    const material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0,
      map: makeRockyTexture(datum.color, {
        seed: datum.id.length * 11 + datum.diameterKm,
        variance: 0.42,
        craters: datum.id === 'callisto' ? 40 : 18,
        width: 256,
      }),
    });
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(datum.displayRadius, 24, 24),
      material,
    );
    super({ name: datum.name, mesh });
    this.datum = datum;
    mesh.userData.body = this;
  }

  protected tick(tDays: number, _dt: number): void {
    const angle = (tDays / this.datum.periodDays) * Math.PI * 2;
    const r = this.datum.orbitRadius;
    const inc = this.datum.inclination * DEG;
    // Orbit in the XZ plane (Three.js horizontal), tilted by the inclination,
    // matching the ecliptic mapping used by KeplerOrbit.
    this.mesh.position.set(
      r * Math.cos(angle),
      r * Math.sin(angle) * Math.sin(inc),
      -r * Math.sin(angle) * Math.cos(inc),
    );
    // Tidally locked: same face toward the parent.
    this.mesh.rotation.y = -angle;
  }
}
