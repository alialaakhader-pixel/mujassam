// Lite3D Pro - multi-view fusion core (pure JS, runs in a Web Worker)
//
// Takes N depth maps of the same object from evenly spaced angles and carves a
// solid out of a voxel grid (visual hull with a depth test), smooths the voxel
// field, extracts a surface with surface nets, and gives every TRIANGLE a
// texture coordinate into a single atlas of the N photos (per-face UV, vertices
// duplicated per triangle, cell k = view k).

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/* Signed distance transform of a silhouette (own implementation of the
   separable exact EDT of Felzenszwalb & Huttenlocher, "Distance Transforms
   of Sampled Functions", 2012). Positive inside the mask, negative outside,
   in pixels. Fusing min_k SDF_k(projected voxel) instead of intersecting
   binary masks gives the visual hull a true signed-distance field: surface
   nets then place vertices at sub-voxel iso crossings, so silhouettes stop
   stair-stepping and thin features survive at lower grid resolutions.
   See KNOWLEDGE.md for sources/licences. */
function edt1d(f, d, n, v, z) {
  let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
  for (let q = 1; q < n; q += 1) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k -= 1; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k += 1; v[k] = q; z[k] = s; z[k + 1] = 1e20;
  }
  k = 0;
  for (let q = 0; q < n; q += 1) {
    while (z[k + 1] < q) k += 1;
    const dx = q - v[k]; d[q] = dx * dx + f[v[k]];
  }
}
function signedDistance(mask, w, h) {
  const INF = 1e12, n = w * h;
  const distTo = (wantFg) => {
    const g = new Float32Array(n);
    const f = new Float32Array(Math.max(w, h)), d = new Float32Array(Math.max(w, h));
    const v = new Int32Array(Math.max(w, h)), z = new Float32Array(Math.max(w, h) + 1);
    for (let x = 0; x < w; x += 1) {
      for (let y = 0; y < h; y += 1) f[y] = (!!mask[y * w + x]) === wantFg ? 0 : INF;
      edt1d(f, d, h, v, z);
      for (let y = 0; y < h; y += 1) g[y * w + x] = d[y];
    }
    const out = new Float32Array(n);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) f[x] = g[y * w + x];
      edt1d(f, d, w, v, z);
      for (let x = 0; x < w; x += 1) out[y * w + x] = Math.sqrt(Math.min(d[x], INF));
    }
    return out;
  };
  const inside = distTo(false); // distance to background (for fg pixels)
  const outside = distTo(true); // distance to foreground (for bg pixels)
  const sdf = new Float32Array(n);
  for (let i = 0; i < n; i += 1) sdf[i] = mask[i] ? inside[i] - 0.5 : -(outside[i] - 0.5);
  return sdf;
}
function sampleBilinear(a, w, h, x, y) {
  x = clamp(x, 0, w - 1); y = clamp(y, 0, h - 1);
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1);
  const fx = x - x0, fy = y - y0;
  return (a[y0 * w + x0] * (1 - fx) + a[y0 * w + x1] * fx) * (1 - fy)
       + (a[y1 * w + x0] * (1 - fx) + a[y1 * w + x1] * fx) * fy;
}

