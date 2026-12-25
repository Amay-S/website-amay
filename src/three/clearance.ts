import { scene } from "./store";

type Rect = { x0: number; y0: number; x1: number; y1: number };

/** Things the core may never cover, besides text itself. */
const SOLID = "button, img, svg[viewBox='0 0 200 84'], .panel, input, a[class*='border'], a[class*='bg-']";

/**
 * Knows where the page's text, badges, panels and buttons are, so the core can stay clear of
 * them. Everything is measured once in page coordinates and again only when the page changes;
 * what the scenes move themselves is measured on every frame.
 */
export function createClearance() {
  let fixed: Rect[] = [], stale = true, last = -1e9;
  const old = () => void (stale = true);
  const page = document.querySelector("main") ?? document.body;
  const mo = new MutationObserver(old), ro = new ResizeObserver(old);
  mo.observe(page, { subtree: true, childList: true, characterData: true, attributeFilter: ["hidden", "data-state", "data-revealed"] });
  page.addEventListener("transitionend", old);
  ro.observe(document.body);
  document.fonts?.ready.then(old);

  function measure() {
    const { demos, stageEl, shipEl } = scene.get(), dx = scrollX, dy = scrollY, moved = new Set<Element>(), docks: Element[] = [];
    for (const d of Object.values(demos)) {
      d?.labels.forEach((el) => el && moved.add(el));
      if (d) docks.push(d.signal);
    }
    if (stageEl) docks.push(stageEl);
    if (shipEl) docks.push(shipEl);
    const own = (el: Element | null) => {
      for (let e = el; e && e !== page; e = e.parentElement) if (moved.has(e)) return true;
      return false;
    };
    fixed = [];
    // Texts that still have to slide up into place (globals.css, data-reveal) keep that room free as well
    const rise = (el: Element) => {
      const group = el.closest("[data-reveal]");
      return group && getComputedStyle(group).transform !== "none" ? 16 : 0;
    };
    const add = (r: DOMRect, up: number) => r.width > 2 && r.height > 2 && fixed.push({ x0: r.left + dx, y0: r.top + dy - up, x1: r.right + dx, y1: r.bottom + dy });
    const range = document.createRange(), walk = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const n = walk.currentNode, el = n.parentElement;
      if (!el || !n.nodeValue?.trim() || own(el) || getComputedStyle(el).visibility === "hidden") continue;
      range.selectNodeContents(n);
      const up = rise(el);
      for (const r of range.getClientRects()) add(r, up);
    }
    page.querySelectorAll(SOLID).forEach((el) => {
      // A panel or button that holds the core's own place is its frame, not in its way
      if (!own(el) && !docks.some((d) => el.contains(d)) && getComputedStyle(el).visibility !== "hidden") add(el.getBoundingClientRect(), rise(el));
    });
    stale = false;
    last = performance.now();
  }

  const gapTo = (x: number, y: number, r: Rect) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.y0 - y, 0, y - r.y1));

  return {
    /** Free space in px between a circle on the screen and the nearest thing it must not cover (up to `reach`). On the move, labels about to appear count too. */
    around(x: number, y: number, radius: number, reach: number, moving: boolean) {
      if (stale && performance.now() - last > 150) measure();
      const px = x + scrollX, py = y + scrollY;
      let best = radius + reach;
      for (const r of fixed) if (r.y1 > py - best && r.y0 < py + best) best = Math.min(best, gapTo(px, py, r));
      for (const d of Object.values(scene.get().demos)) {
        if (!d) continue;
        const a = d.area.getBoundingClientRect();
        if (a.bottom < y - best || a.top > y + best) continue;
        for (const el of d.labels) {
          if (!el || (!moving && el.style.visibility === "hidden") || el.classList.contains("invisible")) continue;
          // The words of a label may hang outside its box
          for (const part of [el, el.firstElementChild]) {
            const q = part?.getBoundingClientRect();
            if (q?.width) best = Math.min(best, gapTo(x, y, { x0: q.left, y0: q.top, x1: q.right, y1: q.bottom }));
          }
        }
      }
      return best - radius;
    },
    dispose() {
      page.removeEventListener("transitionend", old);
      mo.disconnect();
      ro.disconnect();
    },
  };
}
