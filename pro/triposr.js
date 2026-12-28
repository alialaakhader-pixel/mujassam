// The optional "smart model" path: TripoSR, run entirely in the browser on WebGPU.
// Weights: cgb/triposr-onnx-webgpu (MIT, int8, 485 MB, cached after the first visit).
// Nothing here is on the default path: the file is only imported when the button is used.

const HF = "https://huggingface.co/cgb/triposr-onnx-webgpu/resolve/main/";
const ORT_CDN = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.19.2/dist/";
const CACHE = "mj-triposr-v1";
const RES = 96;          // density grid resolution per axis
const CHUNK = 24576;     // points per decoder run
const ISO = 25;          // TripoSR's density threshold (the decoder returns exp density)
const SIZE_MB = 485;

export const smartSizeMb = SIZE_MB;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("script " + src));
    document.head.appendChild(s);
  });
}

async function ensureOrt() {
  const needs = !window.ort || !window.ort.env || !window.ort.InferenceSession
    || !(window.ort.env.versions && window.ort.env.versions.webgpu);
  if (needs) await loadScript(ORT_CDN + "ort.webgpu.min.js");
  const ort = window.ort;
  ort.env.wasm.wasmPaths = ORT_CDN;
  ort.env.logLevel = "error";
  if (ort.env.webgpu) ort.env.webgpu.powerPreference = "high-performance";
  return ort;
}

async function getBuf(url, onProgress) {
  let cache = null;
  try { cache = await caches.open(CACHE); } catch (e) { cache = null; }
  if (cache) {
    const hit = await cache.match(url).catch(() => null);
    if (hit) {
      if (onProgress) onProgress(1, 1, true);
      return await hit.arrayBuffer();
    }
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error("HTTP " + res.status);
  const total = Number(res.headers.get("content-length")) || 0;
  const reader = res.body.getReader();
  const parts = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    if (onProgress) onProgress(got, total, false);
  }
  const blob = new Blob(parts, { type: "application/octet-stream" });
  if (cache) cache.put(url, new Response(blob, { headers: { "content-type": "application/octet-stream" } })).catch(() => {});
  return await blob.arrayBuffer();
}

async function createWith(ort, modelFile, dataFile, onProgress, ep) {
  const modelUrl = HF + modelFile;
  if (dataFile) {
    const dataBuf = await getBuf(HF + dataFile, onProgress);
    const modelBuf = await getBuf(modelUrl, null);
    try {
      return await ort.InferenceSession.create(new Uint8Array(modelBuf), {
        executionProviders: ep,
        externalData: [{ path: dataFile, data: new Uint8Array(dataBuf) }],
      });
    } catch (e) {
      // the graph may name its data file with a ./ prefix; let ORT resolve it from the URL
      window.__smartErr = "externalData:" + String(e && e.message || e);
    }
  }
  return await ort.InferenceSession.create(modelUrl, { executionProviders: ep });
}

// WebGPU is the fast path; the same int8 graphs also run on the wasm backend, only
// slower, so a machine without a GPU adapter still gets a model instead of an error.
async function makeSession(ort, modelFile, dataFile, onProgress) {
  const attempts = navigator.gpu ? [["webgpu"], ["wasm"]] : [["wasm"]];
  let lastErr = null;
  for (const ep of attempts) {
    try {
      return await createWith(ort, modelFile, dataFile, onProgress, ep);
    } catch (e) {
      lastErr = e;
      window.__smartErr = ep[0] + ":" + String((e && e.message) || e);
    }
  }
  throw lastErr || new Error("session");
}

// The photo has to arrive exactly the way the export documents it: cut out, framed to
// 0.85 of the width, composited on mid grey. White makes a phantom sheet behind the
// subject; a different framing gives wrong proportions.
function buildInput(canvas, mask, w, h) {
  let x0 = w; let x1 = -1; let y0 = h; let y1 = -1;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (!mask[y * w + x]) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (x1 < x0 || y1 < y0) throw new Error("empty mask");
  const bw = x1 - x0 + 1; const bh = y1 - y0 + 1;
  const S = 512;
  const c = document.createElement("canvas");
  c.width = S; c.height = S;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.fillStyle = "rgb(128,128,128)";
  g.fillRect(0, 0, S, S);
  const k = (S * 0.85) / Math.max(bw, bh);
  const dw = bw * k; const dh = bh * k;
  g.drawImage(canvas, x0, y0, bw, bh, (S - dw) / 2, (S - dh) / 2, dw, dh);
  const px = g.getImageData(0, 0, S, S).data;
  const out = new Float32Array(3 * S * S);
  const area = S * S;
  for (let i = 0; i < area; i += 1) {
    const a = px[i * 4 + 3] / 255;
    const r = (px[i * 4] / 255) * a + (1 - a) * 0.5;
    const gg = (px[i * 4 + 1] / 255) * a + (1 - a) * 0.5;
    const b = (px[i * 4 + 2] / 255) * a + (1 - a) * 0.5;
    out[i] = r;
    out[area + i] = gg;
    out[area * 2 + i] = b;
  }
  return out;
}

