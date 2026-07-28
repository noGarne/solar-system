import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { easeInOutCubic } from '../utils/easing';
import type { Body } from '../bodies/Body';

/**
 * Camera + OrbitControls, with a focus/follow mode on top.
 *
 * Free mode      — OrbitControls around the sun; drag, scroll, right-drag pan.
 * Focus mode     — the controls target is pinned to a moving body every frame,
 *                  so zooming and orbiting happen around that body while it
 *                  continues along its orbit.
 * Transition     — a 1.4 s eased flight that interpolates BOTH the camera
 *                  position and the controls target, re-evaluating the moving
 *                  destination each frame so the arrival is not stale.
 */
export class CameraRig {
  public readonly camera: THREE.PerspectiveCamera;
  /** Created by `attach()` once the canvas exists. */
  public controls!: OrbitControls;
  public focused: Body | null = null;

  private tweenT = 0;
  private tweenDuration = 0;
  private tweening = false;
  private readonly fromPos = new THREE.Vector3();
  private readonly fromTarget = new THREE.Vector3();
  private pendingFocus: Body | null = null;
  /** Desired camera offset from the focused body, in world space. */
  private readonly focusOffset = new THREE.Vector3();
  private readonly bodyPos = new THREE.Vector3();
  private readonly desiredPos = new THREE.Vector3();

  /** Fired when the focus target changes (including release to free mode). */
  public onFocusChange?: (body: Body | null) => void;

  constructor() {
    this.camera = new THREE.PerspectiveCamera(
      55,
      window.innerWidth / window.innerHeight,
      0.05,
      40000,
    );
    this.camera.position.set(0, 420, 760);

    window.addEventListener('resize', this.onResize);
  }

  /**
   * Bind the orbit controls to the WebGL canvas.
   *
   * This MUST be the canvas, not the app container. OrbitControls calls
   * setPointerCapture() on pointerdown; bound to an ancestor of the UI, a
   * press on a button bubbles up and gets captured, so the matching pointerup
   * is retargeted to that ancestor. The browser then dispatches `click` to the
   * nearest common ancestor of down and up rather than to the button — and no
   * UI control ever fires. Splitting construction from binding lets main.ts
   * create the camera, hand it to the Renderer, and bind to the canvas the
   * Renderer produced.
   */
  attach(canvas: HTMLCanvasElement): void {
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.rotateSpeed = 0.55;
    this.controls.panSpeed = 0.6;
    this.controls.zoomSpeed = 0.9;
    this.controls.minDistance = 1.5;
    this.controls.maxDistance = 3000;
    this.controls.target.set(0, 0, 0);
    this.controls.update();
  }

  /**
   * Framing distance as a multiple of the body's radius.
   *
   * `inspect` — clicking a body to look at it up close.
   * `survey`  — the guided tour: pulled back far enough that the whole sphere
   *             sits in roughly the middle quarter of the frame and the CSS2D
   *             label above it stays comfortably on-screen. At the inspect
   *             distance the label anchor projects to ~80% of the half-frame
   *             height and clips at the top edge.
   */
  static readonly FRAMING = { inspect: 4.2, survey: 7.5 } as const;

  /**
   * Fly to `body` and follow it. The framing distance scales with the body's
   * visible radius so both Pluto and Jupiter fill a similar part of the frame.
   */
  focus(body: Body, framing: number = CameraRig.FRAMING.inspect): void {
    const radius = CameraRig.radiusOf(body);
    const distance = Math.max(radius * framing, 2.2);

    body.mesh.getWorldPosition(this.bodyPos);

    // Approach from the sunlit side and slightly above the ecliptic, so the
    // planet arrives lit rather than as a silhouette.
    const sunward = this.bodyPos.clone().normalize();
    if (sunward.lengthSq() < 1e-6) sunward.set(0, 0, 1); // the sun itself
    this.focusOffset
      .copy(sunward)
      .multiplyScalar(distance * 0.82)
      .add(new THREE.Vector3(0, distance * 0.42, 0));

    this.pendingFocus = body;
    this.beginTween(1.4);
    this.onFocusChange?.(body);
  }

  /** Release focus and drift back to a system-wide view. */
  release(): void {
    if (!this.focused && !this.pendingFocus) return;
    this.pendingFocus = null;
    this.focused = null;
    this.beginTween(1.2);
    this.onFocusChange?.(null);
  }

  private beginTween(duration: number): void {
    this.fromPos.copy(this.camera.position);
    this.fromTarget.copy(this.controls.target);
    this.tweenT = 0;
    this.tweenDuration = duration;
    this.tweening = true;
  }

  update(dt: number): void {
    if (this.tweening) {
      this.tweenT = Math.min(this.tweenT + dt / this.tweenDuration, 1);
      const k = easeInOutCubic(this.tweenT);

      if (this.pendingFocus) {
        // Re-read the destination each frame: the body keeps moving during
        // the flight, so a precomputed endpoint would arrive off-target.
        this.pendingFocus.mesh.getWorldPosition(this.bodyPos);
        this.desiredPos.copy(this.bodyPos).add(this.focusOffset);
        this.camera.position.lerpVectors(this.fromPos, this.desiredPos, k);
        this.controls.target.lerpVectors(this.fromTarget, this.bodyPos, k);
      } else {
        // Returning to the system view.
        this.desiredPos.set(0, 420, 760);
        this.bodyPos.set(0, 0, 0);
        this.camera.position.lerpVectors(this.fromPos, this.desiredPos, k);
        this.controls.target.lerpVectors(this.fromTarget, this.bodyPos, k);
      }

      if (this.tweenT >= 1) {
        this.tweening = false;
        this.focused = this.pendingFocus;
        this.pendingFocus = null;
      }
    } else if (this.focused) {
      // Follow: translate the camera by the body's per-frame delta so the user
      // keeps whatever orbit/zoom they have set while the body moves.
      this.focused.mesh.getWorldPosition(this.bodyPos);
      const delta = this.bodyPos.clone().sub(this.controls.target);
      this.controls.target.copy(this.bodyPos);
      this.camera.position.add(delta);
    }

    this.controls.update();
  }

  /** Visible radius in scene units. Public so dev harnesses can assert framing. */
  static radiusOf(body: Body): number {
    const anyBody = body as unknown as {
      datum?: { displayRadius?: number };
      mesh: THREE.Object3D;
    };
    if (anyBody.datum?.displayRadius) return anyBody.datum.displayRadius;
    // The sun (or anything without a datum): derive from its geometry.
    const mesh = body.mesh as THREE.Mesh;
    const geom = mesh.geometry as THREE.SphereGeometry | undefined;
    return geom?.parameters?.radius ?? 10;
  }

  private onResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
  };
}
