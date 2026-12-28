// m360 - multi-photo 360 calibration + visual hull (pure JS, no deps)
//
// The four photos of the same object are taken by hand: different distances and
// unknown yaw. This module normalises every silhouette to a common height, then
// searches the yaw of each view so that the carved hull reprojects onto every
// silhouette as closely as possible (mean IoU). The result feeds fuseViews.

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// src: {m: Uint8Array(w*h) 0/1, w, h} -> {m, w: S, h: S} with the object height = S
export function normalizeMask(src, S, axis = 'height') {
  let minx = src.w, maxx = -1, miny = src.h, maxy = -1;
  for (let y = 0; y < src.h; y += 1) {
    for (let x = 0; x < src.w; x += 1) {
      if (!src.m[y * src.w + x]) continue;
      if (x < minx) minx = x;
      if (x > maxx) maxx = x;
      if (y < miny) miny = y;
      if (y > maxy) maxy = y;
    }
  }
  if (maxx < minx) return { m: new Uint8Array(S * S), w: S, h: S, scale: 1 };
  const bw = maxx - minx + 1;
  const bh = maxy - miny + 1;
  const scale = axis === 'width' ? S / bw : S / bh;
  const dw = clamp(Math.round(bw * scale), 1, S);
  const out = new Uint8Array(S * S);
  const x0 = Math.floor((S - dw) / 2);
  for (let y = 0; y < S; y += 1) {
    const sy = miny + Math.min(bh - 1, Math.floor(y / scale));
    for (let x = 0; x < dw; x += 1) {
      const sx = minx + Math.min(bw - 1, Math.floor(x / scale));
      out[y * S + x0 + x] = src.m[sy * src.w + sx];
    }
  }
  return { m: out, w: S, h: S, scale };
}

export function carveHull(views, R, extent, top) {
  const step = extent / R;
  const origin = -extent / 2 + step / 2;
  const solid = new Uint8Array(R * R * R);
  for (let z = 0; z < R; z += 1) {
    const pz = origin + z * step;
    for (let y = 0; y < R; y += 1) {
      const py = origin + y * step;
      for (let x = 0; x < R; x += 1) {
        const px = origin + x * step;
        let inside = true;
        for (let k = 0; k < views.length && inside; k += 1) {
          const v = views[k];
          const depthAxis = px * v.sin + pz * v.cos;
          const rightAxis = px * v.cos - pz * v.sin;
          const u = rightAxis / extent + 0.5;
          const t = py / extent + 0.5;
          if (u < 0 || u > 1 || t < 0 || t > 1) { inside = false; break; }
          const sx = Math.round(u * (v.w - 1));
          const sy = Math.round((1 - t) * (v.h - 1));
          if (!v.m[sy * v.w + sx]) inside = false;
        }
        if (inside && top) {
          const u = px / extent + 0.5;
          const w2 = pz / extent + 0.5;
          if (u < 0 || u > 1 || w2 < 0 || w2 > 1) inside = false;
          else if (!top.m[Math.round(w2 * (top.h - 1)) * top.w + Math.round(u * (top.w - 1))]) inside = false;
        }
        solid[(z * R + y) * R + x] = inside ? 1 : 0;
      }
    }
  }
  return { solid, R, step, origin };
}

function lowResMask(view, R) {
  const out = new Uint8Array(R * R);
  for (let y = 0; y < R; y += 1) {
    const sy = Math.min(view.h - 1, Math.round((y + 0.5) / R * view.h));
    for (let x = 0; x < R; x += 1) {
      const sx = Math.min(view.w - 1, Math.round((x + 0.5) / R * view.w));
      out[y * R + x] = view.m[sy * view.w + sx];
    }
  }
  return out;
}

function iou(solid, R, extent, view) {
  const step = extent / R;
  const origin = -extent / 2 + step / 2;
  const W = view.w, H = view.h;
  const proj = new Uint8Array(W * H);
  let inter = 0, union = 0;
  for (let z = 0; z < R; z += 1) {
    const pz = origin + z * step;
    for (let y = 0; y < R; y += 1) {
      const py = origin + y * step;
      for (let x = 0; x < R; x += 1) {
        if (!solid[(z * R + y) * R + x]) continue;
        const px = origin + x * step;
        const rightAxis = px * view.cos - pz * view.sin;
        const u = rightAxis / extent + 0.5;
        const t = py / extent + 0.5;
        if (u < 0 || u > 1 || t < 0 || t > 1) continue;
        proj[Math.round((1 - t) * (H - 1)) * W + Math.round(u * (W - 1))] = 1;
      }
    }
  }
  const ref = lowResMask(view, R);
  for (let y = 0; y < R; y += 1) {
    for (let x = 0; x < R; x += 1) {
      const a = proj[Math.round((y + 0.5) / R * (H - 1)) * W + Math.round((x + 0.5) / R * (W - 1))];
      const b = ref[y * R + x];
      if (a && b) inter += 1;
      if (a || b) union += 1;
    }
  }
  return union ? inter / union : 0;
}

// masks: normalised side views [{m,w,h}] in the order the user picked them.
// top: optional normalised footprint (photo from above) used as a plan
// constraint; pass null/undefined when every photo is a side view - the hull
// is then carved from the side silhouettes alone and angles are searched the
// same way. opts.initial may seed the starting angles (radians).
// returns { angles, score } - angles in radians, view 0 pinned at 0.
export function calibrateAngles(masks, top, opts = {}) {
  if (!top || !top.m) top = null;
  if (!masks || !masks.length) return { angles: [], score: 0 };
  const R = opts.R || 40;
  const extent = opts.extent || 1;
  const coarse = opts.coarse || 24;
  const refine = opts.refine || 8;
  const build = (angs) => masks.map((m, i) => ({ m: m.m, w: m.w, h: m.h, angle: angs[i], sin: Math.sin(angs[i]), cos: Math.cos(angs[i]) }));
  const score = (angs) => {
    const views = build(angs);
    const { solid } = carveHull(views, R, extent, top);
    let s = 0;
    for (let i = 0; i < views.length; i += 1) s += iou(solid, R, extent, views[i]);
    return s / views.length;
  };
  // coordinate descent over the relative yaw of every view except the first
  let best = masks.map((_, i) => (i === 0 ? 0 : (i / masks.length) * Math.PI * 2));
  if (Array.isArray(opts.initial) && opts.initial.length === masks.length) {
    best = opts.initial.map((a, i) => (i === 0 ? 0 : a - opts.initial[0]));
  }
  let bestScore = score(best);
  for (let pass = 0; pass < 2; pass += 1) {
    const steps = pass === 0 ? coarse : refine;
    const span = pass === 0 ? 24 : 8;
    for (let i = 1; i < masks.length; i += 1) {
      for (let d = -span; d <= span; d += steps) {
        const cand = best.slice();
        cand[i] = best[i] + (d * Math.PI) / 180;
        const s = score(cand);
        if (s > bestScore) { bestScore = s; best = cand; }
      }
    }
  }
  return { angles: best, score: bestScore };
}

