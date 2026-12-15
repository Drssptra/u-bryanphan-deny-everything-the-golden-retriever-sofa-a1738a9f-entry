// Deny Everything: The Golden Retriever Sofa Cushion Contest
// One editorial cartoon, drawn deterministically with signed-distance shapes.
// Node 22 stdlib only. Writes /output/entry.png (1024x1024) and ./entry.png.
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";

const W = 1024, H = 1024;
const buf = new Uint8Array(W * H * 4);
type C = [number, number, number];
const INK: C = [58, 36, 24];
const WALL: C = [246, 226, 190];
const WALL2: C = [238, 210, 164];
const FLOOR: C = [176, 116, 72];
const FLOORD: C = [150, 94, 56];
const TEAL: C = [38, 122, 120];
const TEALD: C = [27, 92, 94];
const TEALL: C = [62, 150, 145];
const GOLD: C = [238, 172, 66];
const GOLDL: C = [248, 196, 96];
const GOLDD: C = [196, 122, 36];
const CREAM: C = [255, 230, 178];
const WHITE: C = [255, 252, 246];
const FLUFFSH: C = [226, 222, 214];
const PINK: C = [244, 164, 140];

function blend(x: number, y: number, c: C, a: number) {
  if (a <= 0) return;
  const i = (y * W + x) * 4;
  const t = Math.min(1, a);
  buf[i] = buf[i] * (1 - t) + c[0] * t;
  buf[i + 1] = buf[i + 1] * (1 - t) + c[1] * t;
  buf[i + 2] = buf[i + 2] * (1 - t) + c[2] * t;
  buf[i + 3] = 255;
}
// Paint a shape given by a signed-distance function over its bounding box.
function paint(x0: number, y0: number, x1: number, y1: number,
               sdf: (x: number, y: number) => number, c: C) {
  const ax = Math.max(0, Math.floor(x0)), bx = Math.min(W - 1, Math.ceil(x1));
  const ay = Math.max(0, Math.floor(y0)), by = Math.min(H - 1, Math.ceil(y1));
  for (let y = ay; y <= by; y++)
    for (let x = ax; x <= bx; x++) {
      const d = sdf(x + 0.5, y + 0.5);
      if (d < 1) blend(x, y, c, 0.5 - d);
    }
}
function ellSdf(cx: number, cy: number, rx: number, ry: number, rot = 0) {
  const cs = Math.cos(rot), sn = Math.sin(rot);
  return (x: number, y: number) => {
    const dx = x - cx, dy = y - cy;
    const u = (dx * cs + dy * sn) / rx, v = (-dx * sn + dy * cs) / ry;
    return (Math.sqrt(u * u + v * v) - 1) * Math.min(rx, ry);
  };
}
function ellipse(cx: number, cy: number, rx: number, ry: number, c: C,
                 rot = 0, ow = 0) {
  const r = Math.max(rx, ry) + ow + 2;
  if (ow > 0) paint(cx - r, cy - r, cx + r, cy + r,
    ellSdf(cx, cy, rx + ow, ry + ow, rot), INK);
  paint(cx - r, cy - r, cx + r, cy + r, ellSdf(cx, cy, rx, ry, rot), c);
}
function capsule(x1: number, y1: number, x2: number, y2: number, r: number,
                 c: C, ow = 0) {
  const sdf = (rr: number) => (x: number, y: number) => {
    const vx = x2 - x1, vy = y2 - y1;
    const t = Math.max(0, Math.min(1,
      ((x - x1) * vx + (y - y1) * vy) / (vx * vx + vy * vy || 1)));
    return Math.hypot(x - (x1 + vx * t), y - (y1 + vy * t)) - rr;
  };
  const m = r + ow + 2;
  const bx0 = Math.min(x1, x2) - m, bx1 = Math.max(x1, x2) + m;
  const by0 = Math.min(y1, y2) - m, by1 = Math.max(y1, y2) + m;
  if (ow > 0) paint(bx0, by0, bx1, by1, sdf(r + ow), INK);
  paint(bx0, by0, bx1, by1, sdf(r), c);
}
function rrect(x: number, y: number, w: number, h: number, r: number,
               c: C, ow = 0) {
  const sdf = (grow: number) => (px: number, py: number) => {
    const qx = Math.abs(px - (x + w / 2)) - (w / 2 - r + grow);
    const qy = Math.abs(py - (y + h / 2)) - (h / 2 - r + grow);
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
      Math.min(Math.max(qx, qy), 0) - r;
  };
  if (ow > 0) paint(x - ow - 2, y - ow - 2, x + w + ow + 2, y + h + ow + 2,
    sdf(ow), INK);
  paint(x - 2, y - 2, x + w + 2, y + h + 2, sdf(0), c);
}
function poly(pts: [number, number][], c: C, ow = 0) {
  const sdf = (x: number, y: number) => {
    let d = 1e9, inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      const vx = xj - xi, vy = yj - yi;
      const t = Math.max(0, Math.min(1,
        ((x - xi) * vx + (y - yi) * vy) / (vx * vx + vy * vy || 1)));
      d = Math.min(d, Math.hypot(x - (xi + vx * t), y - (yi + vy * t)));
      if ((yi > y) !== (yj > y) &&
          x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside ? -d : d;
  };
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const m = ow + 2;
  if (ow > 0) paint(Math.min(...xs) - m, Math.min(...ys) - m,
    Math.max(...xs) + m, Math.max(...ys) + m,
    (x, y) => sdf(x, y) - ow, INK);
  paint(Math.min(...xs) - 2, Math.min(...ys) - 2,
    Math.max(...xs) + 2, Math.max(...ys) + 2, sdf, c);
}
// A cloud of cushion stuffing: union of overlapping circles.
function fluff(cx: number, cy: number, s: number, ow = 5) {
  const blobs: [number, number, number][] = [
    [0, 0, 1], [-0.85, 0.25, 0.68], [0.85, 0.25, 0.68],
    [-0.45, -0.45, 0.66], [0.45, -0.45, 0.66], [0, 0.42, 0.72],
  ];
  const sdf = (grow: number) => (x: number, y: number) => {
    let d = 1e9;
    for (const [ox, oy, rr] of blobs)
      d = Math.min(d, Math.hypot(x - (cx + ox * s), y - (cy + oy * s)) -
        (rr * s + grow));
    return d;
  };
  const m = s * 2 + ow + 2;
  if (ow > 0) paint(cx - m, cy - m, cx + m, cy + m, sdf(ow), INK);
  paint(cx - m, cy - m, cx + m, cy + m, sdf(0), WHITE);
  // soft inner shading arcs
  ellipse(cx - s * 0.35, cy + s * 0.38, s * 0.42, s * 0.2, FLUFFSH);
  ellipse(cx + s * 0.42, cy + s * 0.3, s * 0.34, s * 0.16, FLUFFSH);
}

// ---------- room ----------
paint(0, 0, W, H, () => -10, WALL);
for (let i = 0; i < 6; i++) // faint wallpaper stripes
  if (i % 2 === 0) rrect(i * 176, 0, 88, 790, 0, WALL2);
rrect(0, 788, W, 236, 0, FLOOR);
for (let i = 0; i < 5; i++) capsule(0, 836 + i * 46, W, 836 + i * 46, 3, FLOORD);
capsule(0, 788, W, 788, 5, INK);
// crooked picture frame, knocked askew by the blast
poly([[96, 96], [300, 66], [326, 252], [122, 282]], [150, 96, 52], 6);
poly([[122, 118], [282, 94], [300, 232], [142, 256]], [196, 226, 232]);
ellipse(212, 160, 34, 34, [248, 210, 110]); // little sun in the picture
poly([[132, 250], [196, 182], [248, 250]], [96, 160, 110]);
poly([[206, 250], [262, 196], [296, 244]], [76, 138, 96]);
// a second frame, perfectly straight, for contrast
rrect(742, 82, 190, 150, 6, [150, 96, 52], 6);
rrect(762, 102, 150, 110, 4, [250, 238, 214]);
ellipse(837, 146, 30, 24, GOLDL); // portrait of a very good dog
ellipse(806, 158, 13, 30, GOLDD, 0.3);
ellipse(868, 158, 13, 30, GOLDD, -0.3);
ellipse(837, 168, 17, 12, CREAM);
ellipse(837, 160, 7, 5, INK);
ellipse(825, 140, 4.5, 5.5, INK);
ellipse(849, 140, 4.5, 5.5, INK);

// ---------- sofa ----------
ellipse(512, 872, 440, 52, [120, 76, 44]); // floor shadow
rrect(118, 300, 788, 420, 72, TEAL, 8); // backrest
rrect(146, 328, 732, 150, 56, TEALL); // backrest sheen
capsule(370, 330, 370, 660, 5, TEALD); // cushion seams
capsule(654, 330, 654, 660, 5, TEALD);
for (const bx of [244, 512, 780]) ellipse(bx, 470, 11, 11, TEALD); // buttons
rrect(128, 648, 768, 168, 40, TEALD, 8); // seat base
rrect(64, 468, 176, 330, 62, TEAL, 8); // arms
rrect(784, 468, 176, 330, 62, TEAL, 8);
ellipse(152, 500, 74, 40, TEALL);
ellipse(872, 500, 74, 40, TEALL);
rrect(150, 806, 44, 66, 10, [110, 68, 40], 5); // legs
rrect(830, 806, 44, 66, 10, [110, 68, 40], 5);
// the surviving side cushions, bulging innocently
rrect(216, 612, 190, 108, 42, TEALL, 7);
rrect(618, 612, 190, 108, 42, TEALL, 7);

// ---------- explosion of stuffing behind the dog ----------
fluff(300, 560, 62); fluff(724, 560, 62);
fluff(238, 660, 54); fluff(786, 660, 54);
fluff(356, 452, 44); fluff(668, 452, 44);
fluff(512, 700, 78);
fluff(196, 470, 36); fluff(828, 470, 36);

// ---------- tail: a feathery plume sweeping out, wagging with confidence ----------
const plume: [number, number, number, number, number][] = [
  [660, 768, 74, 40, -0.35], [736, 736, 80, 42, -0.5],
  [804, 688, 76, 40, -0.75], [848, 628, 60, 34, -1.0],
];
for (const [x, y, rx, ry, r] of plume) ellipse(x, y, rx, ry, INK, r);
for (const [x, y, rx, ry, r] of plume)
  ellipse(x, y, rx - 7, ry - 7, GOLD, r);
capsule(920, 548, 954, 606, 6, INK); // wag motion arc

// ---------- the dog, planted proudly in the crater ----------
ellipse(372, 756, 104, 92, GOLD, 0.35, 7); // haunches
ellipse(652, 756, 104, 92, GOLD, -0.35, 7);
ellipse(512, 622, 192, 218, GOLD, 0, 8); // body
ellipse(512, 640, 92, 150, CREAM); // chest
capsule(478, 548, 512, 584, 6, [238, 206, 150]); // chest fur V
capsule(546, 548, 512, 584, 6, [238, 206, 150]);
// front legs, straight and formal, as if at a press conference
poly([[410, 650], [488, 650], [488, 856], [410, 856]], GOLDL, 7);
poly([[536, 650], [614, 650], [614, 856], [536, 856]], GOLDL, 7);
ellipse(449, 652, 54, 32, GOLD); // shoulders swallow the leg tops
ellipse(575, 652, 54, 32, GOLD);
ellipse(512, 716, 44, 104, CREAM); // chest flows between the legs
capsule(410, 684, 410, 830, 5, INK); // outer leg edges
capsule(614, 684, 614, 830, 5, INK);
// ears first, so the head overlaps their tops
ellipse(348, 384, 66, 142, GOLDD, 0.32, 7);
ellipse(676, 384, 66, 142, GOLDD, -0.32, 7);
ellipse(356, 404, 34, 104, [172, 104, 30], 0.32);
ellipse(668, 404, 34, 104, [172, 104, 30], -0.32);
// head
ellipse(512, 356, 190, 168, GOLDL, 0, 8);
ellipse(512, 252, 120, 66, GOLDL); // crown
ellipse(396, 442, 62, 52, GOLDL); // cheeks
ellipse(628, 442, 62, 52, GOLDL);
// muzzle
ellipse(512, 448, 112, 80, CREAM, 0, 6);
ellipse(512, 414, 46, 31, [44, 30, 26], 0, 4); // nose
ellipse(496, 403, 15, 9, [120, 96, 88]); // nose shine
capsule(512, 445, 512, 472, 5, INK);
// the denial: a flat, unimpressed mouth, pressed shut
capsule(452, 486, 512, 478, 6, INK);
capsule(512, 478, 574, 484, 6, INK);
capsule(574, 484, 588, 472, 5, INK); // one corner dares to smirk
for (const [dx, dy] of [[-58, -8], [-40, 6], [58, -8], [40, 6]] as const)
  ellipse(512 + dx, 452 + dy, 4, 4, [190, 150, 100]); // whisker dots
// eyes sliding sideways, away from the evidence
ellipse(438, 346, 40, 31, WHITE, 0, 6);
ellipse(586, 346, 40, 31, WHITE, 0, 6);
ellipse(458, 350, 17, 21, [52, 34, 22]); // pupils hard to the side
ellipse(606, 350, 17, 21, [52, 34, 22]);
ellipse(464, 342, 6, 7, WHITE);
ellipse(612, 342, 6, 7, WHITE);
// raised brows: who, me?
capsule(398, 292, 462, 278, 9, GOLDD);
capsule(562, 272, 628, 288, 9, GOLDD);
ellipse(382, 436, 30, 18, PINK); // faint blush of innocence
ellipse(642, 436, 30, 18, PINK);

// ---------- torn cushion flaps around the crater ----------
poly([[238, 742], [392, 700], [330, 806], [226, 812]], TEALD, 7);
poly([[786, 742], [632, 700], [694, 806], [798, 812]], TEALD, 7);
poly([[300, 812], [430, 776], [398, 862], [286, 862]], TEAL, 7);
poly([[724, 812], [594, 776], [626, 862], [738, 862]], TEAL, 7);
// burst seam: jagged tears either side of the dog, loose stitching
for (const tear of [
  [[262, 726], [322, 700], [368, 730], [416, 706]],
  [[608, 706], [656, 732], [706, 706], [762, 728]],
] as [number, number][][])
  for (let i = 0; i < tear.length - 1; i++)
    capsule(tear[i][0], tear[i][1], tear[i + 1][0], tear[i + 1][1], 5, INK);
for (const sx of [292, 348, 640, 696]) // popped stitches, pale thread
  capsule(sx, 692, sx + 20, 670, 4, [250, 226, 160]);

// ---------- fluff everywhere: the evidence ----------
fluff(512, 862, 66); // drift he is sitting in, front and centre
fluff(330, 884, 58); fluff(694, 884, 58);
fluff(150, 916, 64); fluff(874, 916, 64);
fluff(512, 946, 72);
fluff(238, 790, 40); fluff(786, 790, 40);
fluff(120, 620, 34); fluff(904, 620, 34);
// one damning tuft on his head, and one on his nose
fluff(604, 196, 34);
fluff(548, 396, 15, 4);
// airborne tufts, still settling
const air: [number, number, number][] = [
  [196, 300, 26], [828, 292, 28], [268, 196, 20], [756, 188, 22],
  [140, 420, 22], [884, 424, 24], [330, 120, 17], [700, 108, 18],
  [512, 96, 20], [96, 740, 26], [928, 744, 26], [420, 150, 15],
];
for (const [x, y, s] of air) fluff(x, y, s, 4);
// fluff paw-prints trailing away across the floor (not his, obviously)
for (const [x, y] of [[210, 964], [316, 982], [700, 982], [806, 962]] as const) {
  ellipse(x, y, 26, 18, WHITE, 0, 4);
  ellipse(x - 30, y - 20, 10, 13, WHITE, 0, 3);
  ellipse(x, y - 28, 10, 13, WHITE, 0, 3);
  ellipse(x + 30, y - 20, 10, 13, WHITE, 0, 3);
}
// front paws planted proudly on top of the fluff drift
ellipse(449, 856, 58, 34, GOLDL, 0, 7);
ellipse(575, 856, 58, 34, GOLDL, 0, 7);
for (const px of [449, 575]) {
  capsule(px - 20, 830, px - 20, 850, 4, INK); // toe grooves
  capsule(px + 20, 830, px + 20, 850, 4, INK);
  ellipse(px, 868, 34, 13, CREAM); // paw pads catching the light
}

// ---------- PNG encode (stdlib zlib) ----------
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++)
    c = crcTable[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}
const raw = new Uint8Array(H * (1 + W * 4));
for (let y = 0; y < H; y++)
  raw.set(buf.subarray(y * W * 4, (y + 1) * W * 4), y * (1 + W * 4) + 1);
const ihdr = new Uint8Array(13);
const dv = new DataView(ihdr.buffer);
dv.setUint32(0, W); dv.setUint32(4, H);
ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", new Uint8Array(0)),
]);
for (const path of ["/output/entry.png", "./entry.png"]) {
  try {
    if (path.startsWith("/output")) mkdirSync("/output", { recursive: true });
    writeFileSync(path, png);
  } catch { /* the other path is the fallback */ }
}
console.log(`entry.png ${W}x${H} ${png.length} bytes: golden retriever ` +
  `sitting proudly in exploded sofa cushion fluff, denying everything`);
