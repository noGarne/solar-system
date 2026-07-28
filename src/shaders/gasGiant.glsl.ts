// Gas-giant surface shader: latitudinal bands warped by fBm turbulence, so
// Jupiter/Saturn/Uranus/Neptune get procedurally-animated cloud belts instead
// of a texture. A storm oval (Jupiter's Great Red Spot) is mixed in when
// `uStormStrength > 0`. Lit by a single point light passed in as `uLightDir`.

export const gasGiantVertexShader = /* glsl */ `
varying vec3 vNormal;
varying vec3 vObjPos;
varying vec3 vWorldPos;

void main() {
  vNormal = normalize(normalMatrix * normal);
  vObjPos = normalize(position);
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldPos = worldPos.xyz;
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

export const gasGiantFragmentShader = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i  = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
          + i.y + vec4(0.0, i1.y, i2.y, 1.0))
          + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}

float fbm(vec3 p) {
  float f = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    f += amp * snoise(p);
    p *= 2.02;
    amp *= 0.5;
  }
  return f;
}

uniform float uTime;
uniform vec3 uColorA;      // dark belt
uniform vec3 uColorB;      // light zone
uniform vec3 uColorC;      // highlight / pole tint
uniform float uBandCount;  // number of latitude bands
uniform float uTurbulence; // how strongly noise warps the bands
uniform float uStormStrength;
uniform vec3 uStormColor;
uniform vec3 uLightDir;    // world-space direction TOWARD the light

varying vec3 vNormal;
varying vec3 vObjPos;
varying vec3 vWorldPos;

void main() {
  // Latitude from the object-space normal; bands run along it.
  float lat = vObjPos.y;

  // Warp latitude with turbulence so belts wobble like real cloud bands.
  // Sampling on a stretched sphere keeps the flow predominantly zonal.
  vec3 np = vec3(vObjPos.x * 2.0, vObjPos.y * 6.0, vObjPos.z * 2.0);
  float turb = fbm(np + vec3(uTime * 0.03, 0.0, uTime * 0.02));
  float warped = lat + turb * uTurbulence;

  // Banding.
  float bands = sin(warped * uBandCount);
  float t = 0.5 + 0.5 * bands;
  t = smoothstep(0.15, 0.85, t);

  vec3 col = mix(uColorA, uColorB, t);

  // Fine detail streaks.
  float detail = fbm(np * 3.0 + vec3(uTime * 0.05, 0.0, 0.0));
  col += uColorC * detail * 0.12;

  // Slight pole darkening.
  col *= 1.0 - 0.25 * pow(abs(lat), 3.0);

  // Storm oval (Great Red Spot). Placed in the southern hemisphere, drifting
  // slowly in longitude. Elliptical falloff: wide in x/z, narrow in latitude.
  if (uStormStrength > 0.001) {
    float lon = atan(vObjPos.z, vObjPos.x);
    float stormLon = -2.1 + uTime * 0.02;
    float dLon = atan(sin(lon - stormLon), cos(lon - stormLon)); // wrapped delta
    float dLat = lat + 0.28;
    float d = length(vec2(dLon * 0.55, dLat * 2.4));
    float storm = 1.0 - smoothstep(0.10, 0.42, d);
    // Swirl the storm interior with its own noise.
    float swirl = fbm(vec3(dLon * 3.0, dLat * 6.0, uTime * 0.08));
    col = mix(col, uStormColor * (0.85 + 0.3 * swirl), storm * uStormStrength);
  }

  // Simple Lambert + a touch of ambient so the night side is not pure black.
  vec3 n = normalize(vNormal);
  vec3 lightDir = normalize(uLightDir - vWorldPos);
  float diff = max(dot(n, lightDir), 0.0);
  vec3 lit = col * (0.06 + 0.94 * diff);

  gl_FragColor = vec4(lit, 1.0);
}
`;
