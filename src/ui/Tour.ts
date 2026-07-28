import type { Body } from '../bodies/Body';
import { PLANETS, SUN_DATUM } from './bodyData';

interface TourStop {
  bodyName: string;
  caption: string;
  /** Seconds to linger after the camera arrives. */
  dwell: number;
}

const STOPS: TourStop[] = [
  { bodyName: 'Sun', caption: `太阳 · ${SUN_DATUM.blurb}`, dwell: 6 },
  ...PLANETS.map((p) => ({
    bodyName: p.name,
    caption: `${p.nameZh} · ${p.blurb}`,
    dwell: 6.5,
  })),
];

/**
 * Guided tour: flies to each body in turn and shows a caption. Purely a
 * sequencer — it drives the camera rig and overlay through callbacks rather
 * than owning any scene state, so the user can interrupt at any time.
 */
export class Tour {
  private active = false;
  private index = 0;
  private timer = 0;
  /** Camera flight time before the dwell starts counting. */
  private static readonly FLIGHT = 1.5;

  constructor(
    private readonly bodies: Body[],
    private readonly onGoto: (body: Body) => void,
    private readonly onCaption: (text: string) => void,
    private readonly onFinish: () => void,
  ) {}

  get isActive(): boolean {
    return this.active;
  }

  start(): void {
    this.active = true;
    this.index = 0;
    this.enterStop();
  }

  stop(): void {
    this.active = false;
    this.onFinish();
  }

  toggle(): void {
    if (this.active) this.stop();
    else this.start();
  }

  next(): void {
    this.index++;
    if (this.index >= STOPS.length) {
      this.stop();
      return;
    }
    this.enterStop();
  }

  update(dt: number): void {
    if (!this.active) return;
    this.timer -= dt;
    if (this.timer <= 0) this.next();
  }

  private enterStop(): void {
    const stop = STOPS[this.index];
    const body = this.bodies.find((b) => b.name === stop.bodyName);
    if (!body) {
      this.next();
      return;
    }
    this.timer = Tour.FLIGHT + stop.dwell;
    this.onGoto(body);
    this.onCaption(stop.caption);
  }
}
