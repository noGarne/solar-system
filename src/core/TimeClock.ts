/**
 * Simulation clock. Keeps a running day count that the whole scene is a pure
 * function of, so pausing, reversing and scrubbing all work without any body
 * needing its own state.
 */

export interface SpeedStep {
  label: string;
  /** Simulated days per real second. */
  daysPerSecond: number;
}

export const SPEED_STEPS: SpeedStep[] = [
  { label: '暂停', daysPerSecond: 0 },
  { label: '1 天/秒', daysPerSecond: 1 },
  { label: '10 天/秒', daysPerSecond: 10 },
  { label: '60 天/秒', daysPerSecond: 60 },
  { label: '1 年/秒', daysPerSecond: 365 },
  { label: '10 年/秒', daysPerSecond: 3652 },
];

/** J2000.0 epoch — simulation day 0 corresponds to 2000-01-01 12:00 TT. */
const J2000_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
const MS_PER_DAY = 86400000;

export class TimeClock {
  /** Simulated days since J2000. */
  public days = 0;
  /**
   * Default 1 day/sec. Fast enough that the inner planets visibly move, slow
   * enough that planet spin stays readable — at 10 days/sec Jupiter turns 145°
   * per frame, past the Nyquist limit, and strobes instead of rotating.
   */
  private stepIndex = 1;
  private reversed = false;

  advance(dt: number): void {
    const rate = SPEED_STEPS[this.stepIndex].daysPerSecond;
    this.days += dt * rate * (this.reversed ? -1 : 1);
  }

  get speedIndex(): number {
    return this.stepIndex;
  }

  set speedIndex(i: number) {
    this.stepIndex = Math.max(0, Math.min(SPEED_STEPS.length - 1, i));
  }

  get speedLabel(): string {
    const base = SPEED_STEPS[this.stepIndex].label;
    if (this.stepIndex === 0) return base;
    return this.reversed ? `− ${base}` : base;
  }

  get isPaused(): boolean {
    return this.stepIndex === 0;
  }

  get isReversed(): boolean {
    return this.reversed;
  }

  toggleReverse(): void {
    this.reversed = !this.reversed;
  }

  togglePause(): void {
    if (this.stepIndex === 0) this.stepIndex = 1;
    else this.stepIndex = 0;
  }

  /** Calendar date corresponding to the current simulated day. */
  get date(): Date {
    return new Date(J2000_MS + this.days * MS_PER_DAY);
  }

  get dateString(): string {
    const d = this.date;
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  reset(): void {
    this.days = 0;
  }
}
