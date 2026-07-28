import * as THREE from 'three';
import { sunVertexShader, sunFragmentShader } from '../shaders/sun.glsl';
import { Body } from './Body';

/**
 * The sun: a ShaderMaterial sphere with animated noise granulation + a
 * Fresnel corona, plus an additive halo sprite for scale. Emits >1.0 so the
 * bloom pass picks it up. Carries the scene's sole PointLight.
 *
 * The shader animates on real elapsed time (not simulation days) so the
 * surface keeps shimmering even when time is paused.
 */
export class Sun extends Body {
  private readonly material: THREE.ShaderMaterial;
  private realTime = 0;

  constructor(radius: number) {
    const material = new THREE.ShaderMaterial({
      vertexShader: sunVertexShader,
      fragmentShader: sunFragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uColorHot: { value: new THREE.Color(0xfff4d6) },
        uColorMid: { value: new THREE.Color(0xffae42) },
        uColorCool: { value: new THREE.Color(0xc2421c) },
      },
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 64), material);
    super({ name: 'Sun', mesh });
    mesh.frustumCulled = false;
    this.material = material;

    // The only light source — planets are lit purely by this. decay=0 so
    // intensity is constant with distance (artistic, avoids dark outer planets).
    mesh.add(new THREE.PointLight(0xfff0d8, 3.0, 0, 0));

    // Soft additive halo, larger than the disc, for a convincing glow.
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: Sun.makeHaloTexture(),
        color: 0xffb866,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    halo.scale.setScalar(radius * 6);
    mesh.add(halo);
  }

  protected tick(_tDays: number, dt: number): void {
    this.realTime += dt;
    this.material.uniforms.uTime.value = this.realTime;
  }

  private static makeHaloTexture(): THREE.Texture {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2,
    );
    grad.addColorStop(0.0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.15, 'rgba(255,236,200,0.6)');
    grad.addColorStop(0.5, 'rgba(255,160,80,0.12)');
    grad.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
}
