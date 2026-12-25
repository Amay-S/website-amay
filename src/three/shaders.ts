/** GLSL for the hero. Colours are linear; `colorspace_fragment` converts on output. */

/** Fades anything behind the HTML text, so it always stays readable. */
const MASK = /* glsl */ `
uniform vec4 uRect;     // text block in drawing-buffer px (x0, y0, x1, y1), origin bottom-left
uniform float uFeather; // px
float textMask() {
  vec2 away = max(max(uRect.xy - gl_FragCoord.xy, gl_FragCoord.xy - uRect.zw), 0.0);
  return smoothstep(0.0, uFeather, length(away));
}
`;

/**
 * The ribbon surface, shared by its points, its faint fabric and the team
 * nodes, so all three move as one sheet. aT runs along the ribbon (1 = core),
 * aV across it (-1..1). The sheet twists about its own centre line.
 */
const SHEET = /* glsl */ `
uniform float uTime, uIntro, uFold, uPulse, uFlow, uPointerOn, uFogFar;
uniform vec3 uPointer;
uniform vec4 uHi;          // emphasis per workstream
attribute vec3 aN, aB;     // frame across the centre line (position)
attribute vec3 aRibbon;    // workstream index, twist phase, twist turns
attribute float aT, aV;

float gWave, gBand, gEmph, gIntro;
vec3 gNormal;

vec3 sheet() {
  float open = smoothstep(0.06, 0.55, 1.0 - aT);
  float phi = aRibbon.y + aRibbon.z * aT * 6.2832 + sin(uTime * 0.22 + aRibbon.y) * 0.22;
  vec3 across = cos(phi) * aN + sin(phi) * aB;
  gNormal = cos(phi) * aB - sin(phi) * aN;
  gWave = sin(aT * 15.0 - uTime * uFlow + aV * 1.1 + aRibbon.y);
  vec3 p = position + across * aV * (0.62 * open + 0.075)
         + gNormal * (gWave * 0.17 + aV * aV * 0.12) * open;

  vec2 d = p.xy - uPointer.xy;
  p.xy += normalize(d + 1e-4) * exp(-dot(d, d) * 0.9) * uPointerOn * open * 0.4;

  gIntro = smoothstep(0.0, 1.0, clamp(uIntro * 1.7 - (1.0 - aT) * 0.7, 0.0, 1.0));
  gBand = uPulse < 0.0 ? 0.0 : exp(-pow((1.0 - aT) - uPulse, 2.0) * 90.0) * (1.0 - uPulse);
  int i = int(aRibbon.x + 0.5);
  gEmph = i == 0 ? uHi.x : i == 1 ? uHi.y : i == 2 ? uHi.z : uHi.w;
  return p;
}
vec3 fold(vec3 p) { return mix(p, p * 0.04, uFold * uFold); }
float fog(float depth) { return 1.0 - smoothstep(uFogFar * 0.5, uFogFar, depth); }
`;

const RIBBON_COLOR = /* glsl */ `
uniform vec3 uColA, uColB;
uniform float uCrest;
// Bright on the face, deep blue on the back: this is what makes the twist legible
vec3 ribbonColor(vec3 mv, float crest) {
  float side = dot(normalize(normalMatrix * gNormal), normalize(-mv));
  vec3 face = mix(mix(uColA, uColB, 0.35), uColB, smoothstep(0.1, 0.9, aT));
  return mix(uColA * 0.75, face, smoothstep(-0.3, 0.3, side)) * (1.0 + crest * uCrest + gBand * 1.4);
}
`;

