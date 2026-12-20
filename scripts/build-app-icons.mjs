// Generates the PNG app icons and apple-touch-icon from src/app/icon.svg using sharp.
// Run with: node scripts/build-app-icons.mjs
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const sourceSvgPath = path.join(root, "src", "app", "icon.svg");
const iconsDir = path.join(root, "public", "icons");
const appleIconPath = path.join(root, "src", "app", "apple-icon.png");

const BG = "#2a2218";
const sourceSvg = fs.readFileSync(sourceSvgPath, "utf8");

// Make the canvas full-bleed (no rounded corners) so launchers apply their own masks cleanly.
function toFullBleedSvg(svg) {
  return svg
    .replace(/width="32"\s+height="32"/, 'width="512" height="512"')
    .replace(/<rect width="32" height="32" rx="6" fill="#2a2218"\s*\/>/, `<rect width="32" height="32" fill="${BG}"/>`);
}

// Scale the diamond + GS monogram to 76% around the center so the outer corners and stroke
// stay inside the inner 80% safe circle (radius ≈ 164.5 px < 204.8 px on a 512 px canvas).
function toMaskableSvg(fullBleedSvg) {
  return fullBleedSvg.replace(
    /(<rect width="32" height="32" fill="#2a2218"\/>)([\s\S]*?)(<\/svg>)/,
    '$1<g transform="translate(16 16) scale(0.76) translate(-16 -16)">$2</g>$3'
  );
}

const fullBleedSvg = toFullBleedSvg(sourceSvg);
const maskableSvg = toMaskableSvg(fullBleedSvg);

if (fullBleedSvg === sourceSvg || !fullBleedSvg.includes('width="512" height="512"')) {
  throw new Error("Could not convert src/app/icon.svg into a full-bleed 512×512 SVG.");
}
if (maskableSvg === fullBleedSvg || !maskableSvg.includes("scale(0.76)")) {
  throw new Error("Could not wrap src/app/icon.svg artwork in the maskable safe-zone group.");
}

fs.mkdirSync(iconsDir, { recursive: true });

const targets = [
  { svg: fullBleedSvg, size: 192, out: path.join(iconsDir, "icon-192.png") },
  { svg: fullBleedSvg, size: 512, out: path.join(iconsDir, "icon-512.png") },
  { svg: maskableSvg, size: 512, out: path.join(iconsDir, "icon-512-maskable.png") },
  { svg: fullBleedSvg, size: 180, out: appleIconPath },
];

for (const { svg, size, out } of targets) {
  await sharp(Buffer.from(svg))
    .resize(size, size)
    .flatten({ background: BG })
    .png()
    .toFile(out);

  const meta = await sharp(out).metadata();
  if (meta.width !== size || meta.height !== size || meta.hasAlpha) {
    throw new Error(
      `Unexpected metadata for ${path.relative(root, out)}: ${meta.width}x${meta.height}, hasAlpha=${meta.hasAlpha}`
    );
  }
  console.log(`Wrote ${path.relative(root, out)} (${meta.width}x${meta.height}, hasAlpha=${meta.hasAlpha})`);
}
