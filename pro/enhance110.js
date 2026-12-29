/* Lite3D Pro v110 enhancements — real open-source libraries, lazy-loaded.
   No AI: classical photogrammetry only.
   - jsfeat 0.0.8 (MIT, lib/LICENSE-jsfeat.txt): FAST corners + ORB
     descriptors matched between photos to verify the shooting order and
     catch duplicate / wrong-angle photos with actual feature evidence,
     on top of the silhouette+histogram check in m360.js.
   - meshoptimizer 0.24 (MIT, lib/LICENSE-meshoptimizer.md):
     simplifyWithAttributes for heavy meshes — edge-collapse simplification
     that preserves shape and UVs far better than vertex clustering.
   Both libraries load only when a multi-photo build actually needs them,
   so first paint on a tablet stays light. Every entry point fails soft:
   if a library cannot load, the v109 behaviour runs unchanged. */

/* ---------- lazy loaders (browser only) ---------- */
let jsfeatPromise = null;
export function loadJsfeat(build) {
  if (typeof window !== "undefined" && window.jsfeat) return Promise.resolve(window.jsfeat);
  if (!jsfeatPromise) {
    jsfeatPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "./lib/jsfeat-min.js?v=" + (build || "110");
      s.onload = () => (window.jsfeat ? resolve(window.jsfeat) : reject(new Error("jsfeat missing")));
      s.onerror = () => reject(new Error("jsfeat load failed"));
      document.head.appendChild(s);
    }).catch((e) => { jsfeatPromise = null; throw e; });
  }
  return jsfeatPromise;
}

let meshoptPromise = null;
export function loadMeshopt(build) {
  if (!meshoptPromise) {
    meshoptPromise = import("./lib/meshopt_simplifier.module.js?v=" + (build || "110"))
      .then(async (mod) => { await mod.MeshoptSimplifier.ready; return mod.MeshoptSimplifier; })
      .catch((e) => { meshoptPromise = null; throw e; });
  }
  return meshoptPromise;
}

/* ---------- jsfeat feature matching: photo order / duplicates ----------
   Neighbouring angles of the same object share visible surface, so their
   ORB descriptors match. A photo shot out of order shares little with its
   neighbours; a duplicate matches its twin almost everywhere. The check
   abstains (no warnings) when the object is too plain to carry features —
   a white mug must not be accused of a wrong order. It never blocks. */
const POPCNT = (() => {
  const t = new Uint8Array(256);
  for (let i = 1; i < 256; i += 1) t[i] = t[i >> 1] + (i & 1);
  return t;
})();

function orbDescriptors(view, jsfeat) {
  const { w, h } = view;
  const img = new jsfeat.matrix_t(w, h, jsfeat.U8_t | jsfeat.C1_t);
  const color = view.color;
  const m = view.m;
  for (let i = 0; i < w * h; i += 1) {
    // outside the silhouette: flat zero, so background corners never match
    img.data[i] = m && !m[i] ? 0
      : (color[i * 4] * 0.299 + color[i * 4 + 1] * 0.587 + color[i * 4 + 2] * 0.114) | 0;
  }
  const blurred = new jsfeat.matrix_t(w, h, jsfeat.U8_t | jsfeat.C1_t);
  jsfeat.imgproc.gaussian_blur(img, blurred, 2, 0);
  const corners = [];
  for (let i = 0; i < w * h; i += 1) corners.push(new jsfeat.keypoint_t(0, 0, 0, 0, -1));
  jsfeat.fast_corners.set_threshold(12);
  const num = jsfeat.fast_corners.detect(blurred, corners, 3);
  // interior only: silhouette-edge corners match any object's outline and
  // would make a plain white mug look richly featured
  const inside = (c) => {
    if (!m) return true;
    const o = [[6, 0], [-6, 0], [0, 6], [0, -6], [4, 4], [-4, 4], [4, -4], [-4, -4]];
    for (const [dx, dy] of o) if (!m[(c.y + dy) * w + (c.x + dx)]) return false;
    return true;
  };
  let good = corners.slice(0, num).filter((c) => c.x > 16 && c.x < w - 16 && c.y > 16 && c.y < h - 16 && inside(c));
  // non-max suppression: clustered corners on one edge produce near-identical
  // descriptors that match anything; keep the strongest, spaced apart
  good.sort((a, b) => (b.score || 0) - (a.score || 0));
  const kept = [];
  for (const c of good) {
    if (kept.length >= 110) break;
    let ok = true;
    for (const k of kept) {
      const dx = k.x - c.x; const dy = k.y - c.y;
      if (dx * dx + dy * dy < 64) { ok = false; break; }
    }
    if (ok) kept.push(c);
  }
  good = kept;
  if (!good.length) return { kp: good, desc: null };
  const desc = new jsfeat.matrix_t(32, good.length, jsfeat.U8_t | jsfeat.C1_t);
  jsfeat.orb.describe(blurred, good, good.length, desc);
  return { kp: good, desc: desc.data };
}

