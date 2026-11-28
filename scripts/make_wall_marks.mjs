// Bakes the marks on the walls and ceilings (scripts/wall-marks.json, read off the 2025
// photographs) into one low-resolution map and a face table:
//   public/tex/wall-marks.png      RGB: tint multiplier / 2.5 (102 = no mark); A: 128 + 127 x pit density
//   src/data/wall-marks-faces.json where each face sits in the map (read by src/world/surface.js)
// One texel is `px` metres (0.02). Only numbers go in: no pixel of any photograph is used.
//   node scripts/make_wall_marks.mjs
import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const SRC = JSON.parse(await readFile('scripts/wall-marks.json', 'utf8'));
const PX = SRC.px;
const W = 1024;
const GUT = 2; // texels between faces

// ---- the shader's noise, in JS (the bake needs its own; the look matches, not the digits)
const fract = (v) => v - Math.floor(v);
const hash = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
const noise = (x, y) => {
  const ix = Math.floor(x), iy = Math.floor(y);
  let fx = x - ix, fy = y - iy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fy;
};
const fbm = (x, y) => (0.5 * noise(x, y) + 0.25 * noise(x * 2.03 + 17.1, y * 2.03 + 17.1) + 0.125 * noise(x * 4.07 + 3.7, y * 4.07 + 3.7) + 0.0625 * noise(x * 8.11 + 9.2, y * 8.11 + 9.2)) / 0.9375;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- the shapes: s in 0..1, how much of the tint shows
function shape(kind, m, hs, f) {
  // m: metres from the mark's centre along and across; hs: its half sizes
  const qx = m[0] / hs[0], qy = m[1] / hs[1];
  const nx = m[0] * 7 + f.seed * 17.3, ny = m[1] * 7 + f.seed * 17.3;
  const wob = f.edge * (fbm(nx, ny) - 0.5);
  if (kind === 'blotch') {
    const d = Math.hypot(qx, qy) + wob;
    let s = (1 - smooth(0.6, 1, d)) * (0.7 + 0.3 * fbm(nx * 1.9 + 5, ny * 1.9 + 5));
    const rim = (d - 0.8) / 0.07;
    return Math.max(s, f.tide * Math.exp(-rim * rim));
  }
  if (kind === 'rising' || kind === 'hanging') {
    const t = kind === 'rising' ? 0.5 * (qy + 1) : 0.5 * (1 - qy);
    const e = 0.72 + f.edge * 0.5 * (fbm(m[0] * 4 + f.seed * 17.3, 3) - 0.5);
    const side = 1 - smooth(0.85, 1, Math.abs(qx));
    let s = (1 - smooth(e - 0.3, e, t)) * (0.6 + 0.4 * fbm(nx * 1.3 + 9, ny * 1.3 + 9));
    const tl = (t - e) / 0.05;
    return Math.max(s, f.tide * Math.exp(-tl * tl)) * side;
  }
  if (kind === 'marks') {
    const d = Math.hypot(qx, qy) + wob;
    return (1 - smooth(0.7, 1, d)) * smooth(0.5, 0.62, noise(m[0] * 9 + f.seed * 17.3, m[1] * 26 + f.seed * 17.3));
  }
  if (kind === 'line') {
    // a thin crack along the first axis, wandering a little across
    const off = 0.01 * (fbm(m[0] * 6 + f.seed * 5, 2) - 0.5) * 2;
    const across = Math.abs(m[1] - off);
    return (1 - smooth(0.004, 0.009, across)) * (1 - smooth(0.8, 1, Math.abs(qx)));
  }
  if (kind === 'density') {
    const d = Math.hypot(qx, qy) + wob;
    return 1 - smooth(0.55, 1, d);
  }
  return 0;
}

// ---- layout of the faces in the map: shelves of faces, left to right
const faces = SRC.faces.map((f) => ({ ...f, w: Math.ceil((f.along[1] - f.along[0]) / PX), h: Math.ceil((f.sec[1] - f.sec[0]) / PX) }));
let x = 0, y = 0, rowH = 0;
for (const f of faces) {
  if (x + f.w > W) { x = 0; y += rowH + GUT; rowH = 0; }
  f.x = x; f.y = y; x += f.w + GUT; rowH = Math.max(rowH, f.h);
}
const H = Math.ceil((y + rowH) / 4) * 4;
const rgba = Buffer.alloc(W * H * 4);
for (let i = 0; i < W * H; i++) { rgba[i * 4] = rgba[i * 4 + 1] = rgba[i * 4 + 2] = 102; rgba[i * 4 + 3] = 128; }

const stats = {};
for (const mk of SRC.marks) {
  const f = faces.find((q) => q.key === mk.face);
  if (!f) throw new Error('no face ' + mk.face + ' for ' + mk.id);
  stats[mk.id] = 0;
  const ca = 0.5 * (mk.along[0] + mk.along[1]), cs = 0.5 * (mk.sec[0] + mk.sec[1]);
  const hs = [0.5 * (mk.along[1] - mk.along[0]), 0.5 * (mk.sec[1] - mk.sec[0])];
  const seed = mk.seed || 0;
  // a blotch fills its box as an ellipse; a face clips what runs over its edge
  const ext = mk.kind === 'blotch' ? 1.3 : 1.05;
  const i0 = Math.max(0, Math.floor((ca - hs[0] * ext - f.along[0]) / PX)), i1 = Math.min(f.w - 1, Math.ceil((ca + hs[0] * ext - f.along[0]) / PX));
  const ceil = f.axis === 'y';
  for (let j = 0; j < f.h; j++) {
    const sec = ceil ? f.sec[0] + (j + 0.5) * PX : f.sec[1] - (j + 0.5) * PX;
    if (Math.abs(sec - cs) > hs[1] * ext) continue;
    for (let i = i0; i <= i1; i++) {
      const along = f.along[0] + (i + 0.5) * PX;
      const s = Math.min(1, Math.max(0, shape(mk.kind, [along - ca, sec - cs], hs, { edge: mk.edge ?? 0.5, tide: mk.tide ?? 0, seed })));
      if (s <= 0.002) continue;
      const k = ((f.y + j) * W + f.x + i) * 4;
      if (mk.kind === 'density') {
        const d = (rgba[k + 3] - 128) / 127;
        rgba[k + 3] = Math.round(128 + 127 * Math.min(1, d + s * mk.strength));
      } else {
        const a = s * mk.strength;
        for (let c = 0; c < 3; c++) {
          const cur = (rgba[k + c] / 255) * 2.5;
          const nxt = cur * (1 + (mk.tint[c] - 1) * a);
          rgba[k + c] = Math.round(Math.min(1, nxt / 2.5) * 255);
        }
      }
      stats[mk.id]++;
    }
  }
}

await sharp(rgba, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile('public/tex/wall-marks.png');
const AX = { x: 0, y: 1, z: 2 };
const out = faces.map((f) => ({
  key: f.key, axis: AX[f.axis], look: f.look, plane: f.plane, tol: f.tol,
  along: f.along, sec: f.sec,
  // uv rectangle in the map (v from the top of the image), inset by half a texel
  rect: [(f.x + 0.5) / W, (f.y + 0.5) / H, (f.x + f.w - 0.5) / W, (f.y + f.h - 0.5) / H],
}));
await writeFile('src/data/wall-marks-faces.json', JSON.stringify({ px: PX, width: W, height: H, faces: out }, null, 1) + '\n');
console.log(`map ${W}x${H} (${((W * H) / 1e6).toFixed(2)} Mtexel), ${out.length} faces, texels touched:`, JSON.stringify(stats));