export const pointsVertex = /* glsl */ `
${SHEET}
${RIBBON_COLOR}
uniform float uPixelRatio, uSize, uAlphaMul;
attribute vec3 aScatter;
attribute float aWeave;    // over/under thread, 0 or 1
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec3 p = fold(mix(aScatter, sheet(), gIntro));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float crest = pow(0.5 + 0.5 * gWave, 3.0);
  float rim = smoothstep(0.9, 1.0, abs(aV));
  gl_PointSize = uSize * uPixelRatio * (10.0 / -mv.z) * (0.82 + 0.18 * aWeave + crest * 0.45 + gBand);
  vColor = ribbonColor(mv.xyz, crest);
  vAlpha = min(1.0, (0.3 + 0.16 * aWeave + crest * 0.42 + rim * 0.22 + gBand) * gEmph * uAlphaMul)
         * fog(-mv.z) * gIntro * (1.0 - uFold * uFold * 0.8);
}
`;
export const pointsFragment = /* glsl */ `
${MASK}
varying vec3 vColor;
varying float vAlpha;
void main() {
  float a = smoothstep(0.5, 0.22, length(gl_PointCoord - 0.5)) * vAlpha * textMask();
  if (a < 0.004) discard;
  gl_FragColor = vec4(vColor, a);
  #include <colorspace_fragment>
}
`;

/** A faint continuous surface under the points, so each ribbon reads as one piece of fabric. */
export const fabricVertex = /* glsl */ `
${SHEET}
${RIBBON_COLOR}
uniform float uAlphaMul;
varying vec3 vColor;
varying float vAlpha;
varying float vV;
void main() {
  vec4 mv = modelViewMatrix * vec4(fold(sheet()), 1.0);
  gl_Position = projectionMatrix * mv;
  float crest = pow(0.5 + 0.5 * gWave, 3.0);
  vColor = ribbonColor(mv.xyz, crest);
  vV = aV;
  vAlpha = (0.07 + crest * 0.15 + gBand * 0.25) * min(gEmph, 1.5) * fog(-mv.z) * smoothstep(0.6, 1.0, gIntro) * (1.0 - uFold);
}
`;
export const fabricFragment = /* glsl */ `
${MASK}
varying vec3 vColor;
varying float vAlpha;
varying float vV;
void main() {
  gl_FragColor = vec4(vColor, vAlpha * (1.0 - smoothstep(0.7, 1.0, abs(vV)) * 0.6) * textMask());
  #include <colorspace_fragment>
}
`;

/** Team members: lit spheres with their own halo; nearer ones are larger and brighter. */
export const nodesVertex = /* glsl */ `
${SHEET}
uniform float uPx, uUnit, uLight;
uniform vec3 uNodeA, uNodeB;
attribute vec3 aScatter;
attribute float aSeed;
varying vec3 vColor;
varying float vAlpha;
varying float vBright;
void main() {
  vec3 p = fold(mix(aScatter, sheet(), gIntro));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float near = smoothstep(11.4, 8.7, -mv.z);
  float radius = mix(0.034, 0.088, near) * (0.8 + aSeed * 0.45) * mix(0.75, 1.12, smoothstep(0.3, 1.6, gEmph));
  gl_PointSize = radius * 8.0 * uUnit * uPx / -mv.z * (1.0 - uFold * 0.7);
  vBright = mix(0.45, 1.25, near) + gBand;
  vColor = mod(aRibbon.x, 2.0) < 0.5 ? uNodeA : uNodeB;
  vAlpha = mix(0.6, 1.0, near) * min(1.0, 0.25 + gEmph * 0.75) * mix(0.4, 1.0, gIntro) * (1.0 - uFold * uFold);
}
`;
export const nodesFragment = /* glsl */ `
${MASK}
uniform float uLight;
varying vec3 vColor;
varying float vAlpha;
varying float vBright;
void main() {
  vec2 c = (gl_PointCoord - 0.5) * 8.0;           // sphere has radius 1, the halo reaches 4
  float r = length(c);
  float ball = 1.0 - smoothstep(1.0 - fwidth(r) * 1.5, 1.0, r);
  vec3 n = vec3(c.x, -c.y, sqrt(max(0.0, 1.0 - r * r)));
  float key = max(0.0, dot(n, normalize(vec3(-0.45, 0.65, 0.65))));
  vec3 body = vColor * (0.35 + 0.95 * key) * mix(vBright, 1.0, uLight) + pow(key, 14.0) * 0.8;
  float halo = exp(-max(0.0, r - 0.6) * 1.5) * (1.0 - smoothstep(2.6, 4.0, r)) * 0.42 * min(vBright, 1.4) * mix(1.0, 0.55, uLight);
  float a = max(ball, halo) * vAlpha * textMask();
  if (a < 0.004) discard;
  gl_FragColor = vec4(mix(vColor, body, ball), a);
  #include <colorspace_fragment>
}
`;

