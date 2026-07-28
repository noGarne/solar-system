// Body data: real orbital elements + physical facts (NASA planetary fact
// sheets), plus the display tuning this project uses.
//
// - Orbital elements are real, so relative speeds obey Kepler's third law.
// - `displayRadius` is artistic (scene units): the true radius ratio between
//   Jupiter and Mercury is ~29:1 and at a viewable Jupiter size Mercury would
//   be sub-pixel, so radii are compressed while preserving ordering.
// - Angles are stored in degrees here for readability and converted on use.

export type BodyKind = 'rocky' | 'gas';

export interface BodyDatum {
  id: string;
  name: string;
  nameZh: string;
  kind: BodyKind;
  /** Base tint, also used for the orbit line and procedural fallback texture. */
  color: number;
  displayRadius: number;
  semiMajorAxisAU: number;
  eccentricity: number;
  /** degrees */
  inclination: number;
  /** degrees */
  longitudeAscendingNode: number;
  /** degrees */
  argumentOfPeriapsis: number;
  /** degrees — mean anomaly at epoch J2000 */
  meanAnomalyAtEpoch: number;
  periodDays: number;
  /** Sidereal rotation period, hours. Negative = retrograde. */
  rotationHours: number;
  /** Axial tilt, degrees. */
  axialTilt: number;
  /** Facts shown in the info card. */
  diameterKm: number;
  moons: number;
  /** One-line description used by the info card and the tour. */
  blurb: string;
}

export const PLANETS: BodyDatum[] = [
  {
    id: 'mercury',
    name: 'Mercury',
    nameZh: '水星',
    kind: 'rocky',
    color: 0x9c8b7d,
    displayRadius: 2.0,
    semiMajorAxisAU: 0.3871,
    eccentricity: 0.2056,
    inclination: 7.005,
    longitudeAscendingNode: 48.331,
    argumentOfPeriapsis: 29.124,
    meanAnomalyAtEpoch: 174.796,
    periodDays: 87.969,
    rotationHours: 1407.6,
    axialTilt: 0.034,
    diameterKm: 4879,
    moons: 0,
    blurb: '离太阳最近,昼夜温差近 600°C,轨道偏心率最大。',
  },
  {
    id: 'venus',
    name: 'Venus',
    nameZh: '金星',
    kind: 'rocky',
    color: 0xe6c496,
    displayRadius: 3.2,
    semiMajorAxisAU: 0.7233,
    eccentricity: 0.0068,
    inclination: 3.395,
    longitudeAscendingNode: 76.68,
    argumentOfPeriapsis: 54.884,
    meanAnomalyAtEpoch: 50.115,
    periodDays: 224.701,
    rotationHours: -5832.5, // retrograde
    axialTilt: 177.36,
    diameterKm: 12104,
    moons: 0,
    blurb: '浓厚的二氧化碳大气造成失控温室效应,表面 464°C,自转逆行。',
  },
  {
    id: 'earth',
    name: 'Earth',
    nameZh: '地球',
    kind: 'rocky',
    color: 0x4a90d9,
    displayRadius: 3.4,
    semiMajorAxisAU: 1.0,
    eccentricity: 0.0167,
    inclination: 0.0,
    longitudeAscendingNode: -11.26064,
    argumentOfPeriapsis: 114.20783,
    meanAnomalyAtEpoch: 358.617,
    periodDays: 365.256,
    rotationHours: 23.934,
    axialTilt: 23.44,
    diameterKm: 12756,
    moons: 1,
    blurb: '目前已知唯一存在生命的行星,71% 表面被液态水覆盖。',
  },
  {
    id: 'mars',
    name: 'Mars',
    nameZh: '火星',
    kind: 'rocky',
    color: 0xc1440e,
    displayRadius: 2.6,
    semiMajorAxisAU: 1.5237,
    eccentricity: 0.0934,
    inclination: 1.85,
    longitudeAscendingNode: 49.558,
    argumentOfPeriapsis: 286.502,
    meanAnomalyAtEpoch: 19.373,
    periodDays: 686.98,
    rotationHours: 24.623,
    axialTilt: 25.19,
    diameterKm: 6792,
    moons: 2,
    blurb: '氧化铁使地表呈红色,拥有太阳系最高的火山奥林帕斯山(21.9 km)。',
  },
  {
    id: 'jupiter',
    name: 'Jupiter',
    nameZh: '木星',
    kind: 'gas',
    color: 0xd8ca9d,
    displayRadius: 7.6,
    semiMajorAxisAU: 5.2029,
    eccentricity: 0.0484,
    inclination: 1.304,
    longitudeAscendingNode: 100.464,
    argumentOfPeriapsis: 273.867,
    meanAnomalyAtEpoch: 20.02,
    periodDays: 4332.589,
    rotationHours: 9.925,
    axialTilt: 3.13,
    diameterKm: 142984,
    moons: 95,
    blurb: '质量是其余七颗行星总和的 2.5 倍,大红斑是持续数百年的风暴。',
  },
  {
    id: 'saturn',
    name: 'Saturn',
    nameZh: '土星',
    kind: 'gas',
    color: 0xe3d9a6,
    displayRadius: 6.6,
    semiMajorAxisAU: 9.537,
    eccentricity: 0.0539,
    inclination: 2.485,
    longitudeAscendingNode: 113.665,
    argumentOfPeriapsis: 339.392,
    meanAnomalyAtEpoch: 317.02,
    periodDays: 10759.22,
    rotationHours: 10.656,
    axialTilt: 26.73,
    diameterKm: 120536,
    moons: 146,
    blurb: '标志性环系主要由水冰构成,平均密度小于水,理论上能浮在水面。',
  },
  {
    id: 'uranus',
    name: 'Uranus',
    nameZh: '天王星',
    kind: 'gas',
    color: 0x9ad6e8,
    displayRadius: 4.8,
    semiMajorAxisAU: 19.191,
    eccentricity: 0.0473,
    inclination: 0.773,
    longitudeAscendingNode: 74.006,
    argumentOfPeriapsis: 96.999,
    meanAnomalyAtEpoch: 142.239,
    periodDays: 30688.5,
    rotationHours: -17.24,
    axialTilt: 97.77, // rolls on its side
    diameterKm: 51118,
    moons: 28,
    blurb: '自转轴倾斜 98°,几乎是"躺着"绕太阳公转,甲烷大气呈青蓝色。',
  },
  {
    id: 'neptune',
    name: 'Neptune',
    nameZh: '海王星',
    kind: 'gas',
    color: 0x3f6bd8,
    displayRadius: 4.6,
    semiMajorAxisAU: 30.069,
    eccentricity: 0.0086,
    inclination: 1.77,
    longitudeAscendingNode: 131.784,
    argumentOfPeriapsis: 276.336,
    meanAnomalyAtEpoch: 256.228,
    periodDays: 60182,
    rotationHours: 16.11,
    axialTilt: 28.32,
    diameterKm: 49528,
    moons: 16,
    blurb: '太阳系风速之最,可达 2100 km/h;由数学计算预言后才被观测发现。',
  },
  {
    id: 'pluto',
    name: 'Pluto',
    nameZh: '冥王星',
    kind: 'rocky',
    color: 0xb8a48c,
    displayRadius: 1.7,
    semiMajorAxisAU: 39.482,
    eccentricity: 0.2488,
    inclination: 17.16,
    longitudeAscendingNode: 110.299,
    argumentOfPeriapsis: 113.834,
    meanAnomalyAtEpoch: 14.53,
    periodDays: 90560,
    rotationHours: -153.29,
    axialTilt: 122.53,
    diameterKm: 2376,
    moons: 5,
    blurb: '2006 年被重新归类为矮行星,轨道倾角 17°,近日点比海王星更近。',
  },
];

