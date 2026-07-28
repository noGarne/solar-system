import * as THREE from 'three';
import { ringVertexShader, ringFragmentShader } from '../shaders/ring.glsl';

/**
 * Saturn's ring system: a flat annulus with a procedural radial shader
 * (ringlets, Cassini Division, Encke gap, planet shadow). Added to the
 * planet's tilted surface mesh so it shares the axial tilt, and rotated flat
 * into the equatorial plane.
 */
export class SaturnRing {
  public readonly mesh: THREE.Mesh;
  private readonly material: THREE.ShaderMaterial;
  private readonly planetWorldPos = new THREE.Vector3();

  constructor(planetRadius: number) {
    const inner = planetRadius * 1.28;
    const outer = planetRadius * 2.35;
    // Radial segments matter more than angular ones for a shaded annulus,
    // but the shader works off world distance, so a modest grid suffices.
    const geometry = new THREE.RingGeometry(inner, outer, 192, 8);

    this.material = new THREE.ShaderMaterial({
      vertexShader: ringVertexShader,
      fragmentShader: ringFragmentShader,
      uniforms: {
        uColorInner: { value: new THREE.Color(0x9c8a6a) },
        uColorOuter: { value: new THREE.Color(0xe9dcc0) },
        uInnerRadius: { value: inner },
        uOuterRadius: { value: outer },
        uPlanetPos: { value: new THREE.Vector3() },
        uPlanetRadius: { value: planetRadius },
        uSunPos: { value: new THREE.Vector3(0, 0, 0) },
      },
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    this.mesh = new THREE.Mesh(geometry, this.material);
    // RingGeometry is built in the XY plane; lay it flat into XZ.
    this.mesh.rotation.x = Math.PI / 2;
    this.mesh.raycast = () => {}; // not pickable
  }

  /** Feed the shader the planet's current world position for the shadow term. */
  update(planet: THREE.Object3D): void {
    planet.getWorldPosition(this.planetWorldPos);
    this.material.uniforms.uPlanetPos.value.copy(this.planetWorldPos);
  }
}
