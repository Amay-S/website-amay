"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { flags } from "@/lib/device";
import { cx } from "./ui";

/*
 * Phones: a short loop filmed from the 3D scenes (scripts/loops.mjs) over its own first frame
 * as a still. The film is fetched shortly before it is needed, only the one that fills most of
 * the screen plays, and wherever the browser refuses to play it the still simply stays.
 */
type Item = { el: HTMLVideoElement; seen: number };
const items = new Set<Item>();

/** One film at a time: the one with the most of itself on screen. */
function choose() {
  let best: Item | null = null;
  for (const x of items) if (x.seen > 0.3 && (!best || x.seen > best.seen)) best = x;
  for (const x of items) {
    if (x !== best) x.el.pause();
    else if (x.el.paused && x.el.src && !document.hidden) x.el.play().catch(() => {}); // refused, as in Low Power Mode
  }
}

const watchTheme = (cb: () => void) => {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => mo.disconnect();
};
const useTheme = () => useSyncExternalStore(watchTheme, () => (document.documentElement.dataset.theme === "light" ? "light" : "dark"), () => "dark");
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Films fetched ahead of their turn, kept as local copies so a change of picture needs no network. */
const ahead = new Map<string, Promise<string>>();
const local = new Map<string, string>();
function fetchAhead(url: string) {
  if (ahead.has(url)) return;
  const got = fetch(url).then((r) => (r.ok ? r.blob() : Promise.reject(r.status))).then((b) => {
    const copy = URL.createObjectURL(b);
    local.set(url, copy);
    return copy;
  });
  ahead.set(url, got);
  got.catch(() => ahead.delete(url)); // the player then asks for the file itself
}

/**
 * `name` may change: the same player then goes on with the next film, because in Low Power Mode
 * an iPhone lets a player run only after a touch, and a new player would need a new one.
 * `next`: the film that comes after this one. `active`: false keeps a still loaded but invisible.
 */
export default function Loop({ name, next, active = true, eager = false, still = false, className }: { name: string; next?: string; active?: boolean; eager?: boolean; /** There is no film of this one. */ still?: boolean; className?: string }) {
  const theme = useTheme(), base = `/loops/${name}-${theme}`;
  const video = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  const [playing, setPlaying] = useState("");
  const [shown, setShown] = useState([base]); // the still, and the one it is fading in over
  if (shown[shown.length - 1] !== base) setShown([shown[shown.length - 1], base]);
  const moving = flags.moving && !still && !calm();

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    const item: Item = { el, seen: 0 };
    items.add(item);
    // Fetched one screen ahead, let go two screens behind
    const far = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "100% 0px" });
    const seen = new IntersectionObserver(
      ([e]) => {
        item.seen = e.isIntersecting ? e.intersectionRect.height / Math.min(e.boundingClientRect.height, innerHeight) : 0;
        choose();
      },
      { threshold: [0, 0.2, 0.35, 0.5, 0.65, 0.8, 1] },
    );
    far.observe(el);
    seen.observe(el);
    document.addEventListener("visibilitychange", choose);
    // A phone that refuses to start by itself may allow it after a touch
    addEventListener("touchend", choose, { passive: true });
    return () => {
      items.delete(item);
      el.pause();
      far.disconnect();
      seen.disconnect();
      document.removeEventListener("visibilitychange", choose);
      removeEventListener("touchend", choose);
    };
  }, [moving]);

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    if (near) {
      el.setAttribute("muted", ""); // React sets only the property; Safari also looks at this
      el.src = local.get(`${base}.mp4`) ?? `${base}.mp4`;
      choose();
    } else if (el.src) {
      el.removeAttribute("src");
      el.load(); // gives its memory back
    }
  }, [near, base]);

  useEffect(() => {
    if (!near || !next || !moving || !playing) return; // first this one, then the next
    new Image().src = `/loops/${next}-${theme}.webp`;
    fetchAhead(`/loops/${next}-${theme}.mp4`);
  }, [near, next, moving, theme, playing]);

  return (
    <div className={cx("loop", className)} data-shown={active}>
      {shown.map((b) => (
        // eslint-disable-next-line @next/next/no-img-element -- static export; pre-sized WebP
        <img key={b} src={`${b}.webp`} alt="" loading={eager ? "eager" : "lazy"} decoding="async" draggable={false} />
      ))}
      {moving && <video ref={video} muted loop playsInline disablePictureInPicture preload="auto" tabIndex={-1} data-playing={playing === base || undefined} onPlaying={() => setPlaying(base)} onEmptied={() => setPlaying("")} />}
    </div>
  );
}
