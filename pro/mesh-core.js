// Lite3D Pro - mesh core (pure JS, runs in a Web Worker)
//
// A single photo becomes a closed shell: a front surface driven by the depth
// map, a flat back plate, and a side wall that stitches the two along the
// silhouette. Rim vertices keep their own depth (they are NOT pushed back to
// the back plane) so the front surface stays smooth right up to the cut, and
// the wall is a short, clean band instead of a stretched sheet.

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function blur(src, w, h, passes) {
  let a = src;
  let b = new Float32Array(src.length);
  for (let p = 0; p < passes; p += 1) {
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const i = y * w + x;
        let sum = 0;
        let count = 0;
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            sum += a[ny * w + nx];
            count += 1;
          }
        }
        b[i] = sum / count;
      }
    }
    const swap = a;
    a = b;
    b = swap;
  }
  return a;
}

// background = the far part of the depth map; keep the largest connected blob only.
function depthMask(depth, w, h, pct) {
  let min = 255;
  let max = 0;
  for (let i = 0; i < depth.length; i += 1) {
    if (depth[i] < min) min = depth[i];
    if (depth[i] > max) max = depth[i];
  }
  const cut = min + (max - min) * pct;
  const keep = new Uint8Array(w * h);
  for (let i = 0; i < depth.length; i += 1) keep[i] = depth[i] > cut ? 1 : 0;

  const label = new Int32Array(w * h).fill(-1);
  const stack = [];
  let bestLabel = -1;
  let bestSize = 0;
  let current = 0;
  for (let start = 0; start < keep.length; start += 1) {
    if (!keep[start] || label[start] !== -1) continue;
    let size = 0;
    label[start] = current;
    stack.push(start);
    while (stack.length) {
      const index = stack.pop();
      size += 1;
      const x = index % w;
      const y = (index - x) / w;
      const neighbours = [
        x > 0 ? index - 1 : -1,
        x < w - 1 ? index + 1 : -1,
        y > 0 ? index - w : -1,
        y < h - 1 ? index + w : -1,
      ];
      for (const next of neighbours) {
        if (next < 0 || !keep[next] || label[next] !== -1) continue;
        label[next] = current;
        stack.push(next);
      }
    }
    if (size > bestSize) {
      bestSize = size;
      bestLabel = current;
    }
    current += 1;
  }
  if (bestLabel < 0) return new Uint8Array(w * h).fill(255);

  const subject = new Uint8Array(w * h);
  for (let i = 0; i < label.length; i += 1) subject[i] = label[i] === bestLabel ? 1 : 0;

  const outside = new Uint8Array(w * h);
  const queue = [];
  for (let x = 0; x < w; x += 1) {
    for (const index of [x, (h - 1) * w + x]) {
      if (!subject[index] && !outside[index]) {
        outside[index] = 1;
        queue.push(index);
      }
    }
  }
  for (let y = 0; y < h; y += 1) {
    for (const index of [y * w, y * w + w - 1]) {
      if (!subject[index] && !outside[index]) {
        outside[index] = 1;
        queue.push(index);
      }
    }
  }
  while (queue.length) {
    const index = queue.pop();
    const x = index % w;
    const y = (index - x) / w;
    const neighbours = [
      x > 0 ? index - 1 : -1,
      x < w - 1 ? index + 1 : -1,
      y > 0 ? index - w : -1,
      y < h - 1 ? index + w : -1,
    ];
    for (const next of neighbours) {
      if (next < 0 || subject[next] || outside[next]) continue;
      outside[next] = 1;
      queue.push(next);
    }
  }
  const filled = new Uint8Array(w * h);
  for (let i = 0; i < filled.length; i += 1) filled[i] = outside[i] ? 0 : 255;

  // open: erode then dilate, to drop specks and smooth the rim
  const eroded = new Uint8Array(w * h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      if (!filled[i]) continue;
      const edge =
        x === 0 || y === 0 || x === w - 1 || y === h - 1 ||
        !filled[i - 1] || !filled[i + 1] || !filled[i - w] || !filled[i + w];
      eroded[i] = edge ? 0 : 255;
    }
  }
  const dilated = new Uint8Array(w * h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      if (eroded[i]) {
        dilated[i] = 255;
        continue;
      }
      const near =
        (x > 0 && eroded[i - 1]) || (x < w - 1 && eroded[i + 1]) ||
        (y > 0 && eroded[i - w]) || (y < h - 1 && eroded[i + w]);
      dilated[i] = near ? 255 : 0;
    }
  }
  return dilated;
}

