/** Obesity Projection concept: made-up smooth shapes, no real data. x = time (0 to 1), z = depth (0 back, 1 front), f = factor (0 = A, 1 = B). */
export const FACTORS = ["Factor A", "Factor B"];
export const YEARS = 10;
export const yearOf = (t: number) => 1 + Math.round(t * (YEARS - 1));

export type ForecastData = { at: number; factor: number; held: boolean };

/** Height of the surface, 0 to 1. The same formula as `value` in the shader (surface.ts). */
export function value(x: number, z: number, f: number) {
  const a = 0.14 + 0.6 * Math.pow(x, 1.5) + 0.13 * Math.sin(3.1 * z + 2.4 * x) * (0.35 + 0.65 * x);
  const b = 0.4 + 0.16 * Math.sin(5.2 * x - 2.2 * z + 0.4) + 0.12 * x * z;
  return a + (b - a) * f;
}
/** What the surface would do after `t`, judged only by what happened before it. */
export function projected(x: number, z: number, t: number, f: number) {
  if (x <= t) return value(x, z, f);
  const now = value(t, z, f), slope = (now - value(0, z, f) + 0.045) / (t + 0.15);
  return Math.min(1, Math.max(0.04, now + slope * (x - t)));
}
/** Half the width of the uncertainty around the projection: it narrows as more time is known. */
export const spread = (x: number, t: number) => Math.max(0, x - t) * (0.12 + 0.24 * (1 - t));

export const VIEW = { lean: -0.36, turn: -0.3, scale: 0.92 };

export function forecastLayout(w: number, h: number, flat: boolean) {
  const small = w < 480, W = flat ? w - 48 : w * (small ? 0.82 : 0.8), D = Math.min(W * 0.46, h * 0.62), H = h * (flat ? 0.72 : small ? 0.5 : 0.58);
  const width = flat ? W : W * Math.cos(VIEW.turn) * VIEW.scale;
  return {
    small, W, D, H,
    floor: flat ? h - 40 : h * (small ? 0.71 : 0.74),
    /** Travel of the time slider on screen, and where it starts. */
    width,
    left: flat ? 24 : w / 2 - width / 2 + (D / 2) * Math.sin(VIEW.turn) * VIEW.scale,
  };
}
