import * as THREE from 'three';
import type { Body } from '../bodies/Body';

/**
 * Click-to-pick. Distinguishes a click from a drag (OrbitControls uses the
 * same mouse button) by requiring the pointer to move less than a few pixels
 * between down and up.
 *
 * Planets are small on screen at system scale, so the raycaster gets a
 * generous threshold and a fallback: if nothing is hit directly, the nearest
 * body within a screen-space radius wins.
 */
export class Input {
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly downPos = new THREE.Vector2();
  private downTime = 0;
  private readonly projected = new THREE.Vector3();

  constructor(
    private readonly domElement: HTMLElement,
    private readonly camera: THREE.PerspectiveCamera,
    private readonly pickables: THREE.Object3D[],
    private readonly bodies: Body[],
    private readonly onPick: (body: Body | null) => void,
  ) {
    domElement.addEventListener('pointerdown', this.handleDown);
    domElement.addEventListener('pointerup', this.handleUp);
    window.addEventListener('keydown', this.handleKey);
  }

  private handleDown = (e: PointerEvent): void => {
    this.downPos.set(e.clientX, e.clientY);
    this.downTime = performance.now();
  };

  private handleUp = (e: PointerEvent): void => {
    // Ignore anything that was a camera drag rather than a click.
    const moved = Math.hypot(e.clientX - this.downPos.x, e.clientY - this.downPos.y);
    if (moved > 5 || performance.now() - this.downTime > 600) return;
    if (e.button !== 0) return;

    const rect = this.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const hits = this.raycaster.intersectObjects(this.pickables, false);
    if (hits.length > 0) {
      const body = this.resolveBody(hits[0].object);
      if (body) {
        this.onPick(body);
        return;
      }
    }

    // Fallback: nearest body within ~28 px of the cursor. Without this, distant
    // planets are nearly impossible to click at system scale.
    const near = this.nearestOnScreen(e.clientX - rect.left, e.clientY - rect.top, rect);
    this.onPick(near);
  };

  private handleKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') this.onPick(null);
  };

  private resolveBody(object: THREE.Object3D): Body | null {
    let o: THREE.Object3D | null = object;
    while (o) {
      if (o.userData.body) return o.userData.body as Body;
      o = o.parent;
    }
    return null;
  }

  private nearestOnScreen(
    px: number,
    py: number,
    rect: DOMRect,
    maxDistPx = 28,
  ): Body | null {
    let best: Body | null = null;
    let bestDist = maxDistPx;
    for (const body of this.bodies) {
      body.mesh.getWorldPosition(this.projected);
      this.projected.project(this.camera);
      if (this.projected.z > 1) continue; // behind the camera
      const sx = ((this.projected.x + 1) / 2) * rect.width;
      const sy = ((1 - this.projected.y) / 2) * rect.height;
      const d = Math.hypot(sx - px, sy - py);
      if (d < bestDist) {
        bestDist = d;
        best = body;
      }
    }
    return best;
  }

  dispose(): void {
    this.domElement.removeEventListener('pointerdown', this.handleDown);
    this.domElement.removeEventListener('pointerup', this.handleUp);
    window.removeEventListener('keydown', this.handleKey);
  }
}
