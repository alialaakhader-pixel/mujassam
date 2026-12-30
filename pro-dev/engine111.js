/* Lite3D Pro v111 — classical Image-to-3D engine. NO AI MODELS.
   No ONNX, no TensorFlow, no Depth Anything, no TripoSR: every number here
   comes from classical computer vision on the user's own pixels —
   flood-fill background cut (m360.js), silhouette distance transform,
   luminance/gradient depth approximation, edge-aware smoothing, lathe /
   extrusion / Poisson-like inflation strategies chosen by object type,
   texture projection, mesh cleanup and triangle-budget decimation.
   Pure functions, no DOM, unit-testable in Node. */

export const OBJECT_TYPES = [
  "auto", "person", "box", "cup", "bag", "chair",
  "phone", "book", "shoe", "vessel", "fruit", "generic",
];

/* Reconstruction strategy per type:
   lathe    — rotational bodies (cup, vessel, fruit): profile from the
              silhouette, revolved, photo wrapped around (m360.latheBody).
   extrude  — boxy/flat bodies (box, phone, book): flat-faced extrusion
              with front/back/side texture panels.
   figure   — person: measured elliptical-section loft (app.js).
   inflate  — complex/generic (bag, chair, shoe, generic, auto fallback):
              Poisson-like inflation of the silhouette by the classical
              depth field below, two-panel texture. */
export const STRATEGY = {
  auto: "auto", person: "figure", box: "extrude", cup: "lathe",
  bag: "inflate", chair: "inflate", phone: "extrude", book: "extrude",
  shoe: "inflate", vessel: "lathe", fruit: "lathe", generic: "inflate",
};

/* Thickness-to-width prior per type (one photo cannot measure depth). */
export const DEPTH_RATIO = {
  auto: null, person: null, box: 0.40, cup: 0.55, bag: 0.30, chair: 0.40,
  phone: 0.14, book: 0.16, shoe: 0.35, vessel: 0.62, fruit: 0.85, generic: 0.35,
};

/* Quality only controls the triangle budget (and texture size). */
export const QUALITY = {
  fast: { segments: 96, tex: 768, triBudget: 35000 },
  balanced: { segments: 160, tex: 1024, triBudget: 70000 },
  ultra: { segments: 200, tex: 1280, triBudget: 110000 },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* Pipeline stage ب — initial analysis: mean colour, contrast and the
   approximate light direction (brightest quadrant centroid vs centre).
   Used for reporting and to sign the luminance detail term. */
export function analyzePixels(rgba, mask, w, h) {
  let n = 0, sr = 0, sg = 0, sb = 0, sl = 0, sl2 = 0, bx = 0, by = 0, bw = 0;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      if (mask && !mask[i]) continue;
      const k = i * 4;
      const lum = (0.299 * rgba[k] + 0.587 * rgba[k + 1] + 0.114 * rgba[k + 2]) / 255;
      n += 1; sr += rgba[k]; sg += rgba[k + 1]; sb += rgba[k + 2];
      sl += lum; sl2 += lum * lum;
      const bright = Math.max(0, lum - 0.65);
      bx += x * bright; by += y * bright; bw += bright;
    }
  }
  if (!n) return { mean: [0, 0, 0], luminance: 0, contrast: 0, lightDir: [0, 0], coverage: 0 };
  const meanLum = sl / n;
  const variance = Math.max(0, sl2 / n - meanLum * meanLum);
  return {
    mean: [Math.round(sr / n), Math.round(sg / n), Math.round(sb / n)],
    luminance: +meanLum.toFixed(3),
    contrast: +Math.sqrt(variance).toFixed(3),
    lightDir: bw > 0
      ? [+((bx / bw) / w - 0.5).toFixed(2), +((by / bw) / h - 0.5).toFixed(2)]
      : [0, 0],
    coverage: +(n / (w * h)).toFixed(3),
  };
}

