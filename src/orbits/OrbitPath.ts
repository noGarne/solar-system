import * as THREE from 'three';
import { KeplerOrbit } from './KeplerOrbit';

/**
 * A faint closed line tracing a body's full orbit, sampled uniformly in mean
 * anomaly over one period. Cheap to build once; toggled visible/hidden by the
 * UI, never recomputed per frame.
 */
export class OrbitPath {
  public readonly object: THREE.LineLoop;

  constructor(orbit: KeplerOrbit, color = 0x5577aa, segments = 256) {
    const points: THREE.Vector3[] = [];
    const T = orbit.params.periodDays;
    for (let s = 0; s < segments; s++) {
      const t = (s / segments) * T;
      points.push(orbit.positionAt(t));
    }
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const material = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    this.object = new THREE.LineLoop(geometry, material);
    this.object.raycast = () => {}; // orbits are not pickable
  }
}
