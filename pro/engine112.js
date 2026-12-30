/* Lite3D Pro v112 — our own classical engine, smarter. NO AI MODELS.
   No ONNX / TensorFlow / Depth Anything / TripoSR and no external service:
   the "intelligence" is classical computer vision on the user's pixels —
   silhouette features + rule scoring for auto type detection with a
   confidence, shading/edge/symmetry-aware depth, parametric object
   templates fitted to the silhouette and coloured from the photo, an
   improved mirrored back, and Taubin mesh smoothing. Pure functions. */
import { analyzePixels, classicalDepth, computeNormals } from "./engine111.js?v=178";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const near = (v, t, tol) => clamp(1 - Math.abs(v - t) / tol, 0, 1);

export const TYPE_AR = {
  person: "شخص", box: "علبة", cup: "كوباية", bag: "شنطة", chair: "كرسي",
  phone: "تليفون", book: "كتاب", shoe: "جزمة", vessel: "إناء",
  fruit: "فاكهة", generic: "جسم عام", obelisk: "مسلة",
};

/* ---- 1. silhouette features ---- */
export function silhouetteFeatures(mask, w, h) {
  let x0 = w, x1 = -1, y0 = h, y1 = -1, area = 0;
  const rowCnt = new Float64Array(h), rowLo = new Int32Array(h).fill(-1), rowHi = new Int32Array(h).fill(-1);
  const colCnt = new Float64Array(w);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    if (!mask[y * w + x]) continue;
    area += 1; rowCnt[y] += 1; colCnt[x] += 1;
    if (rowLo[y] < 0) rowLo[y] = x; rowHi[y] = x;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y;
  }
  if (x1 < x0 || area < 40) return null;
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const prof = []; // filled width per row, fraction of bbox width
  for (let y = y0; y <= y1; y += 1) prof.push(rowCnt[y] / bw);
  const band = (f0, f1, pick = "med") => {
    const a = Math.max(0, Math.floor(bh * f0)), b = Math.min(bh - 1, Math.ceil(bh * f1));
    const v = [];
    for (let i = a; i <= b; i += 1) if (prof[i] > 0.02) v.push(prof[i]);
    if (!v.length) return 0;
    v.sort((p, q) => p - q);
    return pick === "max" ? v[v.length - 1] : pick === "min" ? v[0] : v[v.length >> 1];
  };
  // mirror symmetry: IoU of mask vs its left-right mirror inside the bbox
  let inter = 0, union = 0;
  for (let y = y0; y <= y1; y += 1) for (let x = 0; x < bw; x += 1) {
    const a = mask[y * w + x0 + x] ? 1 : 0;
    const b = mask[y * w + x0 + (bw - 1 - x)] ? 1 : 0;
    if (a && b) inter += 1;
    if (a || b) union += 1;
  }
  // holes: empty runs fully inside a row span (chair slats, bag handle arch)
  let holeRows = 0, holeArea = 0;
  for (let y = y0; y <= y1; y += 1) {
    if (rowLo[y] < 0) continue;
    const span = rowHi[y] - rowLo[y] + 1;
    const holes = span - rowCnt[y];
    if (holes > bw * 0.06) holeRows += 1;
    holeArea += Math.max(0, holes);
  }
  // straight vertical sides: fraction of rows spanning >=92% of width
  let straight = 0;
  for (let i = 0; i < bh; i += 1) if (prof[i] >= 0.92) straight += 1;
  straight /= bh;
  // leg split in bottom third (person / chair legs)
  let two = 0, legRows = 0;
  for (let y = y0 + Math.floor(bh * 0.66); y <= y1; y += 1) {
    legRows += 1;
    let run = 0, big = 0;
    for (let x = x0; x <= x1; x += 1) {
      if (mask[y * w + x]) run += 1;
      else { if (run >= bw * 0.06) big += 1; run = 0; }
    }
    if (run >= bw * 0.06) big += 1;
    if (big >= 2) two += 1;
  }
  // two separated runs in the top quarter = a handle arch, not a solid head
  let topTwo = 0, topRows = 0;
  for (let y = y0; y <= y0 + Math.floor(bh * 0.3); y += 1) {
    if (!rowCnt[y]) continue;
    topRows += 1;
    let run = 0, big = 0;
    for (let x = x0; x <= x1; x += 1) {
      if (mask[y * w + x]) run += 1;
      else { if (run >= bw * 0.04) big += 1; run = 0; }
    }
    if (run >= bw * 0.04) big += 1;
    if (big >= 2) topTwo += 1;
  }
  let argmax = 0;
  for (let i = 0; i < bh; i += 1) if (prof[i] > prof[argmax]) argmax = i;
  return {
    bbox: { x0, x1, y0, y1, bw, bh }, area,
    aspect: bh / bw, fill: area / (bw * bh),
    symmetry: union ? inter / union : 0,
    topW: band(0, 0.08), upperW: band(0.08, 0.25), shoulderW: band(0.32, 0.58, "max"), midW: band(0.4, 0.6),
    lowerW: band(0.7, 0.88), bottomW: band(0.9, 0.99),
    maxW: band(0, 1, "max"), minMidW: band(0.3, 0.7, "min"),
    straight, holeRows: holeRows / bh, holeFrac: holeArea / (bw * bh),
    legSplit: legRows ? two / legRows : 0,
    topSplit: topRows ? topTwo / topRows : 0,
    widestAt: argmax / Math.max(1, bh - 1),
    prof,
  };
}