/**
 * Release core: a faceted glass solid, traced analytically in one pass.
 * The view ray refracts in through the visible facet, crosses the solid to the
 * real opposite facet, reflects once inside and leaves. Light is gathered
 * along both paths, so the centre breaks up across the facets like cut glass.
 */
export const coreVertex = /* glsl */ `
varying vec3 vP;
varying vec3 vEye;
void main() {
  vP = position;
  vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
export const coreFragment = (planes: number) => /* glsl */ `
#define N ${planes}
uniform vec4 uPlanes[N];   // facet normal, distance. The solid is symmetric, so one entry covers two facets
uniform vec3 uEntry[4];    // where each workstream enters, in core space
uniform vec4 uHi;
uniform mat3 uToWorld;
uniform vec3 uA, uB, uGlass, uBg;
uniform float uI, uLight, uTime;
varying vec3 vP;
varying vec3 vEye;

float box(vec2 p, vec2 c, vec2 h) { vec2 d = abs(p - c) - h; return smoothstep(0.12, -0.04, max(d.x, d.y)); }

// Studio: overhead strip, blue and cyan side panels, a small key light
vec3 studio(vec3 d) {
  d = uToWorld * d;
  vec3 c = mix(vec3(0.012, 0.016, 0.028), vec3(0.62, 0.70, 0.82), uLight) * (0.7 + 0.5 * d.y);
  if (d.y > 0.05) c += vec3(1.0, 1.03, 1.1) * 2.1 * box(d.xz / d.y, vec2(0.0, 0.35), vec2(1.3, 0.3));
  if (d.x < -0.05) c += uA * 2.2 * box(d.yz / -d.x, vec2(0.1, 0.3), vec2(0.85, 0.28));
  if (d.x > 0.05) c += uB * 1.5 * box(d.yz / d.x, vec2(-0.1, 0.35), vec2(0.8, 0.24));
  return c + vec3(1.2) * smoothstep(0.965, 0.985, dot(d, normalize(vec3(0.42, 0.5, 0.75))));
}

// Emission along a segment: hot centre, cyan body, wide blue falloff, and the four incoming streams
vec4 glow(vec3 o, vec3 d, float len) {
  float d0 = dot(o, d);
  vec3 q = o + d * clamp(-d0, 0.0, len);
  float r2 = dot(q, q);
  float hot = exp(-r2 * 75.0), mid = exp(-r2 * 17.0), wide = exp(-r2 * 4.2);
  float s4 = 0.0;
  for (int i = 0; i < 4; i++) {
    vec3 e = uEntry[i];
    float b = dot(d, e);
    float s = clamp((dot(e, o) - b * d0) / max(1.0 - b * b, 0.02), 0.0, 1.0);
    vec3 w = o + d * clamp(s * b - d0, 0.0, len) - e * s;
    s4 += exp(-dot(w, w) * mix(120.0, 380.0, s)) * (0.55 + 0.45 * sin(s * 16.0 + uTime * 3.0)) * uHi[i];
  }
  vec3 c = vec3(1.0, 1.0, 1.0) * hot * 1.7 + uB * (mid * 0.72 + s4 * 0.34) + uA * wide * 0.42;
  return vec4(c, hot + mid * 0.6 + wide * 0.3 + s4 * 0.3);
}

float leave(vec3 o, vec3 d, out vec3 n) {
  float t = 9.0;
  for (int i = 0; i < N; i++) {
    float dn = dot(uPlanes[i].xyz, d), s = sign(dn);
    float k = (uPlanes[i].w - s * dot(uPlanes[i].xyz, o)) / max(abs(dn), 1e-4);
    if (k < t) { t = k; n = uPlanes[i].xyz * s; }
  }
  return max(t, 0.0);
}

