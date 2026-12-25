/**
 * Films the loops and stills that phones show instead of the live 3D (public/loops): the
 * hero, the six stages of "How I ship" and the four objects of "Impact in numbers".
 * Run after any change to how the 3D looks, with `npm run dev` running and ffmpeg at hand:
 *
 *   FFMPEG=/path/to/ffmpeg npx --yes -p playwright -p sharp node scripts/loops.mjs [name...]
 *
 * Time in the page is stepped by hand, one frame at a time, so every frame is exact no matter
 * how long it takes to draw. The end of a loop is faded into its beginning where the motion
 * itself does not repeat. Crops are in px of the page or in scene units; components/Loop.tsx
 * and globals.css place them with the same numbers.
 */
import { chromium } from "playwright";
import sharp from "sharp";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const FPS = 30, FFMPEG = process.env.FFMPEG ?? "ffmpeg", OUT = process.env.OUT ?? "public/loops", BASE = process.env.BASE ?? "http://localhost:3000/";
const only = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });

// Tall and wide enough that the edge of the window cuts nothing off the hero
const PHONE = { width: 630, height: 1400 }, WIDE = { width: 1020, height: 1500 }, DESK = { width: 1440, height: 900 };
const hero = (L, R, T, B) => ({ sel: '[role="group"][aria-label^="Delivery network"]', L, R, T, B });
/** A crop around the middle of an element, in scene units that fit `fit` into it. */
const around = (sel, k, fit, half) => ({ sel, k, fit, half });

const CLIPS = [
  { name: "hero", view: PHONE, sec: 4.2, crop: hero(3.8, 3.8, 3.2, 6), size: [798, 966] },
  { name: "hero-wide", view: WIDE, sec: 4.2, crop: hero(5.2, 5.2, 4.2, 6), size: [1122, 1100] },
  ...[4.8, 5.75, 5.6, 5.2, 4.8, 4.75].map((sec, i) => ({
    name: `ship-${i + 1}`, view: DESK, sec, fade: [0.8, 0, 0, 0, 0.6, 0.5][i], section: "#how-i-ship", press: `#how-i-ship ol li:nth-child(${i + 1}) button`,
    crop: around('#how-i-ship [role="img"]', 0, [5.7, 5], [3.3, 2.7]), size: [836, 684],
  })),
  // Start times pass the moment when an object first builds itself up
  ...[5, 6, 6, 6].map((sec, i) => ({ name: `impact-${i + 1}`, view: DESK, sec, fade: 0.6, warm: [6, 6.4, 8, 6][i], object: i, crop: around('[data-impact="object"]', i, [3.35, 3.2], [1.8, 1.7]), size: [762, 720] })),
  ...[1, 2, 3, 4].flatMap((i) => ["", "-wide"].map((w) => ({
    name: `hero-${i}${w}`, still: true, view: w ? WIDE : PHONE, sec: 4.2, warm: 4.2, press: `#top button[aria-pressed]:nth-of-type(${i})`,
    crop: w ? hero(5.2, 5.2, 4.2, 6) : hero(3.8, 3.8, 3.2, 6), size: w ? [1122, 1100] : [798, 966],
  }))),
].filter((c) => !only.length || only.some((n) => c.name === n || c.name.startsWith(n + "-") || (n.endsWith("*") && c.name.startsWith(n.slice(0, -1)))));

/** Time that can be stopped: clock, frames and timers then only move with __step(ms). */
const clock = () => {
  const real = { now: performance.now.bind(performance), raf: requestAnimationFrame.bind(window), set: setTimeout.bind(window), clear: clearTimeout.bind(window) };
  let at = null, frames = [], timers = [], id = 1e6;
  performance.now = () => at ?? real.now();
  window.requestAnimationFrame = (f) => (at === null ? real.raf((t) => (at === null ? f(t) : frames.push(f))) : frames.push(f));
  window.setTimeout = (f, ms = 0, ...a) => {
    if (at === null || typeof f !== "function") return real.set(f, ms, ...a);
    timers.push({ id: ++id, due: at + ms, f: () => f(...a) });
    return id;
  };
  window.clearTimeout = (x) => ((timers = timers.filter((t) => t.id !== x)), real.clear(x));
  window.__stop = () => void (at = real.now());
  window.__step = async (ms) => {
    at += ms;
    const due = timers.filter((t) => t.due <= at);
    timers = timers.filter((t) => t.due > at);
    due.forEach((t) => t.f());
    if (due.length) await new Promise((r) => real.set(r, 0));
    const now = frames;
    frames = [];
    now.forEach((f) => f(at));
  };
  window.__shot = async (box, size, type) => {
    const c = document.querySelector("canvas"), k = c.width / innerWidth, o = (window.__o ??= new OffscreenCanvas(1, 1));
    [o.width, o.height] = size;
    const x = o.getContext("2d");
    x.imageSmoothingQuality = "high";
    x.fillStyle = document.documentElement.dataset.theme === "dark" ? "#09090b" : "#f8f8f9";
    x.fillRect(0, 0, ...size);
    x.drawImage(c, box.x * k, box.y * k, box.w * k, box.h * k, 0, 0, ...size);
    const b = new Uint8Array(await (await o.convertToBlob({ type })).arrayBuffer());
    let s = "";
    for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
    return btoa(s);
  };
};

const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });

