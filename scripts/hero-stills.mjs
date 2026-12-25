/**
 * Captures the hero's opening frame for the instant still (public/hero/*.webp).
 * Run after any change to how the hero looks, with `npm run dev` running:
 *
 *   npx --yes -p playwright -p sharp node scripts/hero-stills.mjs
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
await Promise.all(["dark", "light"].map(capture));
await browser.close();
