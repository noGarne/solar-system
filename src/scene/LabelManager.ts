import * as THREE from 'three';
import {
  CSS2DRenderer,
  CSS2DObject,
} from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import type { Body } from '../bodies/Body';
import { PLANETS, MOONS, SUN_DATUM } from '../ui/bodyData';

interface LabelEntry {
  body: Body;
  object: CSS2DObject;
  element: HTMLElement;
  /** Scene-unit radius, used to offset the label above the body. */
  radius: number;
  /** Moons are hidden unless the camera is close. */
  minor: boolean;
  /** Apparent angular size this frame — doubles as the priority for collision resolution. */
  apparent: number;
  /** Opacity the distance rule alone would give, before collision culling. */
  wanted: number;
  /** Screen-space box, filled in during the collision pass. */
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Extra screen-space gap required between two label boxes, in pixels. */
const PAD = 4;

/**
 * Name labels rendered as DOM elements via CSS2DRenderer, so text stays crisp
 * at any zoom. Labels fade with distance and moon labels only appear once the
 * camera is near their parent, which keeps the wide view uncluttered. A
 * screen-space collision pass then hides labels that would overlap, so pairs
 * like Jupiter/Saturn near conjunction do not print on top of each other.
 */
export class LabelManager {
  public readonly renderer: CSS2DRenderer;
  private readonly entries: LabelEntry[] = [];
  private readonly worldPos = new THREE.Vector3();
  private readonly screenPos = new THREE.Vector3();
  private visible = true;

  constructor(container: HTMLElement, bodies: Body[]) {
    this.renderer = new CSS2DRenderer();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    const el = this.renderer.domElement;
    el.style.position = 'absolute';
    el.style.top = '0';
    el.style.left = '0';
    el.style.pointerEvents = 'none';
    container.appendChild(el);

    const radiusById = new Map<string, number>();
    for (const p of PLANETS) radiusById.set(p.name, p.displayRadius);
    for (const m of MOONS) radiusById.set(m.name, m.displayRadius);

    const zhByName = new Map<string, string>();
    for (const p of PLANETS) zhByName.set(p.name, p.nameZh);
    for (const m of MOONS) zhByName.set(m.name, m.nameZh);
    zhByName.set('Sun', SUN_DATUM.nameZh);

    const moonNames = new Set(MOONS.map((m) => m.name));

    for (const body of bodies) {
      const element = document.createElement('div');
      element.className = 'body-label';
      const zh = zhByName.get(body.name) ?? body.name;
      element.innerHTML = `<span class="zh">${zh}</span><span class="en">${body.name}</span>`;

      const object = new CSS2DObject(element);
      const radius = radiusById.get(body.name) ?? 12;
      object.position.set(0, radius * 1.5 + 1.5, 0);
      body.mesh.add(object);

      this.entries.push({
        body,
        object,
        element,
        radius,
        minor: moonNames.has(body.name),
        apparent: 0,
        wanted: 0,
        x: 0,
        y: 0,
        w: 0,
        h: 0,
      });
    }

    window.addEventListener('resize', this.onResize);
  }

  update(camera: THREE.PerspectiveCamera): void {
    if (!this.visible) return;

    const halfW = window.innerWidth / 2;
    const halfH = window.innerHeight / 2;

    // Pass 1 — distance rule. Angular size drives visibility: hide a label once
    // its body is too small on screen to be worth naming.
    for (const entry of this.entries) {
      entry.body.mesh.getWorldPosition(this.worldPos);
      const dist = this.worldPos.distanceTo(camera.position);

      const apparent = entry.radius / dist;
      const threshold = entry.minor ? 0.006 : 0.0012;
      entry.apparent = apparent;
      entry.wanted =
        apparent > threshold
          ? Math.min(1, (apparent / threshold - 1) * 1.6)
          : 0;

      if (entry.wanted <= 0) continue;

      // Project the label anchor (not the body centre) into screen space so the
      // collision boxes match what the user actually sees.
      entry.object.getWorldPosition(this.screenPos);
      this.screenPos.project(camera);
      // Behind the camera: NDC z > 1 means the point is past the far plane or
      // mirrored behind the eye, and projecting those gives bogus positions.
      if (this.screenPos.z > 1) {
        entry.wanted = 0;
        continue;
      }
      entry.x = this.screenPos.x * halfW;
      entry.y = -this.screenPos.y * halfH;
      // Label text and font never change, so measure once and cache. Reading
      // offsetWidth every frame would force a layout flush per label.
      if (entry.w === 0) {
        entry.w = entry.element.offsetWidth || 56;
        entry.h = entry.element.offsetHeight || 24;
      }
    }

    // Pass 2 — collision culling. Sort by apparent size so the nearer/larger
    // body keeps its label and the smaller one behind it yields. With ~15
    // labels the O(n²) sweep is far cheaper than the DOM writes below.
    const live = this.entries
      .filter((e) => e.wanted > 0)
      .sort((a, b) => b.apparent - a.apparent);

    const kept: LabelEntry[] = [];
    for (const entry of live) {
      let hidden = false;
      for (const other of kept) {
        const overlapX =
          Math.abs(entry.x - other.x) < (entry.w + other.w) / 2 + PAD;
        const overlapY =
          Math.abs(entry.y - other.y) < (entry.h + other.h) / 2 + PAD;
        if (overlapX && overlapY) {
          hidden = true;
          break;
        }
      }
      if (hidden) entry.wanted = 0;
      else kept.push(entry);
    }

    // Pass 3 — commit. Fading rather than snapping keeps labels from flickering
    // as bodies slide past each other.
    for (const entry of this.entries) {
      const current = Number(entry.element.style.opacity || '0');
      const next = current + (entry.wanted - current) * 0.2;
      entry.element.style.opacity = next.toFixed(3);
    }
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.renderer.domElement.style.display = visible ? '' : 'none';
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    if (this.visible) this.renderer.render(scene, camera);
  }

  private onResize = (): void => {
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };
}
