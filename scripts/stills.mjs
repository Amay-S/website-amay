/**
 * Captures the hero's opening frame for the instant still (public/hero/*.webp), and the
 * six "How I ship" stages and four impact objects shown when WebGL is unavailable
 * (public/ship/*.webp, public/impact/*.webp).
 * Run after any change to how the 3D looks, with `npm run dev` running:
 *
 *   npx --yes -p playwright -p sharp node scripts/stills.mjs
 *
 * Each image is cropped around the core in "scene units" (stage height / 6.8 on
 * desktop, shorter side / 6 below 1024px). `.hero-still` in globals.css uses the
 * same numbers to place it, so keep the two in step.
 */
import { chromium } from "playwright";
import sharp from "sharp";

const LAYOUTS = [
  // name, window, pixel ratio, units kept left / right / above / below the core
  ["phone", 390, 844, 1.5, 3.8, 3.8, 3.2, 6],
  ["landscape", 844, 390, 1.5, 5, 5, 4, 5],
  ["tablet", 768, 1024, 1.5, 5.2, 5.2, 4.2, 6],
  ["desktop", 1440, 900, 1.75, 4.8, 6, 5.3, 5.3],
  ["wide", 1920, 1080, 1.75, 4.8, 8.5, 6.3, 6.3],
];
const url = process.argv[2] ?? "http://localhost:3000/?still";
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
const capture = async (theme) => {
  for (const [name, width, height, dpr, L, R, T, B] of LAYOUTS) {
    const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, colorScheme: theme })).newPage();
    await page.goto(url);
    await page.waitForFunction(() => Number(document.querySelector("canvas")?.closest(".fixed")?.style.opacity || 0) === 1 && window.__still);
    await page.waitForTimeout(700);
    const s = await page.evaluate(() => {
      const r = document.querySelector('[role="group"][aria-label^="Delivery network"]').getBoundingClientRect(), W = innerWidth, H = innerHeight;
      const small = W < 1024;
      return {
        unit: small ? Math.min(r.width, r.height) / 6 : r.height / 6.8,
        x: r.left + r.width * (small ? 0.5 : 0.56) + W / 2,
        y: r.top + r.height * (W < 640 ? 0.36 : small ? 0.42 : 0.5) + H / 2,
        ratio: document.querySelector("canvas").width / (W * 2),
        data: window.__still(),
      };
    });
    const k = s.unit * s.ratio, raw = Buffer.from(s.data.split(",")[1], "base64"), meta = await sharp(raw).metadata();
    const box = { left: Math.round(s.x * s.ratio - L * k), top: Math.round(s.y * s.ratio - T * k), width: Math.round((L + R) * k), height: Math.round((T + B) * k) };
    // Where the crop reaches past the canvas there is only background
    const pad = { left: Math.max(0, -box.left), top: Math.max(0, -box.top), right: Math.max(0, box.left + box.width - meta.width), bottom: Math.max(0, box.top + box.height - meta.height) };
    const padded = await sharp(raw).removeAlpha().extend({ ...pad, background: theme === "dark" ? "#09090b" : "#f8f8f9" }).toBuffer();
    const file = `public/hero/${name}-${theme}.webp`;
    const info = await sharp(padded).extract({ ...box, left: box.left + pad.left, top: box.top + pad.top }).webp({ quality: 72, effort: 6, smartSubsample: true }).toFile(file);
    console.log(file, info.width, info.height, Math.round(info.size / 1024) + " KB", "ratio", s.ratio, "pad", JSON.stringify(pad));
    await page.context().close();
  }
};
/** "How I ship": 6.6 x 5.4 units around the core, one image per stage. */
const captureStages = async (theme) => {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: theme, reducedMotion: "reduce" })).newPage();
  await page.goto(url);
  await page.waitForFunction(() => window.__still);
  await page.evaluate(() => scrollTo({ top: document.querySelector("#how-i-ship").offsetTop, behavior: "instant" }));
  for (let i = 0; i < 6; i++) {
    await page.evaluate((k) => document.querySelectorAll("#how-i-ship ol button")[k].click(), i);
    await page.waitForTimeout(900);
    const s = await page.evaluate(() => {
      const r = document.querySelector('#how-i-ship [role="img"]').getBoundingClientRect();
      return { u: Math.min(r.width / 5.7, r.height / 5), x: r.left + r.width / 2 + innerWidth / 2, y: r.top + r.height / 2 + innerHeight / 2, ratio: document.querySelector("canvas").width / (innerWidth * 2), data: window.__still() };
    });
    const k = s.u * s.ratio;
    const info = await sharp(Buffer.from(s.data.split(",")[1], "base64"))
      .extract({ left: Math.round(s.x * s.ratio - 3.3 * k), top: Math.round(s.y * s.ratio - 2.7 * k), width: Math.round(6.6 * k), height: Math.round(5.4 * k) })
      .resize({ width: 1000 })
      .webp({ quality: 74, effort: 6 })
      .toFile(`public/ship/${i + 1}-${theme}.webp`);
    console.log(`public/ship/${i + 1}-${theme}.webp`, info.width, info.height, Math.round(info.size / 1024) + " KB");
  }
  await page.context().close();
};
/** "Impact in numbers": each object on its own, 3.6 x 3.4 units. */
const captureImpact = async (theme) => {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, colorScheme: theme, reducedMotion: "reduce" })).newPage();
  await page.goto(url);
  await page.waitForFunction(() => window.__still);
  for (let i = 0; i < 4; i++) {
    await page.evaluate((k) => document.querySelectorAll('[data-impact="object"]')[k].scrollIntoView({ block: "center", behavior: "instant" }), i);
    await page.waitForTimeout(700);
    const s = await page.evaluate((k) => {
      const r = document.querySelectorAll('[data-impact="object"]')[k].getBoundingClientRect();
      return { u: Math.min(r.width / 3.35, r.height / 3.2), x: r.left + r.width / 2 + innerWidth / 2, y: r.top + r.height / 2 + innerHeight / 2, ratio: document.querySelector("canvas").width / (innerWidth * 2), data: window.__still() };
    }, i);
    const k = s.u * s.ratio;
    const info = await sharp(Buffer.from(s.data.split(",")[1], "base64"))
      .extract({ left: Math.round(s.x * s.ratio - 1.8 * k), top: Math.round(s.y * s.ratio - 1.7 * k), width: Math.round(3.6 * k), height: Math.round(3.4 * k) })
      .webp({ quality: 78, effort: 6 })
      .toFile(`public/impact/${i + 1}-${theme}.webp`);
    console.log(`public/impact/${i + 1}-${theme}.webp`, info.width, info.height, Math.round(info.size / 1024) + " KB");
  }
  await page.context().close();
};
const only = process.argv[3]; // "hero", "ship" or "impact" to do just one set
if (!only || only === "hero") await Promise.all(["dark", "light"].map(capture));
if (!only || only === "ship") await Promise.all(["dark", "light"].map(captureStages));
if (!only || only === "impact") await Promise.all(["dark", "light"].map(captureImpact));
await browser.close();