// grid_sample for one plane, align_corners = false, bilinear
function bilinear(plane, ch, S, u, v, dst, dstOff, stride) {
  let gx = ((u + 1) * 0.5) * S - 0.5;
  let gy = ((v + 1) * 0.5) * S - 0.5;
  gx = Math.max(0, Math.min(S - 1, gx));
  gy = Math.max(0, Math.min(S - 1, gy));
  const x0 = Math.floor(gx); const y0 = Math.floor(gy);
  const x1 = Math.min(S - 1, x0 + 1); const y1 = Math.min(S - 1, y0 + 1);
  const wx = gx - x0; const wy = gy - y0;
  const base = ch * S * S;
  for (let c = 0; c < ch; c += 1) {
    const b = base + c * S * S;
    const a00 = plane[b + y0 * S + x0];
    const a10 = plane[b + y0 * S + x1];
    const a01 = plane[b + y1 * S + x0];
    const a11 = plane[b + y1 * S + x1];
    const top = a00 + (a10 - a00) * wx;
    const bot = a01 + (a11 - a01) * wx;
    dst[dstOff + c * stride] = top + (bot - top) * wy;
  }
}

function normalsOf(P, I) {
  const N = new Float32Array(P.length);
  for (let t = 0; t < I.length; t += 3) {
    const ia = I[t] * 3; const ib = I[t + 1] * 3; const ic = I[t + 2] * 3;
    const e1x = P[ib] - P[ia]; const e1y = P[ib + 1] - P[ia + 1]; const e1z = P[ib + 2] - P[ia + 2];
    const e2x = P[ic] - P[ia]; const e2y = P[ic + 1] - P[ia + 1]; const e2z = P[ic + 2] - P[ia + 2];
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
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

export async function smartPerson(input, height, onStatus) {
  const status = onStatus || (() => {});
  if (!navigator.gpu) throw new Error("no-webgpu");
  const adapter = await navigator.gpu.requestAdapter().catch(() => null);
  if (!adapter) throw new Error("no-webgpu");
  status({ stage: "ort", frac: 0 });
  const ort = await ensureOrt();

  status({ stage: "download", frac: 0 });
  const tri = await makeSession(ort, "triplane_q8.onnx", "triplane_q8.onnx.data", (got, total) => {
    status({ stage: "download", frac: total ? got / total : 0, mb: got / 1048576, totalMb: total ? total / 1048576 : SIZE_MB });
  });
  const dec = await makeSession(ort, "decoder.onnx", null, null);

  status({ stage: "triplane", frac: 0 });
  const img = buildInput(input.canvas, input.mask, input.w, input.h);
  const imgTensor = new ort.Tensor("float32", img, [1, 3, 512, 512]);
  const triOut = await tri.run({ [tri.inputNames[0]]: imgTensor });
  const tp = triOut[tri.outputNames[0]];
  const dims = tp.dims;               // [1, 3, 40, S, S]
  const planes = dims[1]; const ch = dims[2]; const S = dims[3];
  const planeData = tp.data;

  status({ stage: "surface", frac: 0 });
  const N = RES;
  const density = new Float32Array(N * N * N);
  const colour = new Float32Array(N * N * N * 3);
  const feats = new Float32Array(CHUNK * planes * ch);
  const step = 2 / (N - 1);
  let done = 0;
  const total = N * N * N;
  const pts = new Float32Array(CHUNK * 3);
  for (let start = 0; start < total; start += CHUNK) {
    const count = Math.min(CHUNK, total - start);
    for (let i = 0; i < count; i += 1) {
      const idx = start + i;
      const x = -1 + (idx % N) * step;
      const y = -1 + (Math.floor(idx / N) % N) * step;
      const z = -1 + Math.floor(idx / (N * N)) * step;
      pts[i * 3] = x; pts[i * 3 + 1] = y; pts[i * 3 + 2] = z;
      const o = i * planes * ch;
      // the three planes take (x,y), (x,z), (y,z)
      bilinear(planeData, ch, S, x, y, feats, o, 1);
      bilinear(planeData, ch, S, x, z, feats, o + ch, 1);
      bilinear(planeData, ch, S, y, z, feats, o + 2 * ch, 1);
    }
    // interleave into the [N, 120] layout the decoder wants
    const flat = new Float32Array(count * planes * ch);
    const stride = planes * ch;
    for (let i = 0; i < count; i += 1) {
      for (let c = 0; c < planes; c += 1) {
        for (let k = 0; k < ch; k += 1) {
          flat[i * stride + c * ch + k] = feats[i * stride + c * ch + k];
        }
      }
    }
    const out = await dec.run({ [dec.inputNames[0]]: new ort.Tensor("float32", flat, [count, stride]) });
    const den = out[dec.outputNames[0]].data;
    const col = out[dec.outputNames[1]].data;
    for (let i = 0; i < count; i += 1) {
      density[start + i] = den[i];
      colour[(start + i) * 3] = col[i * 3];
      colour[(start + i) * 3 + 1] = col[i * 3 + 1];
      colour[(start + i) * 3 + 2] = col[i * 3 + 2];
    }
    done += count;
    status({ stage: "surface", frac: done / total });
  }

  status({ stage: "mesh", frac: 0 });
  const { marchingCubes } = await import("./marchingcubes.js");
  const mc = marchingCubes([N, N, N], density, [[-1, -1, -1], [1, 1, 1]]);
  const pos = mc.positions;
  const cells = mc.cells;
  if (!pos.length) throw new Error("no surface");
  const vcount = pos.length;
  let P = new Float32Array(vcount * 3);
  for (let i = 0; i < vcount; i += 1) {
    P[i * 3] = pos[i][0]; P[i * 3 + 1] = pos[i][1]; P[i * 3 + 2] = pos[i][2];
  }
  const I = new Uint32Array(cells.length * 3);
  for (let i = 0; i < cells.length; i += 1) {
    I[i * 3] = cells[i][0]; I[i * 3 + 1] = cells[i][1]; I[i * 3 + 2] = cells[i][2];
  }

  // TripoSR's own frame: +Y up, roughly -1..1. Make sure the tallest axis is Y, then
  // stand the figure on y = 0 at the height the app asked for.
  let mnx = 1e9; let mny = 1e9; let mnz = 1e9; let mxx = -1e9; let mxy = -1e9; let mxz = -1e9;
  for (let i = 0; i < P.length; i += 3) {
    if (P[i] < mnx) mnx = P[i]; if (P[i] > mxx) mxx = P[i];
    if (P[i + 1] < mny) mny = P[i + 1]; if (P[i + 1] > mxy) mxy = P[i + 1];
    if (P[i + 2] < mnz) mnz = P[i + 2]; if (P[i + 2] > mxz) mxz = P[i + 2];
  }
  const ex = mxx - mnx; const ey = mxy - mny; const ez = mxz - mnz;
  if (ex > ey && ex > ez) {
    // tallest axis is X: rotate so it becomes Y
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i]; const y = P[i + 1];
      P[i] = -y; P[i + 1] = x;
    }
  } else if (ez > ey && ez > ex) {
    // +Z is up in TripoSR's frame: turn it into +Y, which is up here
    for (let i = 0; i < P.length; i += 3) {
      const y = P[i + 1]; const z = P[i + 2];
      P[i + 1] = z; P[i + 2] = -y;
    }
  }
  let y0 = 1e9; let y1 = -1e9; let ax = 0;
  for (let i = 0; i < P.length; i += 3) {
    if (P[i + 1] < y0) y0 = P[i + 1];
    if (P[i + 1] > y1) y1 = P[i + 1];
    const a = Math.abs(P[i]);
    if (a > ax) ax = a;
  }
  const k = height / Math.max(1e-6, y1 - y0);
  for (let i = 0; i < P.length; i += 3) {
    P[i] *= k;
    P[i + 1] = (P[i + 1] - y0) * k;
    P[i + 2] *= k;
  }
  const xMax = Math.max(ax * k, 0.02);
  const U = new Float32Array(vcount * 2);
  for (let i = 0; i < vcount; i += 1) {
    const x = P[i * 3]; const y = P[i * 3 + 1]; const z = P[i * 3 + 2];
    const xn = Math.max(-1, Math.min(1, x / xMax));
    U[i * 2] = z >= 0 ? 0.25 * (1 + xn) : 0.75 - 0.25 * xn;
    U[i * 2 + 1] = Math.max(0, Math.min(1, y / height));
  }
  const Nrm = normalsOf(P, I);
  status({ stage: "done", frac: 1 });
  return { positions: P, normals: Nrm, uvs: U, indices: I, person: true, tris: I.length / 3 };
}