export interface MoonDatum {
  id: string;
  name: string;
  nameZh: string;
  /** Parent planet id. */
  parent: string;
  color: number;
  displayRadius: number;
  /** Orbital radius around the parent, in scene units (artistic). */
  orbitRadius: number;
  periodDays: number;
  inclination: number;
  diameterKm: number;
  blurb: string;
}

export const MOONS: MoonDatum[] = [
  {
    id: 'moon',
    name: 'Moon',
    nameZh: '月球',
    parent: 'earth',
    color: 0xbfbfbf,
    displayRadius: 0.9,
    orbitRadius: 7.0,
    periodDays: 27.322,
    inclination: 5.145,
    diameterKm: 3475,
    blurb: '潮汐锁定,始终以同一面朝向地球。',
  },
  {
    id: 'io',
    name: 'Io',
    nameZh: '木卫一',
    parent: 'jupiter',
    color: 0xe8d84a,
    displayRadius: 0.8,
    orbitRadius: 11.5,
    periodDays: 1.769,
    inclination: 0.05,
    diameterKm: 3643,
    blurb: '太阳系火山活动最剧烈的天体,受木星潮汐加热驱动。',
  },
  {
    id: 'europa',
    name: 'Europa',
    nameZh: '木卫二',
    parent: 'jupiter',
    color: 0xd9c9a8,
    displayRadius: 0.7,
    orbitRadius: 14.5,
    periodDays: 3.551,
    inclination: 0.47,
    diameterKm: 3122,
    blurb: '冰壳之下可能存在液态水海洋,是寻找地外生命的首要目标。',
  },
  {
    id: 'ganymede',
    name: 'Ganymede',
    nameZh: '木卫三',
    parent: 'jupiter',
    color: 0x9c8f7d,
    displayRadius: 1.1,
    orbitRadius: 18.5,
    periodDays: 7.155,
    inclination: 0.2,
    diameterKm: 5268,
    blurb: '太阳系最大的卫星,比水星还大,拥有自身磁场。',
  },
  {
    id: 'callisto',
    name: 'Callisto',
    nameZh: '木卫四',
    parent: 'jupiter',
    color: 0x6b5f52,
    displayRadius: 1.0,
    orbitRadius: 23.0,
    periodDays: 16.689,
    inclination: 0.28,
    diameterKm: 4821,
    blurb: '表面陨击坑密度最高,几乎未经地质改造,记录了太阳系早期历史。',
  },
];

export const SUN_DATUM = {
  id: 'sun',
  name: 'Sun',
  nameZh: '太阳',
  diameterKm: 1392700,
  blurb: '占太阳系总质量的 99.86%,核心每秒将约 6 亿吨氢聚变为氦。',
};
