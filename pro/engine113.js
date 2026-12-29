/* Lite3D Pro v113 — ideas merged from the user's engine-pro zip, rewritten
   in vanilla JS for this static site (no React/Tailwind/Vite, three stays
   0.169). Still a classical engine, NO AI models:
   1. manual mask editor (brush add-to-body / erase-background) — the human
      fix for a background cut that ate a handle or kept a shadow;
   2. programmatic try-it samples (cup / vessel / fruit / book);
   3. hollow lathe for cup & vessel: real opening, inner walls down to an
      inner floor, instead of a closed lid;
   4. mesh hole filling (open half-edge loops capped with a centre fan)
      and a guided filter that smooths depth while keeping sharp edges.
   Pure functions except openMaskEditor / sampleFile, which touch the DOM. */
import { computeNormals } from "./engine111.js?v=171";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ================= guided filter (edge-aware depth smoothing) ================= */
/* Separable box blur, O(n) with a sliding window (from engine-pro filters). */
export function boxBlur(src, w, h, r) {
  if (r < 1) return Float32Array.from(src);
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  const n = 2 * r + 1;
  for (let y = 0; y < h; y += 1) {
    const row = y * w;
    let s = 0;
    for (let k = -r; k <= r; k += 1) s += src[row + clamp(k, 0, w - 1)];
    for (let x = 0; x < w; x += 1) {
      tmp[row + x] = s / n;
      s += src[row + clamp(x + r + 1, 0, w - 1)] - src[row + clamp(x - r, 0, w - 1)];
    }
  }
  for (let x = 0; x < w; x += 1) {
    let s = 0;
    for (let k = -r; k <= r; k += 1) s += tmp[clamp(k, 0, h - 1) * w + x];
    for (let y = 0; y < h; y += 1) {
      out[y * w + x] = s / n;
      s += tmp[clamp(y + r + 1, 0, h - 1) * w + x] - tmp[clamp(y - r, 0, h - 1) * w + x];
    }
  }
  return out;
}

/* Self-guided filter: smooths flat areas, keeps a step edge sharp because
   the local linear model follows the variance (a = var/(var+eps)). */
export function guidedFilter(I, w, h, r = 4, eps = 0.002) {
  const n = w * h;
  const II = new Float32Array(n);
  for (let i = 0; i < n; i += 1) II[i] = I[i] * I[i];
  const mI = boxBlur(I, w, h, r), mII = boxBlur(II, w, h, r);
  const a = new Float32Array(n), b = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const v = Math.max(0, mII[i] - mI[i] * mI[i]);
    a[i] = v / (v + eps);
    b[i] = mI[i] - a[i] * mI[i];
  }
  const ma = boxBlur(a, w, h, r), mb = boxBlur(b, w, h, r);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i += 1) out[i] = ma[i] * I[i] + mb[i];
  return out;
}

/* Depth bytes (0..255, 0 outside the mask) -> guided-smoothed bytes.
   Outside-mask pixels are first filled with the local inside average so
   the filter does not drag the rim down toward the background zeros. */
export function guidedDepthBytes(depth, mask, w, h, opts = {}) {
  const r = opts.r === undefined ? 4 : opts.r;
  const eps = opts.eps === undefined ? 0.002 : opts.eps;
  const blend = opts.blend === undefined ? 0.85 : opts.blend;
  const n = w * h;
  const v = new Float32Array(n), m = new Float32Array(n), vm = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    v[i] = depth[i] / 255;
    m[i] = mask[i] ? 1 : 0;
    vm[i] = v[i] * m[i];
  }
  const num = boxBlur(vm, w, h, r * 2), den = boxBlur(m, w, h, r * 2);
  const filled = new Float32Array(n);
  for (let i = 0; i < n; i += 1) filled[i] = m[i] ? v[i] : (den[i] > 1e-4 ? num[i] / den[i] : 0);
  const g = guidedFilter(filled, w, h, r, eps);
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i += 1) {
    if (!mask[i]) continue;
    out[i] = Math.round(clamp(g[i] * blend + v[i] * (1 - blend), 0, 1) * 255);
  }
  return out;
}

