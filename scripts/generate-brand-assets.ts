/**
 * Generates the PHOENIX icon set from the official mark (src/components/brand/phoenix-path.ts).
 * Run: npm run brand:icons
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { PHOENIX_MARK_PATH } from "../src/components/brand/phoenix-path";

const out = path.join(process.cwd(), "public", "brand");
mkdirSync(out, { recursive: true });

const grad = `<defs><linearGradient id="g" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#E3161B"/><stop offset="1" stop-color="#F77B1E"/></linearGradient></defs>`;
const mark = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${grad}<path fill="url(#g)" fill-rule="evenodd" d="${PHOENIX_MARK_PATH}"/></svg>`;
writeFileSync(path.join(out, "phoenix-mark.svg"), mark);

/** App icon: mark centred on the dark brand surface; `pad` = safe-zone ratio (maskable needs ~20%). */
function appIcon(pad: number, bg = "#150F0C") {
  const inner = 200 * (1 - pad * 2);
  const off = 200 * pad;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${grad}` +
      `<radialGradient id="r" cx="50%" cy="110%" r="80%"><stop offset="0" stop-color="#FF5A1F" stop-opacity=".35"/><stop offset="1" stop-color="#FF5A1F" stop-opacity="0"/></radialGradient>` +
      `<rect width="200" height="200" fill="${bg}"/><rect width="200" height="200" fill="url(#r)"/>` +
      `<g transform="translate(${off} ${off}) scale(${inner / 200})"><path fill="url(#g)" fill-rule="evenodd" d="${PHOENIX_MARK_PATH}"/></g></svg>`,
  );
}

async function main() {
  const jobs: Array<[string, number, number]> = [
    ["icon-192.png", 192, 0.14],
    ["icon-512.png", 512, 0.14],
    ["icon-maskable-192.png", 192, 0.22],
    ["icon-maskable-512.png", 512, 0.22],
    ["apple-touch-icon.png", 180, 0.14],
    ["favicon-32.png", 32, 0.04],
  ];
  for (const [name, size, pad] of jobs) {
    await sharp(appIcon(pad), { density: 512 }).resize(size, size).png().toFile(path.join(out, name));
  }
  // Open Graph card 1200x630
  const og = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">${grad}` +
      `<rect width="1200" height="630" fill="#150F0C"/>` +
      `<radialGradient id="r" cx="50%" cy="120%" r="70%"><stop offset="0" stop-color="#FF5A1F" stop-opacity=".45"/><stop offset="1" stop-color="#FF5A1F" stop-opacity="0"/></radialGradient><rect width="1200" height="630" fill="url(#r)"/>` +
      `<g transform="translate(475 120) scale(1.25)"><path fill="url(#g)" fill-rule="evenodd" d="${PHOENIX_MARK_PATH}"/></g>` +
      `<text x="600" y="540" text-anchor="middle" font-family="Arial, sans-serif" font-weight="800" font-size="64" letter-spacing="10" fill="#F5E8DA">PHOENIX</text></svg>`,
  );
  await sharp(og).png().toFile(path.join(out, "og.png"));
  console.log("Brand assets written to public/brand");
}

main();