/* Pipeline stage ج — classical depth approximation.
   Base shape: chamfer distance transform of the silhouette (how deep
   inside the outline each pixel sits) shaped as a dome — this is the
   Poisson-like inflation prior. Detail: high-pass luminance (texture
   relief) plus gradient magnitude (edges carve grooves), both gated by
   the dome so the rim stays clean. Edge-aware: detail is suppressed
   where the silhouette distance is small. Output 0..255, 0 outside. */
export function classicalDepth(rgba, mask, w, h, opts = {}) {
  const detailAmp = opts.detail === undefined ? 0.16 : opts.detail;
  const n = w * h;
  const dist = new Float32Array(n);
  const INF = 1e9;
  for (let i = 0; i < n; i += 1) dist[i] = mask[i] ? INF : 0;
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const i = y * w + x; if (!dist[i]) continue;
    let v = dist[i];
    if (x > 0) v = Math.min(v, dist[i - 1] + 1);
    if (y > 0) v = Math.min(v, dist[i - w] + 1);
    if (x > 0 && y > 0) v = Math.min(v, dist[i - w - 1] + Math.SQRT2);
    if (x < w - 1 && y > 0) v = Math.min(v, dist[i - w + 1] + Math.SQRT2);
    dist[i] = v;
  }
  let maxD = 0;
  for (let y = h - 1; y >= 0; y -= 1) for (let x = w - 1; x >= 0; x -= 1) {
    const i = y * w + x; if (!dist[i]) continue;
    let v = dist[i];
    if (x < w - 1) v = Math.min(v, dist[i + 1] + 1);
    if (y < h - 1) v = Math.min(v, dist[i + w] + 1);
    if (x < w - 1 && y < h - 1) v = Math.min(v, dist[i + w + 1] + Math.SQRT2);
    if (x > 0 && y < h - 1) v = Math.min(v, dist[i + w - 1] + Math.SQRT2);
    dist[i] = v; if (v > maxD) maxD = v;
  }
  const lum = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const k = i * 4;
    lum[i] = (0.299 * rgba[k] + 0.587 * rgba[k + 1] + 0.114 * rgba[k + 2]) / 255;
  }
  // separable box blur for the luminance high-pass
  const R = Math.max(2, Math.round(Math.min(w, h) * 0.012));
  const blur = (src, horizontal) => {
    const out = new Float32Array(n);
    const len = horizontal ? w : h;
    const count = horizontal ? h : w;
    const stride = horizontal ? 1 : w;
    for (let a = 0; a < count; a += 1) {
      const base = horizontal ? a * w : a;
      let run = 0;
      for (let t = -R; t <= R; t += 1) run += src[base + clamp(t, 0, len - 1) * stride];
      for (let t = 0; t < len; t += 1) {
        out[base + t * stride] = run / (2 * R + 1);
        run += src[base + clamp(t + R + 1, 0, len - 1) * stride]
             - src[base + clamp(t - R, 0, len - 1) * stride];
      }
    }
    return out;
  };
  const blurred = blur(blur(lum, true), false);
  const out = new Uint8Array(n);
  const edge = Math.max(1, maxD);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const i = y * w + x;
    if (!mask[i]) continue;
    const t = Math.min(1, dist[i] / edge);
    const dome = Math.sin(Math.min(1, t * 1.15) * Math.PI / 2);
    const hp = clamp((lum[i] - blurred[i]) * 2.2, -1, 1);
    // Sobel-ish gradient magnitude: strong photo edges carve shallow grooves
    const gx = (x > 0 && x < w - 1) ? lum[i + 1] - lum[i - 1] : 0;
    const gy = (y > 0 && y < h - 1) ? lum[i + w] - lum[i - w] : 0;
    const grad = clamp(Math.hypot(gx, gy) * 1.6, 0, 1);
    const v = clamp(dome * 0.92 + (hp * detailAmp - grad * detailAmp * 0.55) * dome, 0, 1);
    out[i] = Math.round(v * 255);
  }
  return out;
}