// Shared registration for a set of side views. The scale comes from each
// silhouette's bbox HEIGHT (the one dimension every yaw view of the same
// object shares, so it also cancels photo distance), not from the mean width:
// width varies with yaw, and a width-based scale silently cropped the top off
// any view taller than the grid. Every view is placed with its bbox top at
// `pad` and its bbox bottom at S-1-pad, so tops and bottoms align across
// views even when the photos crop the subject at different lengths. If a view
// is so wide it would spill off the sides at that scale, the scale is capped
// to fit the width and the view is centred vertically instead (symmetric
// padding, still no silent crop).
//
// Returned fields keep the old contract app.js textures with:
//   { m, w: S, h: S, scale, cx, maxy }
// where scale is now PER VIEW, cx is the source x that lands on the grid
// centre column, and maxy is the legacy bottom ANCHOR: the source y that the
// old formulas map to the last grid row, i.e. bboxBottom + pad/scale. With
// that, py = maxy - (S-1-ny)/scale and the atlas transform using
// (cx, maxy, scale) land the photo exactly on the normalised mask, padding
// included. Literal bbox rows are in srcTop/srcBottom; grid rows of the bbox
// are top/bottom; bh/bw/pad describe the registration.
function sharedRegistration(masks, S, opts = {}) {
  const pad = opts.pad === undefined ? Math.max(2, Math.round(S * 0.04)) : opts.pad;
  return masks.map((src) => {
    let minx = src.w, maxx = -1, miny = src.h, maxy = -1, maxW = 0;
    const rows = [];
    for (let y = 0; y < src.h; y += 1) {
      let lo = 1e9, hi = -1e9;
      for (let x = 0; x < src.w; x += 1) {
        if (!src.m[y * src.w + x]) continue;
        if (x < lo) lo = x;
        if (x > hi) hi = x;
      }
      const w = hi >= lo ? hi - lo + 1 : 0;
      rows.push(w ? [lo, hi, (lo + hi) / 2, w] : null);
      if (w) {
        if (y < miny) miny = y;
        if (y > maxy) maxy = y;
        if (lo < minx) minx = lo;
        if (hi > maxx) maxx = hi;
        if (w > maxW) maxW = w;
      }
    }
    if (maxy < 0) {
      return {
        empty: true, scale: 1, cx: src.w / 2, maxy: S - 1, miny: -1,
        srcTop: -1, srcBottom: -1, top: pad, bottom: S - 1 - pad, pad, bh: 0, bw: 0, y0: pad,
      };
    }
    const bh = maxy - miny + 1;
    const bw = maxx - minx + 1;
    const mid = rows.slice(Math.floor(rows.length * 0.35), Math.floor(rows.length * 0.7)).filter(Boolean);
    const cx = mid.length ? mid.reduce((a, r) => a + r[2], 0) / mid.length : (minx + maxx) / 2;
    const span = Math.max(1, S - 1 - 2 * pad);
    const scaleH = span / Math.max(1, bh - 1);
    // widest reach from the centre column, so neither side is cropped
    const reach = Math.max(cx - minx, maxx - cx, 1);
    const scaleW = (S / 2 - pad) / reach;
    const scale = Math.min(scaleH, scaleW);
    // grid row of the bbox top; = pad at the height scale, more if width-capped
    const y0 = ((S - 1) - (bh - 1) * scale) / 2;
    return {
      empty: false,
      scale,
      cx,
      // legacy anchor (see above): source y mapping to grid row S-1
      maxy: miny + (S - 1 - y0) / scale,
      miny,
      srcTop: miny,
      srcBottom: maxy,
      top: y0,
      bottom: y0 + (bh - 1) * scale,
      pad,
      bh,
      bw,
      maxW,
      y0,
    };
  });
}

export function normalizeShared(masks, S, opts = {}) {
  const regs = sharedRegistration(masks, S, opts);
  return masks.map((src, i) => {
    const st = regs[i];
    const m = new Uint8Array(S * S);
    if (!st.empty) {
      for (let y = 0; y < S; y += 1) {
        const sy = Math.round(st.miny + (y - st.y0) / st.scale);
        if (sy < 0 || sy >= src.h) continue;
        for (let x = 0; x < S; x += 1) {
          const sx = Math.round(st.cx + (x - S / 2) / st.scale);
          if (sx < 0 || sx >= src.w) continue;
          m[y * S + x] = src.m[sy * src.w + sx];
        }
      }
    }
    return {
      m, w: S, h: S,
      scale: st.scale, cx: st.cx, maxy: st.maxy,
      miny: st.miny, srcTop: st.srcTop, srcBottom: st.srcBottom,
      top: st.top, bottom: st.bottom, pad: st.pad, bh: st.bh, bw: st.bw,
    };
  });
}

// Split a silhouette into the body and the handle: the body is the central band
// whose width is the typical row width, the handle is whatever sticks out of it.
export function splitHandle(mask) {
  const { m, w, h } = mask;
  const rows = [];
  for (let y = 0; y < h; y += 1) {
    let lo = 1e9, hi = -1e9;
    for (let x = 0; x < w; x += 1) {
      if (!m[y * w + x]) continue;
      if (x < lo) lo = x;
      if (x > hi) hi = x;
    }
    rows.push(hi >= lo ? { y, lo, hi, w: hi - lo + 1 } : null);
  }
  const widths = rows.filter(Boolean).map((r) => r.w).sort((a, b) => a - b);
  const med = widths.length ? widths[Math.floor(widths.length * 0.55)] : w * 0.5;
  const centers = rows.filter(Boolean).map((r) => (r.lo + r.hi) / 2).sort((a, b) => a - b);
  const cx = centers.length ? centers[Math.floor(centers.length / 2)] : w / 2;
  const half = med / 2;
  const body = new Uint8Array(w * h);
  const handle = new Uint8Array(w * h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (!m[y * w + x]) continue;
      if (Math.abs(x - cx) <= half * 1.02) body[y * w + x] = 1;
      else handle[y * w + x] = 1;
    }
  }
  return { body, handle, cx, half };
}

// Body from the intersection of every silhouette (solid, no wings), handle from a
// 2-of-3 vote of the handle regions (union-like, so a thin feature survives), then
// one merged grid that fuseViews turns into a single mesh.
export function carveMug(views, R, extent, top, opts = {}) {
  const step = extent / R;
  const origin = -extent / 2 + step / 2;
  const parts = views.map((v) => {
    const sin = v.sin === undefined ? Math.sin(v.angle || 0) : v.sin;
    const cos = v.cos === undefined ? Math.cos(v.angle || 0) : v.cos;
    const mask = v.mask || v.m;
    const sp = splitHandle({ m: mask, w: v.w, h: v.h }) || {};
    // some masks have no separable handle; the whole mask is then the body
    return { ...v, sin, cos, body: sp.body || mask, handle: sp.handle || null };
  });
  const solid = new Uint8Array(R * R * R);
  const idx = (x, y, z) => (z * R + y) * R + x;
  const sample = (grid, v, px, py, pz) => {
    const rightAxis = px * v.cos - pz * v.sin;
    const u = rightAxis / extent + 0.5;
    const t = py / extent + 0.5;
    if (u < 0 || u > 1 || t < 0 || t > 1) return 0;
    const sx = Math.round(u * (v.w - 1));
    const sy = Math.round((1 - t) * (v.h - 1));
    return grid[sy * v.w + sx];
  };
  for (let z = 0; z < R; z += 1) {
    const pz = origin + z * step;
    for (let y = 0; y < R; y += 1) {
      const py = origin + y * step;
      for (let x = 0; x < R; x += 1) {
        const px = origin + x * step;
        let inBody = true;
        for (const v of parts) {
          if (!sample(v.body, v, px, py, pz)) { inBody = false; break; }
        }
        if (inBody && top) {
          const tu = px / extent + 0.5;
          const tw = pz / extent + 0.5;
          if (tu < 0 || tu > 1 || tw < 0 || tw > 1) inBody = false;
          else if (!top.m[Math.round(tw * (top.h - 1)) * top.w + Math.round(tu * (top.w - 1))]) inBody = false;
        }
        if (inBody) { solid[idx(x, y, z)] = 1; continue; }
        let votes = 0;
        for (const v of parts) if (sample(v.handle, v, px, py, pz)) votes += 1;
        if (votes >= (opts.votes || 2)) solid[idx(x, y, z)] = 2;
      }
    }
  }
  const reach = opts.reach || 4;
  const keep = new Uint8Array(solid.length);
  let frontier = new Uint8Array(solid.length);
  for (let i = 0; i < solid.length; i += 1) if (solid[i] === 1) frontier[i] = 1;
  for (let r = 0; r < reach; r += 1) {
    const next = new Uint8Array(solid.length);
    for (let z = 0; z < R; z += 1) {
      for (let y = 0; y < R; y += 1) {
        for (let x = 0; x < R; x += 1) {
          const i = idx(x, y, z);
          if (frontier[i]) { next[i] = 1; continue; }
          if ((x > 0 && frontier[i - 1]) || (x < R - 1 && frontier[i + 1]) ||
              (y > 0 && frontier[i - R]) || (y < R - 1 && frontier[i + R]) ||
              (z > 0 && frontier[i - R * R]) || (z < R - 1 && frontier[i + R * R])) next[i] = 1;
        }
      }
    }
    frontier = next;
  }
  for (let i = 0; i < solid.length; i += 1) keep[i] = solid[i] === 1 || (solid[i] === 2 && frontier[i]) ? 1 : 0;
  return keep;
}

// The handle is a thin loop: at voxel resolution the mask union turns it into a
// blob, so build it as real geometry instead. Its direction comes from the top-down
// footprint's bump, its height span and reach from the side views' handle masks.
export function handleParams(views, top, extent = 1) {
  const sp = views.map((v) => splitHandle({ m: v.mask || v.m, w: v.w, h: v.h }));
  let minY = 1e9, maxY = -1e9, reach = 0;
  views.forEach((v, i) => {
    const h = sp[i].handle;
    for (let y = 0; y < v.h; y += 1) {
      for (let x = 0; x < v.w; x += 1) {
        if (!h[y * v.w + x]) continue;
        const wy = (1 - y / (v.h - 1) - 0.5) * extent;
        if (wy < minY) minY = wy;
        if (wy > maxY) maxY = wy;
        const dx = (x / (v.w - 1) - 0.5) * extent;
        const d = Math.abs(dx) - (sp[i].half / v.w) * extent;
        if (d > reach) reach = d;
      }
    }
  });
  let theta = 0;
  if (top) {
    let sx = 0, sy = 0, n = 0;
    for (let y = 0; y < top.h; y += 1) {
      for (let x = 0; x < top.w; x += 1) {
        if (top.m[y * top.w + x]) { sx += x; sy += y; n += 1; }
      }
    }
    const cx = n ? sx / n : top.w / 2;
    const cy = n ? sy / n : top.h / 2;
    let best = -1, bx = cx, by = cy;
    for (let y = 0; y < top.h; y += 1) {
      for (let x = 0; x < top.w; x += 1) {
        if (!top.m[y * top.w + x]) continue;
        const d = (x - cx) ** 2 + (y - cy) ** 2;
        if (d > best) { best = d; bx = x; by = y; }
      }
    }
    theta = Math.atan2(by - cy, bx - cx);
  }
  const bodyHalf = sp.reduce((a, s) => a + s.half / s.w, 0) / sp.length * extent;
  return {
    theta,
    bodyRadius: bodyHalf,
    reach: Math.max(0.03, reach),
    spanY: Math.max(0.08, maxY - minY),
    centerY: (minY + maxY) / 2,
  };
}