// views: [{ depth: Uint8Array (w*h, 0..255, bigger = nearer), mask: Uint8Array, w, h, angle }]
// opts: { resolution, extent, depthRange, tolerance, atlasCols }
function fuseViews(views, opts) {
  const R = opts.resolution || 64;
  const extent = opts.extent || 1;
  const depthRange = opts.depthRange || 0.62;
  const tol = opts.tolerance === undefined ? 0.06 : opts.tolerance;

  const step = extent / R;
  const origin = -extent / 2 + step / 2;

  // Each view's depth is relative to that photo, so a shared scale is needed or the
  // carving eats the object. Depth Anything gives no metric, so each view is scaled to
  // its own silhouette width: an object is roughly as deep as it is wide.
  const prep = views.map((v) => {
    // a view may come without a depth map (the silhouette-carved 360 path has no
    // depth at all); a flat mid-grey depth keeps the maths valid
    if (!v.depth) v = { ...v, depth: new Uint8Array(v.w * v.h).fill(128) };
    let lo = 255;
    let hi = 0;
    let minX = v.w;
    let maxX = -1;
    for (let y = 0; y < v.h; y += 1) {
      for (let x = 0; x < v.w; x += 1) {
        const i = y * v.w + x;
        if (!v.mask[i]) continue;
        if (v.depth[i] < lo) lo = v.depth[i];
        if (v.depth[i] > hi) hi = v.depth[i];
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
    const widthFraction = maxX >= minX ? (maxX - minX + 1) / v.w : 0.5;
    const worldWidth = clamp(widthFraction, 0.15, 1) * extent;
    const target = clamp(worldWidth * (opts.depthRatio || 0.75), 0.12, extent);
    let colorMean = 0;
    if (v.color) {
      let lum = 0; let ln = 0;
      for (let i = 0; i < v.w * v.h; i += 3) {
        if (!v.mask[i]) continue;
        lum += 0.299 * v.color[i * 4] + 0.587 * v.color[i * 4 + 1] + 0.114 * v.color[i * 4 + 2]; ln += 1;
      }
      colorMean = ln ? lum / ln : 0;
    }
    return {
      depth: v.depth,
      mask: v.mask,
      color: v.color || null,
      colorMean,
      w: v.w,
      h: v.h,
      angle: v.angle,
      lo,
      span: Math.max(1, hi - lo),
      // a view facing a flat surface has almost no depth variation: its depth says
      // nothing about where the surface is, so carve on its silhouette only
      flat: hi - lo < 6,
      scale: target,
      cos: Math.cos(v.angle),
      sin: Math.sin(v.angle),
      sdf: opts.sdf === false ? null : signedDistance(v.mask, v.w, v.h),
    };
  });

  const solid = new Uint8Array(R * R * R);
  if (opts.solid && opts.solid.length === solid.length) solid.set(opts.solid);
  const idx = (x, y, z) => (z * R + y) * R + x;

  for (let z = 0; z < (opts.solid ? 0 : R); z += 1) {
    const pz = origin + z * step;
    for (let y = 0; y < R; y += 1) {
      const py = origin + y * step;
      for (let x = 0; x < R; x += 1) {
        const px = origin + x * step;
        let inside = 1;
        for (let k = 0; k < prep.length; k += 1) {
          const v = prep[k];
          // camera sits at +forward looking back at the origin
          const depthAxis = px * v.sin + pz * v.cos;
          const rightAxis = px * v.cos - pz * v.sin;
          const u = rightAxis / extent + 0.5;
          const t = py / extent + 0.5;
          if (u < 0 || u > 1 || t < 0 || t > 1) { inside = 0; break; }
          const sx = Math.round(u * (v.w - 1));
          const sy = Math.round((1 - t) * (v.h - 1));
          const si = sy * v.w + sx;
          if (!v.mask[si]) { inside = 0; break; }
          if (!v.flat) {
            const surface = ((v.depth[si] - v.lo) / v.span - 0.5) * v.scale;
            // a voxel behind the observed surface in any view cannot be part of the object
            if (depthAxis > surface + tol) { inside = 0; break; }
          }
        }
        if (inside && opts.top) {
          const tu = px / extent + 0.5;
          const tw = pz / extent + 0.5;
          if (tu < 0 || tu > 1 || tw < 0 || tw > 1) inside = 0;
          else if (!opts.top.m[Math.round(tw * (opts.top.h - 1)) * opts.top.w + Math.round(tu * (opts.top.w - 1))]) inside = 0;
        }
        solid[idx(x, y, z)] = inside;
      }
    }
  }

  // Fill enclosed cavities: flood the empty space from the grid border;
  // empty voxels the flood cannot reach are inside the solid (a silhouette
  // disagreement pocket), and leaving them makes an inner shell that shows
  // through every opening. Real through-holes (mug handle loop) stay open
  // because the flood reaches them.
  if (opts.fillHoles !== false) {
    const seen = new Uint8Array(solid.length);
    const stack = new Int32Array(solid.length);
    let sp = 0;
    const push = (i) => { if (!solid[i] && !seen[i]) { seen[i] = 1; stack[sp++] = i; } };
    for (let y = 0; y < R; y += 1) for (let x = 0; x < R; x += 1) { push(idx(x, y, 0)); push(idx(x, y, R - 1)); }
    for (let z = 0; z < R; z += 1) for (let x = 0; x < R; x += 1) { push(idx(x, 0, z)); push(idx(x, R - 1, z)); }
    for (let z = 0; z < R; z += 1) for (let y = 0; y < R; y += 1) { push(idx(0, y, z)); push(idx(R - 1, y, z)); }
    while (sp > 0) {
      const i = stack[--sp];
      const x = i % R; const y = ((i - x) / R) % R; const z = (i - x - y * R) / (R * R);
      if (x > 0) push(i - 1);
      if (x < R - 1) push(i + 1);
      if (y > 0) push(i - R);
      if (y < R - 1) push(i + R);
      if (z > 0) push(i - R * R);
      if (z < R - 1) push(i + R * R);
    }
    for (let i = 0; i < solid.length; i += 1) if (!solid[i] && !seen[i]) solid[i] = 1;
  }

  /* Space carving (Kutulakos & Seitz, "A Theory of Shape by Space Carving",
     2000 — algorithm implemented from the paper, no code copied; see
     KNOWLEDGE.md). The visual hull can never recover a concavity no
     silhouette shows; photo-consistency can: a surface voxel that is
     visible in several photos must show (nearly) the same colour in all of
     them. Voxels whose visible colours disagree in chromaticity (robust to
     shading/exposure; each view is also exposure-normalised to the set
     median) are carved, pass by pass, so grooves and hollows open up.
     Guards: needs >=3 coloured views, only surface voxels carve, and a pass
     that would remove >12% of the solid aborts (bad registration must not
     eat the model). */
  const surfaceVoxels = () => {
    const list = [];
    for (let z = 0; z < R; z += 1) for (let y = 0; y < R; y += 1) for (let x = 0; x < R; x += 1) {
      const i = idx(x, y, z);
      if (!solid[i]) continue;
      if (x === 0 || y === 0 || z === 0 || x === R - 1 || y === R - 1 || z === R - 1
        || !solid[i - 1] || !solid[i + 1] || !solid[i - R] || !solid[i + R] || !solid[i - R * R] || !solid[i + R * R]) list.push(i);
    }
    return list;
  };
  // frontmost solid depth per pixel per view (orthographic turntable)
  const depthBuffers = (surf) => prep.map((v) => {
    const buf = new Float32Array(v.w * v.h).fill(-Infinity);
    for (const i of surf) {
      const x = i % R; const y = ((i - x) / R) % R; const z = (i - x - y * R) / (R * R);
      const px = origin + x * step; const py = origin + y * step; const pz = origin + z * step;
      const u = (px * v.cos - pz * v.sin) / extent + 0.5;
      const t = py / extent + 0.5;
      if (u < 0 || u > 1 || t < 0 || t > 1) continue;
      const sx = Math.round(u * (v.w - 1)); const sy = Math.round((1 - t) * (v.h - 1));
      const d = px * v.sin + pz * v.cos;
      const pi = sy * v.w + sx;
      if (d > buf[pi]) buf[pi] = d;
    }
    return buf;
  });
  let spaceCarved = 0;
  const coloured = prep.filter((v) => v.color && v.colorMean > 0);
  if (opts.spaceCarve !== false && coloured.length >= 3 && !opts.solid) {
    const means = coloured.map((v) => v.colorMean).sort((a, b) => a - b);
    const med = means[means.length >> 1] || 128;
    for (const v of prep) v.gain = v.colorMean > 0 ? clamp(med / v.colorMean, 0.8, 1.25) : 1;
    const thresh = opts.spaceCarveThresh === undefined ? 0.14 : opts.spaceCarveThresh;
    let solidCount = 0;
    for (let i = 0; i < solid.length; i += 1) solidCount += solid[i];
    for (let pass = 0; pass < (opts.spaceCarvePasses || 10); pass += 1) {
      const surf = surfaceVoxels();
      const bufs = depthBuffers(surf);
      const toCarve = [];
      for (const i of surf) {
        const x = i % R; const y = ((i - x) / R) % R; const z = (i - x - y * R) / (R * R);
        const px = origin + x * step; const py = origin + y * step; const pz = origin + z * step;
        // surface normal from empty neighbours: only views this surface
        // actually faces may vote — grazing views project onto a different
        // point of a textured surface and would carve false holes
        let nx = (x > 0 && !solid[i - 1] ? -1 : 0) + (x < R - 1 && !solid[i + 1] ? 1 : 0);
        let ny = (y > 0 && !solid[i - R] ? -1 : 0) + (y < R - 1 && !solid[i + R] ? 1 : 0);
        let nz = (z > 0 && !solid[i - R * R] ? -1 : 0) + (z < R - 1 && !solid[i + R * R] ? 1 : 0);
        const nl = Math.hypot(nx, ny, nz) || 1;
        nx /= nl; ny /= nl; nz /= nl;
        if (Math.abs(ny) > 0.45) continue; // top/bottom: horizontal cameras cannot judge colour there
        let n = 0;
        const lo = [1, 1, 1]; const hi = [0, 0, 0];
        for (let k = 0; k < prep.length; k += 1) {
          const v = prep[k];
          if (!v.color) continue;
          if ((nx * v.sin + nz * v.cos) < -0.6) continue; // surface faces away/grazing
          const u = (px * v.cos - pz * v.sin) / extent + 0.5;
          const t = py / extent + 0.5;
          if (u < 0.01 || u > 0.99 || t < 0.01 || t > 0.99) continue;
          const sx = Math.round(u * (v.w - 1)); const sy = Math.round((1 - t) * (v.h - 1));
          const pi = sy * v.w + sx;
          if (!v.mask[pi]) continue;
          const d = px * v.sin + pz * v.cos;
          if (d < bufs[k][pi] - step * 1.6) continue; // occluded in this view
          const r = v.color[pi * 4] * v.gain; const g = v.color[pi * 4 + 1] * v.gain; const b = v.color[pi * 4 + 2] * v.gain;
          const sum = r + g + b;
          if (sum < 24) continue; // near-black: chromaticity is noise
          const cr = r / sum; const cg = g / sum; const cb = b / sum;
          if (cr < lo[0]) lo[0] = cr; if (cr > hi[0]) hi[0] = cr;
          if (cg < lo[1]) lo[1] = cg; if (cg > hi[1]) hi[1] = cg;
          if (cb < lo[2]) lo[2] = cb; if (cb > hi[2]) hi[2] = cb;
          n += 1;
        }
        if (n >= 3 && Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) > thresh) toCarve.push(i);
      }
      if (!toCarve.length) break;
      if (toCarve.length > solidCount * 0.12) break; // registration failure, keep hull
      for (const i of toCarve) solid[i] = 0;
      spaceCarved += toCarve.length;
      solidCount -= toCarve.length;
    }
    if (spaceCarved) {
      // drop shells the carving disconnected (<1% of the largest component)
      const comp = new Int32Array(solid.length).fill(-1);
      const sizes = [];
      const stack = new Int32Array(solid.length);
      for (let s0 = 0; s0 < solid.length; s0 += 1) {
        if (!solid[s0] || comp[s0] !== -1) continue;
        const id = sizes.length; let count = 0; let sp = 0;
        stack[sp++] = s0; comp[s0] = id;
        while (sp > 0) {
          const i = stack[--sp]; count += 1;
          const x = i % R; const y = ((i - x) / R) % R; const z = (i - x - y * R) / (R * R);
          const nb = [x > 0 ? i - 1 : -1, x < R - 1 ? i + 1 : -1, y > 0 ? i - R : -1, y < R - 1 ? i + R : -1, z > 0 ? i - R * R : -1, z < R - 1 ? i + R * R : -1];
          for (const j of nb) if (j >= 0 && solid[j] && comp[j] === -1) { comp[j] = id; stack[sp++] = j; }
        }
        sizes.push(count);
      }
      const biggest = sizes.length ? Math.max(...sizes) : 0;
      for (let i = 0; i < solid.length; i += 1) {
        if (solid[i] && sizes[comp[i]] < Math.max(8, biggest * 0.01)) solid[i] = 0;
      }
    }
  }
  // occlusion buffers for texture view choice (only worth it with colours)
  const texBufs = coloured.length >= 2 ? depthBuffers(surfaceVoxels()) : null;

  // Smooth the binary voxel field before extracting the surface: a separable
  // [1,2,1]/4 blur (opts.fieldSmooth passes, default 1, 0 disables) turns the
  // 0/1 steps into a ramp, and surface nets below places each vertex at the
  // interpolated iso=0.5 crossing instead of the edge midpoint. That kills the
  // voxel staircase/banding at the source. One pass keeps a 2-voxel wall
  // (profile 0,1,1,0 -> 0.25,0.75,0.75,0.25) and only melts 1-voxel fins.
  // SDF field (default): min over views of the silhouette signed distance at
  // the voxel's projection, in world units, intersected (min) with the depth
  // half-space and the binary solid. Iso level is then 0, not 0.5.
  const useSdf = opts.sdf !== false && prep.every((v) => v.sdf);
  let iso = 0.5;
  let field;
  if (useSdf) {
    iso = 0;
    field = new Float32Array(R * R * R);
    for (let z = 0; z < R; z += 1) {
      const pz = origin + z * step;
      for (let y = 0; y < R; y += 1) {
        const py = origin + y * step;
        for (let x = 0; x < R; x += 1) {
          const px = origin + x * step;
          let f = opts.solid ? (solid[idx(x, y, z)] ? step : -step) : Infinity;
          for (let k = 0; k < prep.length; k += 1) {
            const v = prep[k];
            const u = (px * v.cos - pz * v.sin) / extent + 0.5;
            const t = py / extent + 0.5;
            const d = sampleBilinear(v.sdf, v.w, v.h, u * (v.w - 1), (1 - t) * (v.h - 1)) / v.w * extent;
            if (d < f) f = d;
            if (!v.flat) {
              const sx = clamp(Math.round(u * (v.w - 1)), 0, v.w - 1);
              const sy = clamp(Math.round((1 - t) * (v.h - 1)), 0, v.h - 1);
              const si = sy * v.w + sx;
              if (v.mask[si]) {
                const surface = ((v.depth[si] - v.lo) / v.span - 0.5) * v.scale;
                const dd = surface + tol - (px * v.sin + pz * v.cos);
                if (dd < f) f = dd;
              }
            }
          }
          // space-carved voxels are empty even though every silhouette SDF
          // still calls them inside: cap the field below iso there
          if (spaceCarved && !solid[idx(x, y, z)]) f = Math.min(f, -step * 0.5);
          field[idx(x, y, z)] = f;
        }
      }
    }
  } else {
    field = Float32Array.from(solid);
  }
  const fieldPasses = useSdf ? 0 : (opts.fieldSmooth === undefined ? 1 : opts.fieldSmooth);
  for (let pass = 0; pass < fieldPasses; pass += 1) {
    for (const stride of [1, R, R * R]) {
      const src = field;
      const dst = new Float32Array(src.length);
      for (let z = 0; z < R; z += 1) {
        for (let y = 0; y < R; y += 1) {
          for (let x = 0; x < R; x += 1) {
            const i = idx(x, y, z);
            const lo = (stride === 1 && x === 0) || (stride === R && y === 0) || (stride === R * R && z === 0) ? 0 : src[i - stride];
            const hi = (stride === 1 && x === R - 1) || (stride === R && y === R - 1) || (stride === R * R && z === R - 1) ? 0 : src[i + stride];
            dst[i] = (lo + 2 * src[i] + hi) / 4;
          }
        }
      }
      field = dst;
    }
  }
  const fieldAt = (x, y, z) => field[idx(x, y, z)];

  // surface nets: one vertex per cell that straddles the boundary, quads per crossed edge
  const cellVertex = new Int32Array((R - 1) * (R - 1) * (R - 1)).fill(-1);
  const cidx = (x, y, z) => (z * (R - 1) + y) * (R - 1) + x;
  const positions = [];
  const corner = (x, y, z) => (fieldAt(x, y, z) >= iso ? 1 : 0);
  const CORNERS = [
    [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0],
    [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1],
  ];
  const EDGES = [
    [0, 1], [2, 3], [4, 5], [6, 7],
    [0, 2], [1, 3], [4, 6], [5, 7],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];

  for (let z = 0; z < R - 1; z += 1) {
    for (let y = 0; y < R - 1; y += 1) {
      for (let x = 0; x < R - 1; x += 1) {
        let mask = 0;
        for (let c = 0; c < 8; c += 1) {
          const o = CORNERS[c];
          if (corner(x + o[0], y + o[1], z + o[2])) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;
        let sx = 0;
        let sy = 0;
        let sz = 0;
        let count = 0;
        for (let e = 0; e < 12; e += 1) {
          const a = EDGES[e][0];
          const b = EDGES[e][1];
          const ina = (mask >> a) & 1;
          const inb = (mask >> b) & 1;
          if (ina === inb) continue;
          const ca = CORNERS[a];
          const cb = CORNERS[b];
          // interpolated iso crossing along the edge, not the midpoint: this is
          // where the field smoothing turns into a smooth surface
          const fa = fieldAt(x + ca[0], y + ca[1], z + ca[2]);
          const fb = fieldAt(x + cb[0], y + cb[1], z + cb[2]);
          const t = fb !== fa ? clamp((iso - fa) / (fb - fa), 0, 1) : 0.5;
          sx += ca[0] + (cb[0] - ca[0]) * t;
          sy += ca[1] + (cb[1] - ca[1]) * t;
          sz += ca[2] + (cb[2] - ca[2]) * t;
          count += 1;
        }
        if (!count) continue;
        cellVertex[cidx(x, y, z)] = positions.length / 3;
        positions.push(
          origin + (x + sx / count) * step,
          origin + (y + sy / count) * step,
          origin + (z + sz / count) * step
        );
      }
    }
  }

  const indices = [];
  const getV = (x, y, z) => {
    if (x < 0 || y < 0 || z < 0 || x >= R - 1 || y >= R - 1 || z >= R - 1) return -1;
    return cellVertex[cidx(x, y, z)];
  };
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) indices.push(a, c, b, a, d, c);
    else indices.push(a, b, c, a, c, d);
  };

  for (let z = 0; z < R; z += 1) {
    for (let y = 0; y < R; y += 1) {
      for (let x = 0; x < R; x += 1) {
        const s0 = corner(x, y, z);
        if (x < R - 1 && y > 0 && z > 0) {
          const s1 = corner(x + 1, y, z);
          if (s0 !== s1) {
            quad(getV(x, y - 1, z - 1), getV(x, y, z - 1), getV(x, y, z), getV(x, y - 1, z), s0 === 1);
          }
        }
        if (y < R - 1 && x > 0 && z > 0) {
          const s1 = corner(x, y + 1, z);
          if (s0 !== s1) {
            quad(getV(x - 1, y, z - 1), getV(x - 1, y, z), getV(x, y, z), getV(x, y, z - 1), s0 === 1);
          }
        }
        if (z < R - 1 && x > 0 && y > 0) {
          const s1 = corner(x, y, z + 1);
          if (s0 !== s1) {
            quad(getV(x - 1, y - 1, z), getV(x, y - 1, z), getV(x, y, z), getV(x - 1, y, z), s0 === 1);
          }
        }
      }
    }
  }

  // normals + per-vertex texture coordinate from the view that faces the vertex best
  const pos = new Float32Array(positions);
  const normals = new Float32Array(pos.length);
  for (let t = 0; t < indices.length; t += 3) {
    const ia = indices[t] * 3;
    const ib = indices[t + 1] * 3;
    const ic = indices[t + 2] * 3;
    const e1x = pos[ib] - pos[ia], e1y = pos[ib + 1] - pos[ia + 1], e1z = pos[ib + 2] - pos[ia + 2];
    const e2x = pos[ic] - pos[ia], e2y = pos[ic + 1] - pos[ia + 1], e2z = pos[ic + 2] - pos[ia + 2];
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    for (const i of [ia, ib, ic]) {
      normals[i] += nx;
      normals[i + 1] += ny;
      normals[i + 2] += nz;
    }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const l = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    normals[i] /= l;
    normals[i + 1] /= l;
    normals[i + 2] /= l;
  }

  const cols = opts.atlasCols || Math.ceil(Math.sqrt(prep.length));
  const rows = Math.ceil(prep.length / cols);

  // Per-face UVs: every triangle picks ONE view (from its own face normal) and
  // its three vertices are duplicated, so no triangle can interpolate across
  // atlas cells - the old per-vertex choice let neighbouring vertices pick
  // different cells and streaked the whole atlas across single triangles.
  // Cell k still holds view k (col = k % cols, row = floor(k / cols)).
  // NOTE: the returned mesh is therefore non-welded (3 vertices per triangle,
  // sequential indices). Smooth normals are copied onto the duplicates, so
  // shading stays smooth; anything that smooths/despikes by connectivity must
  // weld by position first (m360.smoothMesh/despike already do).
  const triCount = indices.length / 3;
  const outPos = new Float32Array(triCount * 9);
  const outNor = new Float32Array(triCount * 9);
  const outUv = new Float32Array(triCount * 6);
  const outIdx = new Uint32Array(triCount * 3);
  for (let t = 0; t < triCount; t += 1) {
    const ia = indices[t * 3] * 3;
    const ib = indices[t * 3 + 1] * 3;
    const ic = indices[t * 3 + 2] * 3;
    const e1x = pos[ib] - pos[ia], e1y = pos[ib + 1] - pos[ia + 1], e1z = pos[ib + 2] - pos[ia + 2];
    const e2x = pos[ic] - pos[ia], e2y = pos[ic + 1] - pos[ia + 1], e2z = pos[ic + 2] - pos[ia + 2];
    let nx = e1y * e2z - e1z * e2y;
    let ny = e1z * e2x - e1x * e2z;
    let nz = e1x * e2y - e1y * e2x;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    const cx = (pos[ia] + pos[ib] + pos[ic]) / 3;
    const cy = (pos[ia + 1] + pos[ib + 1] + pos[ic + 1]) / 3;
    const cz = (pos[ia + 2] + pos[ib + 2] + pos[ic + 2]) / 3;
    let best = 0;
    let bestScore = -Infinity;
    for (let k = 0; k < prep.length; k += 1) {
      const v = prep[k];
      // facing the camera means the face normal points back along the view direction
      let score = -(nx * v.sin + nz * v.cos);
      const u = (cx * v.cos - cz * v.sin) / extent + 0.5;
      const tt = cy / extent + 0.5;
      if (u > 0.02 && u < 0.98 && tt > 0.02 && tt < 0.98) {
        score += 0.15;
        // prefer a view whose silhouette actually covers the centroid (this is
        // what decides top/bottom faces, where every view scores ~0 on facing)
        const sx = clamp(Math.round(u * (v.w - 1)), 0, v.w - 1);
        const sy = clamp(Math.round((1 - tt) * (v.h - 1)), 0, v.h - 1);
        if (v.mask[sy * v.w + sx]) score += 0.1;
        // occlusion: a face hidden behind the solid in this view must not be
        // painted from it (view selection by facing x visibility, the
        // OpenMVS/Meshroom texturing rule — learn-from, own code)
        if (texBufs) {
          const cd = cx * v.sin + cz * v.cos;
          if (cd < texBufs[k][sy * v.w + sx] - step * 2.5) score -= 0.7;
        }
      }
      // slight preference for views seeing the face near their centre, where
      // the photo is least foreshortened
      score -= 0.05 * Math.abs(u - 0.5);
      if (score > bestScore) {
        bestScore = score;
        best = k;
      }
    }
    const v = prep[best];
    const col = best % cols;
    const row = Math.floor(best / cols);
    const corners = [ia, ib, ic];
    for (let c = 0; c < 3; c += 1) {
      const src = corners[c];
      const dst = (t * 3 + c) * 3;
      outPos[dst] = pos[src];
      outPos[dst + 1] = pos[src + 1];
      outPos[dst + 2] = pos[src + 2];
      outNor[dst] = normals[src];
      outNor[dst + 1] = normals[src + 1];
      outNor[dst + 2] = normals[src + 2];
      let u = 0.5;
      let tt = 0.5;
      if (v) {
        u = (pos[src] * v.cos - pos[src + 2] * v.sin) / extent + 0.5;
        tt = pos[src + 1] / extent + 0.5;
      }
      // inset a hair inside the cell so filtering never bleeds the next photo
      const uvIndex = (t * 3 + c) * 2;
      outUv[uvIndex] = (col + clamp(u, 0.002, 0.998)) / cols;
      // atlas rows run top to bottom, mesh v runs bottom to top
      outUv[uvIndex + 1] = 1 - (row + clamp(1 - tt, 0.002, 0.998)) / rows;
      outIdx[t * 3 + c] = t * 3 + c;
    }
  }

  return {
    positions: outPos,
    normals: outNor,
    uvs: outUv,
    indices: outIdx,
    atlas: { cols, rows, count: prep.length },
    perFaceUV: true,
    spaceCarved,
  };
}

export { fuseViews };