/* ================= fillHoles (mesh cleanup) ================= */
/* Cap simple holes: directed edges with no opposite partner form loops;
   each loop gets a centre-fan. Vertices are welded by position first, so
   per-face-UV duplicates and lathe seams do not read as holes. Loops that
   span most of the model are left alone (an intentional big opening, or a
   shell whose inside we must not seal). UVs are preserved; the fan centre
   samples the loop's average UV. Returns a new mesh + filled count. */
export function fillHoles(mesh, opts = {}) {
  const P = mesh.positions, I = mesh.indices;
  if (!P || !I || I.length < 3) return { mesh, filled: 0, skippedLarge: 0 };
  const nv = P.length / 3;
  const weldId = new Int32Array(nv);
  const rep = []; // welded id -> first original vertex
  const seen = new Map();
  let minX = 1e9, minY = 1e9, minZ = 1e9, maxX = -1e9, maxY = -1e9, maxZ = -1e9;
  for (let i = 0; i < nv; i += 1) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    const key = Math.round(x * 1e4) + "," + Math.round(y * 1e4) + "," + Math.round(z * 1e4);
    let id = seen.get(key);
    if (id === undefined) { id = rep.length; seen.set(key, id); rep.push(i); }
    weldId[i] = id;
  }
  const diag = Math.hypot(maxX - minX, maxY - minY, maxZ - minZ) || 1;
  const maxLoopDiag = (opts.maxLoopFrac === undefined ? 0.5 : opts.maxLoopFrac) * diag;
  // count directed welded edges; an edge used once with no reverse is open
  const count = new Map();
  const keyOf = (a, b) => a + "_" + b;
  for (let t = 0; t < I.length; t += 3) {
    for (let k = 0; k < 3; k += 1) {
      const a = weldId[I[t + k]], b = weldId[I[t + ((k + 1) % 3)]];
      if (a === b) continue;
      count.set(keyOf(a, b), (count.get(keyOf(a, b)) || 0) + 1);
    }
  }
  const open = [];
  for (const [key, c] of count) {
    const [a, b] = key.split("_").map(Number);
    const rev = count.get(keyOf(b, a)) || 0;
    for (let i = rev; i < c; i += 1) open.push([a, b]);
  }
  if (!open.length) return { mesh, filled: 0, skippedLarge: 0 };
  const nextOf = new Map(); // start -> list of open-edge indices
  open.forEach(([a], i) => {
    if (!nextOf.has(a)) nextOf.set(a, []);
    nextOf.get(a).push(i);
  });
  const usedEdge = new Uint8Array(open.length);
  const pos = Array.from(P);
  const uv = mesh.uvs ? Array.from(mesh.uvs) : null;
  const idx = Array.from(I);
  let filled = 0, skippedLarge = 0;
  for (let e0 = 0; e0 < open.length; e0 += 1) {
    if (usedEdge[e0]) continue;
    const loop = [];
    let e = e0;
    while (e !== undefined && !usedEdge[e] && loop.length < 2048) {
      usedEdge[e] = 1;
      loop.push(open[e][0]);
      const cur = open[e][1];
      if (cur === open[e0][0]) { e = undefined; break; }
      const cands = nextOf.get(cur) || [];
      e = cands.find((c) => !usedEdge[c]);
    }
    if (loop.length < 3) continue;
    // loop must actually close back to its start
    const lastEdgeOk = open.some(([a, b], i) => usedEdge[i] && a === loop[loop.length - 1] && b === loop[0]);
    if (!lastEdgeOk && loop.length > 3) {
      // traced a dead end, not a hole loop: leave it
      const closes = (nextOf.get(loop[loop.length - 1]) || []).some((c) => open[c][1] === loop[0]);
      if (!closes) continue;
    }
    let lx0 = 1e9, ly0 = 1e9, lz0 = 1e9, lx1 = -1e9, ly1 = -1e9, lz1 = -1e9;
    const c = [0, 0, 0];
    let cu = 0, cv = 0;
    for (const wid of loop) {
      const vi = rep[wid];
      for (let k = 0; k < 3; k += 1) c[k] += P[vi * 3 + k] / loop.length;
      lx0 = Math.min(lx0, P[vi * 3]); lx1 = Math.max(lx1, P[vi * 3]);
      ly0 = Math.min(ly0, P[vi * 3 + 1]); ly1 = Math.max(ly1, P[vi * 3 + 1]);
      lz0 = Math.min(lz0, P[vi * 3 + 2]); lz1 = Math.max(lz1, P[vi * 3 + 2]);
      if (uv) { cu += mesh.uvs[vi * 2] / loop.length; cv += mesh.uvs[vi * 2 + 1] / loop.length; }
    }
    if (Math.hypot(lx1 - lx0, ly1 - ly0, lz1 - lz0) > maxLoopDiag) { skippedLarge += 1; continue; }
    const ci = pos.length / 3;
    pos.push(c[0], c[1], c[2]);
    if (uv) uv.push(cu, cv);
    for (let i = 0; i < loop.length; i += 1) {
      // fan winding opposes the open-edge direction, like a real face would
      idx.push(rep[loop[(i + 1) % loop.length]], rep[loop[i]], ci);
    }
    filled += 1;
  }
  if (!filled) return { mesh, filled: 0, skippedLarge };
  const positions = new Float32Array(pos);
  const indices = new Uint32Array(idx);
  return {
    mesh: {
      ...mesh,
      positions,
      uvs: uv ? new Float32Array(uv) : mesh.uvs,
      indices,
      normals: computeNormals(positions, indices),
    },
    filled,
    skippedLarge,
  };
}