/* Pipeline stage و — cleanup: drop degenerate triangles (repeated or
   collinear indices) and unreferenced vertices, rebuild smooth normals.
   Returns a new mesh; the input is untouched. */
export function cleanMesh(mesh) {
  const P = mesh.positions, I = mesh.indices;
  const kept = [];
  const used = new Uint8Array(P.length / 3);
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], c = I[t + 2];
    if (a === b || b === c || a === c) continue;
    const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2];
    const e1x = P[b * 3] - ax, e1y = P[b * 3 + 1] - ay, e1z = P[b * 3 + 2] - az;
    const e2x = P[c * 3] - ax, e2y = P[c * 3 + 1] - ay, e2z = P[c * 3 + 2] - az;
    const cx = e1y * e2z - e1z * e2y, cy = e1z * e2x - e1x * e2z, cz = e1x * e2y - e1y * e2x;
    if (cx * cx + cy * cy + cz * cz < 1e-14) continue;
    kept.push(a, b, c);
    used[a] = used[b] = used[c] = 1;
  }
  const remap = new Int32Array(P.length / 3).fill(-1);
  const pos = [], uv = [];
  for (let v = 0; v < used.length; v += 1) {
    if (!used[v]) continue;
    remap[v] = pos.length / 3;
    pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
    if (mesh.uvs) uv.push(mesh.uvs[v * 2], mesh.uvs[v * 2 + 1]);
  }
  const idx = new (pos.length / 3 > 65535 ? Uint32Array : Uint32Array)(kept.length);
  for (let t = 0; t < kept.length; t += 1) idx[t] = remap[kept[t]];
  const positions = new Float32Array(pos);
  return {
    ...mesh,
    positions,
    uvs: mesh.uvs ? new Float32Array(uv) : mesh.uvs,
    indices: idx,
    normals: computeNormals(positions, idx),
    removedTris: I.length / 3 - kept.length / 3,
  };
}

export function computeNormals(P, I) {
  const N = new Float32Array(P.length);
  for (let t = 0; t < I.length; t += 3) {
    const ia = I[t] * 3, ib = I[t + 1] * 3, ic = I[t + 2] * 3;
    const e1x = P[ib] - P[ia], e1y = P[ib + 1] - P[ia + 1], e1z = P[ib + 2] - P[ia + 2];
    const e2x = P[ic] - P[ia], e2y = P[ic + 1] - P[ia + 1], e2z = P[ic + 2] - P[ia + 2];
    const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
    N[ia] += nx; N[ia + 1] += ny; N[ia + 2] += nz;
    N[ib] += nx; N[ib + 1] += ny; N[ib + 2] += nz;
    N[ic] += nx; N[ic + 1] += ny; N[ic + 2] += nz;
  }
  for (let i = 0; i < N.length; i += 3) {
    const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1;
    N[i] /= l; N[i + 1] /= l; N[i + 2] /= l;
  }
  return N;
}

/* Depth-strength slider: scale thickness (z) around the mesh centre and
   rebuild normals. factor is relative to the current state. */
export function scaleDepth(mesh, factor) {
  const P = mesh.positions;
  let z0 = Infinity, z1 = -Infinity;
  for (let i = 2; i < P.length; i += 3) { if (P[i] < z0) z0 = P[i]; if (P[i] > z1) z1 = P[i]; }
  const cz = (z0 + z1) / 2;
  for (let i = 2; i < P.length; i += 3) P[i] = cz + (P[i] - cz) * factor;
  mesh.normals = computeNormals(P, mesh.indices);
  return mesh;
}

/* Multi-view, simple (no feature matching): pick the sharpest/largest
   photo as the base texture; the rest only add coverage in the existing
   photogrammetry path. Sharpness = luminance variance inside the mask. */
export function pickBaseView(views) {
  let best = 0, bestScore = -1;
  views.forEach((v, i) => {
    const a = analyzePixels(v.rgba, v.mask, v.w, v.h);
    const score = a.contrast * 2 + a.coverage;
    if (score > bestScore) { bestScore = score; best = i; }
  });
  return best;
}