function sampleField(src, sw, sh, u, v, scale = 1) {
  const sx = clamp(u * (sw - 1), 0, sw - 1);
  const sy = clamp((1 - v) * (sh - 1), 0, sh - 1);
  const x0 = Math.floor(sx);
  const y0 = Math.floor(sy);
  const x1 = Math.min(sw - 1, x0 + 1);
  const y1 = Math.min(sh - 1, y0 + 1);
  const fx = sx - x0;
  const fy = sy - y0;
  const top = src[y0 * sw + x0] * (1 - fx) + src[y0 * sw + x1] * fx;
  const bottom = src[y1 * sw + x0] * (1 - fx) + src[y1 * sw + x1] * fx;
  return (top * (1 - fy) + bottom * fy) / scale;
}

function buildMesh(depth, dw, dh, mask, strength, smooth, segments, bevel = 0.05, frameBevel = 0.22, mirror = false) {
  const N = segments;
  const size = N + 1;
  const field = new Float32Array(size * size);
  const maskField = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = x / N;
      const v = y / N;
      const i = y * size + x;
      field[i] = sampleField(depth, dw, dh, u, v, 255);
      maskField[i] = mask ? sampleField(mask, dw, dh, u, v, 255) : 1;
    }
  }
  const blurred = blur(field, size, size, Math.round(smooth));

  const inside = new Uint8Array(size * size);
  for (let i = 0; i < maskField.length; i += 1) inside[i] = maskField[i] > 0.5 ? 1 : 0;

  // a cell is part of the surface only when all four corners are inside
  const filled = new Uint8Array(N * N);
  const used = new Uint8Array(size * size);
  for (let y = 0; y < N; y += 1) {
    for (let x = 0; x < N; x += 1) {
      const a = y * size + x;
      const b = a + 1;
      const c = a + size;
      const d = c + 1;
      if (!inside[a] || !inside[b] || !inside[c] || !inside[d]) continue;
      filled[y * N + x] = 1;
      used[a] = 1; used[b] = 1; used[c] = 1; used[d] = 1;
    }
  }

  // Thin structures are shards, not shape: a mask edge a couple of cells wide
  // mirrors into a fan of flying slivers. Erode anything thinner than 2% of the
  // grid, then drop islands smaller than 2% of the main body.
  {
    const dist = new Int32Array(size * size).fill(-1);
    const q = [];
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const i = y * size + x;
        if (!used[i]) { dist[i] = 0; q.push(i); }
      }
    }
    for (let head = 0; head < q.length; head += 1) {
      const i = q[head];
      const x = i % size;
      const y = (i - x) / size;
      const nb = [x > 0 ? i - 1 : -1, x < size - 1 ? i + 1 : -1, y > 0 ? i - size : -1, y < size - 1 ? i + size : -1];
      for (const nx of nb) {
        if (nx < 0 || dist[nx] !== -1) continue;
        dist[nx] = dist[i] + 1;
        q.push(nx);
      }
    }
    const minThick = Math.max(1, Math.round(size * 0.02));
    for (let y = 0; y < N; y += 1) {
      for (let x = 0; x < N; x += 1) {
        if (!filled[y * N + x]) continue;
        const a = y * size + x; const b = a + 1; const c = a + size; const d = c + 1;
        const thick = Math.min(dist[a], dist[b], dist[c], dist[d]);
        if (thick < minThick) filled[y * N + x] = 0;
      }
    }
    // largest connected body only, plus anything at least 2% of it
    const comp = new Int32Array(N * N).fill(-1);
    const sizes = [];
    for (let start = 0; start < N * N; start += 1) {
      if (!filled[start] || comp[start] !== -1) continue;
      const id = sizes.length;
      let n2 = 0;
      const st2 = [start];
      comp[start] = id;
      while (st2.length) {
        const i = st2.pop();
        n2 += 1;
        const x = i % N;
        const y = (i - x) / N;
        const nb = [x > 0 ? i - 1 : -1, x < N - 1 ? i + 1 : -1, y > 0 ? i - N : -1, y < N - 1 ? i + N : -1];
        for (const j of nb) {
          if (j < 0 || !filled[j] || comp[j] !== -1) continue;
          comp[j] = id;
          st2.push(j);
        }
      }
      sizes.push(n2);
    }
    const biggest = sizes.length ? Math.max(...sizes) : 0;
    for (let i = 0; i < N * N; i += 1) {
      if (!filled[i]) continue;
      if (sizes[comp[i]] < biggest * 0.02) filled[i] = 0;
    }
    // a cell needs four filled corners to survive
    used.fill(0);
    for (let y = 0; y < N; y += 1) {
      for (let x = 0; x < N; x += 1) {
        if (!filled[y * N + x]) continue;
        const a = y * size + x;
        used[a] = 1; used[a + 1] = 1; used[a + size] = 1; used[a + size + 1] = 1;
      }
    }
  }

  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < blurred.length; i += 1) {
    if (!used[i]) continue;
    if (blurred[i] < min) min = blurred[i];
    if (blurred[i] > max) max = blurred[i];
  }
  if (!Number.isFinite(min) || !Number.isFinite(max) || max - min < 1e-6) {
    min = 0;
    max = 1;
  }
  const span = max - min;
  const aspect = dw / dh;

  // raw depth per vertex
  const zRaw = new Float32Array(size * size);
  let zMin = Infinity;
  for (let i = 0; i < blurred.length; i += 1) {
    if (!used[i]) continue;
    const value = clamp((blurred[i] - min) / span, 0, 1);
    zRaw[i] = (value - 0.5) * strength + 0.08 * strength;
    if (zRaw[i] < zMin) zMin = zRaw[i];
  }
  if (!Number.isFinite(zMin)) zMin = 0;
  const lip = Math.max(0.02 * strength, 0.006);
  // back plate sits just behind the lowest point of the surface: a thin, solid slab
  const backZ = zMin - lip;

  // Distance (in cells) from the silhouette. Where the photo cuts the subject
  // off (frame edge, a hard depth step) the surface curls back into the base
  // over a few cells instead of dropping as a single tall wall.
  const K = Math.max(3, Math.round(N * bevel));
  const KF = Math.max(K, Math.round(N * frameBevel));
  const dist = new Int32Array(size * size).fill(-1);
  const queue = [];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = y * size + x;
      if (!used[i]) continue;
      const edge =
        x === 0 || y === 0 || x === size - 1 || y === size - 1 ||
        !used[i - 1] || !used[i + 1] || !used[i - size] || !used[i + size];
      if (edge) {
        dist[i] = 0;
        queue.push(i);
      }
    }
  }
  // distance from the photo frame, where the subject is cut off rather than
  // ending on its own silhouette
  const frameDist = new Int32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      frameDist[y * size + x] = Math.min(x, y, size - 1 - x, size - 1 - y);
    }
  }
  for (let head = 0; head < queue.length; head += 1) {
    const i = queue[head];
    const d = dist[i];
    if (d >= K) continue;
    const x = i % size;
    const y = (i - x) / size;
    const neighbours = [
      x > 0 ? i - 1 : -1,
      x < size - 1 ? i + 1 : -1,
      y > 0 ? i - size : -1,
      y < size - 1 ? i + size : -1,
    ];
    for (const next of neighbours) {
      if (next < 0 || !used[next] || dist[next] !== -1) continue;
      dist[next] = d + 1;
      queue.push(next);
    }
  }

  const zf = new Float32Array(size * size);
  for (let i = 0; i < zRaw.length; i += 1) {
    if (!used[i]) continue;
    const d = dist[i] < 0 ? K : dist[i];
    const tMask = clamp(d / K, 0, 1);
    const tFrame = clamp(frameDist[i] / KF, 0, 1);
    const t = Math.min(tMask, tFrame);
    const s = t * t * (3 - 2 * t);
    zf[i] = zMin * (1 - s) + zRaw[i] * s;
  }

  const positions = [];
  const uvs = [];
  const frontMap = new Int32Array(size * size).fill(-1);
  const backMap = new Int32Array(size * size).fill(-1);
  const vertex = (map, i, z) => {
    if (map[i] < 0) {
      const x = i % size;
      const y = (i - x) / size;
      map[i] = positions.length / 3;
      positions.push((x / N - 0.5) * aspect, y / N - 0.5, z);
      uvs.push(x / N, y / N);
    }
    return map[i];
  };

  const indices = [];

  // front surface (+Z)
  for (let y = 0; y < N; y += 1) {
    for (let x = 0; x < N; x += 1) {
      if (!filled[y * N + x]) continue;
      const a = y * size + x;
      const b = a + 1;
      const c = a + size;
      const d = c + 1;
      const ia = vertex(frontMap, a, zf[a]);
      const ib = vertex(frontMap, b, zf[b]);
      const ic = vertex(frontMap, c, zf[c]);
      const id = vertex(frontMap, d, zf[d]);
      indices.push(ia, ib, ic, ib, id, ic);
    }
  }

  // the back is either a flat plate, or - in mirror mode - the front surface
  // reflected through z = 0, which makes the object symmetric front to back
  const bz = (i) => (mirror ? -zf[i] : backZ);
  // back plate (-Z)
  for (let y = 0; y < N; y += 1) {
    for (let x = 0; x < N; x += 1) {
      if (!filled[y * N + x]) continue;
      const a = y * size + x;
      const b = a + 1;
      const c = a + size;
      const d = c + 1;
      const ia = vertex(backMap, a, bz(a));
      const ib = vertex(backMap, b, bz(b));
      const ic = vertex(backMap, c, bz(c));
      const id = vertex(backMap, d, bz(d));
      indices.push(ia, ic, ib, ib, ic, id);
    }
  }

  // side wall: every cell edge whose neighbour cell is empty
  const isFilled = (x, y) => x >= 0 && y >= 0 && x < N && y < N && filled[y * N + x] === 1;
  const quad = (g0, g1, flip) => {
    const f0 = vertex(frontMap, g0, zf[g0]);
    const f1 = vertex(frontMap, g1, zf[g1]);
    const b0 = vertex(backMap, g0, bz(g0));
    const b1 = vertex(backMap, g1, bz(g1));
    if (flip) indices.push(f0, b1, f1, f0, b0, b1);
    else indices.push(f0, f1, b1, f0, b1, b0);
  };
  for (let y = 0; y < N; y += 1) {
    for (let x = 0; x < N; x += 1) {
      if (!filled[y * N + x]) continue;
      const a = y * size + x;
      if (!isFilled(x, y + 1)) quad(a + size, a + size + 1, false); // top edge, +Y
      if (!isFilled(x, y - 1)) quad(a, a + 1, true); // bottom edge, -Y
      if (!isFilled(x - 1, y)) quad(a, a + size, false); // left edge, -X
      if (!isFilled(x + 1, y)) quad(a + 1, a + size + 1, true); // right edge, +X
    }
  }

  // normals (area weighted)
  const normals = new Float32Array(positions.length);
  for (let t = 0; t < indices.length; t += 3) {
    const ia = indices[t] * 3;
    const ib = indices[t + 1] * 3;
    const ic = indices[t + 2] * 3;
    const ax = positions[ia], ay = positions[ia + 1], az = positions[ia + 2];
    const bx = positions[ib], by = positions[ib + 1], bz = positions[ib + 2];
    const cx = positions[ic], cy = positions[ic + 1], cz = positions[ic + 2];
    const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
    const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    normals[ia] += nx; normals[ia + 1] += ny; normals[ia + 2] += nz;
    normals[ib] += nx; normals[ib + 1] += ny; normals[ib + 2] += nz;
    normals[ic] += nx; normals[ic + 1] += ny; normals[ic + 2] += nz;
  }
  for (let i = 0; i < normals.length; i += 3) {
    const length = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    normals[i] /= length;
    normals[i + 1] /= length;
    normals[i + 2] /= length;
  }

  return {
    positions: new Float32Array(positions),
    normals,
    uvs: new Float32Array(uvs),
    indices: new Uint32Array(indices),
  };
}


