// Saturn's rings: a flat annulus shaded procedurally in the radial direction.
// Concentric density variations, the Cassini Division as an explicit gap, and
// a shadow term so the ring darkens where Saturn blocks the sun.

export const ringVertexShader = /* glsl */ `
varying vec3 vWorldPos;
varying vec2 vUv;

void main() {
  vUv = uv;
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldPos = worldPos.xyz;
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

export const ringFragmentShader = /* glsl */ `
uniform vec3 uColorInner;
uniform vec3 uColorOuter;
uniform float uInnerRadius;
uniform float uOuterRadius;
uniform vec3 uPlanetPos;    // world-space planet centre
uniform float uPlanetRadius;
uniform vec3 uSunPos;       // world-space light position

varying vec3 vWorldPos;
varying vec2 vUv;

// Cheap hash-based value noise in 1D, for ringlet density variation.
float hash(float n) { return fract(sin(n) * 43758.5453123); }
float vnoise(float x) {
  float i = floor(x);
  float f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(hash(i), hash(i + 1.0), f);
}
float fbm1(float x) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * vnoise(x);
    x *= 2.0;
    a *= 0.5;
  }
  return v;
}

void main() {
  // Distance from the planet centre, in the ring plane.
  float dist = length(vWorldPos - uPlanetPos);
  float t = (dist - uInnerRadius) / (uOuterRadius - uInnerRadius);
  if (t < 0.0 || t > 1.0) discard;

  // Base colour ramp inner → outer.
  vec3 col = mix(uColorInner, uColorOuter, t);

  // Ringlets: layered noise in the radial direction.
  float ringlets = fbm1(t * 90.0);
  float density = 0.45 + 0.55 * ringlets;

  // Cassini Division — a real gap at ~0.44 of the way out (B/A ring boundary).
  float cassini = smoothstep(0.40, 0.435, t) * (1.0 - smoothstep(0.465, 0.50, t));
  density *= 1.0 - 0.92 * cassini;

  // Encke gap, narrower and further out.
  float encke = smoothstep(0.80, 0.815, t) * (1.0 - smoothstep(0.825, 0.84, t));
  density *= 1.0 - 0.7 * encke;

  // Fade the very inner and outer edges so the annulus has soft boundaries.
  density *= smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.93, 1.0, t));

  // Planet shadow: darken where the planet occludes the sun. Project the
  // fragment onto the planet→sun axis and test the perpendicular distance.
  vec3 toSun = normalize(uSunPos - uPlanetPos);
  vec3 rel = vWorldPos - uPlanetPos;
  float along = dot(rel, toSun);
  float shadow = 1.0;
  if (along < 0.0) {
    // Behind the planet relative to the sun.
    float perp = length(rel - along * toSun);
    shadow = smoothstep(uPlanetRadius * 0.85, uPlanetRadius * 1.25, perp);
    shadow = mix(0.25, 1.0, shadow);
  }
  col *= shadow;

  gl_FragColor = vec4(col, density * 0.92);
}
`;