void main() {
  vec3 v = normalize(vP - vEye);
  // The facet under this pixel, its nearest neighbour and the distance to their shared edge
  vec3 n0 = vec3(0.0), n1 = vec3(0.0);
  float g0 = 9.0, g1 = 9.0;
  for (int i = 0; i < N; i++) {
    float s = dot(uPlanes[i].xyz, vP), g = uPlanes[i].w - abs(s);
    vec3 n = uPlanes[i].xyz * sign(s);
    if (g < g0) { g1 = g0; n1 = n0; g0 = g; n0 = n; } else if (g < g1) { g1 = g; n1 = n; }
  }
  float edge = 1.0 - smoothstep(0.0015, 0.0015 + max(fwidth(g1), 0.0035), g1);
  vec3 n = normalize(mix(n0, normalize(n0 + n1), edge * 0.9));   // polished bevel
  float facing = max(0.0, -dot(v, n));
  float fresnel = 0.045 + 0.955 * pow(1.0 - facing, 5.0);

  vec3 d1 = refract(v, n, 1.0 / 1.42), m1, m2;
  float l1 = leave(vP, d1, m1);
  vec3 p1 = vP + d1 * l1;
  vec3 d2 = reflect(d1, m1);
  float l2 = leave(p1 - m1 * 0.002, d2, m2);
  vec3 through = refract(d1, -m1, 1.42);
  float inner = dot(through, through) < 0.1 ? 0.85 : 0.35;       // total internal reflection
  vec3 behind = dot(through, through) < 0.1 ? studio(d2) : studio(through);

  vec4 e1 = glow(vP, d1, l1), e2 = glow(p1, d2, l2);
  vec3 light = (e1.rgb + e2.rgb * inner) * uI;
  float density = (e1.a + e2.a * inner) * uI;
  vec3 smoke = exp(-l1 * (1.0 - uGlass) * 1.9);

  vec3 dark = uBg * smoke * 0.8 + behind * smoke * 0.16 + light;
  vec3 pale = mix((uBg * 0.55 + behind * 0.4) * smoke, light / max(density, 0.35), 1.0 - exp(-density * 0.95));
  vec3 c = mix(dark, pale, uLight);

  vec3 refl = studio(reflect(v, n));
  c = c * (1.0 - fresnel) + refl * (fresnel + 0.1 + edge * 0.28);
  c += edge * mix(uB * 0.16 + uA * 0.12, -vec3(0.05), uLight);
  c = mix(c / (1.0 + max(max(c.r, c.g), c.b) * 0.16), min(c, 1.0), uLight);
  // Smooth outline: the glass gets infinitely thin exactly at the silhouette
  vec3 m3;
  float thick = leave(vP, v, m3);
  gl_FragColor = vec4(c, clamp(thick / max(fwidth(thick), 1e-4), 0.0, 1.0));
  #include <colorspace_fragment>
}
`;

/** Camera-facing card for the core's halo and the release ring. */
export const cardVertex = /* glsl */ `
varying vec2 vUv2;
uniform float uRadius;
void main() {
  vUv2 = position.xy * 2.0;
  vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float s = length(modelMatrix[0].xyz);
  mv.xy += position.xy * 2.0 * uRadius * s;
  gl_Position = projectionMatrix * mv;
}
`;
export const haloFragment = /* glsl */ `
${MASK}
varying vec2 vUv2;
uniform vec3 uA, uB;
uniform float uI, uPhase, uRing;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  float r = length(vUv2);
  float fade = 1.0 - smoothstep(0.75, 1.0, r);
  float glow = (exp(-r * r * 40.0) * 0.2 + exp(-r * r * 6.5) * 0.17) * uI;
  // Release: one thin soft ring of light that spreads a little and is gone
  float w = 0.011 + uPhase * 0.03;
  float ring = uPhase < 0.0 ? 0.0 : exp(-pow((r - mix(0.4, 0.78, 1.0 - pow(1.0 - uPhase, 2.0))) / w, 2.0)) * smoothstep(0.0, 0.18, uPhase) * pow(1.0 - uPhase, 1.8) * uRing;
  float a = (glow + ring) * fade * textMask() + (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  if (a < 0.002) discard;
  gl_FragColor = vec4(mix(uA, uB, clamp(ring * 2.0 + exp(-r * r * 9.0), 0.0, 1.0)), a);
  #include <colorspace_fragment>
}
`;
