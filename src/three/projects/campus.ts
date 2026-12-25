/** TMU Guide concept: an invented, abstract campus. Not based on any real map. Positions from -1 to 1 on the island. */
export const NAMES = ["A", "B", "C", "D", "E", "F", "G", "H"].map((x) => `Building ${x}`);
type P = [number, number];
/** Buildings first (same order as NAMES), then five crossings; the last one is the square in the middle. */
export const NODES: P[] = [
  [-0.7, -0.7], [0.02, -0.74], [0.72, -0.66], [-0.74, 0.03], [0.74, 0.06], [-0.68, 0.72], [0.05, 0.74], [0.72, 0.72],
  [-0.36, -0.37], [0.38, -0.33], [-0.34, 0.38], [0.36, 0.37], [0, 0],
];
export const SQUARE = 12;
export const EDGES: P[] = [
  [0, 8], [1, 8], [1, 9], [2, 9], [3, 8], [3, 10], [4, 9], [4, 11], [5, 10], [6, 10], [6, 11], [7, 11],
  [8, 9], [9, 11], [11, 10], [10, 8], [8, 12], [9, 12], [10, 12], [11, 12],
];
/** Parts of each building: offset across and along, width, height, depth. */
export const MASS: [number, number, number, number, number][][] = [
  [[0, 0, 0.3, 0.3, 0.3], [0.03, -0.03, 0.18, 0.46, 0.18]],
  [[0, 0, 0.42, 0.2, 0.2], [-0.12, 0, 0.14, 0.36, 0.17]],
  [[-0.08, 0, 0.13, 0.42, 0.28], [0.09, 0, 0.13, 0.3, 0.28]],
  [[0, 0, 0.22, 0.24, 0.42], [0, 0.11, 0.18, 0.38, 0.15]],
  [[0, 0, 0.24, 0.48, 0.24], [0, 0, 0.32, 0.12, 0.34]],
  [[-0.06, 0, 0.16, 0.3, 0.34], [0.1, 0.09, 0.15, 0.2, 0.15]],
  [[0, 0, 0.44, 0.16, 0.24], [0.1, 0, 0.18, 0.28, 0.2], [-0.13, 0, 0.12, 0.34, 0.2]],
  [[0, 0, 0.3, 0.22, 0.3], [0, 0, 0.21, 0.36, 0.21], [0, 0, 0.12, 0.5, 0.12]],
];
/** Height of the pins above the ground. */
export const PIN = 0.62;

const far = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Shortest way between two buildings: the paths it uses, and its line from door to door. */
export function route(from: number, to: number) {
  const best = NODES.map((_, i) => (i === from ? 0 : Infinity)), prev = NODES.map(() => -1), open = new Set(NODES.keys());
  while (open.size) {
    const i = [...open].reduce((a, b) => (best[b] < best[a] ? b : a));
    open.delete(i);
    for (const [a, b] of EDGES) {
      const o = a === i ? b : b === i ? a : -1;
      if (o < 0 || best[i] + far(NODES[i], NODES[o]) >= best[o]) continue;
      best[o] = best[i] + far(NODES[i], NODES[o]);
      prev[o] = i;
    }
  }
  const stops: number[] = [];
  for (let i = to; i >= 0; i = prev[i]) stops.unshift(i);
  const line = stops.map((i) => [...NODES[i]] as P), n = line.length;
  const trim = (end: P, next: P) => {
    const d = far(end, next), k = Math.min(0.23, d * 0.6) / d;
    return [end[0] + (next[0] - end[0]) * k, end[1] + (next[1] - end[1]) * k] as P;
  };
  const first = trim(line[0], line[1]), last = trim(line[n - 1], line[n - 2]);
  line[0] = first;
  line[n - 1] = last;
  const edges = stops.slice(1).map((b, k) => EDGES.findIndex(([x, y]) => (x === stops[k] && y === b) || (y === stops[k] && x === b)));
  const steps = line.slice(1).map((p, k) => far(p, line[k]));
  return { line, edges, steps, length: steps.reduce((a, b) => a + b, 0) };
}
export type Route = ReturnType<typeof route>;

/** The point a distance along a route, and the direction there. */
export function along(r: Route, d: number) {
  let k = 0;
  while (k < r.steps.length - 1 && d > r.steps[k]) d -= r.steps[k++];
  const [a, b] = [r.line[k], r.line[k + 1]], s = Math.min(1, d / r.steps[k]);
  return { x: a[0] + (b[0] - a[0]) * s, y: a[1] + (b[1] - a[1]) * s, dir: Math.atan2(b[1] - a[1], b[0] - a[0]), step: k };
}
/** The route lights up, then the marker sets off. Seconds. */
export const LIGHT = 0.7;
const SPEED = 0.95;
export const travel = (r: Route) => LIGHT + r.length / SPEED;
export const walked = (r: Route, t: number) => Math.min(r.length, Math.max(0, t - LIGHT) * SPEED);

/** `start`: performance.now() when the route was set, or null. */
export type CampusData = { from: number | null; to: number | null; start: number | null; done: boolean; turn: number };

export const TILT = 0.72, HOME = -0.42;
export function campusLayout(w: number, h: number, flat: boolean) {
  const low = h < 330, s = flat ? Math.min(w / 2 - 6, h / 2 - 4) : Math.min(w / 2.62, (h - 46) / 2.12);
  return { low, s, x: w / 2, y: flat ? h / 2 : h / 2 + s * 0.2, pin: low ? 47 : 48 };
}