export function torusGeometry(p, seg = 22, tubeSeg = 10) {
  const a = Math.max(0.05, (p.spanY / 2) * 0.85);
  const r = Math.max(0.012, Math.min(a * 0.34, p.reach * 0.75));
  const ux = Math.cos(p.theta), uz = Math.sin(p.theta);
  const cx = ux * (p.bodyRadius * 0.88 + a * 0.12), cz = uz * (p.bodyRadius * 0.88 + a * 0.12);
  const positions = [], normals = [], uvs = [], indices = [];
  for (let i = 0; i <= seg; i += 1) {
    const phi = (i / seg) * Math.PI * 2;
    const ox = Math.cos(phi), oy = Math.sin(phi);
    for (let j = 0; j <= tubeSeg; j += 1) {
      const psi = (j / tubeSeg) * Math.PI * 2;
      positions.push(
        cx + ux * a * ox + ux * r * Math.cos(psi),
        p.centerY + a * oy + r * Math.sin(psi),
        cz + uz * a * ox + uz * r * Math.cos(psi)
      );
      normals.push(ux * ox * Math.cos(psi), Math.sin(psi), uz * ox * Math.cos(psi));
      uvs.push(i / seg, j / tubeSeg);
    }
  }
  const row = tubeSeg + 1;
  for (let i = 0; i < seg; i += 1) {
    for (let j = 0; j < tubeSeg; j += 1) {
      const a0 = i * row + j, b0 = (i + 1) * row + j;
      indices.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1);
    }
  }
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), uvs: new Float32Array(uvs), indices };
}

export function appendGeometry(mesh, extra) {
  const pos = new Float32Array(mesh.positions.length + extra.positions.length);
  pos.set(mesh.positions, 0); pos.set(extra.positions, mesh.positions.length);
  const nor = new Float32Array(mesh.normals.length + extra.normals.length);
  nor.set(mesh.normals, 0); nor.set(extra.normals, mesh.normals.length);
  const uv = new Float32Array(mesh.uvs.length + extra.uvs.length);
  uv.set(mesh.uvs, 0); uv.set(extra.uvs, mesh.uvs.length);
  const base = mesh.positions.length / 3;
  const idx = new Uint32Array(mesh.indices.length + extra.indices.length);
  idx.set(mesh.indices, 0);
  for (let i = 0; i < extra.indices.length; i += 1) idx[mesh.indices.length + i] = extra.indices[i] + base;
  return { positions: pos, normals: nor, uvs: uv, indices: idx };
}

// Handle parameters from the top-down photo alone: the footprint's bump gives the
// direction, the median radius gives the body, the extra radius gives the reach.
export function handleParamsFromTop(top, extent = 1) {
  if (!top || !top.m) return { theta: 0, bodyRadius: extent * 0.18, reach: extent * 0.08, spanY: 0.6 * extent, centerY: 0 };
  let sx = 0, sy = 0, n = 0;
  for (let y = 0; y < top.h; y += 1) {
    for (let x = 0; x < top.w; x += 1) {
      if (top.m[y * top.w + x]) { sx += x; sy += y; n += 1; }
    }
  }
  const cx = n ? sx / n : top.w / 2;
  const cy = n ? sy / n : top.h / 2;
  const bins = 72;
  const maxR = new Float64Array(bins);
  for (let y = 0; y < top.h; y += 1) {
    for (let x = 0; x < top.w; x += 1) {
      if (!top.m[y * top.w + x]) continue;
      const dx = x - cx, dy = y - cy;
      const r = Math.hypot(dx, dy);
      let b = Math.floor(((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)) * bins);
      if (b < 0) b = 0;
      if (b >= bins) b = bins - 1;
      if (r > maxR[b]) maxR[b] = r;
    }
  }
  const radii = Array.from(maxR).filter((r) => r > 0).sort((a, b) => a - b);
  if (!radii.length) return { theta: 0, bodyRadius: extent * 0.18, reach: extent * 0.08, spanY: 0.6 * extent, centerY: 0 };
  const bodyRpx = radii[Math.floor(radii.length * 0.35)];
  const maxRpx = radii[radii.length - 1];
  let bestBin = 0, bestVal = -1;
  for (let i = 0; i < bins; i += 1) if (maxR[i] > bestVal) { bestVal = maxR[i]; bestBin = i; }
  const theta = ((bestBin + 0.5) / bins) * Math.PI * 2 - Math.PI;
  const scale = extent / top.w;
  return {
    theta,
    bodyRadius: bodyRpx * scale,
    reach: Math.max(0.02 * extent, (maxRpx - bodyRpx) * scale),
    spanY: 0.62 * extent,
    centerY: 0,
  };
}

// Weld vertices by position. Per-face-UV meshes (fuseViews) duplicate every
// triangle's vertices; connectivity-based smoothing on the raw indices would
// see only isolated triangles and shrink each one toward its own centroid.
// Welding restores the real surface graph, and every duplicate is written back
// with the same moved position so UV seams stay closed.
function weldByPosition(positions) {
  const n = positions.length / 3;
  const idOf = new Int32Array(n);
  const nodes = []; // [x, y, z, count]
  const seen = new Map();
  for (let i = 0; i < n; i += 1) {
    const x = positions[i * 3], y = positions[i * 3 + 1], z = positions[i * 3 + 2];
    const key = `${Math.round(x * 1e5)},${Math.round(y * 1e5)},${Math.round(z * 1e5)}`;
    let id = seen.get(key);
    if (id === undefined) {
      id = nodes.length;
      seen.set(key, id);
      nodes.push([x, y, z]);
    }
    idOf[i] = id;
  }
  return { idOf, nodes };
}

function weldedNeighbours(mesh) {
  const { idOf, nodes } = weldByPosition(mesh.positions);
  const idx = mesh.indices;
  const neighbours = Array.from({ length: nodes.length }, () => []);
  const seen = new Set();
  const nn = nodes.length;
  for (let i = 0; i < idx.length; i += 3) {
    const tri = [idOf[idx[i]], idOf[idx[i + 1]], idOf[idx[i + 2]]];
    for (let e = 0; e < 3; e += 1) {
      const u = tri[e], v = tri[(e + 1) % 3];
      if (u === v) continue;
      const key = u < v ? u * nn + v : v * nn + u;
      if (seen.has(key)) continue;
      seen.add(key);
      neighbours[u].push(v);
      neighbours[v].push(u);
    }
  }
  return { idOf, nodes, neighbours };
}

function unweld(mesh, idOf, nodes) {
  const pos = new Float32Array(mesh.positions.length);
  for (let i = 0; i < idOf.length; i += 1) {
    const nd = nodes[idOf[i]];
    pos[i * 3] = nd[0];
    pos[i * 3 + 1] = nd[1];
    pos[i * 3 + 2] = nd[2];
  }
  return pos;
}

// Area-weighted smooth normals per welded node, expanded back onto duplicates
// (every copy of a position gets the same normal). Recomputing normals from
// the raw indices of a per-face-UV mesh would give each duplicate only its own
// triangle's normal - flat shading - so smoothMesh/despike return these ready.
function weldedNormals(mesh, positions) {
  const { idOf, nodes } = weldByPosition(positions);
  const acc = new Float32Array(nodes.length * 3);
  const idx = mesh.indices;
  for (let t = 0; t < idx.length; t += 3) {
    const ia = idx[t] * 3, ib = idx[t + 1] * 3, ic = idx[t + 2] * 3;
    const e1x = positions[ib] - positions[ia], e1y = positions[ib + 1] - positions[ia + 1], e1z = positions[ib + 2] - positions[ia + 2];
    const e2x = positions[ic] - positions[ia], e2y = positions[ic + 1] - positions[ia + 1], e2z = positions[ic + 2] - positions[ia + 2];
    const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
    for (const vi of [idx[t], idx[t + 1], idx[t + 2]]) {
      const o = idOf[vi] * 3;
      acc[o] += nx; acc[o + 1] += ny; acc[o + 2] += nz;
    }
  }
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < idOf.length; i += 1) {
    const o = idOf[i] * 3;
    const l = Math.hypot(acc[o], acc[o + 1], acc[o + 2]) || 1;
    normals[i * 3] = acc[o] / l;
    normals[i * 3 + 1] = acc[o + 1] / l;
    normals[i * 3 + 2] = acc[o + 2] / l;
  }
  return normals;
}