/* ================= hollow lathe (cup / vessel) ================= */
/* Profile from the silhouette: symmetry axis by mirror IoU, radius per row
   = the shorter side (a cup handle on one side cannot inflate the body),
   median+mean smoothing, flat-end compensation for a cup's rim/foot. */
export function extractProfile(mask, w, h, flatEnds = false) {
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    if (!mask[y * w + x]) continue;
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 <= x0 || y1 <= y0) return null;
  const bw = x1 - x0 + 1;
  let bestX = (x0 + x1) / 2, best = -1;
  for (let ax = x0 + bw * 0.2; ax <= x1 - bw * 0.2; ax += 1) {
    let inter = 0, uni = 0;
    for (let y = y0; y <= y1; y += 3) {
      for (let x = x0; x <= x1; x += 2) {
        const m = Math.round(2 * ax - x);
        const p = mask[y * w + x] ? 1 : 0;
        const q = m >= 0 && m < w && mask[y * w + m] ? 1 : 0;
        inter += p & q; uni += p | q;
      }
    }
    const s = inter / Math.max(1, uni);
    if (s > best) { best = s; bestX = ax; }
  }
  const col = clamp(Math.floor(bestX), 0, w - 1);
  const left = new Float32Array(h), right = new Float32Array(h);
  const valid = [];
  for (let y = y0; y <= y1; y += 1) {
    if (!mask[y * w + col]) continue;
    let a = col, b = col;
    while (a > 0 && mask[y * w + a - 1]) a -= 1;
    while (b < w - 1 && mask[y * w + b + 1]) b += 1;
    left[y] = bestX - a;
    right[y] = b + 1 - bestX;
    valid.push(y);
  }
  if (valid.length < 8) return null;
  const top = valid[0], bot = valid[valid.length - 1];
  const raw = new Float32Array(h);
  // rows where the axis column fell out of the cut (e.g. a cream band the
  // flood fill ate) interpolate between the nearest valid rows instead of
  // ballooning to half the bbox width
  const validSet = new Set(valid);
  for (let y = 0; y < h; y += 1) {
    const k = clamp(y, top, bot);
    raw[y] = validSet.has(k) ? Math.max(1, Math.min(left[k], right[k])) : 0;
  }
  for (let i = 0; i < valid.length; i += 1) {
    const yA = valid[i];
    const yB = valid[Math.min(valid.length - 1, i + 1)];
    for (let y = yA + 1; y < yB; y += 1) {
      raw[y] = raw[yA] + (raw[yB] - raw[yA]) * ((y - yA) / Math.max(1, yB - yA));
    }
  }
  for (let y = 0; y < top; y += 1) raw[y] = raw[top];
  for (let y = bot + 1; y < h; y += 1) raw[y] = raw[bot];
  const med = Float32Array.from(raw), radius = Float32Array.from(raw);
  for (let y = top; y <= bot; y += 1) {
    const win = [];
    for (let k = -3; k <= 3; k += 1) win.push(raw[clamp(y + k, top, bot)]);
    win.sort((a, b) => a - b);
    med[y] = win[3];
  }
  for (let y = top; y <= bot; y += 1) {
    let s = 0;
    for (let k = -2; k <= 2; k += 1) s += med[clamp(y + k, top, bot)];
    radius[y] = s / 5;
  }
  if (flatEnds) {
    const m = Math.max(1, Math.round((bot - top) * 0.07));
    for (let k = 0; k < m; k += 1) {
      radius[top + k] = Math.max(radius[top + k], radius[Math.min(bot, top + m)] * 0.98);
      radius[bot - k] = Math.max(radius[bot - k], radius[Math.max(top, bot - m)] * 0.98);
    }
  }
  return { axis: bestX, radius, top, bot, bbox: { x0, x1, y0, y1, bw, bh: y1 - y0 + 1 }, symmetry: best };
}

