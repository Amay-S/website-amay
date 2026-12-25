/** Skills: six clusters around the core, or one of them spread out. Px from the area's top left; `h` is the height of the 3D stage. */
export type SkyData = {
  /** Domain of each skill, and how many projects list it. */
  domain: number[];
  uses: number[];
  open: number | null;
  pick: number | null;
  /** Projects that list the picked skill. */
  match: boolean[];
  /** The plain list is showing: only the core stays. */
  list: boolean;
};
export const DOMAINS = 6;

export function skyLayout(w: number, h: number) {
  const small = w < 560, low = h < 380, R = small ? 40 : low ? 32 : w < 860 ? 45 : Math.min(62, h * 0.115);
  return {
    small, low, R, buttonW: small ? 112 : 124,
    /** Centre of a domain's cluster. */
    cluster(i: number) {
      if (small) return { x: w * (i % 2 ? 0.82 : 0.18), y: h * (0.13 + Math.floor(i / 2) * 0.345) };
      const g = ((-150 + i * 60) * Math.PI) / 180;
      return { x: w / 2 + Math.cos(g) * Math.min(w * 0.4, 460), y: h * 0.475 + Math.sin(g) * h * (low ? 0.3 : 0.335) };
    },
    /** Place of skill `k` of `n` once its domain is open. */
    spread(k: number, n: number) {
      if (small) {
        const rows = Math.ceil(n / 2), row = Math.floor(k / 2), last = k === n - 1 && n % 2 === 1;
        return { x: last ? w / 2 : k % 2 ? w - 62 : 62, y: (h * (row + 0.5)) / (rows + (last ? 0.2 : 0)) - 6 };
      }
      const g = -Math.PI / 2 + ((k + (n % 2 ? 0 : 0.5)) / n) * Math.PI * 2;
      return { x: w / 2 + Math.cos(g) * Math.min(w * 0.405, 440), y: h * 0.48 + Math.sin(g) * h * (low ? 0.355 : 0.375) };
    },
  };
}
