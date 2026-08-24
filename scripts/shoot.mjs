/**
 * Dev helper: screenshot pages of the running app so UI changes can be checked
 * visually rather than assumed. Not part of the build.
 *
 *   node scripts/shoot.mjs http://localhost:3000/report/abc out.png [width] [fullPage]
 */
import { launch } from "chrome-launcher";
import puppeteer from "puppeteer-core";

const [url, out, width = "1280", full = "true"] = process.argv.slice(2);
if (!url || !out) {
  console.error("usage: node scripts/shoot.mjs <url> <out.png> [width] [fullPage]");
  process.exit(1);
}

const flags = ["--headless=new", "--disable-gpu", "--no-first-run", "--hide-scrollbars"];
if (process.platform === "linux") flags.push("--no-sandbox", "--disable-dev-shm-usage");

const chrome = await launch({ chromeFlags: flags });
try {
  const browser = await puppeteer.connect({
    browserURL: `http://127.0.0.1:${chrome.port}`,
    defaultViewport: { width: Number(width), height: 900, deviceScaleFactor: 2 },
  });
  const page = await browser.newPage();
  // Not networkidle0: the WebGL hero never goes idle, so that never resolves.
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  // Let entrance animations and count-ups settle before capturing.
  await new Promise((r) => setTimeout(r, 5000));
  await page.screenshot({ path: out, fullPage: full === "true" });
  console.log("wrote", out);
  await browser.disconnect();
} finally {
  try {
    await chrome.kill();
  } catch {
    /* windows temp-dir cleanup can EPERM; the process is already gone */
  }
}