/* Revolve the profile as one continuous surface: bottom centre -> outer
   wall up -> rim -> inner wall down -> inner floor centre. The opening is
   real geometry (you can look into the cup), and the mesh stays closed.
   Height normalised to 1 (y in [-0.5, 0.5]); UVs are in bbox-crop space,
   u across the body's own width per row, mirrored on the back. */
export function hollowLathe(mask, w, h, opts = {}) {
  const prof = extractProfile(mask, w, h, !!opts.flatEnds);
  if (!prof) return null;
  const { radius, top, bot, bbox, axis } = prof;
  const bh = Math.max(1, bot - top + 1);
  const S = opts.segments || 96;
  const rowsOut = opts.rows || 72;
  let rmaxPx = 0;
  for (let y = top; y <= bot; y += 1) rmaxPx = Math.max(rmaxPx, radius[y]);
  const wallPx = Math.max(2.5, rmaxPx * 0.07);
  const floorPx = bot - Math.max(wallPx, bh * 0.06); // inner floor height (image y)
  const yOf = (py) => 0.5 - (py - top) / bh;
  const rOf = (py) => radius[clamp(Math.round(py), top, bot)] / bh;
  const uC = (axis - bbox.x0) / bbox.bw;
  // profile path: [radiusNorm, yNorm, imageY, inner?]
  const path = [[0, yOf(bot), bot, 0]];
  for (let i = 0; i <= rowsOut; i += 1) {
    const py = bot - (bh - 1) * (i / rowsOut);
    path.push([rOf(py), yOf(py), py, 0]);
  }
  const rowsIn = Math.max(24, Math.round(rowsOut * 0.7));
  for (let i = 0; i <= rowsIn; i += 1) {
    const py = top + (floorPx - top) * (i / rowsIn);
    const rIn = Math.max(0.6, radius[clamp(Math.round(py), top, bot)] - wallPx) / bh;
    path.push([rIn, yOf(py), py, 1]);
  }
  path.push([0, yOf(floorPx), floorPx, 1]);
  const pos = [], uv = [], idx = [], rings = [];
  for (const [r, y, py, inner] of path) {
    const start = pos.length / 3;
    const count = r === 0 ? 1 : S + 1; // duplicated seam vertex for clean UVs
    const uHalf = (radius[clamp(Math.round(py), top, bot)]) / bbox.bw;
    const v = clamp(1 - (py - bbox.y0) / bbox.bh, 0.01, 0.99);
    for (let j = 0; j < count; j += 1) {
      const th = (j / S) * Math.PI * 2;
      pos.push(Math.sin(th) * r, y, Math.cos(th) * r);
      // inner wall samples the photo's shadowed body edge, so the inside
      // reads dark like a real cavity instead of a lit red lid
      uv.push(inner ? clamp(uC - uHalf * 0.92, 0.005, 0.995)
                    : clamp(uC + Math.sin(th) * uHalf, 0.005, 0.995),
              inner && r === 0 ? 0.08 : v);
    }
    rings.push({ start, count });
  }
  const vert = (i, j) => rings[i].start + (rings[i].count === 1 ? 0 : j);
  for (let i = 0; i < path.length - 1; i += 1) {
    for (let j = 0; j < S; j += 1) {
      const a = vert(i, j), b = vert(i, j + 1), c = vert(i + 1, j + 1), d = vert(i + 1, j);
      if (a !== b && b !== c) idx.push(a, b, c);
      if (a !== c && c !== d) idx.push(a, c, d);
    }
  }
  const positions = new Float32Array(pos);
  const indices = new Uint32Array(idx);
  return {
    mesh: {
      positions, uvs: new Float32Array(uv), indices,
      normals: computeNormals(positions, indices),
      closed: true, hollow: true,
    },
    bbox,
    axis,
    openingRadius: +(Math.max(0.6, radius[top] - wallPx) / bh).toFixed(3),
    outerTopRadius: +(radius[top] / bh).toFixed(3),
    wall: +(wallPx / bh).toFixed(3),
    innerFloorY: +yOf(floorPx).toFixed(3),
    symmetry: +prof.symmetry.toFixed(2),
  };
}

