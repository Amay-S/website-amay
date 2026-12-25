/** Campaign Studio concept: rules and measurements shared by the page and the scene. Px from the area's top left. */
export const GROUPS = ["Group 1", "Group 2", "Group 3"];
/** Which group each of the six envelopes is addressed to. */
export const TO = [1, 0, 2, 0, 1, 2];
export const MAILS = TO.length;
/** The order they are sent in, and the one the safety check stops. */
export const SEND = [1, 3, 4, 0, 2, 5];
export const RISKY = 4;

export type Place = "tray" | "group" | "check" | "held" | "sent" | "gone";
export type MailData = {
  at: Place[];
  fixed: boolean;
  loose: boolean[];
  drag: { card: number; x: number; y: number; over: number } | null;
  hover: number | null;
};

export function mailLayout(w: number, h: number, below: boolean) {
  const small = w < 480, low = h < 330;
  const gateRoom = below ? (small ? 58 : 74) : w * (low ? 0.17 : 0.16);
  const room = below ? h - gateRoom : h, wide = below ? w : w - gateRoom;
  const cols = low ? 2 : 1, gap = small ? 6 : 14;
  const cardW = small ? 96 : low ? 78 : Math.min(124, wide * 0.21), cardH = small || low ? 50 : Math.min(66, room / MAILS - 8);
  const trayW = cols * (cardW + 6) + (small ? 4 : 14), left = trayW + gap, wellW = wide - left, wellH = (room - gap * 2) / 3;
  const head = low ? 20 : small ? 26 : 34;
  return {
    small, low, room, cardW, cardH, trayW, left, wellW, wellH, gap, head,
    tray: (i: number) => ({ x: trayW / 2 + ((i % cols) - (cols - 1) / 2) * (cardW + 6), y: (room / (MAILS / cols)) * (Math.floor(i / cols) + 0.5) }),
    well: (g: number) => ({ x: left + wellW / 2, y: g * (wellH + gap) + wellH / 2 }),
    /** The two places in a group. */
    seat(i: number) {
      const g = TO[i], second = TO.indexOf(g) !== i;
      return { x: left + wellW / 2 + (second ? 0.5 : -0.5) * (cardW + (small ? 8 : 22)), y: g * (wellH + gap) + head + (wellH - head) / 2 - (low ? 1 : 3) };
    },
    gate: below ? { x: w * 0.68, y: h - gateRoom * 0.4 } : { x: w - gateRoom * 0.42, y: h / 2 },
    /** Which group is under a point, or -1. */
    over: (x: number, y: number) => (x < left - cardW * 0.25 || x > left + wellW + 30 ? -1 : Math.min(2, Math.max(0, Math.floor(y / (wellH + gap))))),
  };
}
