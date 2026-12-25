import * as THREE from "three";
import { STUDIO } from "../shaders";
import { YEARS } from "./forecast";

/** The data surface: floor, sheet, front section and uncertainty band in one draw call, shaped on the GPU. */
const vertex = /* glsl */ `
attribute vec3 aAt;       // across time, second direction, part (0 floor, 1 sheet, 2 section, 3 band)
uniform vec3 uSize;       // width, height, depth in px
uniform vec2 uNow;        // time, factor
varying vec3 vAt, vN, vW;
varying float vH;
float value(float x, float z) {
  float a = 0.14 + 0.6 * pow(max(x, 0.0), 1.5) + 0.13 * sin(3.1 * z + 2.4 * x) * (0.35 + 0.65 * x);
  float b = 0.4 + 0.16 * sin(5.2 * x - 2.2 * z + 0.4) + 0.12 * x * z;
  return mix(a, b, uNow.y);
}
float height(float x, float z) {
  float t = uNow.x;
  if (x <= t) return value(x, z);
  float now = value(t, z), slope = (now - value(0.0, z) + 0.045) / (t + 0.15);
  return clamp(now + slope * (x - t), 0.04, 1.0);
}
void main() {
  float x = aAt.x, z = aAt.y, y = -0.012, e = 0.01;
  vec3 n = vec3(0.0, 1.0, 0.0);
  if (aAt.z > 2.5) {
    x = mix(uNow.x, 1.0, x);
    y = clamp(height(x, 1.0) + (aAt.y * 2.0 - 1.0) * (x - uNow.x) * (0.12 + 0.24 * (1.0 - uNow.x)), 0.0, 1.12);
    z = 1.012;
    n = vec3(0.0, 0.0, 1.0);
  } else if (aAt.z > 1.5) {
    x *= uNow.x;
    y = height(x, 1.0) * aAt.y;
    z = 1.004;
    n = vec3(0.0, 0.0, 1.0);
  } else if (aAt.z > 0.5) {
    y = height(x, z);
    n = normalize(vec3(-(height(x + e, z) - height(x - e, z)) / (2.0 * e) * uSize.y / uSize.x, 1.0, -(height(x, z + e) - height(x, z - e)) / (2.0 * e) * uSize.y / uSize.z));
  }
  vAt = vec3(x, aAt.yz);
  vH = y;
  vN = normalize(mat3(modelMatrix) * n);
  vec4 w = modelMatrix * vec4((x - 0.5) * uSize.x, y * uSize.y, (z - 0.5) * uSize.z, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const fragment = /* glsl */ `
uniform vec3 uA, uB, uBg, uGreen, uColA, uColB;
uniform vec2 uNow;
uniform float uLight, uDone;
varying vec3 vAt, vN, vW;
varying float vH;
${STUDIO}
float lines(float v, float count, float px) { float s = v * count, d = abs(s - floor(s + 0.5)) / max(fwidth(s), 1e-5); return 1.0 - smoothstep(px, px + 1.1, d); }
void main() {
  vec3 v = normalize(vW - cameraPosition), n = normalize(vN);
  if (dot(n, v) > 0.0) n = -n;
  float fresnel = 0.05 + 0.95 * pow(1.0 + dot(v, n), 5.0);
  vec3 refl = studioWorld(reflect(v, n));
  float past = 1.0 - smoothstep(uNow.x - 0.002, uNow.x + 0.002, vAt.x);
  float front = exp(-pow((vAt.x - uNow.x) * 22.0, 2.0));
  vec3 tint = mix(uColA, uColB, clamp(vH * 1.25, 0.0, 1.0));
  float year = lines(vAt.x, ${(YEARS - 1).toFixed(1)}, 0.35), a, lit;

  if (vAt.z < 0.5) {                                  // floor
    a = 0.16 + year * 0.28 + lines(vAt.y, 4.0, 0.35) * 0.18;
    lit = 0.12;
    tint = uColA;
  } else if (vAt.z < 1.5) {                           // sheet: glass where time has passed, a grid ahead of it
    float grid = max(year, lines(vAt.y, 6.0, 0.35) * 0.75);
    a = mix(0.07 + grid * 0.5, 0.9 + grid * 0.1, past);
    lit = 0.16 + vH * 0.34 + grid * mix(0.5, 0.42, past) + front * 0.55;
  } else if (vAt.z < 2.5) {                           // section along the front edge
    float edge = 1.0 - smoothstep(1.5, 3.2, (1.0 - vAt.y) * vH / max(fwidth(vAt.y * vH), 1e-5));
    tint = mix(tint, uGreen, uDone);
    a = 0.5 + 0.3 * vAt.y + edge * 0.3 + year * 0.12;
    lit = 0.12 + vAt.y * 0.4 + edge * 1.1 + year * 0.12 + front * 0.4;
    refl *= 0.35;
  } else {                                            // band of what is still uncertain
    float d = min(vAt.y, 1.0 - vAt.y) / max(fwidth(vAt.y), 1e-5);
    float edge = 1.0 - smoothstep(0.6, 1.9, d);
    a = 0.2 + edge * 0.5;
    lit = 0.45 + edge * 0.45;
    tint = uColB;
    refl *= 0.0;
  }
  vec3 dark = uBg * 0.75 + tint * lit * 1.05 + refl * (fresnel + 0.1) * mix(0.25, 1.0, past);
  dark = dark / (1.0 + max(max(dark.r, dark.g), dark.b) * 0.16);
  float key = max(0.0, dot(n, normalize(vec3(-0.3, 0.75, 0.6))));
  vec3 pale = mix(vec3(0.84, 0.92, 1.0), tint, clamp(0.16 + lit * 0.72, 0.0, 1.0)) * (0.74 + 0.3 * key) + (refl - 0.6) * 0.1;
  gl_FragColor = vec4(mix(dark, clamp(pale, 0.0, 1.0), uLight), min(a, 1.0));
  #include <colorspace_fragment>
}
`;

export function createSurface(shared: Record<string, THREE.IUniform>) {
  const at: number[] = [], index: number[] = [];
  const sheet = (cols: number, rows: number, part: number) => {
    const o = at.length / 3;
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) at.push(c / cols, r / rows, part);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = o + r * (cols + 1) + c;
      index.push(i, i + 1, i + cols + 2, i, i + cols + 2, i + cols + 1);
    }
  };
  // Drawn in this order, back rows first, so see-through parts blend correctly
  sheet(1, 1, 0);
  sheet(90, 28, 1);
  sheet(90, 1, 2);
  sheet(48, 1, 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(at.length), 3));
  g.setAttribute("aAt", new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  const own = { uSize: { value: new THREE.Vector3(1, 1, 1) }, uNow: { value: new THREE.Vector2() }, uDone: { value: 0 } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...shared, ...own }, vertexShader: vertex, fragmentShader: fragment, transparent: true, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 19;
  return {
    mesh, ...own,
    dispose() {
      g.dispose();
      mesh.material.dispose();
    },
  };
}