/* ================= manual mask edits ================= */
/* edits: Uint8Array, 0 = untouched, 1 = add to body, 2 = erase to bg. */
export function applyMaskEdits(mask, w, h, edits) {
  const out = Uint8Array.from(mask);
  let added = 0, erased = 0;
  if (!edits || edits.length !== w * h) return { mask: out, added, erased };
  for (let i = 0; i < w * h; i += 1) {
    if (edits[i] === 1 && !out[i]) { out[i] = 255; added += 1; }
    else if (edits[i] === 2 && out[i]) { out[i] = 0; erased += 1; }
  }
  return { mask: out, added, erased };
}

export function countMaskEdits(edits) {
  let add = 0, erase = 0;
  if (edits) for (let i = 0; i < edits.length; i += 1) {
    if (edits[i] === 1) add += 1;
    else if (edits[i] === 2) erase += 1;
  }
  return { add, erase, total: add + erase };
}

/* Paint a brush stroke (interpolated between last and current point). */
export function paintMaskEdits(edits, w, h, x, y, radius, mode, last) {
  const [px, py] = last || [x, y];
  const steps = Math.max(1, Math.ceil(Math.hypot(x - px, y - py) / 3));
  for (let k = 1; k <= steps; k += 1) {
    const cx = px + ((x - px) * k) / steps;
    const cy = py + ((y - py) * k) / steps;
    const y0 = Math.max(0, Math.floor(cy - radius)), y1 = Math.min(h - 1, Math.ceil(cy + radius));
    const x0 = Math.max(0, Math.floor(cx - radius)), x1 = Math.min(w - 1, Math.ceil(cx + radius));
    for (let yy = y0; yy <= y1; yy += 1) {
      for (let xx = x0; xx <= x1; xx += 1) {
        if (Math.hypot(xx - cx, yy - cy) <= radius) edits[yy * w + xx] = mode;
      }
    }
  }
  return [x, y];
}

