import * as THREE from "three";
import { STUDIO } from "../shaders";

/** Glass and metal medallions in one draw call: a metal rim with a milled edge, a light plate for the logo, a glass back. */
const COLS = 4, ROWS = 2, CELL = 320;

const vertex = /* glsl */ `
attribute float aPart;        // 0 front plate, 1 metal, 2 glass back
attribute vec3 iP;
attribute vec4 iQ;
attribute vec4 iS;            // radius, opacity, light, logo cell
attribute float iOpen;        // 1 = still in progress
varying vec3 vN, vW, vO;
varying vec4 vS;
varying float vPart, vOpen;
vec3 turn(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  vO = position;
  vS = iS;
  vPart = aPart;
  vOpen = iOpen;
  vN = normalize(mat3(modelMatrix) * turn(iQ, normal));
  vec4 w = modelMatrix * vec4(iP + turn(iQ, position * iS.x), 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const fragment = /* glsl */ `
uniform vec3 uA, uB, uBg, uColA, uColB;
uniform float uLight;
uniform sampler2D uLogos;
varying vec3 vN, vW, vO;
varying vec4 vS;
varying float vPart, vOpen;
${STUDIO}
float ring(float r, float at, float px) { return 1.0 - smoothstep(px, px + 1.2, abs(r - at) / max(fwidth(r), 1e-5)); }
void main() {
  if (vS.y < 0.01) discard;
  vec3 v = normalize(vW - cameraPosition), n = normalize(vN);
  float r = length(vO.xy), ang = atan(vO.x, vO.y) / 6.28318 + 0.5, a = vS.y;
  float key = max(0.0, dot(n, normalize(vec3(-0.3, 0.6, 0.75))));
  vec3 cool = mix(uColA, uColB, 0.45), dark, pale;

  if (vPart > 0.5 && vPart < 1.5) {                    // metal: brushed around, milled on the edge
    float mill = smoothstep(0.975, 0.99, r);
    vec3 around = normalize(vec3(-vN.y, vN.x, 0.0) + 1e-4);
    n = normalize(n + around * sin(ang * 6.28318 * 120.0) * 0.22 * mill);
    vec3 refl = studioWorld(reflect(v, n));
    vec3 steel = vec3(0.72, 0.8, 0.92);
    dark = steel * (0.05 + refl * 0.62) + cool * (0.06 + vS.z * 0.5);
    pale = mix(vec3(0.2, 0.27, 0.4), vec3(0.9, 0.95, 1.0), clamp(refl.g * 0.4 + key * 0.3 - 0.12, 0.0, 1.0)) + cool * vS.z * 0.12;
    if (vOpen > 0.5) {                                 // twelve segments, seven of them fitted
      float s = ang * 12.0, gap = min(fract(s), 1.0 - fract(s)) / max(fwidth(s), 1e-5);
      float fitted = step(floor(s), 6.5), seam = 1.0 - smoothstep(0.8, 2.0, gap);
      float edge = max(seam, max(ring(r, 0.825, 0.4), ring(r, 0.985, 0.4)));
      vec3 wire = mix(uColB * 0.85, uColA * 0.8, uLight);
      dark = mix(wire * (0.3 + edge * 0.7), dark * (1.0 - seam * 0.6), fitted);
      pale = mix(wire, pale * (1.0 - seam * 0.3), fitted);
      a *= mix(0.07 + edge * 0.6, 1.0, fitted);
    }
  } else if (vPart < 0.5) {                            // plate: ceramic under clear glass, both themes light
    float fresnel = 0.04 + 0.96 * pow(1.0 - max(0.0, -dot(v, n)), 5.0);
    vec3 refl = studioWorld(reflect(v, n)), plate = vec3(0.89, 0.915, 0.95) * (0.74 + 0.26 * key);
    plate *= 1.0 - 0.16 * smoothstep(0.6, 0.82, r);
    vec2 uv = vO.xy / 1.42 + 0.5, cell = vec2(mod(vS.w, ${COLS}.0), floor(vS.w / ${COLS}.0 + 0.01));
    vec4 logo = texture2D(uLogos, (cell + vec2(uv.x, 1.0 - uv.y)) / vec2(${COLS}.0, ${ROWS}.0));
    if (uv.x < 0.01 || uv.x > 0.99 || uv.y < 0.01 || uv.y > 0.99) logo = vec4(0.0);
    vec3 face = plate * (1.0 - logo.a) + logo.rgb * (0.82 + 0.18 * key);   // premultiplied
    if (vOpen > 0.5) {                                 // a bare plate with its drawing lines, the logo not yet full
      float lines = max(ring(r, 0.72, 0.3), max(1.0 - smoothstep(0.3, 1.3, abs(vO.x) / fwidth(vO.x)), 1.0 - smoothstep(0.3, 1.3, abs(vO.y) / fwidth(vO.y))));
      face = mix(mix(plate, face, 0.62), uColA, lines * 0.3 * (1.0 - logo.a));
    }
    vec3 shine = refl * (fresnel + 0.035);
    dark = face * 0.86 + shine;
    pale = face + shine * 0.5;
  } else {                                             // back: deep glass with engraved rings; the words on it are HTML
    float fresnel = 0.05 + 0.95 * pow(1.0 - max(0.0, -dot(v, n)), 5.0);
    vec3 refl = studioWorld(reflect(v, n));
    float cut = max(ring(r, 0.76, 0.5), ring(r, 0.72, 0.2) * 0.5);
    dark = uBg * 0.8 + cool * (0.035 + 0.1 * smoothstep(0.2, 0.82, r) + cut * 0.6) + refl * (fresnel * 0.6 + 0.02);
    pale = mix(vec3(0.93, 0.96, 1.0), cool, 0.03 + 0.1 * smoothstep(0.3, 0.82, r) + cut * 0.4) + (refl - 0.6) * 0.03;
  }
  dark = dark / (1.0 + max(max(dark.r, dark.g), dark.b) * 0.1);
  gl_FragColor = vec4(mix(dark, clamp(pale, 0.0, 1.0), uLight), a);
  #include <colorspace_fragment>
}
`;

/** Half of the outline from the middle outwards: [radius, height, normal out, normal up]. */
const PLATE = [[0, 0.062, 0, 1], [0.5, 0.056, 0.03, 1], [0.8, 0.04, 0.06, 1]];
const RIM = [[0.8, 0.04, -0.9, 0.4], [0.825, 0.085, -0.8, 0.6], [0.85, 0.1, -0.15, 1], [0.93, 0.1, 0.1, 1], [0.985, 0.07, 0.8, 0.6], [1, 0.035, 1, 0.08], [1, 0, 1, 0]];

function geometry(segments: number) {
  const pos: number[] = [], nor: number[] = [], part: number[] = [], index: number[] = [];
  const lathe = (line: number[][], side: 1 | -1, kind: number) => {
    const o = pos.length / 3, row = segments + 1;
    for (const [r, z, no, nz] of line) for (let i = 0; i <= segments; i++) {
      const g = (i / segments) * Math.PI * 2, s = Math.sin(g), c = Math.cos(g), l = Math.hypot(no, nz);
      pos.push(s * r, c * r, z * side);
      nor.push((s * no) / l, (c * no) / l, (nz / l) * side);
      part.push(kind);
    }
    for (let k = 0; k < line.length - 1; k++) for (let i = 0; i < segments; i++) {
      const a = o + k * row + i, b = a + row;
      if (side > 0) index.push(a, b + 1, b, a, a + 1, b + 1);
      else index.push(a, b, b + 1, a, b + 1, a + 1);
    }
  };
  lathe(PLATE, -1, 2);
  lathe(RIM, -1, 1);
  lathe(PLATE, 1, 0);
  lathe(RIM, 1, 1);
  return { pos, nor, part, index };
}

/** `logos`: one picture per medallion; null draws a graduation cap. */
export function createMedals(shared: Record<string, THREE.IUniform>, logos: (string | null)[]) {
  const max = logos.length, { pos, nor, part, index } = geometry(96), g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 1));
  g.setIndex(index);
  g.instanceCount = max;
  const slot = (name: string, size: number) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(max * size), size).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(name, a);
    return a;
  };
  const iP = slot("iP", 3), iQ = slot("iQ", 4), iS = slot("iS", 4), iOpen = slot("iOpen", 1);

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.width = COLS * CELL;
  canvas.height = ROWS * CELL;
  const map = new THREE.CanvasTexture(canvas);
  Object.assign(map, { colorSpace: THREE.SRGBColorSpace, flipY: false, premultiplyAlpha: true, anisotropy: 4 });
  let gone = false;
  logos.forEach((src, i) => {
    const x = (i % COLS) * CELL, y = Math.floor(i / COLS) * CELL;
    if (!src) {
      // The same graduation cap as the page's icon set (Lucide), 24 units wide
      c.save();
      c.translate(x + CELL * 0.14, y + CELL * 0.14);
      c.scale((CELL * 0.72) / 24, (CELL * 0.72) / 24);
      Object.assign(c, { strokeStyle: "#1d4ed8", lineWidth: 1.5, lineCap: "round", lineJoin: "round" });
      for (const d of ["M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z", "M22 10v6", "M6 12.5V16a6 3 0 0 0 12 0v-3.5"]) c.stroke(new Path2D(d));
      c.restore();
      return;
    }
    const img = new Image();
    img.onload = () => {
      if (gone) return;
      const pad = CELL * 0.06, room = CELL - pad * 2, k = room / Math.max(img.naturalWidth, img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k;
      c.drawImage(img, x + (CELL - w) / 2, y + (CELL - h) / 2, w, h);
      map.needsUpdate = true;
    };
    img.src = src;
  });

  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...shared, uLogos: { value: map } }, vertexShader: vertex, fragmentShader: fragment, transparent: true }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 23;
  return {
    mesh,
    /** Radius in world units; opacity; light in the metal; still in progress. */
    set(i: number, p: THREE.Vector3, q: THREE.Quaternion, radius: number, alpha: number, light: number, open: boolean) {
      iP.setXYZ(i, p.x, p.y, p.z);
      iQ.setXYZW(i, q.x, q.y, q.z, q.w);
      iS.setXYZW(i, radius, alpha, light, i);
      iOpen.setX(i, open ? 1 : 0);
    },
    end() {
      iP.needsUpdate = iQ.needsUpdate = iS.needsUpdate = iOpen.needsUpdate = true;
    },
    dispose() {
      gone = true;
      g.dispose();
      map.dispose();
      mesh.material.dispose();
    },
  };
}
