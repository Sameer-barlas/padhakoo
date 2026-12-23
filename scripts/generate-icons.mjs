import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

const OUT_DIR = path.resolve(process.cwd(), 'client/public');
fs.mkdirSync(OUT_DIR, { recursive: true });

// Palette matching StudySprout
const GREEN = [34, 122, 82, 255];      // #227A52
const SOFT_BG = [230, 244, 236, 255];  // #E6F4EC
const CREAM = [255, 255, 255, 255];    // #FFFFFF
const AMBER = [245, 165, 36, 255];     // #F5A524

function blend(dst, src, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  return [
    Math.round(dst[0] * (1 - a) + src[0] * a),
    Math.round(dst[1] * (1 - a) + src[1] * a),
    Math.round(dst[2] * (1 - a) + src[2] * a),
    255,
  ];
}

function insideRoundedRect(x, y, size, radius) {
  const rx = Math.min(x, size - 1 - x);
  const ry = Math.min(y, size - 1 - y);
  if (rx < radius && ry < radius) {
    const dx = radius - rx;
    const dy = radius - ry;
    return dx * dx + dy * dy <= radius * radius;
  }
  return true;
}

/** Distance from point (px, py) to segment (ax, ay)-(bx, by). */
function distToSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  const cx = ax + t * abx;
  const cy = ay + t * aby;
  return Math.hypot(px - cx, py - cy);
}

/** Signed-ish leaf mask using rotated ellipse intersection for crisp botanical sprout leaves. */
function insideLeaf(u, v, cx, cy, angle, rx, ry) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = u - cx;
  const dy = v - cy;
  const lx = dx * cos + dy * sin;
  const ly = -dx * sin + dy * cos;
  // Slightly pinched tip along +lx
  const taper = 1 - 0.18 * Math.max(0, lx / rx);
  const val = (lx / rx) ** 2 + (ly / (ry * Math.max(0.45, taper))) ** 2;
  return val <= 1;
}

function generateIcon(filename, size, { maskable = false, rounded = false } = {}) {
  const png = new PNG({ width: size, height: size });
  const scale = maskable ? 0.68 : 0.84;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (size * y + x) << 2;

      if (rounded && !insideRoundedRect(x, y, size, size * 0.22)) {
        png.data[idx] = 0;
        png.data[idx + 1] = 0;
        png.data[idx + 2] = 0;
        png.data[idx + 3] = 0;
        continue;
      }

      // Normalized coords centered at (0,0), range [-1, 1] scaled for safe zone
      const u = ((x + 0.5) / size - 0.5) * 2 / scale;
      const v = ((y + 0.5) / size - 0.5) * 2 / scale;

      let col = GREEN;

      // Subtle inner soft circle halo for depth
      const r = Math.hypot(u, v);
      if (r < 0.72) {
        col = blend(GREEN, SOFT_BG, 0.08 * (1 - r / 0.72));
      }

      // Tiny amber sun dot above sprout
      const sunDist = Math.hypot(u, v + 0.44);
      if (sunDist < 0.115) {
        const edge = Math.max(0, Math.min(1, (0.115 - sunDist) / 0.02));
        col = blend(col, AMBER, edge);
      }

      // Stem
      const stemDist = distToSegment(u, v, 0, 0.52, 0, -0.10);
      if (stemDist < 0.068) {
        const edge = Math.max(0, Math.min(1, (0.068 - stemDist) / 0.018));
        col = blend(col, CREAM, edge);
      }

      // Small soil mound arc
      const moundDist = Math.hypot(u * 0.85, (v - 0.56) * 2.2);
      if (v <= 0.56 && moundDist < 0.34) {
        const edge = Math.max(0, Math.min(1, (0.34 - moundDist) / 0.03));
        col = blend(col, SOFT_BG, edge * 0.92);
      }

      // Left leaf
      if (insideLeaf(u, v, -0.25, -0.02, -0.58, 0.30, 0.17)) {
        col = CREAM;
      }

      // Right leaf (slightly higher for organic balance)
      if (insideLeaf(u, v, 0.25, -0.08, 0.58, 0.30, 0.17)) {
        col = CREAM;
      }

      png.data[idx] = col[0];
      png.data[idx + 1] = col[1];
      png.data[idx + 2] = col[2];
      png.data[idx + 3] = col[3];
    }
  }

  const outPath = path.join(OUT_DIR, filename);
  const buffer = PNG.sync.write(png);
  fs.writeFileSync(outPath, buffer);
  console.log(`Generated ${filename} (${size}x${size})`);
}

generateIcon('pwa-192x192.png', 192, { maskable: false, rounded: false });
generateIcon('pwa-512x512.png', 512, { maskable: false, rounded: false });
generateIcon('pwa-maskable-512x512.png', 512, { maskable: true, rounded: false });
generateIcon('apple-touch-icon.png', 180, { maskable: false, rounded: false });