export function smoothMesh(mesh, opts = {}) {
  // Taubin smoothing (lambda / mu alternating): removes the staircase bands from
  // the voxel carve without the volume loss plain Laplacian gives. Weld-aware,
  // so per-face-UV (duplicated-vertex) meshes smooth as one surface.
  const rounds = opts.rounds === undefined ? 6 : opts.rounds;
  const lambda = opts.lambda === undefined ? 0.5 : opts.lambda;
  const mu = opts.mu === undefined ? -0.53 : opts.mu;
  const { idOf, nodes, neighbours } = weldedNeighbours(mesh);
  const pass = (factor) => {
    const next = nodes.map((nd) => nd.slice());
    for (let i = 0; i < nodes.length; i += 1) {
      const nb = neighbours[i];
      if (!nb.length) continue;
      let sx = 0, sy = 0, sz = 0;
      for (const j of nb) { sx += nodes[j][0]; sy += nodes[j][1]; sz += nodes[j][2]; }
      const inv = 1 / nb.length;
      next[i][0] = nodes[i][0] + ((sx * inv) - nodes[i][0]) * factor;
      next[i][1] = nodes[i][1] + ((sy * inv) - nodes[i][1]) * factor;
      next[i][2] = nodes[i][2] + ((sz * inv) - nodes[i][2]) * factor;
    }
    for (let i = 0; i < nodes.length; i += 1) nodes[i] = next[i];
  };
  for (let r = 0; r < rounds; r += 1) { pass(lambda); pass(mu); }
  const positions = unweld(mesh, idOf, nodes);
  return { positions, normals: weldedNormals(mesh, positions), uvs: mesh.uvs, indices: mesh.indices };
}

// The carve builds with Y as the vertical axis. If the finished mesh is clearly
// wider than it is tall it came out on its side, so stand it up and re-centre.
export function upright(mesh) {
  const pos = mesh.positions;
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, minZ = 1e9, maxZ = -1e9;
  for (let i = 0; i < pos.length; i += 3) {
    minX = Math.min(minX, pos[i]); maxX = Math.max(maxX, pos[i]);
    minY = Math.min(minY, pos[i + 1]); maxY = Math.max(maxY, pos[i + 1]);
    minZ = Math.min(minZ, pos[i + 2]); maxZ = Math.max(maxZ, pos[i + 2]);
  }
  const w = maxX - minX, h = maxY - minY, d = maxZ - minZ;
  let out = pos;
  if (h < 0.75 * Math.max(w, d)) {
    // rotate -90 degrees about X: y -> -z, z -> y
    out = new Float32Array(pos.length);
    for (let i = 0; i < pos.length; i += 3) {
      out[i] = pos[i];
      out[i + 1] = pos[i + 2];
      out[i + 2] = -pos[i + 1];
    }
  }
  let cx = 0, cy = 0, cz = 0;
  for (let i = 0; i < out.length; i += 3) { cx += out[i]; cy += out[i + 1]; cz += out[i + 2]; }
  const k = out.length / 3;
  cx /= k; cz /= k;
  let lo = 1e9, hi = -1e9;
  for (let i = 1; i < out.length; i += 3) { lo = Math.min(lo, out[i]); hi = Math.max(hi, out[i]); }
  const shift = -(lo + hi) / 2;
  for (let i = 0; i < out.length; i += 3) {
    out[i] -= cx;
    out[i + 1] += shift;
    out[i + 2] -= cz;
  }
  return { positions: out, normals: mesh.normals, uvs: mesh.uvs, indices: mesh.indices };
}

// Carving leaves a few floating slivers around the rim. Keep only the biggest
// connected blob of solid voxels so nothing detached survives into the mesh.
export function largestComponent(solid, R) {
  const seen = new Uint8Array(R * R * R);
  const stack = new Int32Array(R * R * R);
  let best = -1, bestSize = 0;
  for (let s = 0; s < solid.length; s += 1) {
    if (!solid[s] || seen[s]) continue;
    let top = 0, size = 0;
    stack[top++] = s; seen[s] = 1;
    const members = [];
    while (top) {
      const v = stack[--top];
      members.push(v); size += 1;
      const z = (v / (R * R)) | 0, rem = v - z * R * R, y = (rem / R) | 0, x = rem - y * R;
      const push = (nx, ny, nz) => {
        if (nx < 0 || ny < 0 || nz < 0 || nx >= R || ny >= R || nz >= R) return;
        const ni = (nz * R + ny) * R + nx;
        if (!solid[ni] || seen[ni]) return;
        seen[ni] = 1; stack[top++] = ni;
      };
      push(x + 1, y, z); push(x - 1, y, z);
      push(x, y + 1, z); push(x, y - 1, z);
      push(x, y, z + 1); push(x, y, z - 1);
    }
    if (size > bestSize) { bestSize = size; best = s; }
    if (size < bestSize) for (const v of members) if (v !== best) { /* keep, decided later */ }
  }
  // second pass: mark everything not in the biggest blob as empty
  const out = new Uint8Array(solid.length);
  if (best < 0) return solid;
  const seen2 = new Uint8Array(R * R * R);
  let top = 0;
  stack[top++] = best; seen2[best] = 1;
  while (top) {
    const v = stack[--top];
    out[v] = 1;
    const z = (v / (R * R)) | 0, rem = v - z * R * R, y = (rem / R) | 0, x = rem - y * R;
    const push = (nx, ny, nz) => {
      if (nx < 0 || ny < 0 || nz < 0 || nx >= R || ny >= R || nz >= R) return;
      const ni = (nz * R + ny) * R + nx;
      if (!solid[ni] || seen2[ni]) return;
      seen2[ni] = 1; stack[top++] = ni;
    };
    push(x + 1, y, z); push(x - 1, y, z);
    push(x, y + 1, z); push(x, y - 1, z);
    push(x, y, z + 1); push(x, y, z - 1);
  }
  return out;
}

// A few voxel corners survive as thin fins or spikes (usually at the rim). Any
// vertex that sits far outside its neighbours' average is pulled back onto it.
// Weld-aware like smoothMesh, for per-face-UV meshes.
export function despike(mesh, opts = {}) {
  const rounds = opts.rounds === undefined ? 3 : opts.rounds;
  const { idOf, nodes, neighbours } = weldedNeighbours(mesh);
  let edgeSum = 0, edgeN = 0;
  for (let i = 0; i < nodes.length; i += 1) {
    for (const j of neighbours[i]) {
      if (j <= i) continue;
      edgeSum += Math.hypot(nodes[i][0] - nodes[j][0], nodes[i][1] - nodes[j][1], nodes[i][2] - nodes[j][2]);
      edgeN += 1;
    }
  }
  const meanEdge = edgeN ? edgeSum / edgeN : 0.01;
  const limit = meanEdge * (opts.limit === undefined ? 2.2 : opts.limit);
  for (let r = 0; r < rounds; r += 1) {
    const next = nodes.map((nd) => nd.slice());
    for (let i = 0; i < nodes.length; i += 1) {
      const nb = neighbours[i];
      if (nb.length < 2) continue;
      let sx = 0, sy = 0, sz = 0;
      for (const j of nb) { sx += nodes[j][0]; sy += nodes[j][1]; sz += nodes[j][2]; }
      const inv = 1 / nb.length;
      const mx = sx * inv, my = sy * inv, mz = sz * inv;
      const d = Math.hypot(nodes[i][0] - mx, nodes[i][1] - my, nodes[i][2] - mz);
      if (d > limit) next[i] = [mx, my, mz];
    }
    for (let i = 0; i < nodes.length; i += 1) nodes[i] = next[i];
  }
  const positions = unweld(mesh, idOf, nodes);
  return { positions, normals: weldedNormals(mesh, positions), uvs: mesh.uvs, indices: mesh.indices };
}

