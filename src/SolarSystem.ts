import * as THREE from 'three';
import { Sun } from './bodies/Sun';
import { Planet } from './bodies/Planet';
import { Moon } from './bodies/Moon';
import { SaturnRing } from './bodies/SaturnRing';
import { AsteroidBelt } from './bodies/AsteroidBelt';
import { OrbitPath } from './orbits/OrbitPath';
import { Starfield } from './scene/Starfield';
import { PLANETS, MOONS } from './ui/bodyData';
import { SUN_RADIUS } from './utils/scale';
import type { Body } from './bodies/Body';

/**
 * Assembles and drives the whole system: sun, planets, moons, rings, belt,
 * orbit paths and starfield. Exposes the pickable bodies and layer toggles for
 * the camera rig and UI to use.
 */
export class SolarSystem {
  public readonly scene: THREE.Scene;
  public readonly sun: Sun;
  public readonly planets: Planet[] = [];
  public readonly moons: Moon[] = [];
  /** Everything the raycaster may hit, in pick order. */
  public readonly pickables: THREE.Object3D[] = [];
  /** All focusable bodies (sun + planets + moons). */
  public readonly bodies: Body[] = [];

  private readonly orbitGroup = new THREE.Group();
  private readonly belt: AsteroidBelt;
  private readonly starfield: Starfield;
  private saturnRing?: SaturnRing;
  private saturn?: Planet;

  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x000008);
    // Very dim ambient so night sides are readable rather than pure black.
    this.scene.add(new THREE.AmbientLight(0x223344, 0.35));

    this.starfield = new Starfield();
    this.scene.add(this.starfield.object);

    this.sun = new Sun(SUN_RADIUS);
    this.scene.add(this.sun.mesh);
    this.pickables.push(this.sun.mesh);
    this.bodies.push(this.sun);

    this.scene.add(this.orbitGroup);

    for (const datum of PLANETS) {
      const planet = new Planet(datum);
      this.planets.push(planet);
      this.bodies.push(planet);
      this.scene.add(planet.mesh);
      this.pickables.push(planet.surface);

      this.orbitGroup.add(new OrbitPath(planet.orbit!, datum.color).object);

      if (datum.id === 'saturn') {
        this.saturn = planet;
        this.saturnRing = new SaturnRing(datum.displayRadius);
        // Parented to the tilted surface so the ring shares Saturn's axial tilt.
        planet.surface.add(this.saturnRing.mesh);
      }
    }

    for (const datum of MOONS) {
      const parent = this.planets.find((p) => p.datum.id === datum.parent);
      if (!parent) continue;
      const moon = new Moon(datum);
      this.moons.push(moon);
      this.bodies.push(moon);
      parent.satelliteAnchor.add(moon.mesh);
      this.pickables.push(moon.mesh);
    }

    this.belt = new AsteroidBelt();
    this.scene.add(this.belt.mesh);
  }

  update(tDays: number, dt: number): void {
    this.starfield.update(dt);
    this.sun.update(tDays, dt);
    for (const planet of this.planets) planet.update(tDays, dt);
    for (const moon of this.moons) moon.update(tDays, dt);
    if (this.saturnRing && this.saturn) {
      this.saturnRing.update(this.saturn.mesh);
    }
    this.belt.update(tDays);
  }

  setOrbitsVisible(visible: boolean): void {
    this.orbitGroup.visible = visible;
  }

  setBeltVisible(visible: boolean): void {
    this.belt.mesh.visible = visible;
  }
}
