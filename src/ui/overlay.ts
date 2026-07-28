import type { Body } from '../bodies/Body';
import type { TimeClock } from '../core/TimeClock';
import { SPEED_STEPS } from '../core/TimeClock';
import { PLANETS, MOONS, SUN_DATUM } from './bodyData';

export interface OverlayCallbacks {
  onFocusRequest: (bodyName: string) => void;
  onRelease: () => void;
  onToggleOrbits: (visible: boolean) => void;
  onToggleLabels: (visible: boolean) => void;
  onToggleBelt: (visible: boolean) => void;
  onTourToggle: () => void;
}

/** Facts shown in the info card, resolved by body name. */
function factsFor(name: string): {
  zh: string;
  rows: [string, string][];
  blurb: string;
} | null {
  const planet = PLANETS.find((p) => p.name === name);
  if (planet) {
    return {
      zh: planet.nameZh,
      blurb: planet.blurb,
      rows: [
        ['直径', `${planet.diameterKm.toLocaleString()} km`],
        ['距太阳', `${planet.semiMajorAxisAU} AU`],
        [
          '公转周期',
          planet.periodDays >= 365
            ? `${(planet.periodDays / 365.25).toFixed(1)} 年`
            : `${planet.periodDays.toFixed(0)} 天`,
        ],
        [
          '自转周期',
          Math.abs(planet.rotationHours) >= 48
            ? `${(Math.abs(planet.rotationHours) / 24).toFixed(1)} 天${planet.rotationHours < 0 ? '(逆行)' : ''}`
            : `${Math.abs(planet.rotationHours).toFixed(1)} 小时${planet.rotationHours < 0 ? '(逆行)' : ''}`,
        ],
        ['轨道偏心率', planet.eccentricity.toFixed(4)],
        ['轨道倾角', `${planet.inclination.toFixed(2)}°`],
        ['自转轴倾角', `${planet.axialTilt.toFixed(1)}°`],
        ['卫星数', String(planet.moons)],
      ],
    };
  }
  const moon = MOONS.find((m) => m.name === name);
  if (moon) {
    const parent = PLANETS.find((p) => p.id === moon.parent);
    return {
      zh: moon.nameZh,
      blurb: moon.blurb,
      rows: [
        ['直径', `${moon.diameterKm.toLocaleString()} km`],
        ['母行星', parent?.nameZh ?? moon.parent],
        ['公转周期', `${moon.periodDays.toFixed(2)} 天`],
        ['轨道倾角', `${moon.inclination.toFixed(2)}°`],
      ],
    };
  }
  if (name === 'Sun') {
    return {
      zh: SUN_DATUM.nameZh,
      blurb: SUN_DATUM.blurb,
      rows: [
        ['直径', `${SUN_DATUM.diameterKm.toLocaleString()} km`],
        ['占系统质量', '99.86%'],
        ['表面温度', '约 5,500 °C'],
        ['核心温度', '约 1,500 万 °C'],
      ],
    };
  }
  return null;
}

/**
 * All 2D UI: time controls, layer toggles, the body info card, the tour
 * caption and the help hint. Built imperatively (no framework) to keep the
 * project dependency-light.
 */
export class Overlay {
  private readonly root: HTMLElement;
  private readonly infoCard: HTMLElement;
  private readonly speedLabel: HTMLElement;
  private readonly dateLabel: HTMLElement;
  private readonly speedSlider: HTMLInputElement;
  private readonly tourButton: HTMLButtonElement;
  private readonly tourCaption: HTMLElement;
  private readonly reverseButton: HTMLButtonElement;

