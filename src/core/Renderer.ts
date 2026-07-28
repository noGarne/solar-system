import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/**
 * Wraps WebGLRenderer + an EffectComposer pipeline:
 *   RenderPass → UnrealBloom (only the sun, threshold 0.85) → OutputPass.
 * ACES filmic tone mapping is applied at the OutputPass stage, so the bloom
 * pass operates on linear HDR colour (sun emissive >1.0 blooms; planets <1.0
 * do not).
 */
export class Renderer {
  public readonly webgl: THREE.WebGLRenderer;
  private readonly composer: EffectComposer;

  constructor(
    scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    container: HTMLElement,
  ) {
    this.webgl = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.webgl.setSize(window.innerWidth, window.innerHeight);
    this.webgl.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.webgl.toneMapping = THREE.ACESFilmicToneMapping;
    this.webgl.toneMappingExposure = 1.0;
    container.appendChild(this.webgl.domElement);

    this.composer = new EffectComposer(this.webgl);
    this.composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.85, // strength
      0.55, // radius
      0.85, // threshold — only very bright (sun) emits bloom
    );
    this.composer.addPass(bloom);
    this.composer.addPass(new OutputPass());

    window.addEventListener('resize', this.onResize);
  }

  render(): void {
    this.composer.render();
  }

  private onResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.webgl.setSize(window.innerWidth, window.innerHeight);
    this.composer.setSize(window.innerWidth, window.innerHeight);
  };
}