/* ---- 1b. auto type detection: rule scoring over the features.
   figureHint comes from the existing person classifier ("full"/"bust").
   Returns ranked types with a 0..1 confidence for the winner. ---- */
export function classifyObject(mask, w, h, figureHint = "thing", rgba = null) {
  const f = silhouetteFeatures(mask, w, h);
  if (!f) return { type: "generic", confidence: 0.2, ranked: [["generic", 0.2]], features: null, reasons: ["سيلويت صغير"] };
  const s = { person: 0, box: 0, cup: 0, bag: 0, chair: 0, phone: 0, book: 0, shoe: 0, vessel: 0, fruit: 0, generic: 0.35 };
  const why = {};
  const add = (t, v, r) => { s[t] += v; if (v > 0.25) (why[t] = why[t] || []).push(r); };

  if (figureHint !== "thing" && f.aspect >= 1.12) add("person", 3.2, "راس وكتفين في السيلويت");
  if (f.aspect >= 1.9 && f.legSplit > 0.25 && f.topW < 0.45) add("person", 1.6, "طويل ورجلين منفصلين");
  // bust even when the figure classifier misses: narrow head, shoulder jump
  // high up, torso still wide at the cut (a vase bulges low instead)
  if (f.aspect >= 1.05 && f.aspect <= 2.4 && f.topW > 0.18 && f.topW < 0.62
      && f.shoulderW > f.topW * 1.55 && f.bottomW > 0.6) {
    add("person", 2.5, "راس ضيقة وكتفين واسعين فوق");
  }
  // phone / book: filled tall rectangle, straight sides, high symmetry
  if (f.fill > 0.86 && f.straight > 0.6) {
    if (f.aspect >= 1.7) add("phone", 2.6, "مستطيل طويل مالي الكادر");
    else if (f.aspect >= 1.15) add("book", 2.2, "مستطيل مالي الكادر");
    else if (f.aspect >= 0.75) add("box", 2.4, "مربع/مستطيل مالي الكادر");
  }
  if (f.fill > 0.8 && f.symmetry > 0.9 && f.aspect > 0.7 && f.aspect < 1.4) add("box", 0.9, "متناظر وحواف مستقيمة");
  // cup: wider top, narrower foot, medium aspect, symmetric, no holes
  if (f.symmetry > 0.68 && f.topW > f.bottomW * 1.04 && f.aspect > 0.7 && f.aspect < 1.9 && f.holeFrac < 0.08 && f.upperW > 0.55) {
    add("cup", 1.9, "بُق واسع وقاعدة أضيق ومتناظر");
  }
  // vessel/vase: narrow neck up top, bulge low
  if (f.symmetry > 0.8 && f.upperW < f.lowerW * 0.72 && f.widestAt > 0.45 && f.aspect > 0.9) {
    add("vessel", 2.0, "رقبة ضيقة وبطن واسع تحت");
  }
  if (f.midW > 0.8 && f.topW < f.midW * 0.72 && f.bottomW < f.midW * 0.78 && f.symmetry > 0.85 && f.aspect < 1.6) {
    add("fruit", 2.6, "جسم دائري بيضيق فوق وتحت");
    s.person = Math.max(0, s.person - 2.4);
  }
  // fruit: near round, high fill for a disc (~0.78), symmetric
  if (near(f.aspect, 1, 0.35) > 0.5 && f.fill > 0.62 && f.fill < 0.86 && f.symmetry > 0.85 && f.midW > f.topW * 1.25) {
    add("fruit", 2.0, "شكل دائري متناظر");
  }
  // bag: body low + thin handle arch on top (holes in upper rows, narrow top)
  if (f.topW < 0.55 && f.lowerW > 0.7 && f.holeRows > 0.06 && f.aspect > 0.7 && f.aspect < 1.9) {
    add("bag", 2.1, "جسم واسع تحت ويد رفيعة فوق");
  }
  if (f.aspect > 0.8 && f.aspect < 1.5 && f.fill > 0.55 && f.fill < 0.9 && f.bottomW > 0.8) add("bag", 0.7, "جسم عريض بقاعدة مستقيمة");
  // handle arch may fill in during the cut: a top clearly narrower than the
  // wide flat-bottomed body is a bag, not a box
  if (f.topW < f.bottomW * 0.78 && f.bottomW > 0.82 && f.aspect > 0.62 && f.aspect < 1.6 && f.lowerW > 0.8) {
    add("bag", 1.8, "قمة أضيق من جسم عريض بقاعدة مستقيمة");
  }
  // chair: back up top, seat mid, legs split at bottom, holes between slats/legs
  if (f.legSplit > 0.3 && f.aspect > 1.05 && f.aspect < 2.4 && f.topW > 0.45 && figureHint === "thing") {
    add("chair", 1.9, "ضهر فوق ورجلين منفصلين تحت");
  }
  if (f.holeFrac > 0.08 && f.aspect > 1 && f.fill < 0.75) add("chair", 0.8, "فراغات بين الأجزاء");
  // shoe: much wider than tall, toe low at one side, heel bump
  if (f.aspect < 0.62 && f.bottomW > 0.75 && f.fill > 0.45) add("shoe", 2.2, "أعرض بكتير من طوله وقاعدة عريضة");
  if (f.aspect < 0.5) add("shoe", 0.8, "منظر جانبي مسطح");
  // the cut often fills a handle arch: the photo itself still shows
  // background colour inside the arch, where a head would be solid
  if (rgba && f.lowerW > 0.7 && f.aspect > 0.9) {
    const { x0, y0, bw, bh } = f.bbox;
    const sample = (x, y) => { const k = (Math.round(clamp(y, 0, h - 1)) * w + Math.round(clamp(x, 0, w - 1))) * 4; return [rgba[k], rgba[k + 1], rgba[k + 2]]; };
    const bg = sample(2, 2);
    const arch = sample(x0 + bw / 2, y0 + bh * 0.16);
    const body = sample(x0 + bw / 2, y0 + bh * 0.8);
    const dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
    if (dist(arch, bg) < 70 && dist(body, bg) > 90) {
      add("bag", 3.0, "فراغ يد الشنطة باين في الصورة");
      s.person = Math.max(0, s.person - 4);
    }
  }
  if (f.topSplit > 0.28 && f.lowerW > 0.7) {
    add("bag", 2.6, "يد مقوسة فوق جسم عريض");
    s.person = Math.max(0, s.person - 3.5);
  }
  // generic stays the honest fallback
  const ranked = Object.entries(s).sort((a, b) => b[1] - a[1]);
  const top = ranked[0], second = ranked[1] || ["generic", 0];
  const confidence = clamp(0.35 + (top[1] - second[1]) * 0.22 + Math.min(0.25, top[1] * 0.06), 0.2, 0.97);
  return {
    type: top[0], confidence: +confidence.toFixed(2),
    ranked: ranked.slice(0, 3).map(([t, v]) => [t, +v.toFixed(2)]),
    features: { aspect: +f.aspect.toFixed(2), fill: +f.fill.toFixed(2), symmetry: +f.symmetry.toFixed(2), legSplit: +f.legSplit.toFixed(2), holeFrac: +f.holeFrac.toFixed(2) },
    reasons: why[top[0]] || [],
  };
}