  constructor(
    container: HTMLElement,
    private readonly clock: TimeClock,
    callbacks: OverlayCallbacks,
  ) {
    this.root = document.createElement('div');
    this.root.className = 'overlay';
    container.appendChild(this.root);

    // ---- Title -----------------------------------------------------------
    const title = document.createElement('div');
    title.className = 'panel title-panel';
    title.innerHTML = `
      <h1>太阳系</h1>
      <p>拖拽旋转 · 滚轮缩放 · 点击天体聚焦 · Esc 返回</p>
    `;
    this.root.appendChild(title);

    // ---- Body jump list --------------------------------------------------
    const jump = document.createElement('div');
    jump.className = 'panel jump-panel';
    const jumpTitle = document.createElement('div');
    jumpTitle.className = 'panel-heading';
    jumpTitle.textContent = '天体';
    jump.appendChild(jumpTitle);
    const jumpList = document.createElement('div');
    jumpList.className = 'jump-list';
    for (const name of ['Sun', ...PLANETS.map((p) => p.name)]) {
      const zh =
        name === 'Sun'
          ? SUN_DATUM.nameZh
          : (PLANETS.find((p) => p.name === name)?.nameZh ?? name);
      const b = document.createElement('button');
      b.textContent = zh;
      b.onclick = () => callbacks.onFocusRequest(name);
      jumpList.appendChild(b);
    }
    jump.appendChild(jumpList);
    this.root.appendChild(jump);

    // ---- Info card (hidden until something is focused) --------------------
    this.infoCard = document.createElement('div');
    this.infoCard.className = 'panel info-card hidden';
    this.root.appendChild(this.infoCard);

    // ---- Bottom control bar ----------------------------------------------
    const bar = document.createElement('div');
    bar.className = 'panel control-bar';

    const timeBlock = document.createElement('div');
    timeBlock.className = 'time-block';

    this.dateLabel = document.createElement('div');
    this.dateLabel.className = 'date-label';
    timeBlock.appendChild(this.dateLabel);

    const speedRow = document.createElement('div');
    speedRow.className = 'speed-row';

    this.reverseButton = document.createElement('button');
    this.reverseButton.className = 'icon-btn';
    this.reverseButton.textContent = '⏴';
    this.reverseButton.title = '反向';
    this.reverseButton.onclick = () => {
      clock.toggleReverse();
      this.syncTime();
    };
    speedRow.appendChild(this.reverseButton);

    this.speedSlider = document.createElement('input');
    this.speedSlider.type = 'range';
    this.speedSlider.min = '0';
    this.speedSlider.max = String(SPEED_STEPS.length - 1);
    this.speedSlider.step = '1';
    this.speedSlider.value = String(clock.speedIndex);
    this.speedSlider.oninput = () => {
      clock.speedIndex = Number(this.speedSlider.value);
      this.syncTime();
    };
    speedRow.appendChild(this.speedSlider);

    this.speedLabel = document.createElement('span');
    this.speedLabel.className = 'speed-label';
    speedRow.appendChild(this.speedLabel);

    timeBlock.appendChild(speedRow);
    bar.appendChild(timeBlock);

    // Layer toggles.
    const toggles = document.createElement('div');
    toggles.className = 'toggles';
    toggles.appendChild(this.makeToggle('轨道', true, callbacks.onToggleOrbits));
    toggles.appendChild(this.makeToggle('标签', true, callbacks.onToggleLabels));
    toggles.appendChild(this.makeToggle('小行星带', true, callbacks.onToggleBelt));
    bar.appendChild(toggles);

    // Tour + reset.
    const actions = document.createElement('div');
    actions.className = 'actions';
    this.tourButton = document.createElement('button');
    this.tourButton.className = 'primary-btn';
    this.tourButton.textContent = '开始导览';
    this.tourButton.onclick = () => callbacks.onTourToggle();
    actions.appendChild(this.tourButton);

    const backBtn = document.createElement('button');
    backBtn.className = 'ghost-btn';
    backBtn.textContent = '全景';
    backBtn.onclick = () => callbacks.onRelease();
    actions.appendChild(backBtn);
    bar.appendChild(actions);

    this.root.appendChild(bar);

    // ---- Tour caption ----------------------------------------------------
    this.tourCaption = document.createElement('div');
    this.tourCaption.className = 'tour-caption hidden';
    this.root.appendChild(this.tourCaption);

    this.syncTime();
  }

  private makeToggle(
    label: string,
    initial: boolean,
    onChange: (v: boolean) => void,
  ): HTMLElement {
    const wrap = document.createElement('label');
    wrap.className = 'toggle';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = initial;
    box.onchange = () => onChange(box.checked);
    wrap.appendChild(box);
    const text = document.createElement('span');
    text.textContent = label;
    wrap.appendChild(text);
    return wrap;
  }

  /** Refresh the date + speed readouts. Called every frame. */
  syncTime(): void {
    this.dateLabel.textContent = this.clock.dateString;
    this.speedLabel.textContent = this.clock.speedLabel;
    this.speedSlider.value = String(this.clock.speedIndex);
    this.reverseButton.classList.toggle('active', this.clock.isReversed);
  }

  showBody(body: Body | null): void {
    if (!body) {
      this.infoCard.classList.add('hidden');
      return;
    }
    const facts = factsFor(body.name);
    if (!facts) {
      this.infoCard.classList.add('hidden');
      return;
    }
    this.infoCard.innerHTML = `
      <div class="info-head">
        <div class="info-zh">${facts.zh}</div>
        <div class="info-en">${body.name}</div>
      </div>
      <p class="info-blurb">${facts.blurb}</p>
      <dl class="info-rows">
        ${facts.rows
          .map(([k, v]) => `<div class="row"><dt>${k}</dt><dd>${v}</dd></div>`)
          .join('')}
      </dl>
    `;
    this.infoCard.classList.remove('hidden');
  }

  setTourActive(active: boolean): void {
    this.tourButton.textContent = active ? '停止导览' : '开始导览';
    this.tourButton.classList.toggle('active', active);
    if (!active) this.tourCaption.classList.add('hidden');
  }

  showTourCaption(text: string): void {
    this.tourCaption.textContent = text;
    this.tourCaption.classList.remove('hidden');
  }

  hideTourCaption(): void {
    this.tourCaption.classList.add('hidden');
  }
}