/* Vanilla mask-editor modal: photo with the background tinted red, brush
   add/erase with finger or mouse, brush size, clear, cancel, apply.
   onApply(editsOrNull) — the caller saves the edits and rebuilds. */
export function openMaskEditor({ canvas, mask, w, h, edits: editsIn, lang = "ar", onApply, onClose }) {
  const ar = lang === "ar";
  const edits = editsIn && editsIn.length === w * h ? Uint8Array.from(editsIn) : new Uint8Array(w * h);
  let mode = 2; // erase-background first, like engine-pro: the common fix
  let brush = 14;
  let last = null;
  const wrap = document.createElement("div");
  wrap.id = "maskEditor";
  wrap.style.cssText = "position:fixed;inset:0;z-index:10000;background:rgba(6,10,20,.94);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:14px;font:14px/1.5 system-ui,sans-serif;color:#e8ecf5;overflow:auto";
  const title = document.createElement("div");
  title.textContent = ar ? "✏️ عدّل القناع — المنطقة الحمراء = خلفية" : "✏️ Edit mask — red = background";
  title.style.cssText = "font-weight:700;font-size:16px;text-align:center";
  const cv = document.createElement("canvas");
  cv.id = "maskCanvas";
  cv.width = w; cv.height = h;
  const dispW = Math.min(window.innerWidth - 36, 620);
  const dispH = Math.min(window.innerHeight * 0.58, dispW * (h / w));
  cv.style.cssText = "touch-action:none;border-radius:12px;background:#000;cursor:crosshair;width:" +
    Math.round(dispH * (w / h)) + "px;height:" + Math.round(dispH) + "px;max-width:100%";
  const g = cv.getContext("2d");
  // red overlay for background pixels, updated only where the brush passes
  const overlay = document.createElement("canvas");
  overlay.width = w; overlay.height = h;
  const og = overlay.getContext("2d", { willReadFrequently: true });
  const paintOverlay = (x0, y0, x1, y1) => {
    const img = og.createImageData(x1 - x0 + 1, y1 - y0 + 1);
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const i = y * w + x;
        const on = edits[i] ? edits[i] === 1 : !!mask[i];
        const k = ((y - y0) * (x1 - x0 + 1) + (x - x0)) * 4;
        if (!on) { img.data[k] = 200; img.data[k + 1] = 30; img.data[k + 2] = 70; img.data[k + 3] = 165; }
      }
    }
    og.putImageData(img, x0, y0);
  };
  const draw = () => {
    g.drawImage(canvas, 0, 0, w, h);
    g.drawImage(overlay, 0, 0);
  };
  paintOverlay(0, 0, w - 1, h - 1);
  draw();
  const posOf = (ev) => {
    const r = cv.getBoundingClientRect();
    return [((ev.clientX - r.left) / r.width) * w, ((ev.clientY - r.top) / r.height) * h];
  };
  const paint = (ev) => {
    const [x, y] = posOf(ev);
    const from = last || [x, y];
    last = paintMaskEdits(edits, w, h, x, y, brush, mode, last);
    const x0 = clamp(Math.floor(Math.min(from[0], x) - brush - 2), 0, w - 1);
    const x1 = clamp(Math.ceil(Math.max(from[0], x) + brush + 2), 0, w - 1);
    const y0 = clamp(Math.floor(Math.min(from[1], y) - brush - 2), 0, h - 1);
    const y1 = clamp(Math.ceil(Math.max(from[1], y) + brush + 2), 0, h - 1);
    paintOverlay(x0, y0, x1, y1);
    draw();
    wrap.dataset.edits = String(countMaskEdits(edits).total);
  };
  cv.addEventListener("pointerdown", (ev) => {
    ev.preventDefault();
    try { cv.setPointerCapture(ev.pointerId); } catch (e) { /* mouse */ }
    last = null;
    paint(ev);
  });
  cv.addEventListener("pointermove", (ev) => { if (ev.buttons) paint(ev); });
  const stop = () => { last = null; };
  cv.addEventListener("pointerup", stop);
  cv.addEventListener("pointercancel", stop);
  const row = document.createElement("div");
  row.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;justify-content:center;align-items:center;max-width:680px";
  const mkBtn = (label, primary, id) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    if (id) b.id = id;
    b.style.cssText = "padding:11px 16px;border-radius:12px;border:1px solid " + (primary ? "#7c8cff" : "#39415c") +
      ";background:" + (primary ? "#3b46c9" : "#151a28") + ";color:#fff;font:600 14px system-ui,sans-serif;cursor:pointer;min-height:48px";
    return b;
  };
  const addBtn = mkBtn(ar ? "＋ أضف للجسم" : "＋ Add to body", false, "maskAdd");
  const eraseBtn = mkBtn(ar ? "－ امسح خلفية" : "－ Erase background", false, "maskErase");
  const syncMode = () => {
    addBtn.style.background = mode === 1 ? "#047857" : "#151a28";
    eraseBtn.style.background = mode === 2 ? "#be123c" : "#151a28";
    addBtn.setAttribute("aria-pressed", String(mode === 1));
    eraseBtn.setAttribute("aria-pressed", String(mode === 2));
  };
  addBtn.onclick = () => { mode = 1; syncMode(); };
  eraseBtn.onclick = () => { mode = 2; syncMode(); };
  syncMode();
  const brushLabel = document.createElement("label");
  brushLabel.style.cssText = "display:flex;align-items:center;gap:8px;font-size:13px";
  brushLabel.textContent = ar ? "الفرشاة" : "Brush";
  const brushInput = document.createElement("input");
  brushInput.type = "range";
  brushInput.id = "maskBrush";
  brushInput.min = "3"; brushInput.max = "45"; brushInput.value = String(brush);
  brushInput.style.cssText = "width:130px";
  brushInput.oninput = () => { brush = Number(brushInput.value) || 14; };
  brushLabel.appendChild(brushInput);
  const clearBtn = mkBtn(ar ? "مسح التعديلات" : "Clear edits", false, "maskClear");
  clearBtn.onclick = () => {
    edits.fill(0);
    paintOverlay(0, 0, w - 1, h - 1);
    draw();
    wrap.dataset.edits = "0";
  };
  const cancelBtn = mkBtn(ar ? "إلغاء" : "Cancel", false, "maskCancel");
  cancelBtn.onclick = () => { wrap.remove(); if (onClose) onClose(); };
  const applyBtn = mkBtn(ar ? "تطبيق وإعادة البناء" : "Apply & rebuild", true, "maskApply");
  applyBtn.onclick = () => {
    const has = countMaskEdits(edits).total > 0;
    wrap.remove();
    if (onApply) onApply(has ? edits : null);
  };
  row.append(addBtn, eraseBtn, brushLabel, clearBtn, cancelBtn, applyBtn);
  wrap.append(title, cv, row);
  wrap.dataset.edits = String(countMaskEdits(edits).total);
  document.body.appendChild(wrap);
  return wrap;
}