// Revolve a side silhouette around the vertical axis. Intersecting several
// silhouettes on a voxel grid always leaves the jagged edges of every photo in
// the surface; a lathe takes one clean profile and produces a smooth body by
// construction, which is what a mug (a solid of revolution) wants.
export function latheBody(mask, opts = {}) {
  const extent = opts.extent === undefined ? 1 : opts.extent;
  const segments = opts.segments || 64;
  const m = mask.m, w = mask.w, h = mask.h;
  // horizontal centre of the silhouette, so the profile radius is measured from
  // the axis the object actually turns around
  let lo = w, hi = -1, top = h, bot = -1;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (!m[y * w + x]) continue;
      if (x < lo) lo = x;
      if (x > hi) hi = x;
      if (y < top) top = y;
      if (y > bot) bot = y;
    }
  }
  if (hi < lo) return { positions: new Float32Array(0), normals: new Float32Array(0), uvs: new Float32Array(0), indices: new Uint32Array(0) };
  const cx = (lo + hi + 1) / 2;
  const rows = [];
  for (let y = top; y <= bot; y += 1) {
    let minx = w, maxx = -1;
    for (let x = 0; x < w; x += 1) {
      if (!m[y * w + x]) continue;
      if (x < minx) minx = x;
      if (x > maxx) maxx = x;
    }
    if (maxx < minx) continue;
    // half the row's own width: a handle stub on one side cannot drag the profile
    // out of round the way a shared centre would
    const rpx = (maxx - minx + 1) / 2;
    rows.push({ y, r: rpx / Math.max(1, bot - top + 1) * extent });
  }
  if (rows.length < 3) return { positions: new Float32Array(0), normals: new Float32Array(0), uvs: new Float32Array(0), indices: new Uint32Array(0) };
  // thin protrusions (a handle top, a reflection, a bit of background) would
  // revolve into a spike; keep only the rows that are actually body-wide
  const maxR = Math.max(...rows.map((r) => r.r));
  const wide = rows.map((r) => r.r >= maxR * 0.55);
  let peak = 0;
  rows.forEach((r, i) => { if (r.r === maxR) peak = i; });
  let a0 = peak, b0 = peak;
  while (a0 > 0 && wide[a0 - 1]) a0 -= 1;
  while (b0 < rows.length - 1 && wide[b0 + 1]) b0 += 1;
  rows.splice(0, rows.length, ...rows.slice(a0, b0 + 1));
  top = rows[0].y; bot = rows[rows.length - 1].y;
  // gentle 3-tap smoothing of the profile removes the pixel steps before revolve
  const smooth = opts.profileSmooth === undefined ? 2 : opts.profileSmooth;
  for (let pass = 0; pass < smooth; pass += 1) {
    const next = rows.map((r) => r.r);
    for (let i = 1; i < rows.length - 1; i += 1) next[i] = (rows[i - 1].r + rows[i].r * 2 + rows[i + 1].r) / 4;
    rows.forEach((r, i) => { r.r = next[i]; });
  }
  // a mug body is close to a straight cylinder: the photo's rim lip and foot would
  // otherwise revolve into a collar and a base ring, which reads as a thermos
  // A low-pass over the radius curve removes the photo's rim lip and foot ring
  // (sharp steps) while a gentle bulge survives, so a mug comes out as a clean
  // cylinder and a vase keeps its belly - no per-object tuning needed.
  const lowPass = opts.profileLowPass === undefined ? 26 : opts.profileLowPass;
  for (let pass = 0; pass < lowPass; pass += 1) {
    const next = rows.map((r) => r.r);
    for (let i = 1; i < rows.length - 1; i += 1) next[i] = (rows[i - 1].r + rows[i].r * 2 + rows[i + 1].r) / 4;
    rows.forEach((r, i) => { r.r = next[i]; });
  }
  if (opts.hardStraighten) {
    // a handle is the one clear signal that this is a mug, and a mug's wall is a
    // cylinder: flatten to the median so a cut-out handle cannot leave a waist
    const sorted = rows.map((r) => r.r).sort((x, y) => x - y);
    const median = sorted[Math.floor(sorted.length / 2)];
    rows.forEach((r, i) => {
      const t = i / Math.max(1, rows.length - 1);
      r.r = median * (0.985 + 0.03 * t);
    });
  }
  if (opts.straighten !== false) {
    const n = rows.length;
    const edge = Math.max(1, Math.round(n * 0.06));
    const topRef = rows[Math.min(n - 1, edge)].r;
    const botRef = rows[Math.max(0, n - 1 - edge)].r;
    for (let i = 0; i < edge; i += 1) {
      const k = 1 - i / edge;
      rows[i].r = rows[i].r * (1 - k * 0.8) + topRef * (k * 0.8);
      const j = n - 1 - i;
      rows[j].r = rows[j].r * (1 - k * 0.8) + botRef * (k * 0.8);
    }
  }
  const yOf = (row) => extent * 0.5 - ((row.y + 0.5 - top) / (bot - top + 1)) * extent;
  const positions = [], uvs = [], indices = [];
  const ringStart = [];
  for (let i = 0; i < rows.length; i += 1) {
    ringStart.push(positions.length / 3);
    const y = yOf(rows[i]);
    const r = Math.max(rows[i].r, extent * 0.004);
    for (let j = 0; j <= segments; j += 1) {
      const a = (j / segments) * Math.PI * 2;
      positions.push(Math.cos(a) * r, y, Math.sin(a) * r);
      uvs.push(j / segments, i / (rows.length - 1));
    }
  }
  const per = segments + 1;
  for (let i = 0; i < rows.length - 1; i += 1) {
    for (let j = 0; j < segments; j += 1) {
      const a = ringStart[i] + j, b = ringStart[i] + j + 1;
      const c = ringStart[i + 1] + j + 1, d = ringStart[i + 1] + j;
      indices.push(a, d, c, a, c, b);
    }
  }
  // flat caps so the mesh is closed and the GLB reader has no holes to fill
  const cap = (ringIndex, up) => {
    const y = yOf(rows[ringIndex]);
    const centre = positions.length / 3;
    positions.push(0, y, 0);
    uvs.push(0.5, 0.5);
    for (let j = 0; j < segments; j += 1) {
      const a = ringStart[ringIndex] + j, b = ringStart[ringIndex] + j + 1;
      if (up) indices.push(centre, a, b);
      else indices.push(centre, b, a);
    }
  };
  cap(rows.length - 1, false);
  // an opening instead of a lid: a rim ring, a short inner wall, and a floor a
  // little below the rim, so the top reads as a cup you can pour into
  const topY = yOf(rows[0]);
  const rTop = rows[0].r;
  const rimIn = rTop * 0.84;
  const depth = Math.min(0.16, extent * 0.16);
  const addRing = (y, r) => {
    const start = positions.length / 3;
    for (let j = 0; j <= segments; j += 1) {
      const a2 = (j / segments) * Math.PI * 2;
      positions.push(Math.cos(a2) * r, y, Math.sin(a2) * r);
      uvs.push(j / segments, 0.5);
    }
    return start;
  };
  const rimB = addRing(topY - 0.006, rimIn);
  const floor = addRing(topY - depth, rimIn * 0.96);
  const outerTop = ringStart[0];
  for (let j = 0; j < segments; j += 1) {
    // rim annulus (faces up)
    indices.push(outerTop + j, rimB + j, rimB + j + 1, outerTop + j, rimB + j + 1, outerTop + j + 1);
    // inner wall (faces inward)
    indices.push(rimB + j, floor + j, floor + j + 1, rimB + j, floor + j + 1, rimB + j + 1);
  }
  const fc = positions.length / 3;
  positions.push(0, topY - depth, 0);
  uvs.push(0.5, 0.5);
  for (let j = 0; j < segments; j += 1) indices.push(fc, floor + j + 1, floor + j);
  // normals from face normals
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < indices.length; i += 3) {
    const ia = indices[i] * 3, ib = indices[i + 1] * 3, ic = indices[i + 2] * 3;
    const e1x = positions[ib] - positions[ia], e1y = positions[ib + 1] - positions[ia + 1], e1z = positions[ib + 2] - positions[ia + 2];
    const e2x = positions[ic] - positions[ia], e2y = positions[ic + 1] - positions[ia + 1], e2z = positions[ic + 2] - positions[ia + 2];
    const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
    normals[ia] += nx; normals[ia + 1] += ny; normals[ia + 2] += nz;
    normals[ib] += nx; normals[ib + 1] += ny; normals[ib + 2] += nz;
    normals[ic] += nx; normals[ic + 1] += ny; normals[ic + 2] += nz;
  }
  for (let i = 0; i < normals.length; i += 3) {
    const l = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    normals[i] /= l; normals[i + 1] /= l; normals[i + 2] /= l;
  }
  return {
    positions: new Float32Array(positions),
    normals,
    uvs: new Float32Array(uvs),
    // writeGlb reads typedArray.buffer: a plain Array here breaks the export
    indices: new Uint32Array(indices),
    radius: Math.max(...rows.map((r) => r.r)),
  };
}