/* ---- 2. smarter depth: v111 dome + shading-from-light + shadow carve +
   symmetry completion (the unseen side borrows the seen side's relief,
   blended — not a raw mirror copy). ---- */
export function smartDepth(rgba, mask, w, h, opts = {}) {
  const base = classicalDepth(rgba, mask, w, h, opts);
  const analysis = analyzePixels(rgba, mask, w, h);
  const [lx, ly] = analysis.lightDir;
  const lum = new Float32Array(w * h);
  for (let i = 0; i < w * h; i += 1) {
    const k = i * 4;
    lum[i] = (0.299 * rgba[k] + 0.587 * rgba[k + 1] + 0.114 * rgba[k + 2]) / 255;
  }
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const i = y * w + x;
    if (!mask[i]) continue;
    const gx = (x > 0 && x < w - 1) ? lum[i + 1] - lum[i - 1] : 0;
    const gy = (y > 0 && y < h - 1) ? lum[i + w] - lum[i - w] : 0;
    // slope facing the light reads brighter: integrate that cue gently
    const shade = clamp((gx * (lx * 2) + gy * (ly * 2)) * 0.9, -0.14, 0.14);
    // deep shadow inside the silhouette usually sits in a recess
    const shadow = lum[i] < analysis.luminance * 0.55 ? -0.05 : 0;
    out[i] = clamp(base[i] / 255 + shade * (base[i] / 255) + shadow, 0, 1);
  }
  // symmetry completion, weighted by how symmetric the silhouette is
  const f = silhouetteFeatures(mask, w, h);
  if (f && f.symmetry > 0.72) {
    const { x0, bw } = f.bbox;
    const k = (f.symmetry - 0.72) * 1.4; // 0..~0.39
    const src = Float32Array.from(out);
    for (let y = f.bbox.y0; y <= f.bbox.y1; y += 1) for (let x = 0; x < bw; x += 1) {
      const i = y * w + x0 + x, j = y * w + x0 + (bw - 1 - x);
      if (mask[i] && mask[j]) out[i] = src[i] * (1 - k) + src[j] * k;
    }
  }
  const bytes = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i += 1) bytes[i] = Math.round(clamp(out[i], 0, 1) * 255);
  return bytes;
}