/* ---------- full solid: inflate the silhouette, watertight, front + back ---------- */
// From the earlier build of this project: the silhouette is inflated by solving
// laplace(h) = -4 inside it, so a disc becomes a dome and a thin part stays thin,
// the rim is smoothed, and the rim's texture is pulled inward so the sides do not
// smear the outline pixels. That is a symmetric solid, not a relief.
// UVs are ALWAYS two-panel: front u in [0, 0.5], back u in [0.5, 1] with the
// back vertices duplicated - the texture must be a front|back two-panel image
// for every call, human or not. `detail` is a fraction of `thickness`.
function buildSolid(depth, dw, dh, mask, segments = 160, thickness = 0.85, detail = 0.12, human = false, flat = false) {
  if (human) thickness *= 0.82; // bodies are flatter than they are wide
  const aspect = dw / dh;
  const NX = Math.max(8, Math.round(aspect >= 1 ? segments : segments * aspect));
  const NY = Math.max(8, Math.round(aspect >= 1 ? segments / aspect : segments));
  const W = NX + 1, H = NY + 1, n = W * H;
  const inside = new Uint8Array(n);
  for (let y = 1; y < NY; y += 1)
    for (let x = 1; x < NX; x += 1)
      inside[y * W + x] = sampleField(mask, dw, dh, x / NX, y / NY, 255) > 0.5 ? 1 : 0;

  // a ragged mask edge (soft shadow, a stray pixel) becomes a torn rim with bits
  // floating beside it. Two erosion passes take every spur thinner than two cells.
  for (let pass = 0; pass < 3; pass += 1) {
    const prev = Uint8Array.from(inside);
    for (let y = 1; y < NY; y += 1) {
      for (let x = 1; x < NX; x += 1) {
        const i = y * W + x;
        if (!prev[i]) continue;
        if (!prev[i - 1] || !prev[i + 1] || !prev[i - W] || !prev[i + W]) inside[i] = 0;
      }
    }
  }

  // crumbs: a shadow can leave islands of mask floating beside the object. Keep the
  // largest body and anything at least 2% of it, drop the rest.
  {
    const comp = new Int32Array(n).fill(-1);
    const sizes = [];
    for (let start = 0; start < n; start += 1) {
      if (!inside[start] || comp[start] !== -1) continue;
      const id = sizes.length;
      let count = 0;
      const st = [start];
      comp[start] = id;
      while (st.length) {
        const i = st.pop();
        count += 1;
        const x = i % W;
        const y = (i - x) / W;
        const nb = [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1];
        for (const j of nb) {
          if (j < 0 || !inside[j] || comp[j] !== -1) continue;
          comp[j] = id;
          st.push(j);
        }
      }
      sizes.push(count);
    }
    const biggest = sizes.length ? Math.max(...sizes) : 0;
    for (let i = 0; i < n; i += 1) {
      if (!inside[i]) continue;
      if (sizes[comp[i]] < Math.max(12, biggest * 0.02)) inside[i] = 0;
    }
  }

  // Poisson inflation (laplacian h = -4): a disc becomes a true sphere, thin parts stay thin
  const h = new Float32Array(n);
  const omega = 2 / (1 + Math.sin(Math.PI / Math.max(W, H)));
  for (let it = 0; it < 400; it += 1)
    for (let i = W; i < n - W; i += 1)
      if (inside[i]) h[i] += omega * ((h[i - 1] + h[i + 1] + h[i - W] + h[i + W] + 4) / 4 - h[i]);

  // grid spacing in world units (model height is 1)
  const cell = 1 / NY;
  const half = new Float32Array(n);
  if (flat) {
    // a box is not a cushion: flat front and back faces, a straight wall, sharp
    // edges. thickness is the depth as a fraction of the object's own width.
    // (merged from live gh-pages v107 external work)
    const t = Math.max(0.01, thickness) * (dw / dh) * 0.5;
    for (let i = 0; i < n; i += 1) if (inside[i]) half[i] = t;
  } else {
    for (let i = 0; i < n; i += 1) if (inside[i]) half[i] = Math.sqrt(Math.max(0, h[i])) * cell * thickness;
  }

  // Fine surface detail from the depth map (high-pass only, so it cannot distort
  // the volume). `detail` is a fraction of the shell thickness, not an absolute
  // world size: detail=0.12 on a thin shell must not raise head-sized lumps.
  // The depth is bilateral-smoothed first (range kernel on depth itself, the
  // only guide available here) so noise inside a surface melts while a real
  // depth step (arm against torso, cup against table) stays a step - and the
  // bump is then damped near such steps and soft-capped by the local half
  // thickness, so detail can never outgrow the part it sits on.
  const bump = new Float32Array(n);
  let depthF = null;
  if (depth && !flat) {
    let f = new Float32Array(n);
    for (let y = 0; y < H; y += 1)
      for (let x = 0; x < W; x += 1) f[y * W + x] = clamp(sampleField(depth, dw, dh, x / NX, y / NY, 255), 0, 1);
    // fill outside with the nearest inside value so the background does not leak into the edge
    const known = Uint8Array.from(inside);
    for (let pass = 0; pass < 12; pass += 1) {
      const add = [];
      for (let i = W; i < n - W; i += 1) {
        if (known[i]) continue;
        const j = known[i - 1] ? i - 1 : known[i + 1] ? i + 1 : known[i - W] ? i - W : known[i + W] ? i + W : -1;
        if (j >= 0) add.push(i, j);
      }
      for (let k = 0; k < add.length; k += 2) { f[add[k]] = f[add[k + 1]]; known[add[k]] = 1; }
    }
    // edge-aware smoothing: neighbours far in depth barely count
    const sigmaR = 0.07;
    for (let pass = 0; pass < 3; pass += 1) {
      const g = new Float32Array(n);
      for (let y = 0; y < H; y += 1) {
        for (let x = 0; x < W; x += 1) {
          const i = y * W + x;
          let sum = 0;
          let wsum = 0;
          for (let dy = -1; dy <= 1; dy += 1) {
            for (let dx = -1; dx <= 1; dx += 1) {
              const nx = x + dx;
              const ny = y + dy;
              if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
              const j = ny * W + nx;
              const dd = f[j] - f[i];
              const wgt = (dx && dy ? 0.5 : 1) * Math.exp(-(dd * dd) / (2 * sigmaR * sigmaR));
              sum += f[j] * wgt;
              wsum += wgt;
            }
          }
          g[i] = wsum ? sum / wsum : f[i];
        }
      }
      f = g;
    }
    depthF = f;
    const low = blur(Float32Array.from(f), W, H, 10);
    const amp = detail * clamp(thickness, 0.05, 1.2);
    for (let y = 1; y < NY; y += 1) {
      for (let x = 1; x < NX; x += 1) {
        const i = y * W + x;
        if (!inside[i]) continue;
        // steepest local depth step: damp the bump across discontinuities so a
        // jump becomes a clean edge in the shell, not a stretched rubber wall
        const grad = Math.max(
          Math.abs(f[i] - f[i - 1]), Math.abs(f[i] - f[i + 1]),
          Math.abs(f[i] - f[i - W]), Math.abs(f[i] - f[i + W])
        );
        const damp = 1 / (1 + (grad / 0.06) * (grad / 0.06));
        const raw = (f[i] - low[i]) * amp * damp;
        const cap = 0.4 * half[i] + 0.0015;
        bump[i] = cap * Math.tanh(raw / cap);
      }
    }
  }

  // front triangles: a cell with 4 corners gives two, with 3 corners gives one (less staircase)
  let tris = [];
  for (let y = 0; y < NY; y += 1) {
    for (let x = 0; x < NX; x += 1) {
      const a = y * W + x, b = a + 1, c = a + W, d = c + 1;
      const count = inside[a] + inside[b] + inside[c] + inside[d];
      if (count === 4) tris.push([a, b, c], [b, d, c]);
      else if (count === 3) {
        if (!inside[a]) tris.push([b, d, c]);
        else if (!inside[b]) tris.push([a, d, c]);
        else if (!inside[c]) tris.push([a, b, d]);
        else tris.push([a, b, c]);
      }
    }
  }
  // rim vertices are shared by front and back; a triangle made only of rim vertices has no volume
  let rimEdges, rim;
  for (;;) {
    const edges = new Map();
    for (const t of tris)
      for (let e = 0; e < 3; e += 1) {
        const u = t[e], v = t[(e + 1) % 3];
        const k = u < v ? u * n + v : v * n + u;
        const got = edges.get(k);
        if (got) got[2] += 1; else edges.set(k, [u, v, 1]);
      }
    rimEdges = [...edges.values()].filter((e) => e[2] === 1);
    rim = new Uint8Array(n);
    for (const [u, v] of rimEdges) { rim[u] = 1; rim[v] = 1; }
    const next = tris.filter((t) => !(rim[t[0]] && rim[t[1]] && rim[t[2]]));
    if (next.length === tris.length) break;
    tris = next;
  }

  // Triangles spanning a sharp depth jump get their detail flattened toward
  // zero (attenuated, not cut: cutting would open holes in the closed shell).
  // A vertex shared by several such triangles takes the strongest damping.
  if (depthF) {
    const dampV = new Float32Array(n).fill(1);
    for (const t of tris) {
      const d0 = depthF[t[0]];
      const d1 = depthF[t[1]];
      const d2 = depthF[t[2]];
      const range = Math.max(d0, d1, d2) - Math.min(d0, d1, d2);
      if (range <= 0.15) continue;
      const factor = Math.max(0.1, 0.15 / range);
      for (const i of t) if (factor < dampV[i]) dampV[i] = factor;
    }
    for (let i = 0; i < n; i += 1) bump[i] *= dampV[i];
  }

  // smooth the outline
  const px = new Float32Array(n), py = new Float32Array(n);
  for (let i = 0; i < n; i += 1) { px[i] = i % W; py[i] = Math.floor(i / W); }
  const links = new Map();
  for (const [u, v] of rimEdges) {
    if (!links.has(u)) links.set(u, []);
    if (!links.has(v)) links.set(v, []);
    links.get(u).push(v); links.get(v).push(u);
  }
  // six passes round a corner into a pillow. A flat kind is a box: two passes take
  // the grid's staircase off the edge and leave the corner a corner.
  for (let it = 0; it < (flat ? 2 : 6); it += 1) {
    const moved = [];
    for (const [i, nb] of links) {
      let sx = 0, sy = 0;
      for (const j of nb) { sx += px[j]; sy += py[j]; }
      moved.push([i, (px[i] + sx / nb.length) / 2, (py[i] + sy / nb.length) / 2]);
    }
    for (const [i, x, y] of moved) { px[i] = x; py[i] = y; }
  }

  // texture coordinates of the rim are pulled inward, so the sides do not smear the edge pixels
  const tu = Float32Array.from(px), tv = Float32Array.from(py);
  const near = new Map();
  for (const t of tris)
    for (const i of t) {
      if (!rim[i]) continue;
      for (const j of t) if (!rim[j]) { if (!near.has(i)) near.set(i, []); near.get(i).push(j); }
    }
  for (const [i, nb] of near) {
    let sx = 0, sy = 0;
    for (const j of nb) { sx += px[j]; sy += py[j]; }
    const ix = sx / nb.length - px[i], iy = sy / nb.length - py[i];
    tu[i] = px[i] + ix * 2; tv[i] = py[i] + iy * 2;
  }
  // the inward pull must never push a uv outside its texture panel
  for (let i = 0; i < n; i += 1) {
    tu[i] = clamp(tu[i], 0, NX);
    tv[i] = clamp(tv[i], 0, NY);
  }
  // a box's wall is one colour, not the photo's edge pixels smeared along it.
  // Every rim vertex takes the same corner of the texture, which the caller has
  // filled with the object's own edge colour.
  if (flat) {
    for (let i = 0; i < n; i += 1) { if (!rim[i]) continue; tu[i] = 1.5; tv[i] = 1.5; }
  }

  const positions = [], uvs = [], indices = [];
  const front = new Int32Array(n).fill(-1), back = new Int32Array(n).fill(-1);
  const vertex = (i, side) => {
    // an organic shell meets its back on one shared rim at mid depth; a flat kind
    // keeps a rim per side, so the wall stands straight and the edge stays sharp
    const map = rim[i] && !flat ? front : side > 0 ? front : back;
    if (map[i] < 0) {
      map[i] = positions.length / 3;
      const u = px[i] / NX, v = py[i] / NY;
      // detail fades out at the rim so front and back never cross
      const z = rim[i] ? (flat ? side * half[i] : 0) : side * Math.max(half[i] * 0.35, half[i] + bump[i] * Math.min(1, half[i] * 12) * (side > 0 ? 1 : 0.35));
      positions.push((u - 0.5) * aspect, v - 0.5, z);
      uvs.push(tu[i] / NX, tv[i] / NY);
    }
    return map[i];
  };
  for (const [a, b, c] of tris) indices.push(vertex(a, 1), vertex(b, 1), vertex(c, 1));
  for (const [a, b, c] of tris) indices.push(vertex(a, -1), vertex(c, -1), vertex(b, -1));

  // Taubin smoothing: removes the pixel steps without shrinking the model
  const nv = positions.length / 3;
  const around = Array.from({ length: nv }, () => new Set());
  for (let t = 0; t < indices.length; t += 3)
    for (let e = 0; e < 3; e += 1) {
      const u = indices[t + e], v = indices[t + ((e + 1) % 3)];
      around[u].add(v); around[v].add(u);
    }
  for (let it = 0; it < 16; it += 1) {
    const f = it % 2 ? -0.53 : 0.5;
    const old = positions.slice();
    for (let i = 0; i < nv; i += 1) {
      for (let c = 0; c < 3; c += 1) {
        let sum = 0;
        for (const j of around[i]) sum += old[j * 3 + c];
        if (around[i].size) positions[i * 3 + c] += (sum / around[i].size - old[i * 3 + c]) * f;
      }
    }
  }

  const normals = new Float32Array(positions.length);
  for (let t = 0; t < indices.length; t += 3) {
    const ia = indices[t] * 3, ib = indices[t + 1] * 3, ic = indices[t + 2] * 3;
    const ax = positions[ib] - positions[ia], ay = positions[ib + 1] - positions[ia + 1], az = positions[ib + 2] - positions[ia + 2];
    const bx = positions[ic] - positions[ia], by = positions[ic + 1] - positions[ia + 1], bz = positions[ic + 2] - positions[ia + 2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    for (const i of [ia, ib, ic]) { normals[i] += nx; normals[i + 1] += ny; normals[i + 2] += nz; }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const l = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    normals[i] /= l; normals[i + 1] /= l; normals[i + 2] /= l;
  }
  const nrm = Array.from(normals);
  {
    // Two-panel texture, always (not only for people): left half u in [0, 0.5]
    // = front photo, right half u in [0.5, 1] = back panel. The caller must
    // supply a two-panel texture for every solid. Back vertices are duplicated
    // (same position and normal, rim included) so no triangle ever stretches
    // across the panel seam; front triangles are the first half of `indices`,
    // back triangles the second half.
    for (let i = 0; i < uvs.length; i += 2) uvs[i] = clamp(uvs[i], 0, 1) * 0.5;
    const copy = new Map();
    for (let k = indices.length / 2; k < indices.length; k += 1) {
      const i = indices[k];
      if (!copy.has(i)) {
        copy.set(i, positions.length / 3);
        positions.push(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
        nrm.push(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]);
        uvs.push(uvs[i * 2] + 0.5, clamp(uvs[i * 2 + 1], 0, 1));
      }
      indices[k] = copy.get(i);
    }
  }
  return { positions: new Float32Array(positions), normals: new Float32Array(nrm), uvs: new Float32Array(uvs), indices: new Uint32Array(indices) };
}


export { clamp, blur, depthMask, sampleField, buildMesh, buildSolid };