// A mug handle built directly: a vertical ring standing in the XY plane at the
// body's side, overlapping the wall slightly so it reads as one piece. The
// generic torus helper guesses its plane from a footprint and kept coming out
// edge-on or sunk into the body.
export function mugHandle(bodyRadius, opts = {}) {
  const rx = opts.rx === undefined ? 0.17 : opts.rx;
  const ry = opts.ry === undefined ? 0.34 : opts.ry;
  const tube = opts.tube === undefined ? 0.04 : opts.tube;
  const seg = opts.seg || 56;
  const tubeSeg = opts.tubeSeg || 12;
  // the ring's inner edge sits just inside the wall so both ends weld to the body
  const cx = bodyRadius + rx - (opts.overlap === undefined ? 0.035 : opts.overlap);
  const cy = opts.centerY === undefined ? 0 : opts.centerY;
  const positions = [], uvs = [], indices = [];
  for (let i = 0; i <= seg; i += 1) {
    const u = (i / seg) * Math.PI * 2;
    const cu = Math.cos(u), su = Math.sin(u);
    // outward radial direction of the ellipse at this angle
    const nx = cu / Math.max(rx, 1e-6), ny = su / Math.max(ry, 1e-6);
    const nl = Math.hypot(nx, ny) || 1;
    for (let j = 0; j <= tubeSeg; j += 1) {
      const v = (j / tubeSeg) * Math.PI * 2;
      const cv = Math.cos(v), sv = Math.sin(v);
      positions.push(
        cx + rx * cu + tube * cv * (nx / nl),
        cy + ry * su + tube * cv * (ny / nl),
        tube * sv
      );
      uvs.push(i / seg, j / tubeSeg);
    }
  }
  const per = tubeSeg + 1;
  for (let i = 0; i < seg; i += 1) {
    for (let j = 0; j < tubeSeg; j += 1) {
      const a = i * per + j, b = i * per + j + 1, c = (i + 1) * per + j + 1, d = (i + 1) * per + j;
      indices.push(a, d, c, a, c, b);
    }
  }
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < indices.length; i += 3) {
    const ia = indices[i] * 3, ib = indices[i + 1] * 3, ic = indices[i + 2] * 3;
    const e1x = positions[ib] - positions[ia], e1y = positions[ib + 1] - positions[ia + 1], e1z = positions[ib + 2] - positions[ia + 2];
    const e2x = positions[ic] - positions[ia], e2y = positions[ic + 1] - positions[ia + 1], e2z = positions[ic + 2] - positions[ia + 2];
    const nx2 = e1y * e2z - e1z * e2y, ny2 = e1z * e2x - e1x * e2z, nz2 = e1x * e2y - e1y * e2x;
    normals[ia] += nx2; normals[ia + 1] += ny2; normals[ia + 2] += nz2;
    normals[ib] += nx2; normals[ib + 1] += ny2; normals[ib + 2] += nz2;
    normals[ic] += nx2; normals[ic + 1] += ny2; normals[ic + 2] += nz2;
  }
  for (let i = 0; i < normals.length; i += 3) {
    const l = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    normals[i] /= l; normals[i + 1] /= l; normals[i + 2] /= l;
  }
  return { positions: new Float32Array(positions), normals, uvs: new Float32Array(uvs), indices: new Uint32Array(indices) };
}

// Map a depth map into the same normalised frame a mask was mapped into, using
// the identical height registration, so depth and silhouette line up pixel for
// pixel with normalizeShared output.
export function normalizeDepthShared(masks, depths, S, opts = {}) {
  const regs = sharedRegistration(masks, S, opts);
  return masks.map((src, i) => {
    const st = regs[i];
    const d = depths[i];
    const out = new Uint8Array(S * S).fill(128);
    if (!d || !d.data || st.empty) return out;
    for (let y = 0; y < S; y += 1) {
      const sy = Math.round(st.miny + (y - st.y0) / st.scale);
      if (sy < 0 || sy >= src.h) continue;
      for (let x = 0; x < S; x += 1) {
        const sx = Math.round(st.cx + (x - S / 2) / st.scale);
        if (sx < 0 || sx >= src.w) continue;
        const px = Math.min(d.w - 1, Math.max(0, Math.round(sx * d.w / src.w)));
        const py = Math.min(d.h - 1, Math.max(0, Math.round(sy * d.h / src.h)));
        out[y * S + x] = d.data[py * d.w + px];
      }
    }
    return out;
  });
}

/* ---------- no-AI background cut: border flood fill on colour distance ----------
   Pure classical CV, no model. The backdrop is whatever is connected to the
   photo border through pixels that stay close to the border colour model
   (median + spread, sampled from all four edges) OR close to their already-
   flooded neighbour, so a gently shaded / vignetted plain backdrop still
   floods while a hard object edge stops it. sensitivity 0..1 widens both
   thresholds: higher eats more backdrop (and risks eating object parts that
   match the backdrop), lower is conservative. Returns 0/255 mask. */
export function floodCutMask(rgba, w, h, opts = {}) {
  const sens = clamp(opts.sensitivity === undefined ? 0.5 : opts.sensitivity, 0, 1);
  const n = w * h;
  if (!rgba || rgba.length < n * 4 || w < 4 || h < 4) return new Uint8Array(n);
  // border colour model per row: a plain backdrop is usually a vertical
  // gradient (light falloff / floor line), so the expected backdrop colour
  // is the median of the left+right frame in that row, smoothed over y.
  // Comparing against one global colour either leaks into pale object parts
  // or leaves half the gradient behind.
  const band = Math.max(1, Math.round(Math.min(w, h) * 0.02));
  const rowMed = new Float32Array(h * 3);
  for (let y = 0; y < h; y += 1) {
    for (let c = 0; c < 3; c += 1) {
      const vals = [];
      for (let x = 0; x < band; x += 1) { vals.push(rgba[(y * w + x) * 4 + c]); vals.push(rgba[(y * w + w - 1 - x) * 4 + c]); }
      vals.sort((a, b) => a - b);
      rowMed[y * 3 + c] = vals[vals.length >> 1] || 0;
    }
  }
  const rowSmooth = new Float32Array(h * 3);
  const RW = Math.max(2, Math.round(h * 0.03));
  for (let y = 0; y < h; y += 1) for (let c = 0; c < 3; c += 1) {
    let sum = 0; let cnt = 0;
    for (let t = -RW; t <= RW; t += 1) { const yy = clamp(y + t, 0, h - 1); sum += rowMed[yy * 3 + c]; cnt += 1; }
    rowSmooth[y * 3 + c] = sum / cnt;
  }
  const globalTol = 11 + sens * 34;   // vs expected backdrop colour in that row
  const localTol = 5 + sens * 15;     // vs flooded neighbour (gradient walk)
  const dist2 = (k, r, g, b) => {
    const dr = rgba[k] - r; const dg = rgba[k + 1] - g; const db = rgba[k + 2] - b;
    return Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11);
  };
  const bg = new Uint8Array(n);
  const stack = new Int32Array(n);
  let sp = 0;
  const seed = (i) => { if (!bg[i]) { bg[i] = 1; stack[sp++] = i; } };
  for (let x = 0; x < w; x += 1) { seed(x); seed((h - 1) * w + x); }
  for (let y = 0; y < h; y += 1) { seed(y * w); seed(y * w + w - 1); }
  while (sp > 0) {
    const i = stack[--sp];
    const x = i % w; const y = (i - x) / w;
    const k = i * 4;
    const nb = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1];
    for (const j of nb) {
      if (j < 0 || bg[j]) continue;
      const jk = j * 4;
      if (rgba[jk + 3] < 16) { seed(j); continue; }
      // alpha-transparent = backdrop; else must look like backdrop globally
      // or continue the local backdrop gradient without a hard edge
      const jy = (j - (j % w)) / w;
      const gd = dist2(jk, rowSmooth[jy * 3], rowSmooth[jy * 3 + 1], rowSmooth[jy * 3 + 2]);
      if (gd <= globalTol
        || (dist2(jk, rgba[k], rgba[k + 1], rgba[k + 2]) <= localTol && gd <= globalTol * 1.25)) seed(j);
    }
  }
  let mask = new Uint8Array(n);
  for (let i = 0; i < n; i += 1) mask[i] = bg[i] ? 0 : 255;
  // keep the largest component plus near neighbours (detached handle pieces),
  // drop backdrop islands the flood could not reach (shadows, floor marks)
  const label = new Int32Array(n).fill(-1);
  const comps = [];
  const st2 = new Int32Array(n);
  for (let s = 0; s < n; s += 1) {
    if (!mask[s] || label[s] >= 0) continue;
    const id = comps.length;
    let size = 0; let x0 = w; let x1 = -1; let y0 = h; let y1 = -1;
    let p2 = 0; st2[p2++] = s; label[s] = id;
    while (p2 > 0) {
      const i = st2[--p2]; size += 1;
      const x = i % w; const y = (i - x) / w;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      const nb = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1];
      for (const j of nb) if (j >= 0 && mask[j] && label[j] < 0) { label[j] = id; st2[p2++] = j; }
    }
    comps.push({ id, size, x0, x1, y0, y1 });
  }
  if (comps.length) {
    comps.sort((a, b) => b.size - a.size);
    const big = comps[0];
    const near = Math.max(w, h) * 0.08;
    const keep = new Set([big.id]);
    for (const c of comps.slice(1)) {
      const dx = Math.max(0, Math.max(big.x0 - c.x1, c.x0 - big.x1));
      const dy = Math.max(0, Math.max(big.y0 - c.y1, c.y0 - big.y1));
      if (c.size >= big.size * 0.01 && dx <= near && dy <= near) keep.add(c.id);
    }
    const out = new Uint8Array(n);
    for (let i = 0; i < n; i += 1) if (mask[i] && keep.has(label[i])) out[i] = 255;
    mask = out;
  }
  // close pinholes, then shave the 1px backdrop-coloured outline
  const morph = (src, dilate) => {
    const out = new Uint8Array(n);
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      let v = src[i] ? 1 : 0;
      const nb = [x > 0 ? src[i - 1] : 0, x < w - 1 ? src[i + 1] : 0, y > 0 ? src[i - w] : 0, y < h - 1 ? src[i + w] : 0];
      if (dilate) v = (v || nb.some(Boolean)) ? 1 : 0;
      else v = (v && nb.every(Boolean)) ? 1 : 0;
      out[i] = v ? 255 : 0;
    }
    return out;
  };
  mask = morph(morph(mask, true), false); // closing
  let on = 0;
  for (let i = 0; i < n; i += 1) if (mask[i]) on += 1;
  if (on > n * 0.01 && on < n * 0.98) mask = morph(mask, false);
  return mask;
}

