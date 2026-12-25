/** About: six focus areas on an arc above the core. Px from the area's top left. */
export type PanelsData = { pick: number };

export function panelsLayout(w: number, h: number, flat = false) {
  const small = w < 560, low = h < 330, cols = small ? 3 : 6, gap = small ? 8 : 14;
  const pw = Math.min((w - gap * (cols - 1)) / cols - (small ? 0 : 6), 172), ph = small ? (h - (flat ? 12 : 128)) / 2 - 12 : flat ? h * 0.7 : low ? h * 0.52 : Math.min(h * 0.5, pw * 1.28);
  const mid = (cols - 1) / 2;
  return {
    small, low, pw, ph,
    /** Place on the arc: u runs from -1 to 1 across a row. */
    panel(i: number) {
      const col = i % cols, row = Math.floor(i / cols), u = (col - mid) / mid;
      return { u, x: w / 2 + (col - mid) * (pw + gap), y: ph / 2 + 4 + row * (ph + 12) + u * u * (small ? 8 : low ? 10 : h * (flat ? 0.24 : 0.13)) };
    },
  };
}