function countMatches(A, B) {
  if (!A.desc || !B.desc || !A.kp.length || !B.kp.length) return 0;
  let good = 0;
  const used = new Set();
  for (let i = 0; i < A.kp.length; i += 1) {
    let best = 1e9; let second = 1e9; let bj = -1;
    for (let j = 0; j < B.kp.length; j += 1) {
      let d = 0;
      const ao = i * 32; const bo = j * 32;
      for (let k = 0; k < 32; k += 1) {
        d += POPCNT[A.desc[ao + k] ^ B.desc[bo + k]];
        if (d >= second) break; // cannot beat the runner-up any more
      }
      if (d < best) { second = best; best = d; bj = j; }
      else if (d < second) second = d;
    }
    // absolute cap + Lowe ratio: a real shared feature is close and
    // unambiguous. Turntable geometry: the same surface point stays at
    // nearly the same height between angles, so a match far off in y is
    // a coincidence, not shared surface.
    if (best <= 48 && best < second * 0.85 && !used.has(bj)
      && Math.abs(A.kp[i].y - B.kp[bj].y) <= 14) { good += 1; used.add(bj); }
  }
  return good;
}

/* views: [{ m, w, h, color }] in upload order (same shape checkPhotoOrder
   takes). Returns { warnings, adjacentMatches, keypoints, abstained }. */
export function featureOrderCheck(views, jsfeat) {
  const out = { warnings: [], adjacentMatches: [], keypoints: [], abstained: true };
  if (!views || views.length < 3 || !jsfeat) return out;
  const descs = views.map((v) => orbDescriptors(v, jsfeat));
  out.keypoints = descs.map((d) => d.kp.length);
  const n = views.length;
  const adj = [];
  for (let i = 0; i < n; i += 1) adj.push(countMatches(descs[i], descs[(i + 1) % n]));
  out.adjacentMatches = adj;
  const sorted = adj.slice().sort((a, b) => a - b);
  const med = sorted[sorted.length >> 1] || 0;
  const medKp = out.keypoints.slice().sort((a, b) => a - b)[n >> 1] || 0;
  // plain object / weak texture: feature evidence is meaningless, say nothing
  if (medKp < 12 || med < 5) return out;
  out.abstained = false;
  for (let i = 0; i < n; i += 1) {
    if (adj[i] < Math.max(2, med * 0.4)) {
      out.warnings.push({ type: "order", i, j: (i + 1) % n, matches: adj[i], med, via: "jsfeat" });
    }
  }
  // duplicate: a non-neighbour pair matching far better than neighbours do
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 2; j < n; j += 1) {
      if (i === 0 && j === n - 1) continue; // wrap neighbours
      const mcount = countMatches(descs[i], descs[j]);
      if (mcount > Math.max(25, med * 3)) {
        out.warnings.push({ type: "duplicate", i, j, matches: mcount, med, via: "jsfeat" });
      }
    }
  }
  return out;
}