/* Improved back: mirrored front, blurred, slightly desaturated and
   darkened toward the edges with a soft centre light — reads as a real
   unphotographed back instead of a raw mirror stamp. Pure pixel math. */
export function improveBackPixels(rgba, w, h) {
  const out = new Uint8ClampedArray(rgba.length);
  const R = Math.max(2, Math.round(Math.min(w, h) * 0.01));
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    // mirrored sample with a small blur cross
    let r = 0, g = 0, b = 0, n = 0;
    for (const [dx, dy] of [[0, 0], [R, 0], [-R, 0], [0, R], [0, -R]]) {
      const sx = clamp(w - 1 - x + dx, 0, w - 1), sy = clamp(y + dy, 0, h - 1);
      const k = (sy * w + sx) * 4;
      r += rgba[k]; g += rgba[k + 1]; b += rgba[k + 2]; n += 1;
    }
    r /= n; g /= n; b /= n;
    const grey = 0.299 * r + 0.587 * g + 0.114 * b;
    const desat = 0.82;
    r = grey + (r - grey) * desat; g = grey + (g - grey) * desat; b = grey + (b - grey) * desat;
    const cx = (x / w - 0.5) * 2, cy = (y / h - 0.5) * 2;
    const vig = 1 - 0.16 * clamp((cx * cx + cy * cy) / 2, 0, 1);
    const k = (y * w + x) * 4;
    out[k] = r * vig * 0.97; out[k + 1] = g * vig * 0.97; out[k + 2] = b * vig * 1.0;
    out[k + 3] = 255;
  }
  return out;
}

/* Smart colour: gentle white-balance toward the photo's own mean,
   S-curve contrast and mild saturation — the model stops looking washed. */
export function enhanceTexturePixels(rgba, w, h) {
  let sr = 0, sg = 0, sb = 0, n = 0;
  for (let i = 0; i < w * h; i += 1) { const k = i * 4; sr += rgba[k]; sg += rgba[k + 1]; sb += rgba[k + 2]; n += 1; }
  if (!n) return rgba;
  const mean = (sr + sg + sb) / (3 * n) || 1;
  const gain = [clamp(mean / (sr / n || 1), 0.88, 1.12), clamp(mean / (sg / n || 1), 0.88, 1.12), clamp(mean / (sb / n || 1), 0.88, 1.12)];
  const out = new Uint8ClampedArray(rgba.length);
  for (let i = 0; i < w * h; i += 1) {
    const k = i * 4;
    let r = rgba[k] * gain[0], g = rgba[k + 1] * gain[1], b = rgba[k + 2] * gain[2];
    const grey = 0.299 * r + 0.587 * g + 0.114 * b;
    r = grey + (r - grey) * 1.12; g = grey + (g - grey) * 1.12; b = grey + (b - grey) * 1.12;
    const curve = (v) => { const t = clamp(v / 255, 0, 1); return (t * t * (3 - 2 * t) * 0.35 + t * 0.65) * 255; };
    out[k] = curve(r); out[k + 1] = curve(g); out[k + 2] = curve(b); out[k + 3] = rgba[k + 3];
  }
  return out;
}

