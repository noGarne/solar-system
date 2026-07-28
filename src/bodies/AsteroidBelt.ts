import * as THREE from 'three';
import { auToUnits } from '../utils/scale';

/**
 * The main asteroid belt between Mars and Jupiter, drawn as a single
 * InstancedMesh so several thousand rocks cost one draw call.
 *
 * Each asteroid gets its own circular orbit (radius, inclination, phase,
 * scale, tumble). Orbital angle is recomputed per frame on the CPU and written
 * into the instance matrix buffer — at 3000 instances this stays well inside
 * frame budget and keeps the belt visibly in motion with the rest of the system.
 */
export class AsteroidBelt {
  public readonly mesh: THREE.InstancedMesh;
  private readonly count: number;
  private readonly radii: Float32Array;
  private readonly phases: Float32Array;
  private readonly speeds: Float32Array;
  private readonly inclinations: Float32Array;
  private readonly yOffsets: Float32Array;
  private readonly scales: Float32Array;
  private readonly spins: Float32Array;
  private readonly dummy = new THREE.Object3D();

  constructor(count = 3000, innerAU = 2.15, outerAU = 3.3) {
    this.count = count;
    this.radii = new Float32Array(count);
    this.phases = new Float32Array(count);
    this.speeds = new Float32Array(count);
    this.inclinations = new Float32Array(count);
    this.yOffsets = new Float32Array(count);
    this.scales = new Float32Array(count);
    this.spins = new Float32Array(count);

    // A low-poly lumpy rock; instancing means one geometry for the whole belt.
    const geometry = new THREE.IcosahedronGeometry(0.5, 0);
    const pos = geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const j = 0.6 + Math.random() * 0.8;
      pos.setXYZ(i, pos.getX(i) * j, pos.getY(i) * j, pos.getZ(i) * j);
    }
    geometry.computeVertexNormals();

    const material = new THREE.MeshStandardMaterial({
      color: 0x8a7f72,
      roughness: 1.0,
      metalness: 0.0,
      flatShading: true,
    });

    this.mesh = new THREE.InstancedMesh(geometry, material, count);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.raycast = () => {}; // belt is scenery, not a pick target
    this.mesh.frustumCulled = false;

    const colors = new Float32Array(count * 3);
    const tint = new THREE.Color();
    for (let i = 0; i < count; i++) {
      // Bias toward the middle of the belt, thinning at the Kirkwood edges.
      const t = Math.random();
      const rAU = innerAU + (outerAU - innerAU) * (0.5 - Math.cos(Math.PI * t) / 2);
      this.radii[i] = auToUnits(rAU);
      this.phases[i] = Math.random() * Math.PI * 2;
      // Keplerian: angular speed ∝ a^(-3/2). Normalised so 2.5 AU ≈ 1 unit.
      this.speeds[i] = Math.pow(rAU, -1.5) * 0.35;
      this.inclinations[i] = (Math.random() - 0.5) * 0.16;
      this.yOffsets[i] = (Math.random() - 0.5) * 7.0;
      this.scales[i] = 0.35 + Math.random() * 1.5;
      this.spins[i] = Math.random() * Math.PI * 2;

      tint.setHSL(0.08 + Math.random() * 0.04, 0.18, 0.28 + Math.random() * 0.22);
      colors[i * 3 + 0] = tint.r;
      colors[i * 3 + 1] = tint.g;
      colors[i * 3 + 2] = tint.b;
    }
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(colors, 3);
  }

  update(tDays: number): void {
    const d = this.dummy;
    for (let i = 0; i < this.count; i++) {
      const a = this.phases[i] + tDays * this.speeds[i] * 0.01;
      const r = this.radii[i];
      d.position.set(
        r * Math.cos(a),
        this.yOffsets[i] + r * Math.sin(a) * this.inclinations[i],
        r * Math.sin(a),
      );
      d.rotation.set(this.spins[i], a * 2 + this.spins[i], this.spins[i] * 0.5);
      d.scale.setScalar(this.scales[i]);
      d.updateMatrix();
      this.mesh.setMatrixAt(i, d.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