/* ---------- meshoptimizer simplification ----------
   Welds by position+UV (per-face-UV seams stay distinct), locks vertices
   whose position is shared by more than one atlas cell so a collapse can
   never drag texture across photos, then simplifyWithAttributes with a
   strong UV weight. Normals are dropped; the caller recomputes them.
   Returns null when it cannot help, so the caller keeps its fallback. */
export function simplifyWithMeshopt(mesh, opts, MeshoptSimplifier) {
  const target = (opts && opts.targetTris) || 55000;
  const tris = mesh.indices.length / 3;
  if (!MeshoptSimplifier || tris <= target || !mesh.uvs) return null;
  const P = mesh.positions; const U = mesh.uvs; const I = mesh.indices;
  const cols = (opts && opts.atlasCols) || 4;
  const rows = (opts && opts.atlasRows) || Math.max(1, Math.round(cols / 2));
  const cellOf = (u, v) => Math.min(cols - 1, Math.max(0, Math.floor(u * cols))) * 64
    + Math.min(rows - 1, Math.max(0, Math.floor((1 - v) * rows)));

  const map = new Map();
  const pos = []; const uv = [];
  const remap = new Int32Array(P.length / 3);
  for (let i = 0; i < P.length / 3; i += 1) {
    const k = Math.round(P[i * 3] * 1e5) + "," + Math.round(P[i * 3 + 1] * 1e5) + ","
      + Math.round(P[i * 3 + 2] * 1e5) + "," + Math.round(U[i * 2] * 1e5) + "," + Math.round(U[i * 2 + 1] * 1e5);
    let id = map.get(k);
    if (id === undefined) {
      id = pos.length / 3;
      map.set(k, id);
      pos.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
      uv.push(U[i * 2], U[i * 2 + 1]);
    }
    remap[i] = id;
  }
  const wpos = new Float32Array(pos);
  const wuv = new Float32Array(uv);
  const widx = new Uint32Array(I.length);
  for (let t = 0; t < I.length; t += 1) widx[t] = remap[I[t]];

  const posCells = new Map();
  for (let i = 0; i < wpos.length / 3; i += 1) {
    const k = Math.round(wpos[i * 3] * 1e5) + "," + Math.round(wpos[i * 3 + 1] * 1e5) + "," + Math.round(wpos[i * 3 + 2] * 1e5);
    let s = posCells.get(k);
    if (!s) { s = new Set(); posCells.set(k, s); }
    s.add(cellOf(wuv[i * 2], wuv[i * 2 + 1]));
  }
  const lock = new Uint8Array(wpos.length / 3);
  let locked = 0;
  for (let i = 0; i < wpos.length / 3; i += 1) {
    const k = Math.round(wpos[i * 3] * 1e5) + "," + Math.round(wpos[i * 3 + 1] * 1e5) + "," + Math.round(wpos[i * 3 + 2] * 1e5);
    if (posCells.get(k).size > 1) { lock[i] = 1; locked += 1; }
  }

  const targetIdx = Math.floor(target / 1) * 3;
  const [outIdx, err] = MeshoptSimplifier.simplifyWithAttributes(
    widx, wpos, 3, wuv, 2, [8, 8], lock, targetIdx,
    (opts && opts.targetError) || 0.02, [],
  );
  if (!outIdx || outIdx.length >= I.length) return null;

  // compact to referenced vertices only
  const usedMap = new Map();
  const fpos = []; const fuv = [];
  const fidx = new Uint32Array(outIdx.length);
  for (let t = 0; t < outIdx.length; t += 1) {
    const src = outIdx[t];
    let id = usedMap.get(src);
    if (id === undefined) {
      id = fpos.length / 3;
      usedMap.set(src, id);
      fpos.push(wpos[src * 3], wpos[src * 3 + 1], wpos[src * 3 + 2]);
      fuv.push(wuv[src * 2], wuv[src * 2 + 1]);
    }
    fidx[t] = id;
  }
  return {
    positions: new Float32Array(fpos),
    uvs: new Float32Array(fuv),
    indices: fidx,
    simplifiedFrom: tris,
    simplifyError: err,
    lockedSeamVerts: locked,
    via: "meshoptimizer",
  };
}