/* ---- 4. Taubin smoothing: shrink-free Laplacian (lambda/mu pair),
   keeps volume while removing stair-steps. Sharp template edges survive
   because only a couple of gentle passes run. ---- */
export function smoothMesh(mesh, iterations = 2, lambda = 0.32) {
  const P = mesh.positions, I = mesh.indices;
  const nv = P.length / 3;
  const adj = Array.from({ length: nv }, () => new Set());
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], c = I[t + 2];
    adj[a].add(b); adj[a].add(c); adj[b].add(a); adj[b].add(c); adj[c].add(a); adj[c].add(b);
  }
  const mu = -lambda / (1 - lambda * 0.5) * 0.9;
  const step = (factor) => {
    const src = Float32Array.from(P);
    for (let v = 0; v < nv; v += 1) {
      const nb = adj[v];
      if (!nb.size) continue;
      let ax = 0, ay = 0, az = 0;
      for (const u of nb) { ax += src[u * 3]; ay += src[u * 3 + 1]; az += src[u * 3 + 2]; }
      ax /= nb.size; ay /= nb.size; az /= nb.size;
      P[v * 3] += (ax - src[v * 3]) * factor;
      P[v * 3 + 1] += (ay - src[v * 3 + 1]) * factor;
      P[v * 3 + 2] += (az - src[v * 3 + 2]) * factor;
    }
  };
  for (let i = 0; i < iterations; i += 1) { step(lambda); step(mu); }
  mesh.normals = computeNormals(P, I);
  return mesh;
}

/* ---- 3. parametric templates fitted to the silhouette ----
   Chair / bag / shoe built from primitives, sized by the silhouette's
   own aspect and row profile, UVs in the two-panel atlas layout
   (front u 0..0.5 from the photo, back u 0.5..1 mirrored) so the photo
   itself colours the template. Height normalised to 1, centred x/z. */