/* ================= try-it samples (drawn, no upload) ================= */
export const SAMPLES = [
  { key: "cup", label: "☕ كوباية", type: "cup" },
  { key: "vessel", label: "🏺 إناء", type: "vessel" },
  { key: "fruit", label: "🍎 فاكهة", type: "fruit" },
  { key: "book", label: "📕 كتاب", type: "book" },
];

function rr(g, x, y, w, h, r) {
  if (g.roundRect) { g.beginPath(); g.roundRect(x, y, w, h, r); return; }
  g.beginPath(); g.rect(x, y, w, h);
}
function cylinderShade(g, x0, x1, colors) {
  const gr = g.createLinearGradient(x0, 0, x1, 0);
  gr.addColorStop(0, colors[0]); gr.addColorStop(0.4, colors[1]); gr.addColorStop(1, colors[2]);
  return gr;
}
const DRAW_SAMPLE = {
  cup(g) {
    g.strokeStyle = "#a8322a"; g.lineWidth = 46;
    g.beginPath(); g.ellipse(560, 400, 110, 130, 0, -Math.PI / 2, Math.PI / 2); g.stroke();
    g.fillStyle = cylinderShade(g, 200, 560, ["#8e2a23", "#e4574a", "#80241e"]);
    rr(g, 200, 180, 360, 450, [6, 6, 40, 40]); g.fill();
    g.fillStyle = "rgba(255,245,230,0.92)"; g.fillRect(200, 340, 360, 110);
    g.fillStyle = "#8e2a23"; g.font = "bold 64px sans-serif"; g.textAlign = "center";
    g.fillText("قهوة ☕", 380, 418);
  },
  vessel(g) {
    g.fillStyle = cylinderShade(g, 200, 600, ["#0f4c5c", "#35a7b5", "#0b3946"]);
    g.beginPath(); g.moveTo(330, 100); g.lineTo(470, 100);
    g.bezierCurveTo(440, 190, 430, 220, 490, 280);
    g.bezierCurveTo(660, 420, 560, 640, 480, 700);
    g.lineTo(320, 700);
    g.bezierCurveTo(240, 640, 140, 420, 310, 280);
    g.bezierCurveTo(370, 220, 360, 190, 330, 100);
    g.fill();
    g.strokeStyle = "#f2c14e"; g.lineWidth = 14;
    for (const y of [420, 470]) {
      g.beginPath(); g.moveTo(220, y); g.quadraticCurveTo(400, y + 30, 580, y); g.stroke();
    }
  },
  fruit(g) {
    const gr = g.createRadialGradient(320, 330, 20, 400, 430, 280);
    gr.addColorStop(0, "#ffb26b"); gr.addColorStop(0.35, "#e8432e"); gr.addColorStop(1, "#7d1410");
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(400, 260);
    g.bezierCurveTo(520, 160, 690, 270, 650, 450);
    g.bezierCurveTo(620, 620, 500, 700, 400, 650);
    g.bezierCurveTo(300, 700, 180, 620, 150, 450);
    g.bezierCurveTo(110, 270, 280, 160, 400, 260);
    g.fill();
    g.strokeStyle = "#5b3a1a"; g.lineWidth = 20;
    g.beginPath(); g.moveTo(400, 265); g.quadraticCurveTo(395, 180, 440, 130); g.stroke();
    g.fillStyle = "#4f8a2b";
    g.beginPath(); g.ellipse(485, 180, 70, 30, -0.5, 0, Math.PI * 2); g.fill();
  },
  book(g) {
    g.fillStyle = "#1e3a5f"; rr(g, 215, 90, 370, 620, 10); g.fill();
    g.fillStyle = "#152a46"; g.fillRect(215, 90, 45, 620);
    g.strokeStyle = "#d9b25f"; g.lineWidth = 8; g.strokeRect(290, 130, 260, 540);
    g.fillStyle = "#d9b25f"; g.textAlign = "center"; g.font = "bold 70px serif";
    g.fillText("ألف ليلة", 420, 300);
    g.fillText("وليلة", 420, 390);
    g.beginPath(); g.arc(420, 520, 60, 0, Math.PI * 2); g.fill();
  },
};

export function drawSampleCanvas(key) {
  const c = document.createElement("canvas");
  c.width = 800; c.height = 800;
  const g = c.getContext("2d");
  g.fillStyle = "#ecebe7";
  g.fillRect(0, 0, 800, 800);
  (DRAW_SAMPLE[key] || DRAW_SAMPLE.cup)(g);
  return c;
}

export async function sampleFile(key) {
  const c = drawSampleCanvas(key);
  const blob = await new Promise((res) => c.toBlob(res, "image/png"));
  return new File([blob], "sample-" + key + ".png", { type: "image/png" });
}