async function film(clip, theme) {
  const context = await browser.newContext({ viewport: clip.view, deviceScaleFactor: 2, colorScheme: theme });
  const page = await context.newPage();
  await page.addInitScript(clock);
  await page.goto(`${BASE}?lite=0&film=${clip.sec}`);
  await page.waitForFunction(() => Number(document.querySelector("canvas")?.closest(".fixed")?.style.opacity || 0) === 1, null, { timeout: 60000 });
  // Nothing on the page moves on by itself while filming
  await page.addStyleTag({ content: "html{scroll-behavior:auto!important} .progress-run{animation-duration:9999s!important}" });
  if (clip.section || clip.object !== undefined) {
    const go = () => page.evaluate(({ sel, k }) => {
      const el = document.querySelectorAll(sel)[k], r = el.getBoundingClientRect();
      scrollTo({ top: scrollY + r.top + r.height / 2 - innerHeight * 0.45, behavior: "instant" });
    }, { sel: clip.crop.sel, k: clip.crop.k ?? 0 });
    await go();
    await page.waitForTimeout(2500);
    await go();
  }
  if (clip.press) await page.evaluate((s) => document.querySelector(s).click(), clip.press);
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.__stop());
  await page.waitForTimeout(100);
  const step = 1000 / FPS;
  const warm = Math.round((clip.warm ?? 4) * FPS);
  for (let i = 0; i < warm; i += 15) await page.evaluate(async ([n, ms]) => { for (let k = 0; k < n; k++) await window.__step(ms); }, [15, step]);
  const box = await page.evaluate(({ c, W }) => {
    const r = document.querySelectorAll(c.sel)[c.k ?? 0].getBoundingClientRect();
    if (c.L) {
      const u = Math.min(r.width, r.height) / 6, x = r.left + r.width / 2, y = r.top + r.height * (W < 640 ? 0.36 : 0.42);
      return { x: x - c.L * u, y: y - c.T * u, w: (c.L + c.R) * u, h: (c.T + c.B) * u };
    }
    const u = Math.min(r.width / c.fit[0], r.height / c.fit[1]);
    return { x: r.left + r.width / 2 - c.half[0] * u, y: r.top + r.height / 2 - c.half[1] * u, w: 2 * c.half[0] * u, h: 2 * c.half[1] * u };
  }, { c: JSON.parse(JSON.stringify(clip.crop)), W: clip.view.width });
  const { size } = clip;
  const file = `${OUT}/${clip.name}-${theme}`;
  const poster = (b64) => sharp(Buffer.from(b64, "base64")).webp({ quality: 74, effort: 6, smartSubsample: true }).toFile(`${file}.webp`);
  if (clip.still) {
    const i = await poster(await page.evaluate(async ([b, s, ms]) => { await window.__step(ms); return window.__shot(b, s, "image/png"); }, [box, size, step])); // drawn and read in one go: the canvas is cleared afterwards;
    await context.close();
    return console.log(file, size.join("x"), "still", Math.round(i.size / 1024) + " KB");
  }
  const n = Math.round(clip.sec * FPS), over = Math.round((clip.fade ?? 0) * FPS), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "loop-"));
  for (let i = 0; i < n + over; i++) {
    const b64 = await page.evaluate(async ([b, s, ms]) => { await window.__step(ms); return window.__shot(b, s, "image/png"); }, [box, size, step]);
    fs.writeFileSync(`${tmp}/${String(i).padStart(4, "0")}.png`, Buffer.from(b64, "base64"));
  }
  await context.close();
  // The frames after the end fade into the first ones, so the last frame runs on into the first
  const join = over
    ? `split=3[a][b][c];[a]trim=start_frame=${n}:end_frame=${n + over},setpts=PTS-STARTPTS[x];[b]trim=start_frame=0:end_frame=${over},setpts=PTS-STARTPTS[y];[c]trim=start_frame=${over}:end_frame=${n},setpts=PTS-STARTPTS[z];[x][y]blend=all_expr='A*(1-N/${over})+B*(N/${over})'[m];[m][z]concat=n=2:v=1,`
    : "";
  // Marked as sRGB like the page: with the curve of TV video browsers darken the background
  const encode = (crf) => spawnSync(FFMPEG, ["-y", "-v", "error", "-framerate", FPS, "-i", `${tmp}/%04d.png`, "-filter_complex", `[0:v]format=gbrp,${join}scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p,setparams=color_trc=iec61966-2-1[v]`, "-map", "[v]",
    "-c:v", "libx264", "-preset", "veryslow", "-crf", crf, "-aq-mode", "3", "-profile:v", "high", "-g", "300", "-bf", "2", "-color_primaries", "bt709", "-color_trc", "iec61966-2-1", "-colorspace", "bt709", "-color_range", "tv", "-movflags", "+faststart", "-an", `${file}.mp4`], { encoding: "utf8" });
  // Good enough to look sharp on a phone, and never more than 900 KB
  for (let crf = 24; ; crf += 2) {
    const r = encode(crf);
    if (r.status) throw new Error(r.stderr);
    if (fs.statSync(`${file}.mp4`).size < 9e5) break;
  }
  // The still is the very first frame, so the loop starts without a jump
  spawnSync(FFMPEG, ["-y", "-v", "error", "-i", `${file}.mp4`, "-frames:v", "1", `${tmp}/first.png`]);
  const p = await sharp(`${tmp}/first.png`).webp({ quality: 74, effort: 6, smartSubsample: true }).toFile(`${file}.webp`);
  fs.rmSync(tmp, { recursive: true });
  console.log(`${file}.mp4`, size.join("x"), `${clip.sec} s`, Math.round(fs.statSync(`${file}.mp4`).size / 1024) + " KB, still", Math.round(p.size / 1024) + " KB", JSON.stringify(Object.values(box).map(Math.round)));
}
for (const clip of CLIPS) for (const theme of (process.env.THEME ?? "dark,light").split(",")) await film(clip, theme);
await browser.close();