function meshBuilder() {
  const pos = [], uv = [], idx = [];
  const W2 = { w: 1, h: 1, map: null }; // set by caller for UV projection
  const push = (x, y, z, back = false) => {
    pos.push(x, y, z);
    let u = clamp(x / W2.w + 0.5, 0.02, 0.98);
    let v = clamp(y / W2.h + 0.5, 0.02, 0.98);
    if (W2.map) { // project into the object's own bbox inside the photo
      u = clamp(W2.map.u0 + u * W2.map.uw, 0.01, 0.99);
      v = clamp(W2.map.v0 + v * W2.map.vh, 0.01, 0.99);
    }
    uv.push(back ? 0.5 + (1 - u) * 0.5 : u * 0.5, v);
    return pos.length / 3 - 1;
  };
  const quad = (a, b, c, d) => { idx.push(a, b, c, a, c, d); };
  // axis-aligned box; front/back faces get photo UVs, sides sample edges
  const box = (cx, cy, cz, sx, sy, sz) => {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
    quad(push(x0, y0, z1), push(x1, y0, z1), push(x1, y1, z1), push(x0, y1, z1)); // front
    quad(push(x1, y0, z0, 1), push(x0, y0, z0, 1), push(x0, y1, z0, 1), push(x1, y1, z0, 1)); // back
    quad(push(x0, y0, z0), push(x0, y0, z1), push(x0, y1, z1), push(x0, y1, z0)); // left
    quad(push(x1, y0, z1), push(x1, y0, z0), push(x1, y1, z0), push(x1, y1, z1)); // right
    quad(push(x0, y1, z1), push(x1, y1, z1), push(x1, y1, z0), push(x0, y1, z0)); // top
    quad(push(x0, y0, z0), push(x1, y0, z0), push(x1, y0, z1), push(x0, y0, z1)); // bottom
  };
  // vertical cylinder (legs, handles posts)
  const cyl = (cx, cy, cz, r, len, seg = 10) => {
    const rings = [];
    for (const yy of [cy - len / 2, cy + len / 2]) {
      const ring = [];
      for (let i = 0; i < seg; i += 1) {
        const t = (i / seg) * Math.PI * 2;
        ring.push(push(cx + Math.cos(t) * r, yy, cz + Math.sin(t) * r, Math.sin(t) < 0));
      }
      rings.push(ring);
    }
    for (let i = 0; i < seg; i += 1) {
      const j = (i + 1) % seg;
      quad(rings[0][i], rings[0][j], rings[1][j], rings[1][i]);
    }
  };
  // lofted elliptical sections: [{y, rx, rz, cx}] bottom->top, capped
  const loft = (sections, seg = 24) => {
    const rings = sections.map((s) => {
      const ring = [];
      for (let i = 0; i < seg; i += 1) {
        const t = (i / seg) * Math.PI * 2;
        ring.push(push((s.cx || 0) + Math.cos(t) * s.rx, s.y, Math.sin(t) * s.rz, Math.sin(t) < 0));
      }
      return ring;
    });
    for (let r = 0; r < rings.length - 1; r += 1) {
      for (let i = 0; i < seg; i += 1) {
        const j = (i + 1) % seg;
        quad(rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]);
      }
    }
    const cap = (ring, s, flip) => {
      const c = push(s.cx || 0, s.y, 0, flip);
      for (let i = 0; i < seg; i += 1) {
        const j = (i + 1) % seg;
        if (flip) idx.push(c, ring[j], ring[i]); else idx.push(c, ring[i], ring[j]);
      }
    };
    cap(rings[0], sections[0], true);
    cap(rings[rings.length - 1], sections[sections.length - 1], false);
  };
  // torus arc in the x/y plane (bag handle), tube radius tr
  const arc = (cx, cy, cz, R, tr, seg = 20, tube = 8) => {
    const rings = [];
    for (let i = 0; i <= seg; i += 1) {
      const t = Math.PI - (i / seg) * Math.PI;
      const px = cx + Math.cos(t) * R, py = cy + Math.sin(t) * R;
      const ring = [];
      for (let j = 0; j < tube; j += 1) {
        const a = (j / tube) * Math.PI * 2;
        ring.push(push(px + Math.cos(t) * Math.cos(a) * tr, py + Math.sin(t) * Math.cos(a) * tr, cz + Math.sin(a) * tr, Math.sin(a) < 0));
      }
      rings.push(ring);
    }
    for (let i = 0; i < seg; i += 1) for (let j = 0; j < tube; j += 1) {
      const k = (j + 1) % tube;
      quad(rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j]);
    }
  };
  // tapered square prism, faces aligned to x/z: sections [{y, hw, hd}] bottom->top
  const prism4 = (sections) => {
    const rings = sections.map((s) => [
      push(-s.hw, s.y, s.hd), push(s.hw, s.y, s.hd), push(s.hw, s.y, -s.hd), push(-s.hw, s.y, -s.hd),
    ]);
    for (let r = 0; r < rings.length - 1; r += 1) {
      for (let i = 0; i < 4; i += 1) {
        const j = (i + 1) % 4;
        quad(rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]);
      }
    }
    const b0 = rings[0], t0 = rings[rings.length - 1];
    quad(b0[0], b0[3], b0[2], b0[1]);      // bottom cap
    quad(t0[0], t0[1], t0[2], t0[3]);      // top cap
  };
  const build = () => {
    const positions = new Float32Array(pos);
    const indices = new Uint32Array(idx);
    return { positions, uvs: new Float32Array(uv), indices, normals: computeNormals(positions, indices), closed: true };
  };
  return { box, cyl, loft, arc, prism4, build, setSize: (w, h, map) => { W2.w = w; W2.h = h; W2.map = map || null; } };
}

