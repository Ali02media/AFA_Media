import sharp from "sharp";
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const svgPath = join(root, "public", "logo.svg");
const svg = readFileSync(svgPath);

const BRAND_BG = "#0a0d16";
const PAD_RATIO = 0.15;

async function padded(size, bg) {
  const inner = Math.round(size * (1 - PAD_RATIO * 2));
  const logo = await sharp(svg, { density: 1200 })
    .resize({ width: inner, height: inner, fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  return sharp({
    create: { width: size, height: size, channels: 4, background: bg },
  })
    .composite([{ input: logo, gravity: "center" }])
    .png()
    .toBuffer();
}

async function social(width, height, bg) {
  const inner = Math.round(Math.min(width, height) * 0.5);
  const logo = await sharp(svg, { density: 1200 })
    .resize({ width: inner, height: inner, fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  return sharp({
    create: { width, height, channels: 4, background: bg },
  })
    .composite([{ input: logo, gravity: "center" }])
    .png()
    .toBuffer();
}

const outs = [
  ["app/apple-icon.png", await padded(180, BRAND_BG)],
  ["app/icon.png", await padded(32, BRAND_BG)],
  ["app/opengraph-image.png", await social(1200, 630, BRAND_BG)],
  ["app/twitter-image.png", await social(1200, 600, BRAND_BG)],
];

for (const [rel, buf] of outs) {
  const p = join(root, rel);
  writeFileSync(p, buf);
  console.log("wrote", rel, buf.length, "bytes");
}

// favicon.ico — 32x32 PNG renamed; browsers accept PNG inside .ico container
const ico32 = await padded(32, BRAND_BG);
writeFileSync(join(root, "app", "favicon.ico"), ico32);
console.log("wrote app/favicon.ico (png-as-ico)");
