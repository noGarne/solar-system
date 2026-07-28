import * as THREE from 'three';
import './styles.css';
import { Renderer } from './core/Renderer';
import { CameraRig } from './core/CameraRig';
import { Input } from './core/Input';
import { TimeClock } from './core/TimeClock';
import { SolarSystem } from './SolarSystem';
import { LabelManager } from './scene/LabelManager';
import { Overlay } from './ui/overlay';
import { Tour } from './ui/Tour';
import type { Body } from './bodies/Body';

const container = document.getElementById('app')!;

const system = new SolarSystem();
const clock = new TimeClock();

// A camera is needed to construct the Renderer, but OrbitControls must bind to
// the canvas the Renderer creates — binding it to the container would let it
// pointer-capture presses meant for the UI. So build the camera first, then
// the renderer, then attach the controls to the resulting canvas.
const rig = new CameraRig();
const renderer = new Renderer(system.scene, rig.camera, container);
rig.attach(renderer.webgl.domElement);

const labels = new LabelManager(container, system.bodies);

const tour = new Tour(
  system.bodies,
  // survey framing: pulled back far enough that the label above the body
  // stays on-screen — the inspect distance is for clicking, not narrating.
  (body) => rig.focus(body, CameraRig.FRAMING.survey),
  (text) => overlay.showTourCaption(text),
  () => {
    overlay.setTourActive(false);
    overlay.hideTourCaption();
  },
);

const overlay = new Overlay(container, clock, {
  onFocusRequest: (name) => {
    const body = system.bodies.find((b) => b.name === name);
    if (body) {
      if (tour.isActive) tour.stop();
      rig.focus(body);
    }
  },
  onRelease: () => {
    if (tour.isActive) tour.stop();
    rig.release();
  },
  onToggleOrbits: (v) => system.setOrbitsVisible(v),
  onToggleLabels: (v) => labels.setVisible(v),
  onToggleBelt: (v) => system.setBeltVisible(v),
  onTourToggle: () => {
    tour.toggle();
    overlay.setTourActive(tour.isActive);
  },
});

rig.onFocusChange = (body) => overlay.showBody(body);

// Clicking a body focuses it; clicking empty space (or Esc) releases.
new Input(
  renderer.webgl.domElement,
  rig.camera,
  system.pickables,
  system.bodies,
  (body: Body | null) => {
    if (tour.isActive) tour.stop();
    if (body) rig.focus(body);
    else rig.release();
  },
);

// Expose internals for the dev harnesses in dev/ (camera and framing
// assertions under real browser input). Stripped from production builds.
if (import.meta.env.DEV) {
  Object.assign(window, {
    __rig: rig,
    __THREE: THREE,
    __scene: system.scene,
    __bodies: system.bodies,
    __labels: labels,
    __radiusOf: (b: Body) => CameraRig.radiusOf(b),
  });
}

const frameClock = new THREE.Clock();
function animate(): void {
  // Clamp dt so a backgrounded tab does not fast-forward the simulation.
  const dt = Math.min(frameClock.getDelta(), 0.1);

  clock.advance(dt);
  tour.update(dt);
  system.update(clock.days, dt);
  rig.update(dt);
  labels.update(rig.camera);
  overlay.syncTime();

  renderer.render();
  labels.render(system.scene, rig.camera);
  requestAnimationFrame(animate);
}
animate();