export function templateMesh(type, features, imgW = 0, imgH = 0) {
  if (!features) return null;
  const aspect = clamp(features.aspect, 0.25, 3); // height / width
  const H = 1, W = clamp(H / aspect, 0.3, 2.2);
  const b = meshBuilder();
  const bb = features.bbox;
  const map = imgW && imgH ? {
    u0: bb.x0 / imgW, uw: bb.bw / imgW,
    v0: 1 - (bb.y0 + bb.bh) / imgH, vh: bb.bh / imgH,
  } : null;
  b.setSize(Math.max(W, 0.6), H, map);
  if (type === "chair") {
    const seatY = -0.02, legH = 0.46, backH = 0.52;
    const w = Math.min(W, 0.95), d = w * 0.82;
    // backrest: two posts + two slats (gaps like a real chair)
    for (const sx of [-1, 1]) b.box(sx * (w / 2 - 0.035), seatY + backH / 2, -d / 2 + 0.03, 0.07, backH, 0.06);
    b.box(0, seatY + backH - 0.07, -d / 2 + 0.03, w, 0.14, 0.05);
    b.box(0, seatY + backH * 0.55, -d / 2 + 0.03, w - 0.06, 0.11, 0.045);
    // seat + apron
    b.box(0, seatY, 0, w, 0.07, d);
    b.box(0, seatY - 0.07, d / 2 - 0.04, w - 0.08, 0.08, 0.05);
    // four legs, slight taper illusion via radius, + side stretchers
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.cyl(sx * (w / 2 - 0.05), seatY - legH / 2, sz * (d / 2 - 0.05), 0.032, legH, 10);
    }
    for (const sx of [-1, 1]) b.box(sx * (w / 2 - 0.05), seatY - legH * 0.62, 0, 0.04, 0.04, d - 0.1);
  } else if (type === "bag") {
    const bodyH = 0.72, w = clamp(W, 0.55, 1.15), d = w * 0.34;
    const y0 = -0.5;
    // soft body: lofted sections following the silhouette's own widths
    const profW = (f) => {
      const i = clamp(Math.floor(f * (features.prof.length - 1)), 0, features.prof.length - 1);
      return clamp(features.prof[i], 0.45, 1);
    };
    const secs = [];
    for (let i = 0; i <= 6; i += 1) {
      const t = i / 6; // 0 bottom -> 1 top of body
      const round = Math.sin(Math.min(1, t * 1.15) * Math.PI / 2) * 0.25 + 0.75;
      secs.push({
        y: y0 + t * bodyH,
        rx: (w / 2) * profW(1 - t * 0.72) * round,
        rz: (d / 2) * (0.72 + 0.28 * Math.sin(t * Math.PI)),
      });
    }
    b.loft(secs, 28);
    // rim + two handles
    b.box(0, y0 + bodyH + 0.015, 0, w * 0.78, 0.045, d * 0.72);
    for (const sz of [-1, 1]) b.arc(0, y0 + bodyH, sz * d * 0.28, w * 0.3, 0.022, 22, 8);
  } else if (type === "sarcophagus") {
    // Egyptian mummy case, standing. Real proportions: 1.9 m tall, 0.72 wide, 0.42 deep,
    // so the case is w = 0.38 of its own height, with a real mummy-case silhouette:
    // narrow feet, waist, wide shoulders, then a head that tapers into a crown.
    const w = 0.34, D = 0.105;
    const yBase = -0.48, yTop = 0.47;
    b.box(0, yBase + 0.025, 0, w * 1.10, 0.05, D * 2.30);              // plinth
    b.loft([
      { y: yBase + 0.05, rx: w * 0.36, rz: D * 0.86 },                 // feet
      { y: -0.34, rx: w * 0.42, rz: D * 0.98 },
      { y: -0.16, rx: w * 0.46, rz: D * 1.06 },                        // waist
      { y: 0.02, rx: w * 0.52, rz: D * 1.10 },
      { y: 0.18, rx: w * 0.56, rz: D * 1.12 },                         // shoulders
      { y: 0.27, rx: w * 0.38, rz: D * 0.80 },                         // neck
      { y: 0.32, rx: w * 0.34, rz: D * 0.72 },                         // neck top
      { y: 0.38, rx: w * 0.42, rz: D * 0.86 },                         // head
      { y: 0.44, rx: w * 0.34, rz: D * 0.70 },                         // crown
      { y: yTop, rx: w * 0.14, rz: D * 0.28 }                          // small top cap, not a point
      // so the loft's top cap is a 2 cm disc instead of a lid that shows through
    ], 30);
    // (no separate lid lip: a two-ring b.loft caps both ends and rendered as a
    //  hat brim around the middle of the case)
    // the collar and the face are carried by the photo itself. A separate band
    // here rendered as open white ribbons (loft caps), so the case is one clean loft.
  } else if (type === "obelisk") {
    // Egyptian obelisk: a narrow square shaft on a stepped base, closed by a
    // pyramidion. Pure geometry (1.9 m tall, 0.55 m at the base of the shaft):
    // nothing here is extruded from the photo, the photo only rides on the faces.
    b.prism4([
      { y: -0.50, hw: 0.175, hd: 0.175 },   // base slab
      { y: -0.455, hw: 0.175, hd: 0.175 },
      { y: -0.455, hw: 0.135, hd: 0.135 },  // step
      { y: -0.425, hw: 0.135, hd: 0.135 },
      { y: -0.425, hw: 0.098, hd: 0.098 },  // foot of the shaft
      { y: 0.28, hw: 0.066, hd: 0.066 },    // top of the shaft
    ]);
    b.prism4([                              // pyramidion
      { y: 0.28, hw: 0.066, hd: 0.066 },
      { y: 0.36, hw: 0.050, hd: 0.050 },
      { y: 0.455, hw: 0.007, hd: 0.007 },
    ]);
  } else if (type === "shoe") {
    // side profile lofted along x: heel high at back, toe low at front
    const len = clamp(W, 0.9, 2.0), hgt = 0.42;
    const secs = [];
    const N = 24;
    for (let i = 0; i <= N; i += 1) {
      const t = i / N; // 0 heel -> 1 toe
      const top = hgt * (t < 0.18 ? 0.75 + t : Math.max(0.16, 0.95 - (t - 0.18) * 1.05));
      secs.push({ t, top, halfW: 0.16 * (0.8 + 0.35 * Math.sin(Math.min(1, t * 1.15) * Math.PI)) });
    }
    // build as boxes slices with rounded-ish widths (sole + upper)
    for (let i = 0; i < N; i += 1) {
      const s0 = secs[i], s1 = secs[i + 1];
      const cx = -len / 2 + ((s0.t + s1.t) / 2) * len;
      const sx = len / N + 0.012;
      const top = (s0.top + s1.top) / 2, halfW = (s0.halfW + s1.halfW) / 2;
      b.box(cx, -0.5 + 0.045, 0, sx, 0.09, halfW * 2 + 0.03); // sole
      b.box(cx, -0.5 + 0.09 + top / 2, 0, sx, top, halfW * 2); // upper
    }
    b.box(-len / 2 + 0.09, -0.5 + 0.02, 0, 0.18, 0.13, 0.3); // heel block
  } else {
    return null;
  }
  const mesh = b.build();
  if (type === "sarcophagus") {
    // The loft's x-projection smears the photo into vertical streaks. Wrap it
    // around the case like a printed cylinder instead (the cup does the same).
    const P = mesh.positions, U = mesh.uvs;
    for (let i = 0, v3 = 0; v3 < P.length; v3 += 3, i += 2) {
      // Mirror wrap: the whole photo across the front 180 degrees, mirrored onto
      // the back. A plain 360 wrap leaves the photo's dark edge as a black stripe
      // down the side of the case at some camera angles.
      const t = Math.atan2(-P[v3], -P[v3 + 2]); // the viewer's front is the mesh's -z
      const a = Math.abs(t), H = Math.PI * 0.5;
      // Front 180 degrees carries the photo exactly once, left to right. The back
      // has no photo of its own, so it takes the photo's own edge column: a plain
      // painted back instead of a mirrored copy of the face.
      const v = clamp(P[v3 + 1] + 0.5, 0, 1);
      // Front 180 degrees: the photo exactly once, left to right. Back: the crop's
      // own edge column, so the back is plain painted stone that adapts to the photo
      // (a mirrored copy of the photo read as a second face).
      const u = a <= H ? 0.5 + 0.5 * (t / H) : (t > 0 ? 0.995 : 0.005);
      if (map) { U[i] = clamp(map.u0 + u * map.uw, 0.01, 0.99); U[i + 1] = clamp(map.v0 + v * map.vh, 0.01, 0.99); }
      else { U[i] = u; U[i + 1] = v; }
    }
  }
  if (type === "obelisk") {
    // Each of the four faces takes the whole photo: u runs across the face, v up
    // the shaft. The default x-projection gave every face the same thin middle
    // slice of the image.
    const P = mesh.positions, U = mesh.uvs, S = Math.PI / 2;
    for (let i = 0, v3 = 0; v3 < P.length; v3 += 3, i += 2) {
      const t = Math.atan2(P[v3], P[v3 + 2]);          // -PI..PI, 0 at +z
      const u = (((t % S) + S) % S) / S;               // 0..1 across each face
      const v = clamp(P[v3 + 1] + 0.5, 0, 1);
      if (map) { U[i] = clamp(map.u0 + u * map.uw, 0.01, 0.99); U[i + 1] = clamp(map.v0 + v * map.vh, 0.01, 0.99); }
      else { U[i] = u; U[i + 1] = v; }
    }
  }
  mesh.template = type;
  return mesh;
}