/* ---------- no-AI surface detail from shading (single photo relief) ----------
   Base shape = distance-from-silhouette-edge dome (Poisson-style inflation);
   detail = luminance high-pass (photo minus its blur) added on top, so
   printed texture / folds / engraving raise the surface a little. This is
   classical shape-from-shading-lite: it cannot know true depth, it only
   keeps the relief from looking like a smooth balloon. Returns 0..255. */
export function shadeDetailField(rgba, mask, w, h, opts = {}) {
  const n = w * h;
  const detailAmp = opts.detail === undefined ? 0.16 : opts.detail;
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
  // luminance + separable blur for the high-pass
  let lum = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const k = i * 4;
    lum[i] = (0.299 * rgba[k] + 0.587 * rgba[k + 1] + 0.114 * rgba[k + 2]) / 255;
  }
  const blurPass = (src, stride, len, count) => {
    const out = new Float32Array(n);
    const R = Math.max(2, Math.round(Math.min(w, h) * 0.012));
    for (let a = 0; a < count; a += 1) {
      let run = 0;
      for (let t = -R; t <= R; t += 1) run += src[a * (stride === 1 ? w : 1) + clamp(t, 0, len - 1) * stride] || 0;
      for (let t = 0; t < len; t += 1) {
        const base = a * (stride === 1 ? w : 1);
        out[base + t * stride] = run / (2 * R + 1);
        const add = src[base + clamp(t + R + 1, 0, len - 1) * stride] || 0;
        const sub = src[base + clamp(t - R, 0, len - 1) * stride] || 0;
        run += add - sub;
      }
    }
    return out;
  };
  const blurred = blurPass(blurPass(lum, 1, w, h), w, h, w);
  const out = new Uint8Array(n);
  const edge = Math.max(1, maxD);
  for (let i = 0; i < n; i += 1) {
    if (!mask[i]) continue;
    const t = Math.min(1, dist[i] / edge);
    const dome = Math.sin(Math.min(1, t * 1.15) * Math.PI / 2);
    const hp = clamp((lum[i] - blurred[i]) * 2.2, -1, 1);
    const v = clamp(dome * 0.92 + hp * detailAmp * dome, 0, 1);
    out[i] = Math.round(v * 255);
  }
  return out;
}

/* Mesh repair (own implementation; classical steps as in trimesh/MeshLab
   pipelines, see KNOWLEDGE.md): drop degenerate/duplicate triangles, keep
   only connected components at least `minFrac` of the largest (floating
   slivers from carving), recompute welded smooth normals. Weld-aware, so
   per-face-UV meshes keep their UVs. */
export function repairMesh(mesh, opts = {}) {
  const minFrac = opts.minFrac === undefined ? 0.02 : opts.minFrac;
  const P = mesh.positions, I = mesh.indices;
  const { idOf, nodes } = weldedNeighbours(mesh);
  const seen = new Set(); const tris = [];
  for (let t = 0; t < I.length; t += 3) {
    const a = idOf[I[t]], b = idOf[I[t + 1]], c = idOf[I[t + 2]];
    if (a === b || b === c || a === c) continue;
    const key = [a, b, c].sort((x, y) => x - y).join(',');
    if (seen.has(key)) continue;
    seen.add(key); tris.push(t);
  }
  // component labelling over welded nodes via kept triangles
  const parent = new Int32Array(nodes.length).map((_, i) => i);
  const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  for (const t of tris) {
    const a = find(idOf[I[t]]), b = find(idOf[I[t + 1]]), c = find(idOf[I[t + 2]]);
    parent[b] = a; parent[c] = a;
  }
  const sizes = new Map();
  for (const t of tris) { const r = find(idOf[I[t]]); sizes.set(r, (sizes.get(r) || 0) + 1); }
  const biggest = Math.max(0, ...sizes.values());
  const keep = tris.filter((t) => sizes.get(find(idOf[I[t]])) >= biggest * minFrac);
  const remap = new Map(); const pos = [], nor = [], uv = [], idx = [];
  for (const t of keep) for (let c = 0; c < 3; c += 1) {
    const src = I[t + c];
    if (!remap.has(src)) {
      remap.set(src, pos.length / 3);
      pos.push(P[src * 3], P[src * 3 + 1], P[src * 3 + 2]);
      if (mesh.normals) nor.push(mesh.normals[src * 3], mesh.normals[src * 3 + 1], mesh.normals[src * 3 + 2]);
      if (mesh.uvs) uv.push(mesh.uvs[src * 2], mesh.uvs[src * 2 + 1]);
    }
    idx.push(remap.get(src));
  }
  const out = {
    positions: new Float32Array(pos),
    normals: mesh.normals ? new Float32Array(nor) : undefined,
    uvs: mesh.uvs ? new Float32Array(uv) : undefined,
    indices: new Uint32Array(idx),
    removedTris: I.length / 3 - keep.length,
  };
  if (out.normals) out.normals = weldedNormals(out, out.positions);
  return out;
}

/* Photo-order verification without AI (the jsfeat/ORB idea from KNOWLEDGE.md,
   reduced to what a turntable set actually needs and implemented from
   scratch — no code copied): neighbouring angles of the same object have
   similar silhouettes and colour histograms; a photo shot out of order, a
   duplicate, or the object moving breaks that pattern. Returns warnings the
   UI can show; it never blocks a build.
   views: [{ m, w, h, color? }] in upload order. */
export function checkPhotoOrder(views) {
  const warnings = [];
  if (!views || views.length < 3) return { warnings, adjacent: [] };
  const hist = views.map((v) => {
    if (!v.color) return null;
    const hst = new Float32Array(24); let n = 0;
    for (let i = 0; i < v.w * v.h; i += 2) {
      if (!v.m[i]) continue;
      const r = v.color[i * 4]; const g = v.color[i * 4 + 1]; const b = v.color[i * 4 + 2];
      const sum = r + g + b; if (sum < 24) continue;
      hst[Math.min(7, (r / sum * 24) | 0)] += 1;
      hst[8 + Math.min(7, (g / sum * 24) | 0)] += 1;
      hst[16 + Math.min(7, (b / sum * 24) | 0)] += 1;
      n += 1;
    }
    if (n) for (let i = 0; i < 24; i += 1) hst[i] /= n;
    return n ? hst : null;
  });
  const sim = (a, b) => {
    const va = views[a]; const vb = views[b];
    let inter = 0; let uni = 0;
    const n = Math.min(va.m.length, vb.m.length);
    for (let i = 0; i < n; i += 1) {
      const x = va.m[i] ? 1 : 0; const y = vb.m[i] ? 1 : 0;
      if (x && y) inter += 1;
      if (x || y) uni += 1;
    }
    let s = uni ? inter / uni : 0;
    if (hist[a] && hist[b]) {
      let d = 0;
      for (let i = 0; i < 24; i += 1) d += Math.abs(hist[a][i] - hist[b][i]);
      s = s * 0.6 + (1 - Math.min(1, d / 2)) * 0.4;
    }
    return s;
  };
  const adjacent = [];
  for (let i = 0; i < views.length; i += 1) adjacent.push(sim(i, (i + 1) % views.length));
  const sorted = adjacent.slice().sort((a, b) => a - b);
  const med = sorted[sorted.length >> 1] || 0;
  for (let i = 0; i < views.length; i += 1) {
    for (let j = i + 1; j < views.length; j += 1) {
      const wrap = (j - i === views.length - 1);
      if (j - i > 1 && !wrap && sim(i, j) > 0.995) warnings.push({ type: "duplicate", i, j });
    }
    // a neighbour pair far less similar than the rest: wrong order / moved
    if (views.length >= 4 && med > 0.45 && adjacent[i] < med - 0.28) {
      warnings.push({ type: "order", i, j: (i + 1) % views.length, sim: +adjacent[i].toFixed(2), med: +med.toFixed(2) });
    }
  }
  return { warnings, adjacent: adjacent.map((v) => +v.toFixed(3)) };
}

