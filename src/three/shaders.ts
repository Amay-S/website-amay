/**
 * Ribbon points: every point is placed on its workstream curve once (CPU),
 * then all motion runs here on the GPU: rolling waves with bright crests,
 * the intro assembly, pointer bending, the release pulse and the scroll fold.
 */
export const ribbonVertex = /* glsl */ `
uniform float uTime;
uniform float uIntro;      // 0 scattered -> 1 assembled
uniform float uFold;       // 0 open -> 1 folded into the core
uniform float uPulse;      // 0..1 phase of a release pulse travelling outward, -1 = none
uniform float uHi;         // ribbon emphasis: 1 normal, >1 focused, <1 dimmed
uniform vec3 uPointer;     // pointer in ribbon space
uniform float uPointerOn;  // 0..1
uniform float uPixelRatio;
uniform float uSize;
uniform float uFlow;
uniform float uCrest;
uniform float uFogFar;
uniform vec3 uColA;
uniform vec3 uColB;
uniform float uAlphaMul;

attribute float aT;        // 0 far end -> 1 at the core
attribute float aSeed;     // 0..1
attribute vec3 aRoll;      // direction the ribbon rolls in
attribute vec3 aScatter;   // where the point starts before the intro

varying vec3 vColor;
varying float vAlpha;
varying float vSoft;

void main() {
  float taper = pow(1.0 - aT, 1.2);
  float wave = sin(aT * 18.0 - uTime * uFlow + aSeed * 0.8);
  float crest = smoothstep(0.72, 1.0, wave);

  vec3 p = position + aRoll * wave * 0.5 * taper;

  // Pointer: ribbons bend gently away nearby
  vec2 d = p.xy - uPointer.xy;
  float bend = exp(-dot(d, d) * 0.9) * uPointerOn * taper;
  p.xy += normalize(d + 1e-4) * bend * 0.45;

  // Intro: far ends settle first, the points nearest the core last
  float k = clamp(uIntro * 1.7 - (1.0 - aT) * 0.7, 0.0, 1.0);
  k = k * k * (3.0 - 2.0 * k);
  p = mix(aScatter, p, k);

  // Scroll: fold into the core
  float f = uFold * uFold;
  p = mix(p, p * 0.04, f);

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float depth = -mv.z;

  // Release pulse: a bright band running from the core outward
  float band = uPulse < 0.0 ? 0.0 : exp(-pow((1.0 - aT) - uPulse, 2.0) * 90.0) * (1.0 - uPulse);

  float size = uSize * (0.5 + aSeed * 0.7) * (1.0 + crest * 0.55 + band * 1.3);
  gl_PointSize = size * uPixelRatio * (10.0 / depth);
  // Points close to the camera read as soft and out of focus
  vSoft = smoothstep(7.0, 3.0, depth);

  float fog = 1.0 - smoothstep(uFogFar * 0.45, uFogFar, depth);
  vColor = mix(uColA, uColB, smoothstep(0.1, 1.0, aT)) * (1.0 + crest * uCrest + band * 1.2);
  vAlpha = min(1.0, fog * (0.55 + crest * 0.45 + band) * uHi * uAlphaMul) * k * (1.0 - f * 0.8);
}
`;

export const ribbonFragment = /* glsl */ `
uniform vec4 uRect;     // text block in drawing-buffer px (x0, y0, x1, y1), origin bottom-left
uniform float uFeather; // px
varying vec3 vColor;
varying float vAlpha;
varying float vSoft;

void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r = length(c);
  float edge = mix(0.5, 0.25, vSoft);
  float a = smoothstep(0.5, edge * (1.0 - vSoft * 0.6), r) * mix(1.0, 0.45, vSoft);

  // Fade out behind the HTML text so it always stays readable
  vec2 fc = gl_FragCoord.xy;
  vec2 out2 = max(max(uRect.xy - fc, fc - uRect.zw), 0.0);
  a *= smoothstep(0.0, uFeather, length(out2));

  if (a * vAlpha < 0.004) discard;
  gl_FragColor = vec4(vColor, a * vAlpha);
}
`;

/** Glowing centre of the release core: blue at the bottom, cyan at the top, brighter at the rim. */
export const glowVertex = /* glsl */ `
varying vec3 vN;
varying vec3 vV;
varying float vY;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  vY = position.y;
  gl_Position = projectionMatrix * mv;
}
`;

export const glowFragment = /* glsl */ `
uniform vec3 uA;
uniform vec3 uB;
uniform float uI;
varying vec3 vN;
varying vec3 vV;
varying float vY;
void main() {
  float rim = pow(1.0 - max(dot(vN, vV), 0.0), 1.6);
  vec3 c = mix(uA, uB, smoothstep(-0.5, 0.5, vY));
  gl_FragColor = vec4(c * (0.55 + rim * 1.5) * uI, 1.0);
}
`;

/** Expanding shell sent out on each release pulse. */
export const shellFragment = /* glsl */ `
uniform vec3 uA;
uniform float uAlpha;
uniform vec4 uRect;     // same text mask as the ribbons
uniform float uFeather;
varying vec3 vN;
varying vec3 vV;
varying float vY;
void main() {
  float rim = pow(1.0 - max(dot(vN, vV), 0.0), 3.0);
  vec2 fc = gl_FragCoord.xy;
  vec2 away = max(max(uRect.xy - fc, fc - uRect.zw), 0.0);
  gl_FragColor = vec4(uA, rim * uAlpha * smoothstep(0.0, uFeather, length(away)));
}
`;
