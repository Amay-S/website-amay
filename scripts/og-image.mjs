/**
 * Takes the picture shown when the site's address is shared (src/app/opengraph-image.png):
 * the real hero, without its buttons and with larger words. Run after a change to the hero,
 * with the built site or `npm run dev` running:
 *
 *   npx --yes -p playwright -p sharp node scripts/og-image.mjs [http://localhost:3000/]
 */
import { chromium } from "playwright";
import sharp from "sharp";

const url = process.argv[2] ?? "http://localhost:3000/";
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2, colorScheme: "dark" });
await page.goto(url);
await page.waitForFunction(() => document.querySelector(".hero-still")?.dataset.state === "gone", null, { timeout: 60000 });
await page.addStyleTag({
  content: `
    header, [aria-label^="Delivery network"] > .flex { visibility: hidden !important }
    #top h1 + p ~ * { display: none !important }
    #top { padding: 0 0 0 28px !important; height: 630px; min-height: 0 !important; overflow: hidden }
    #hero-text { padding: 0 !important }
    #hero-text > p:first-child { font-size: 20px !important; padding: 9px 18px !important; white-space: nowrap; max-width: none !important }
    #top h1 { font-size: 90px !important; line-height: 1 !important; white-space: nowrap }
    #top h1 + p { font-size: 38px !important; line-height: 1.25 !important; margin-top: 26px !important }
  `,
});
await page.waitForTimeout(3500);
const shot = await page.screenshot();
await sharp(shot).resize(1200, 630).png({ palette: true, quality: 92, effort: 10 }).toFile("src/app/opengraph-image.png");
await browser.close();