/* Mesh simplification by vertex clustering (the meshoptimizer goal from
   KNOWLEDGE.md — fewer triangles for tablet rendering/GLB size without
   losing silhouette — implemented from scratch, no code copied). Vertices
   merge only inside the same atlas cell, so per-face UVs never smear across
   photos. Cell size grows until the triangle target is met or the error
   budget (max cluster radius, fraction of model size) would be exceeded;
   if it cannot help, the mesh comes back unchanged. */
export function simplifyMesh(mesh, opts = {}) {
  const target = opts.targetTris || 55000;
  const tris = mesh.indices.length / 3;
  if (tris <= target) return mesh;
  const P = mesh.positions; const U = mesh.uvs; const I = mesh.indices;
  let mn = [1e9, 1e9, 1e9]; let mx = [-1e9, -1e9, -1e9];
  for (let i = 0; i < P.length; i += 3) for (let a = 0; a < 3; a += 1) {
    if (P[i + a] < mn[a]) mn[a] = P[i + a];
    if (P[i + a] > mx[a]) mx[a] = P[i + a];
  }
  const size = Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2], 1e-6);
  const cols = opts.atlasCols || 4;
  const rows = opts.atlasRows || Math.max(1, Math.round(cols / 2));
  const maxCell = size * (opts.maxError === undefined ? 0.025 : opts.maxError);
  let best = null;
  for (let cell = size / 160; cell <= maxCell; cell *= 1.45) {
    const clusters = new Map();
    const remap = new Int32Array(P.length / 3);
    const pos = []; const nor = []; const uv = []; const cnt = [];
    for (let i = 0; i < P.length / 3; i += 1) {
      const cx = Math.floor((P[i * 3] - mn[0]) / cell);
      const cy = Math.floor((P[i * 3 + 1] - mn[1]) / cell);
      const cz = Math.floor((P[i * 3 + 2] - mn[2]) / cell);
      let cellKey = 0;
      if (U) {
        const cu = Math.min(cols - 1, Math.max(0, Math.floor(U[i * 2] * cols)));
        const cv = Math.min(rows - 1, Math.max(0, Math.floor((1 - U[i * 2 + 1]) * rows)));
        cellKey = cv * cols + cu;
      }
      const key = ((cx * 1024 + cy) * 1024 + cz) * 64 + cellKey;
      let id = clusters.get(key);
      if (id === undefined) {
        id = pos.length / 3;
        clusters.set(key, id);
        pos.push(0, 0, 0); nor.push(0, 0, 0); uv.push(0, 0); cnt.push(0);
      }
      remap[i] = id;
      pos[id * 3] += P[i * 3]; pos[id * 3 + 1] += P[i * 3 + 1]; pos[id * 3 + 2] += P[i * 3 + 2];
      if (mesh.normals) { nor[id * 3] += mesh.normals[i * 3]; nor[id * 3 + 1] += mesh.normals[i * 3 + 1]; nor[id * 3 + 2] += mesh.normals[i * 3 + 2]; }
      if (U) { uv[id * 2] += U[i * 2]; uv[id * 2 + 1] += U[i * 2 + 1]; }
      cnt[id] += 1;
    }
    for (let id = 0; id < cnt.length; id += 1) {
      const c = cnt[id] || 1;
      pos[id * 3] /= c; pos[id * 3 + 1] /= c; pos[id * 3 + 2] /= c;
      const l = Math.hypot(nor[id * 3], nor[id * 3 + 1], nor[id * 3 + 2]) || 1;
      nor[id * 3] /= l; nor[id * 3 + 1] /= l; nor[id * 3 + 2] /= l;
      uv[id * 2] /= c; uv[id * 2 + 1] /= c;
    }
    const idx = [];
    const seen = new Set();
    for (let t = 0; t < I.length; t += 3) {
      const a = remap[I[t]]; const b = remap[I[t + 1]]; const c = remap[I[t + 2]];
      if (a === b || b === c || a === c) continue;
      const key = [a, b, c].sort((x, y) => x - y).join(",");
      if (seen.has(key)) continue;
      seen.add(key);
      idx.push(a, b, c);
    }
    best = {
      positions: new Float32Array(pos),
      normals: mesh.normals ? new Float32Array(nor) : undefined,
      uvs: U ? new Float32Array(uv) : undefined,
      indices: new Uint32Array(idx),
      simplifiedFrom: tris,
      cellSize: cell,
    };
    if (idx.length / 3 <= target) break;
  }
  return best && best.indices.length < I.length ? best : mesh;
}

/* A photo taken from above says nothing about the wall, only about the opening.
   Revolving its own silhouette turns that ellipse into a pot: wide at the middle,
   pinched at the rim. What such a photo actually shows is a round opening on top
   of a straight wall, so build that: a cylinder with the photo on the lid and the
   wall taking one colour from the object's own edge. */
export function cylinderBody(opts = {}) {
  const seg = opts.segments || 96;
  const R = opts.radius === undefined ? 0.5 : opts.radius;
  const H = opts.height === undefined ? 0.75 : opts.height;
  const wallUV = opts.wallUV || [0.9, 0.5];
  const pos = []; const uv = []; const idx = [];
  const put = (x, y, z, u, v) => { pos.push(x, y, z); uv.push(u, v); return pos.length / 3 - 1; };
  const ring0 = []; const ring1 = [];
  for (let i = 0; i < seg; i += 1) {
    const th = (i / seg) * Math.PI * 2;
    const x = Math.cos(th) * R; const z = Math.sin(th) * R;
    ring0.push(put(x, 0, z, wallUV[0], wallUV[1]));
    ring1.push(put(x, H, z, wallUV[0], wallUV[1]));
  }
  for (let i = 0; i < seg; i += 1) {
    const j = (i + 1) % seg;
    idx.push(ring0[i], ring1[i], ring1[j]);
    idx.push(ring0[i], ring1[j], ring0[j]);
  }
  const cTop = put(0, H, 0, 0.5, 0.5);
  const lid = [];
  for (let i = 0; i < seg; i += 1) {
    const th = (i / seg) * Math.PI * 2;
    const x = Math.cos(th) * R; const z = Math.sin(th) * R;
    lid.push(put(x, H, z, 0.5 + 0.5 * (x / R), 0.5 + 0.5 * (z / R)));
  }
  for (let i = 0; i < seg; i += 1) { const j = (i + 1) % seg; idx.push(cTop, lid[j], lid[i]); }
  const cBot = put(0, 0, 0, wallUV[0], wallUV[1]);
  const base = [];
  for (let i = 0; i < seg; i += 1) {
    const th = (i / seg) * Math.PI * 2;
    base.push(put(Math.cos(th) * R, 0, Math.sin(th) * R, wallUV[0], wallUV[1]));
  }
  for (let i = 0; i < seg; i += 1) { const j = (i + 1) % seg; idx.push(cBot, base[i], base[j]); }
  const P = new Float32Array(pos);
  const I = new Uint32Array(idx);
  const N = new Float32Array(P.length);
  for (let t = 0; t < I.length; t += 3) {
    const ia = I[t] * 3; const ib = I[t + 1] * 3; const ic = I[t + 2] * 3;
    const e1x = P[ib] - P[ia]; const e1y = P[ib + 1] - P[ia + 1]; const e1z = P[ib + 2] - P[ia + 2];
    const e2x = P[ic] - P[ia]; const e2y = P[ic + 1] - P[ia + 1]; const e2z = P[ic + 2] - P[ia + 2];
    const nx = e1y * e2z - e1z * e2y; const ny = e1z * e2x - e1x * e2z; const nz = e1x * e2y - e1y * e2x;
    for (const ii of [ia, ib, ic]) { N[ii] += nx; N[ii + 1] += ny; N[ii + 2] += nz; }
  }
  for (let i = 0; i < N.length; i += 3) {
    const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1;
    N[i] /= l; N[i + 1] /= l; N[i + 2] /= l;
  }
  return { positions: P, normals: N, uvs: new Float32Array(uv), indices: I };
}
