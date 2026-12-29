// Lite3D Pro — image → GLB, on-device. No server, no keys, no uploads.
import { buildMesh, depthMask } from "./mesh-core.js?v=144";

const CDN = "https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/transformers.min.js";
const MODEL = "Xenova/depth-anything-small-hf";
const MAX_SIDE = 768;

const MODES = {
  fast: { segments: 96, strength: 0.45, smooth: 2, pct: 0.22, tex: 768, bevel: 0.06, frameBevel: 0.35, label: "~35k" },
  balanced: { segments: 160, strength: 0.5, smooth: 2, pct: 0.22, tex: 1024, bevel: 0.05, frameBevel: 0.35, label: "~52k" },
  ultra: { segments: 200, strength: 0.58, smooth: 2, pct: 0.2, tex: 1280, bevel: 0.04, frameBevel: 0.3, label: "~100k" },
};

const I18N = {
  ar: {
    dir: "rtl", lang: "EN",
    title: 'من صورة واحدة… إلى <span>مجسم 3D</span> تشيله معاك',
    sub: "ارفع صورة، والموقع يبني مجسم GLB حقيقي — كله على جهازك، بدون رفع صورك لأي سيرفر، ومجاني للأبد.",
    badge: "مجاني · بدون حساب · بدون سيرفر",
    drop: "اسحب صورة هنا أو اضغط للاختيار",
    dropSub: "JPG · PNG · WebP · HEIC — بنصغّرها لوحدنا",
    cropTitle: "اقصص الحاجة من الصورة",
    cropHint: "حرّك الإطار بإيدك على الجسم بس. الإطار بيتطبق على كل الصور بنفس النسبة.",
    cropAuto: "تلقائي",
    cropSkip: "من غير قص",
    cropDone: "كمّل",
    multiNote: "لأجسام بسيطة زي الكوباية والمزهرية والبرطمان. لو جسمك غير كده، استخدم صورة واحدة. تقدر تبعت لحد ٨ صور — أي زيادة عن ٨ بتترمي.",
    pick: "اختار صورة",
    q1: "سريع", q2: "متوازن", q3: "واقعي",
    hist: "آخر اللي عملته",
    empty: "المجسم يظهر هنا بعد المعالجة",
    dl: "تحميل GLB", share: "مشاركة", rot: "دوران تلقائي", reset: "إعادة الزاوية",
    tips: "على موبايل ضعيف: اختار «سريع» واقفل باقي التطبيقات — المعالجة كلها على المعالج بتاعك.",
    foot: "مجاني للأبد · الصور مش بتطلع من جهازك · Depth Anything + WebGL",
    stages: ["تحليل الصورة والإضاءة", "توليد خريطة العمق", "بناء الشكل ثلاثي الأبعاد", "تطبيق النسيج والإضاءة", "تحسين الميش للموبايل", "الضغط النهائي (GLB)"],
    errImage: "الملف ده مش صورة مقروءة. جرّب JPG أو PNG.",
    errRead: "المتصفح مش قادر يقرا الملف ده. جرّب تختار الصورة من «الملفات» بدل جوجل فوتوز، أو صوّرها تاني.",
    errHeic: "صور HEIC (آيفون) مش بتتفتح على المتصفح ده. حوّلها لـ JPG من الإعدادات ← الكاميرا ← التنسيقات.",
    errGeneric: "حصلت مشكلة. جرّب تاني — لو فضلت، جرّب صورة أصغر.",
    notSimple: "الشكل ده مش بسيط (مش كوباية ولا فازة ولا برطمان)، فمش هعرض لك مجسم غلط. جرّب تقص الصورة على الجسم بس، أو استخدم صورة واحدة.",
    retry: "جرّب تاني",
    netHint: "لو الخطأ ده من تحميل الموديل، جرّب وضع الصور المتعددة — مش محتاج موديل.",
    done: "خلص", tris: "مثلث", size: "حجم", time: "وقت", quality: "جودة",
    fs: "شاشة كاملة", fsExit: "خروج", opt: "ظبّط جهازي",
    optFast: "جهازك على قدّه — اخترت «سريع» عشان يخلص بسرعة.",
    optOk: "جهازك كويس — اخترت «متوازن» أحسن شكل وأداء.",
    optHigh: "جهازك قوي — اخترت «واقعي».",
    arNo: "الواقع المعزز محتاج كروم على أندرويد.",
    arWait: "ارفع صورة الأول — بعدها زرار AR يشتغل.",
    arStart: "شغّل AR",
  },
  en: {
    dir: "ltr", lang: "AR",
    title: 'One photo… a <span>3D model</span> you can take anywhere',
    sub: "Drop a photo and get a real GLB mesh — built on your device, never uploaded, free forever.",
    badge: "Free · No account · No server",
    drop: "Drag a photo here, or tap to choose",
    dropSub: "JPG · PNG · WebP · HEIC — we downscale for you",
    cropTitle: "Crop the object",
    cropHint: "Drag the frame around the object with one finger. It applies to every photo at the same relative position.",
    cropAuto: "Auto",
    cropSkip: "No crop",
    cropDone: "Continue",
    multiNote: "For simple objects like a mug, a vase or a jar. If your object is not one of those, use a single photo. Up to 8 photos — anything past 8 is ignored.",
    pick: "Choose photo",
    q1: "Fast", q2: "Balanced", q3: "Ultra",
    hist: "Recent",
    empty: "Your model appears here",
    dl: "Download GLB", share: "Share", rot: "Auto-rotate", reset: "Reset view",
    tips: "On a weak phone: pick Fast and close other apps — everything runs on your own CPU.",
    foot: "Free forever · Photos never leave your device · Depth Anything + WebGL",
    stages: ["Analyzing image & lighting", "Generating depth map", "Reconstructing geometry", "Applying texture & light", "Optimizing mesh for mobile", "Final compression (GLB)"],
    errImage: "That file is not a readable image. Try JPG or PNG.",
    errRead: "The browser could not read that file. Pick it from Files instead of Google Photos, or take the photo again.",
    errHeic: "HEIC photos (iPhone) do not open in this browser. Switch the camera format to JPG, or convert the photo first.",
    errGeneric: "Something went wrong. Try again — a smaller photo usually helps.",
    notSimple: "This object is not a simple round one (not a mug, a vase or a jar), so it will not show a wrong model. Crop to the object, or use a single photo.",
    retry: "Try again",
    netHint: "If that error came from loading the model, try multi-photo mode — it needs no model.",
    done: "done", tris: "tris", size: "size", time: "time", quality: "quality",
    fs: "Fullscreen", fsExit: "Exit", opt: "Optimise for my device",
    optFast: "Modest device — picked Fast to keep it quick.",
    optOk: "Good device — picked Balanced for the best shape and speed.",
    optHigh: "Strong device — picked Ultra.",
    arNo: "AR needs Chrome on Android.",
    arWait: "Upload a photo first, then AR works.",
    arStart: "Start AR",
  },
};

// prototype switch: ?depth=1 fuses real depth maps instead of silhouettes alone
const USE_DEPTH = new URLSearchParams(location.search).has("depth");
const MAX_PHOTOS = 16;
const USE_PICK = new URLSearchParams(location.search).has("pick");
let depthPipe = null;
async function depthOf(dataUrl) {
  const mod = await import(CDN);
  if (!depthPipe) {
    mod.env.allowLocalModels = false;
    depthPipe = await mod.pipeline("depth-estimation", MODEL, { quantized: true });
  }
  const raw = await mod.RawImage.fromURL(dataUrl);
  const out = await depthPipe(raw);
  const d = out.depth;
  return { data: d.data instanceof Uint8Array ? d.data : new Uint8Array(d.data), w: d.width, h: d.height };
}
const $ = (id) => document.getElementById(id);
let lang = localStorage.getItem("l3d:lang") || "ar";
let quality = localStorage.getItem("l3d:q") || "balanced";
let current = null; // {blob, url, stats}

/* ---------- i18n + theme ---------- */
function applyLang() {
  const t = I18N[lang];
  document.documentElement.lang = lang;
  document.documentElement.dir = t.dir;
  $("langBtn").textContent = t.lang;
  $("tTitle").innerHTML = t.title;
  $("tSub").textContent = t.sub;
  $("tBadge").textContent = t.badge;
  $("tDrop").textContent = t.drop;
  $("tDropSub").textContent = t.dropSub;
  if ($("tMultiNote")) $("tMultiNote").textContent = t.multiNote;
  $("pickBtn").textContent = t.pick;
  $("q1").textContent = t.q1; $("q2").textContent = t.q2; $("q3").textContent = t.q3;
  $("tHist").textContent = t.hist;
  $("empty").textContent = t.empty;
  $("dl").textContent = t.dl;
  $("shareBtn").textContent = t.share;
  $("rotBtn").textContent = t.rot;
  $("resetBtn").textContent = t.reset;
  $("fsBtn").textContent = document.fullscreenElement || viewer && viewer.fs ? t.fsExit : t.fs;
  $("optBtn").textContent = t.opt;
  if (viewer && viewer.arReady) $("arBtn").hidden = false;
  $("arBtn").textContent = t.arStart;
  $("tips").textContent = t.tips;
  $("tFoot").textContent = t.foot;
  renderStages();
}
function applyTheme() {
  const theme = localStorage.getItem("l3d:theme") || "dark";
  document.documentElement.dataset.theme = theme;
  $("themeBtn").textContent = theme === "dark" ? "☀" : "☾";
}

/* ---------- stages ---------- */
let stageState = new Array(6).fill("");
function renderStages() {
  const t = I18N[lang];
  $("stages").innerHTML = t.stages
    .map((label, i) => `<li class="stage" data-s="${stageState[i]}"><span class="dot"></span><span>${label}</span></li>`)
    .join("");
}
function setStage(i, state) {
  stageState[i] = state;
  const el = $("stages").children[i];
  if (el) el.dataset.s = state;
}
function resetStages() { stageState = new Array(6).fill(""); renderStages(); }
// drop the previous result: an error must never sit under an older model
function clearModel() {
  if (viewer && viewer.root && viewer.scene) {
    viewer.scene.remove(viewer.root);
    viewer.root = null;
  }
  current = null;
  $("empty").hidden = false;
  $("empty").textContent = I18N[lang].notSimple;
  $("dl").setAttribute("aria-disabled", "true");
  if ($("stlBtn")) $("stlBtn").setAttribute("aria-disabled", "true");
}
function progress(p) { $("bar").style.width = Math.max(0, Math.min(100, p)) + "%"; }

/* ---------- image prep ---------- */
function loadImage(src) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error("img"));
    img.src = src;
  });
}
function fileToDataUrl(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(new Error("read"));
    r.readAsDataURL(file);
  });
}
// A phone hands back a file handle the browser may lose, and reading a 10 MB photo
// into a data URL is where Android gives up ("read"). Decode the blob directly and
// keep the data URL as a last resort: nothing here needs the base64 copy.
async function prepare(file) {
  let src = null;
  let objUrl = null;
  const why = [];
  const note = (e) => why.push(String((e && e.name) || "") + ":" + String((e && e.message) || e || ""));
  if (typeof createImageBitmap === "function") {
    try { src = await createImageBitmap(file); } catch (e) { note(e); src = null; }
  }
  if (!src) {
    try {
      objUrl = URL.createObjectURL(file);
      const im = await loadImage(objUrl);
      if (im.decode) { try { await im.decode(); } catch (e) { note(e); } }
      src = im;
    } catch (e) {
      note(e);
      if (objUrl) { URL.revokeObjectURL(objUrl); objUrl = null; }
      src = null;
    }
  }
  if (!src && typeof createImageBitmap === "function") {
    // last decode route: pull the bytes ourselves and hand them over as a blob
    try {
      const buf = await file.arrayBuffer();
      src = await createImageBitmap(new Blob([buf], { type: file.type || "image/jpeg" }));
    } catch (e) { note(e); src = null; }
  }
  if (!src) {
    try {
      const dataUrl = await fileToDataUrl(file);
      src = await loadImage(dataUrl);
    } catch (e) {
      note(e);
      window.__readErrs = window.__readErrs || [];
      window.__readErrs.push({ name: file && file.name, type: file && file.type, size: file && file.size, why: why.join(" | ") });
      throw new Error("read");
    }
  }
  const sw = src.width || src.naturalWidth || 1;
  const sh = src.height || src.naturalHeight || 1;
  const scale = Math.min(1, MAX_SIDE / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  canvas.getContext("2d").drawImage(src, 0, 0, w, h);
  if (objUrl) URL.revokeObjectURL(objUrl);
  if (src.close) { try { src.close(); } catch (e) { /* bitmap already released */ } }
  const out = { canvas, w, h };
  // only the hidden depth path wants base64; make it on demand
  Object.defineProperty(out, "dataUrl", { get: () => canvas.toDataURL("image/jpeg", 0.92) });
  return out;
}
function textureBlob(canvas, maxTex) {
  const scale = Math.min(1, maxTex / Math.max(canvas.width, canvas.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(canvas.width * scale));
  c.height = Math.max(1, Math.round(canvas.height * scale));
  c.getContext("2d").drawImage(canvas, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob(res, "image/png"));
}
// STL is what a slicer eats: Z-up, millimetres, model height fixed at 100 mm. The
// GLB stays the pretty file; this is the one you can print.
function downloadStl() {
  if (!viewer || !viewer.obj || !current) { toast(I18N[lang].arWait); return; }
  const g = viewer.obj.geometry;
  const p = g.attributes.position.array;
  const idx = g.index.array;
  const n = idx.length / 3;
  const buf = new ArrayBuffer(84 + n * 50);
  const dv = new DataView(buf);
  dv.setUint32(80, n, true);
  let o = 84;
  const SIZE = 100;
  g.computeBoundingBox();
  const k = SIZE / Math.max(1e-6, g.boundingBox.max.y - g.boundingBox.min.y);
  for (let t = 0; t < n; t += 1) {
    o += 12;
    for (let c = 0; c < 3; c += 1) {
      const i = idx[t * 3 + c] * 3;
      dv.setFloat32(o, p[i] * k, true);
      dv.setFloat32(o + 4, -p[i + 2] * k, true);
      dv.setFloat32(o + 8, p[i + 1] * k, true);
      o += 12;
    }
    o += 2;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([buf], { type: "model/stl" }));
  a.download = "lite3d-" + Date.now() + ".stl";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function thumb(canvas) {
  const c = document.createElement("canvas");
  c.width = 160; c.height = 160;
  const ctx = c.getContext("2d");
  const s = Math.min(canvas.width, canvas.height);
  ctx.drawImage(canvas, (canvas.width - s) / 2, (canvas.height - s) / 2, s, s, 0, 0, 160, 160);
  return c.toDataURL("image/jpeg", 0.7);
}

/* ---------- worker: mesh build ---------- */
function buildInWorker(args) {
  const coreUrl = new URL("./mesh-core.js", import.meta.url).href;
  const code = `
    self.onmessage = async (e) => {
      const { coreUrl, payload } = e.data;
      const core = await import(coreUrl);
      try {
        const mesh = payload.solid
          ? core.buildSolid(payload.depth, payload.dw, payload.dh, payload.mask, payload.segments, payload.thickness, payload.detail, false, payload.flat)
          : core.buildMesh(payload.depth, payload.dw, payload.dh, payload.mask, payload.strength, payload.smooth, payload.segments, payload.bevel, payload.frameBevel, payload.mirror);
        self.postMessage({ ok: true, mesh }, [mesh.positions.buffer, mesh.normals.buffer, mesh.uvs.buffer, mesh.indices.buffer]);
      } catch (err) {
        self.postMessage({ ok: false, error: String(err && err.message || err) });
      }
    };`;
  const blob = new Blob([code], { type: "text/javascript" });
  const worker = new Worker(URL.createObjectURL(blob), { type: "module" });
  return new Promise((res, rej) => {
    worker.onmessage = (e) => { worker.terminate(); e.data.ok ? res(e.data.mesh) : rej(new Error(e.data.error)); };
    worker.onerror = (e) => { worker.terminate(); rej(new Error(e.message || "worker")); };
    worker.postMessage({ coreUrl, payload: args });
  });
}

/* ---------- GLB writer ---------- */
function writeGlb(mesh, pngBytes) {
  const enc = new TextEncoder();
  const pad4 = (n) => (4 - (n % 4)) % 4;
  const chunks = [];
  let offset = 0;
  const addView = (typedArray) => {
    const bytes = new Uint8Array(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength);
    const start = offset;
    chunks.push(bytes);
    const p = pad4(bytes.byteLength);
    if (p) chunks.push(new Uint8Array(p));
    offset += bytes.byteLength + p;
    return { start, length: bytes.byteLength };
  };
  const pos = addView(mesh.positions);
  const nrm = addView(mesh.normals);
  // glTF puts v=0 at the top of the image, three.js puts it at the bottom: flip on export only
  const uvFlip = new Float32Array(mesh.uvs.length);
  for (let i = 0; i < mesh.uvs.length; i += 2) {
    uvFlip[i] = mesh.uvs[i];
    uvFlip[i + 1] = 1 - mesh.uvs[i + 1];
  }
  const uv = addView(uvFlip);
  const idx = addView(mesh.indices);
  const img = addView(pngBytes);

  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < mesh.positions.length; i += 3) {
    const x = mesh.positions[i], y = mesh.positions[i + 1], z = mesh.positions[i + 2];
    if (x < minX) minX = x; if (y < minY) minY = y; if (z < minZ) minZ = z;
    if (x > maxX) maxX = x; if (y > maxY) maxY = y; if (z > maxZ) maxZ = z;
  }
  const vertCount = mesh.positions.length / 3;
  const json = {
    asset: { version: "2.0", generator: "Lite3D Pro" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: "Lite3D" }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0.0, roughnessFactor: 0.85 }, doubleSided: true }],
    textures: [{ sampler: 0, source: 0 }],
    images: [{ bufferView: 4, mimeType: "image/png" }],
    samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: vertCount, type: "VEC3", min: [minX, minY, minZ], max: [maxX, maxY, maxZ] },
      { bufferView: 1, componentType: 5126, count: vertCount, type: "VEC3" },
      { bufferView: 2, componentType: 5126, count: vertCount, type: "VEC2" },
      { bufferView: 3, componentType: 5125, count: mesh.indices.length, type: "SCALAR" },
    ],
    bufferViews: [
      { buffer: 0, byteOffset: pos.start, byteLength: pos.length, target: 34962 },
      { buffer: 0, byteOffset: nrm.start, byteLength: nrm.length, target: 34962 },
      { buffer: 0, byteOffset: uv.start, byteLength: uv.length, target: 34962 },
      { buffer: 0, byteOffset: idx.start, byteLength: idx.length, target: 34963 },
      { buffer: 0, byteOffset: img.start, byteLength: img.length },
    ],
    buffers: [{ byteLength: offset }],
  };
  let jsonBytes = enc.encode(JSON.stringify(json));
  const jsonPad = pad4(jsonBytes.byteLength);
  if (jsonPad) {
    const padded = new Uint8Array(jsonBytes.byteLength + jsonPad);
    padded.set(jsonBytes);
    padded.fill(0x20, jsonBytes.byteLength);
    jsonBytes = padded;
  }
  const binLength = offset;
  const total = 12 + 8 + jsonBytes.byteLength + 8 + binLength;
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true);
  dv.setUint32(4, 2, true);
  dv.setUint32(8, total, true);
  dv.setUint32(12, jsonBytes.byteLength, true);
  dv.setUint32(16, 0x4e4f534a, true);
  out.set(jsonBytes, 20);
  let p = 20 + jsonBytes.byteLength;
  dv.setUint32(p, binLength, true);
  dv.setUint32(p + 4, 0x004e4942, true);
  p += 8;
  for (const chunk of chunks) { out.set(chunk, p); p += chunk.byteLength; }
  return new Blob([out], { type: "model/gltf-binary" });
}

/* ---------- pipeline ---------- */
let running = false;

/* ---------- mask cleanup for the single-photo relief ---------- */
// A cut-out that keeps only part of the object (a chair leg, a thin frame) turns
// into a smeared sheet: keep the biggest connected blob, fill its holes, then grow
// it back so the relief follows the whole object and not a fragment of it.
function cleanMask(mask, w, h, grow) {
  const n = w * h;
  const stack = new Int32Array(n);
  const seen = new Uint8Array(n);
  let best = -1; let bestLen = 0;
  for (let i = 0; i < n; i += 1) {
    if (!mask[i] || seen[i]) continue;
    let sp = 0; stack[sp++] = i; seen[i] = 1; let len = 0;
    while (sp) {
      const p = stack[--sp]; len += 1;
      const x = p % w; const y = (p - x) / w;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = x + dx; const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const q = ny * w + nx;
          if (mask[q] && !seen[q]) { seen[q] = 1; stack[sp++] = q; }
        }
      }
    }
    if (len > bestLen) { bestLen = len; best = i; }
  }
  const out = new Uint8Array(n);
  if (best >= 0) {
    let sp = 0; stack[sp++] = best; out[best] = 1;
    while (sp) {
      const p = stack[--sp];
      const x = p % w; const y = (p - x) / w;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = x + dx; const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const q = ny * w + nx;
          if (mask[q] && !out[q]) { out[q] = 1; stack[sp++] = q; }
        }
      }
    }
  }
  // holes inside the object become dents in the relief: flood the outside and
  // anything the flood never reaches is a hole
  const outside = new Uint8Array(n);
  let sp = 0;
  const push = (p) => { if (!out[p] && !outside[p]) { outside[p] = 1; stack[sp++] = p; } };
  for (let x = 0; x < w; x += 1) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y += 1) { push(y * w); push(y * w + w - 1); }
  while (sp) {
    const p = stack[--sp];
    const x = p % w; const y = (p - x) / w;
    if (x > 0) push(p - 1);
    if (x < w - 1) push(p + 1);
    if (y > 0) push(p - w);
    if (y < h - 1) push(p + w);
  }
  for (let i = 0; i < n; i += 1) if (!out[i] && !outside[i]) out[i] = 1;
  let cur = out;
  for (let r = 0; r < (grow || 0); r += 1) {
    const nxt = Uint8Array.from(cur);
    for (let y = 1; y < h - 1; y += 1) {
      for (let x = 1; x < w - 1; x += 1) {
        const i = y * w + x;
        if (cur[i]) continue;
        if (cur[i - 1] || cur[i + 1] || cur[i - w] || cur[i + w]) nxt[i] = 1;
      }
    }
    cur = nxt;
  }
  // the mesh builder samples the mask as an 8-bit field, so 1 is not "inside"
  const fin = new Uint8Array(n);
  for (let i = 0; i < n; i += 1) fin[i] = cur[i] ? 255 : 0;
  return fin;
}


/* ---------- a real box for box-shaped objects ---------- */
// A carved hull of two photos is a sheet with steps. When the plan silhouette is a
// rectangle, the object is a box: fit one, and put a photo on each of its faces.
function boxGeometry(W, H, D, rectF, rectSR, rectSL, rectT, rectB) {
  const hw = W / 2; const hh = H / 2; const hd = D / 2;
  const P = []; const N = []; const U = []; const I = [];
  const quad = (c, n, uv) => {
    const base = P.length / 3;
    for (let k = 0; k < 4; k += 1) {
      P.push(c[k][0], c[k][1], c[k][2]);
      N.push(n[0], n[1], n[2]);
      U.push(uv[k][0], uv[k][1]);
    }
    I.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  const f = rectF; const sr = rectSR || rectF; const sl = rectSL || sr;
  const t = rectT || f; const b = rectB || t;
  // front (+z) and back (-z) carry the front photo
  quad([[-hw, -hh, hd], [hw, -hh, hd], [hw, hh, hd], [-hw, hh, hd]], [0, 0, 1], [[f.u0, f.v0], [f.u1, f.v0], [f.u1, f.v1], [f.u0, f.v1]]);
  quad([[hw, -hh, -hd], [-hw, -hh, -hd], [-hw, hh, -hd], [hw, hh, -hd]], [0, 0, -1], [[f.u0, f.v0], [f.u1, f.v0], [f.u1, f.v1], [f.u0, f.v1]]);
  // each side carries its own photo when the set has one
  quad([[hw, -hh, hd], [hw, -hh, -hd], [hw, hh, -hd], [hw, hh, hd]], [1, 0, 0], [[sr.u0, sr.v0], [sr.u1, sr.v0], [sr.u1, sr.v1], [sr.u0, sr.v1]]);
  quad([[-hw, -hh, -hd], [-hw, -hh, hd], [-hw, hh, hd], [-hw, hh, -hd]], [-1, 0, 0], [[sl.u0, sl.v0], [sl.u1, sl.v0], [sl.u1, sl.v1], [sl.u0, sl.v1]]);
  // lid and base: a real top photo when the set has one, otherwise a soft gradient
  quad([[-hw, hh, hd], [hw, hh, hd], [hw, hh, -hd], [-hw, hh, -hd]], [0, 1, 0], [[t.u0, t.v0], [t.u1, t.v0], [t.u1, t.v1], [t.u0, t.v1]]);
  quad([[-hw, -hh, -hd], [hw, -hh, -hd], [hw, -hh, hd], [-hw, -hh, hd]], [0, -1, 0], [[b.u0, b.v0], [b.u1, b.v0], [b.u1, b.v1], [b.u0, b.v1]]);
  return { positions: new Float32Array(P), normals: new Float32Array(N), uvs: new Float32Array(U), indices: new Uint32Array(I), box: true };
}

/* ---------- round bodies: one texture around the whole barrel ---------- */
// A single side photo wrapped over 360 degrees smears every print into streaks.
// Each photo only really sees the half of the barrel facing it, with the surface
// running as sin(angle) across its width. Bake a full strip: at every angle take
// the photos that can see it, weight them by how square-on they are, and blend.
function buildCylinderTex(views, srcs, sideIdx, norm, S, W, mapIdx) {
  const H = W;
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const ctx = cv.getContext("2d");
  const img = ctx.createImageData(W, H);
  const out = img.data;
  const ph = [];
  for (let i = 0; i < views.length; i += 1) {
    const ni = mapIdx ? mapIdx(i) : i;
    const p = srcs[sideIdx[ni]];
    if (!p || !p.canvas) continue;
    const st = norm[ni];
    if (!st || !st.cx || !st.scale) continue;
    let dat = null;
    try { dat = p.canvas.getContext("2d").getImageData(0, 0, p.canvas.width, p.canvas.height).data; } catch (e) { dat = null; }
    if (!dat) continue;
    // row spans in the photo's own pixels: sampling them through the coarse
    // normalized mask turned the barrel into a mosaic
    const hgt = p.h;
    const wid = p.w;
    const lo = new Int32Array(hgt); const hi = new Int32Array(hgt);
    for (let y = 0; y < hgt; y += 1) {
      let a = -1; let b = -1;
      for (let x = 0; x < wid; x += 1) if (p.m[y * wid + x]) { if (a < 0) a = x; b = x; }
      lo[y] = a; hi[y] = b;
    }
    ph.push({ canvas: p.canvas, dat, lo, hi, w: wid, h: hgt, angle: views[i].angle || 0, st });
  }
  if (!ph.length) return null;
  const TAU = Math.PI * 2;
  const wrap = (a) => {
    let d = a % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    return d;
  };
  for (let y = 0; y < H; y += 1) {
    const ny = Math.round((y / (H - 1)) * (S - 1));
    for (let x = 0; x < W; x += 1) {
      const th = (x / W) * TAU;
      let r = 0; let g2 = 0; let b2 = 0; let a2 = 0; let wsum = 0;
      let bestW = -1; let bestI = -1;
      for (let i = 0; i < ph.length; i += 1) {
        const q = ph[i];
        const d = wrap(th - q.angle);
        if (Math.abs(d) >= Math.PI / 2) continue;
        const w = Math.cos(d) * Math.cos(d);
        if (w > bestW) { bestW = w; bestI = i; }
        const py = Math.round(q.st.maxy - (S - 1 - ny) / q.st.scale);
        if (py < 0 || py >= q.h) continue;
        const lo = q.lo[py]; const hi = q.hi[py];
        if (lo < 0) continue;
        const mid = (lo + hi) / 2; const half = Math.max(1, (hi - lo) / 2);
        const px = Math.round(mid + Math.sin(d) * half);
        if (px < 0 || px >= q.w) continue;
        const k = (py * q.canvas.width + px) * 4;
        if (q.dat[k + 3] < 8) continue;
        r += q.dat[k] * w; g2 += q.dat[k + 1] * w; b2 += q.dat[k + 2] * w; a2 += q.dat[k + 3] * w;
        wsum += w;
      }
      const o = (y * W + x) * 4;
      if (wsum > 0) {
        out[o] = r / wsum; out[o + 1] = g2 / wsum; out[o + 2] = b2 / wsum; out[o + 3] = 255;
      } else if (bestI >= 0) {
        const q = ph[bestI];
        const py2 = Math.round(q.st.maxy - (S - 1 - ny) / q.st.scale);
        const lo = (py2 >= 0 && py2 < q.h) ? q.lo[py2] : -1;
        const hi = (py2 >= 0 && py2 < q.h) ? q.hi[py2] : -1;
        if (lo >= 0) {
          const mid = (lo + hi) / 2;
          const px = Math.round(mid);
          const py = py2;
          if (px >= 0 && py >= 0 && px < q.w && py < q.h) {
            const k = (py * q.canvas.width + px) * 4;
            out[o] = q.dat[k]; out[o + 1] = q.dat[k + 1]; out[o + 2] = q.dat[k + 2]; out[o + 3] = 255;
          }
        }
      }
      void a2;
    }
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}

/* ---------- people: a body, not a silhouette ---------- */
// Revolving or carving a person gives a blob. Build a body instead: a mannequin
// with named parts, its proportions measured from the front silhouette, and its
// colours sampled from the photos.

/* ---------- the human body comes from MakeHuman (CC0), not from a silhouette ----------
   base.obj is not one surface: it carries the body, MakeHuman's own CC0 clothing
   (helper-tights, helper-skirt) and hair (helper-hair) meshes, plus about 160 joint
   helpers and face parts. Drawing all of them as one body is what put shards at the
   hips. Keep the body, the clothes and the hair; drop the rest. */
let BASE_PERSON = null;
async function loadBasePerson() {
  if (BASE_PERSON) return BASE_PERSON;
  const B = (import.meta.url.match(/[?&]v=([^&]+)/) || [])[1] || "0";
  const res = await fetch("./models/person/base.obj?v=" + B);
  if (!res.ok) throw new Error("base.obj " + res.status);
  const txt = await res.text();
  const KEEP = new Set(["body", "helper-tights", "helper-skirt", "helper-hair", "helper-l-eye", "helper-r-eye"]);
  const V = []; const T = [];
  const groups = {}; let curFaces = null;
  for (const line of txt.split("\n")) {
    if (line.startsWith("v ")) { const a = line.split(/\s+/); V.push(+a[1], +a[2], +a[3]); continue; }
    if (line.startsWith("vt ")) { const a = line.split(/\s+/); T.push(+a[1], +a[2]); continue; }
    if (line.startsWith("g ")) {
      const name = line.split(/\s+/)[1];
      if (KEEP.has(name)) { groups[name] = { P: [], U: [], I: [], map: new Map() }; curFaces = groups[name]; }
      else curFaces = null;
      continue;
    }
    if (line.startsWith("f ") && curFaces) {
      const g = curFaces;
      const idx = line.trim().split(/\s+/).slice(1).map((tok) => {
        const bits = tok.split("/");
        const key = bits[0] + "/" + (bits[1] || "0");
        let k = g.map.get(key);
        if (k === undefined) {
          k = g.P.length / 3;
          g.map.set(key, k);
          const vn = (+bits[0] - 1) * 3;
          g.P.push(V[vn], V[vn + 1], V[vn + 2]);
          if (bits[1]) { const tn = (+bits[1] - 1) * 2; g.U.push(T[tn], T[tn + 1]); } else { g.U.push(0, 0); }
        }
        return k;
      });
      for (let i = 1; i + 1 < idx.length; i += 1) g.I.push(idx[0], idx[i], idx[i + 1]);
    }
  }
  BASE_PERSON = { groups };
  return BASE_PERSON;
}

// Fit the template to the photo, dress it with its own clothes and hair, and paint
// it by region: skin on the body, cloth on the dress, hair on the hair.
function personFromBase(base, m) {
  const H = m.H;
  const G = base.groups;
  const body = G.body;
  if (!body) throw new Error("base.obj has no body group");
  const P0 = body.P;
  let y0 = 1e9; let y1 = -1e9;
  for (let i = 1; i < P0.length; i += 3) { if (P0[i] < y0) y0 = P0[i]; if (P0[i] > y1) y1 = P0[i]; }
  const srcH = Math.max(1e-6, y1 - y0);
  const scaleY = H / srcH;
  // the shoulders are measured on the template exactly the way the photo measures
  // them: the widest row in the band 14..30% down from the top of the figure
  let shoulderSrc = 0;
  for (let i = 0; i < P0.length; i += 3) {
    const yy = (P0[i + 1] - y0) / srcH;
    if (yy < 0.70 || yy > 0.86) continue;
    const ax = Math.abs(P0[i]);
    if (ax > shoulderSrc) shoulderSrc = ax;
  }
  if (shoulderSrc < 1e-6) shoulderSrc = 1;
  const wantShoulder = Math.max(0.1, m.shoulderW) / 2;
  const gotShoulder = shoulderSrc * scaleY;
  const widthNudge = Math.max(0.88, Math.min(1.16, wantShoulder / Math.max(1e-6, gotShoulder)));
  const scaleXZ = scaleY * widthNudge;
  const shY = 0.877 * H;                     // the template's shoulder height
  const shX = 0.141 * H * widthNudge;        // and its shoulder joint
  const CLOTH = [0.66, 0.27];                // the atlas's cloth block
  const HAIRUV = [0.30, 0.10];               // the atlas's hair block
  const SKIN = [0.08, 0.55];                 // plain skin

  const outP = []; const outU = []; const outI = [];
  const place = (name, fn) => {
    const g = G[name];
    if (!g) return;
    const baseIdx = outP.length / 3;
    const nv = g.P.length / 3;
    for (let i = 0; i < nv; i += 1) {
      let x = g.P[i * 3] * scaleXZ;
      let y = (g.P[i * 3 + 1] - y0) * scaleY;
      let z = g.P[i * 3 + 2] * scaleXZ;
      let uv = null;
      if (fn) { const r = fn(x, y, z, i); if (r) { x = r[0]; y = r[1]; z = r[2]; if (r.length > 3) uv = r[3]; } }
      outP.push(x, y, z);
      if (uv) outU.push(uv[0], uv[1]);
      else if (name === "body") {
        const xMax = Math.max(m.shoulderW * 0.55, 0.05);
        const xn = Math.max(-1, Math.min(1, x / xMax));
        const vv = Math.max(0, Math.min(1, y / H));
        // the dress covers the torso: the body's own surface carries the cloth from
        // the waist to the shoulders, so the figure is dressed without a second shell
        // that would fight the skin in the depth test
        if (y > 0.44 * H && y < 0.845 * H && Math.abs(x) < shX * 1.25) outU.push(CLOTH[0], CLOTH[1]);
        else outU.push(z >= 0 ? 0.125 * (1 + xn) : 0.375 - 0.125 * xn, vv);
      } else if (name === "helper-skirt" || name === "helper-tights") outU.push(CLOTH[0], CLOTH[1]);
      else if (name === "helper-hair") outU.push(HAIRUV[0], HAIRUV[1]);
      else outU.push(SKIN[0], SKIN[1]);
    }
    const tri = [];
    for (let t = 0; t + 2 < g.I.length; t += 3) {
      let a = g.I[t]; let b = g.I[t + 1]; let c = g.I[t + 2];
      if (name === "helper-hair") {
        // the hair hangs in strands over the face; keep the back long and the front
        // only above eye level so the face is not covered
        const cy = (outP[(baseIdx + a) * 3 + 1] + outP[(baseIdx + b) * 3 + 1] + outP[(baseIdx + c) * 3 + 1]) / 3;
        const cz = (outP[(baseIdx + a) * 3 + 2] + outP[(baseIdx + b) * 3 + 2] + outP[(baseIdx + c) * 3 + 2]) / 3;
        if (cy < 0.885 * H && cz > 0.02 * H) continue;
      }
      tri.push(baseIdx + a, baseIdx + b, baseIdx + c);
    }
    for (const v of tri) outI.push(v);
  };

  // the body: bring the template's A-pose arms down about the shoulder
  place("body", (x, y, z) => {
    if (Math.abs(x) < shX * 1.02 || y < 0.55 * H) return null;
    const sgn = x >= 0 ? 1 : -1;
    const dx = x - sgn * shX; const dy = y - shY;
    const r = Math.hypot(dx, dy);
    if (r < 1e-6 || r > 0.95 * H) return null;
    const a1 = Math.atan2(dy, dx) - sgn * 1.32;
    return [sgn * shX + Math.cos(a1) * r, shY + Math.sin(a1) * r, z];
  });
  place("helper-tights", (x, y, z) => [x * 1.012, y, z * 1.012]);
  // the skirt: sink its top rim inside the body so it cannot show a scalloped edge
  {
    const g = G["helper-skirt"];
    let sy0 = 1e9; let sy1 = -1e9;
    if (g) for (let i = 1; i < g.P.length; i += 3) { const yy = (g.P[i] - y0) * scaleY; if (yy < sy0) sy0 = yy; if (yy > sy1) sy1 = yy; }
    place("helper-skirt", (x, y, z) => {
      const t = (y - sy0) / Math.max(1e-6, sy1 - sy0);
      if (t < 0.05) return [x * 0.80, y, z * 0.80];
      return [x * 0.985, y, z * 0.985];
    });
  }
  place("helper-hair", null);
  place("helper-l-eye", null);
  place("helper-r-eye", null);

  const PM = new Float32Array(outP);
  const UM = new Float32Array(outU);
  const IM = outI;
  const NM = new Float32Array(PM.length);
  for (let t = 0; t < IM.length; t += 3) {
    const ia = IM[t] * 3; const ib = IM[t + 1] * 3; const ic = IM[t + 2] * 3;
    const e1x = PM[ib] - PM[ia]; const e1y = PM[ib + 1] - PM[ia + 1]; const e1z = PM[ib + 2] - PM[ia + 2];
    const e2x = PM[ic] - PM[ia]; const e2y = PM[ic + 1] - PM[ia + 1]; const e2z = PM[ic + 2] - PM[ia + 2];
    const nx = e1y * e2z - e1z * e2y; const ny = e1z * e2x - e1x * e2z; const nz = e1x * e2y - e1y * e2x;
    for (const ii of [ia, ib, ic]) { NM[ii] += nx; NM[ii + 1] += ny; NM[ii + 2] += nz; }
  }
  for (let i = 0; i < NM.length; i += 3) {
    const l = Math.hypot(NM[i], NM[i + 1], NM[i + 2]) || 1;
    NM[i] /= l; NM[i + 1] /= l; NM[i + 2] /= l;
  }
  return { positions: PM, normals: NM, uvs: UM, indices: new Uint32Array(IM), person: true };
}

function personGeometry(m, rows) {
  const P = []; const N = []; const U = []; const I = [];
  // u runs with the ring angle: the front half of the texture is the photo, the
  // back half is its mirrored blur, so the two sides of the body always match.
  const pushV = (x, y, z, nx, ny, nz, row, u) => {
    P.push(x, y, z); N.push(nx, ny, nz);
    U.push(u === undefined ? 0.25 : u, 1 - (row + 0.5) / 8);
    return P.length / 3 - 1;
  };
  const quad = (a, b, c, d) => I.push(a, b, c, a, c, d);
  // one extra column per ring: the ring closes on a duplicated seam vertex, so u
  // can run 0 -> 1 without a smeared quad at the join
  const loft = (rings, sides, row, capTop, capBottom) => {
    const base = P.length / 3;
    const n = sides + 1;
    for (const r of rings) {
      for (let s = 0; s <= sides; s += 1) {
        const a = (s / sides) * Math.PI * 2;
        const x = (r.cx || 0) + Math.cos(a) * r.rx;
        const z = Math.sin(a) * r.rz;
        const nx = Math.cos(a) / Math.max(1e-6, r.rx);
        const nz = Math.sin(a) / Math.max(1e-6, r.rz);
        const l = Math.hypot(nx, nz) || 1;
        pushV(x, r.y, z, nx / l, 0, nz / l, row, s / sides);
      }
    }
    for (let i = 0; i < rings.length - 1; i += 1) {
      for (let s = 0; s < sides; s += 1) {
        const a = base + i * n + s;
        const b = base + i * n + s + 1;
        const c = base + (i + 1) * n + s + 1;
        const d = base + (i + 1) * n + s;
        quad(a, b, c, d);
      }
    }
    if (capBottom) {
      const c0 = pushV((rings[0].cx || 0), rings[0].y, 0, 0, -1, 0, row, 0.25);
      for (let s = 0; s < sides; s += 1) I.push(c0, base + s + 1, base + s);
    }
    if (capTop) {
      const last = base + (rings.length - 1) * n;
      const rl = rings[rings.length - 1];
      const c1 = pushV((rl.cx || 0), rl.y, 0, 0, 1, 0, row, 0.25);
      for (let s = 0; s < sides; s += 1) I.push(c1, last + s, last + s + 1);
    }
  };
  // a limb: rings perpendicular to its own axis
  const limb = (p0, p1, r0, r1, sides, row) => {
    const dx = p1[0] - p0[0]; const dy = p1[1] - p0[1]; const dz = p1[2] - p0[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    const d = [dx / len, dy / len, dz / len];
    const up = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let sx = d[1] * up[2] - d[2] * up[1];
    let sy = d[2] * up[0] - d[0] * up[2];
    let sz = d[0] * up[1] - d[1] * up[0];
    const sl = Math.hypot(sx, sy, sz) || 1;
    sx /= sl; sy /= sl; sz /= sl;
    const ux = sy * d[2] - sz * d[1];
    const uy = sz * d[0] - sx * d[2];
    const uz = sx * d[1] - sy * d[0];
    const base = P.length / 3;
    const n = sides + 1;
    const steps = [0, 0.5, 1];
    for (const t of steps) {
      const cx = p0[0] + dx * t; const cy = p0[1] + dy * t; const cz = p0[2] + dz * t;
      const rr = r0 + (r1 - r0) * t;
      for (let k = 0; k <= sides; k += 1) {
        const a = (k / sides) * Math.PI * 2;
        const ca = Math.cos(a); const sa = Math.sin(a);
        const nx = sx * ca + ux * sa; const ny = sy * ca + uy * sa; const nz = sz * ca + uz * sa;
        pushV(cx + nx * rr, cy + ny * rr, cz + nz * rr, nx, ny, nz, row, k / sides);
      }
    }
    for (let i = 0; i < 2; i += 1) {
      for (let k = 0; k < sides; k += 1) {
        const a = base + i * n + k;
        const b = base + i * n + k + 1;
        const c = base + (i + 1) * n + k + 1;
        const dd = base + (i + 1) * n + k;
        quad(a, b, c, dd);
      }
    }
  };
  const H = m.H;
  const shoulderY = 0.82 * H; const hipY = 0.50 * H; const waistY = 0.60 * H;
  const chestY = 0.72 * H; const neckY = 0.855 * H; const chinY = 0.875 * H;
  // torso
  // a body has depth: keep the front-to-back radius a real fraction of the width,
  // or the side view comes out as a plank
  loft([
    { y: hipY * 0.96, rx: m.hipW * 0.5, rz: Math.max(0.055 * H, m.hipW * 0.34) },
    { y: waistY, rx: m.waistW * 0.5, rz: Math.max(0.05 * H, m.waistW * 0.36) },
    { y: chestY, rx: m.chestW * 0.5, rz: Math.max(0.055 * H, m.chestW * 0.40) },
    { y: shoulderY, rx: m.shoulderW * 0.5, rz: Math.max(0.052 * H, m.shoulderW * 0.38) },
    { y: shoulderY + 0.025 * H, rx: m.shoulderW * 0.34, rz: Math.max(0.04 * H, m.shoulderW * 0.26) },
  ], 16, rows.shirt, true, true);
  // pelvis
  loft([
    { y: hipY * 0.90, rx: m.hipW * 0.47, rz: Math.max(0.05 * H, m.hipW * 0.33) },
    { y: hipY * 1.04, rx: m.hipW * 0.50, rz: Math.max(0.055 * H, m.hipW * 0.34) },
  ], 16, rows.trousers, true, true);
  // neck
  limb([0, shoulderY - 0.01 * H, 0], [0, chinY, 0], 0.032 * H, 0.028 * H, 10, rows.skin);
  // head: an ellipsoid
  const hr = m.headW * 0.5;
  loft([
    { y: chinY - 0.012 * H, rx: hr * 0.62, rz: hr * 0.62 },
    { y: chinY + 0.03 * H, rx: hr * 0.95, rz: hr * 0.95 },
    { y: chinY + 0.075 * H, rx: hr, rz: hr * 1.02 },
    { y: H - 0.018 * H, rx: hr * 0.72, rz: hr * 0.78 },
    { y: H, rx: hr * 0.18, rz: hr * 0.2 },
  ], 14, rows.skin, true, true);
  // hair: a shell over the top of the head. Its crown has to be wider than the
  // head's own crown, or the skull pokes through and the model wears a light cap.
  loft([
    { y: chinY + 0.045 * H, rx: hr * 1.05, rz: hr * 1.07 },
    { y: H - 0.020 * H, rx: hr * 0.92, rz: hr * 0.96 },
    { y: H + 0.008 * H, rx: hr * 0.34, rz: hr * 0.36 },
  ], 14, rows.hair, true, false);
  // a face, faintly: two eyes, two brows and a mouth in the hair colour. The
  // photo's own pixels land on the head, but they land as colour, not as features,
  // so a body with no eyes reads as a mannequin.
  const blob = (cx, cy, cz, rx, ry, rz, row) => {
    const n = 8; const m = 4;
    const base = P.length / 3;
    for (let i = 0; i <= m; i += 1) {
      const phi = (i / m) * Math.PI;
      const y = cy + Math.cos(phi) * ry;
      const rr = Math.sin(phi);
      for (let k = 0; k <= n; k += 1) {
        const a = (k / n) * Math.PI * 2;
        const nx = Math.cos(a) * rr; const ny = Math.cos(phi); const nz = Math.sin(a) * rr;
        const l = Math.hypot(nx, ny, nz) || 1;
        pushV(cx + Math.cos(a) * rr * rx, y, cz + Math.sin(a) * rr * rz, nx / l, ny / l, nz / l, row, k / n);
      }
    }
    for (let i = 0; i < m; i += 1) {
      for (let k = 0; k < n; k += 1) {
        const a = base + i * (n + 1) + k;
        const b = a + 1;
        const c = base + (i + 1) * (n + 1) + k + 1;
        const dd = base + (i + 1) * (n + 1) + k;
        quad(a, b, c, dd);
      }
    }
  };
  const eyeY = chinY + 0.052 * H;
  for (const sgn of [-1, 1]) {
    blob(sgn * hr * 0.36, eyeY, hr * 0.84, hr * 0.15, hr * 0.11, hr * 0.16, rows.hair);
    blob(sgn * hr * 0.37, eyeY + 0.032 * H, hr * 0.80, hr * 0.21, hr * 0.045, hr * 0.14, rows.hair);
  }
  blob(0, chinY + 0.016 * H, hr * 0.84, hr * 0.24, hr * 0.05, hr * 0.14, rows.hair);
  // arms, held a little away from the body
  for (const sgn of [-1, 1]) {
    const sx0 = sgn * m.shoulderW * 0.46;
    const elbow = [sgn * m.shoulderW * 0.60, 0.63 * H, 0];
    const wrist = [sgn * m.shoulderW * 0.66, 0.47 * H, 0.01 * H];
    limb([sx0, shoulderY - 0.01 * H, 0], elbow, 0.042 * H, 0.032 * H, 10, rows.shirt);
    limb(elbow, wrist, 0.032 * H, 0.024 * H, 10, rows.skin);
    limb(wrist, [wrist[0] + sgn * 0.006 * H, 0.41 * H, wrist[2] + 0.004 * H], 0.026 * H, 0.018 * H, 8, rows.skin);
  }
  // legs and feet
  for (const sgn of [-1, 1]) {
    const hip = [sgn * m.hipW * 0.24, hipY * 0.98, 0];
    const knee = [sgn * m.hipW * 0.22, 0.27 * H, 0.004 * H];
    const ankle = [sgn * m.hipW * 0.20, 0.055 * H, 0];
    limb(hip, knee, 0.068 * H, 0.046 * H, 12, rows.trousers);
    limb(knee, ankle, 0.046 * H, 0.028 * H, 12, rows.trousers);
    // foot
    const fx = ankle[0]; const fw = 0.048 * H; const fl = 0.115 * H; const fh = 0.035 * H;
    const footStart = P.length / 3;
    loft([
      { y: 0, rx: fw * 0.9, rz: fl * 0.5, cx: fx },
      { y: fh, rx: fw * 0.8, rz: fl * 0.34, cx: fx },
    ], 10, rows.shoes, true, true);
    // shift the foot forward a little
    for (let i = footStart; i < P.length / 3; i += 1) P[i * 3 + 2] += fl * 0.28;
  }
  // faces must point outward: measure each triangle against the body axis
  const tri = I.length / 3;
  for (let t = 0; t < tri; t += 1) {
    const a = I[t * 3] * 3; const b = I[t * 3 + 1] * 3; const c = I[t * 3 + 2] * 3;
    const e1x = P[b] - P[a]; const e1y = P[b + 1] - P[a + 1]; const e1z = P[b + 2] - P[a + 2];
    const e2x = P[c] - P[a]; const e2y = P[c + 1] - P[a + 1]; const e2z = P[c + 2] - P[a + 2];
    const nx = e1y * e2z - e1z * e2y; const ny = e1z * e2x - e1x * e2z; const nz = e1x * e2y - e1y * e2x;
    const gx = (P[a] + P[b] + P[c]) / 3; const gy = (P[a + 1] + P[b + 1] + P[c + 1]) / 3; const gz = (P[a + 2] + P[b + 2] + P[c + 2]) / 3;
    const dx = gx; const dy = gy - H * 0.5; const dz = gz;
    if (nx * dx + ny * dy + nz * dz < 0) {
      const tmp = I[t * 3 + 1]; I[t * 3 + 1] = I[t * 3 + 2]; I[t * 3 + 2] = tmp;
    }
  }
  // smooth vertex normals from the faces
  const NN = new Float32Array(P.length);
  for (let t = 0; t < tri; t += 1) {
    const a = I[t * 3] * 3; const b = I[t * 3 + 1] * 3; const c = I[t * 3 + 2] * 3;
    const e1x = P[b] - P[a]; const e1y = P[b + 1] - P[a + 1]; const e1z = P[b + 2] - P[a + 2];
    const e2x = P[c] - P[a]; const e2y = P[c + 1] - P[a + 1]; const e2z = P[c + 2] - P[a + 2];
    const nx = e1y * e2z - e1z * e2y; const ny = e1z * e2x - e1x * e2z; const nz = e1x * e2y - e1y * e2x;
    for (const ii of [a, b, c]) { NN[ii] += nx; NN[ii + 1] += ny; NN[ii + 2] += nz; }
  }
  for (let i = 0; i < NN.length; i += 3) {
    const l = Math.hypot(NN[i], NN[i + 1], NN[i + 2]) || 1;
    NN[i] /= l; NN[i + 1] /= l; NN[i + 2] /= l;
  }
  return { positions: new Float32Array(P), normals: NN, uvs: new Float32Array(U), indices: new Uint32Array(I) };
}

function personColours(p) {
  const m = p.m; const w = p.w; const h = p.h;
  let x0 = w; let x1 = -1; let y0 = h; let y1 = -1;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (!m[y * w + x]) continue;
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  const out = { skin: [214, 172, 138], hair: [42, 32, 28], shirt: [60, 60, 66], trousers: [70, 70, 78], shoes: [30, 30, 34] };
  if (x1 < x0 || y1 < y0) return out;
  let dat = null;
  try { dat = p.canvas.getContext("2d").getImageData(0, 0, w, h).data; } catch (e) { return out; }
  const band = (f0, f1) => {
    const ya = y0 + (y1 - y0) * f0; const yb = y0 + (y1 - y0) * f1;
    let r = 0; let g = 0; let b = 0; let n = 0;
    for (let y = Math.floor(ya); y <= Math.ceil(yb); y += 1) {
      if (y < 0 || y >= h) continue;
      for (let x = x0; x <= x1; x += 1) {
        if (!m[y * w + x]) continue;
        // stay off the outline: the edge pixels carry the background
        if (!m[y * w + x - 2] || !m[y * w + x + 2] || !m[(y - 2) * w + x] || !m[(y + 2) * w + x]) continue;
        const k = (y * w + x) * 4;
        if (dat[k + 3] < 200) continue;
        r += dat[k]; g += dat[k + 1]; b += dat[k + 2]; n += 1;
      }
    }
    if (n < 20) return null;
    return [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
  };
  const hair = band(0.005, 0.055);
  const face = band(0.075, 0.13);
  const shirt = band(0.30, 0.48);
  const legs = band(0.62, 0.82);
  const feet = band(0.94, 1.0);
  if (hair) out.hair = hair;
  if (face) out.skin = face;
  if (shirt) out.shirt = shirt;
  if (legs) out.trousers = legs;
  if (feet) out.shoes = feet;
  return out;
}
function personPalette(c) {
  const cv = document.createElement("canvas");
  cv.width = 8; cv.height = 8;
  const g = cv.getContext("2d");
  const rows = [c.skin, c.hair, c.shirt, c.trousers, c.shoes, c.skin, c.skin, c.skin];
  rows.forEach((rgb, i) => {
    g.fillStyle = "rgb(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ")";
    g.fillRect(0, i, 8, 1);
  });
  return cv;
}
// The body's texture is the photo itself, not five flat swatches: one row per part,
// the front half of each row is the real pixels (so the face lands on the face), the
// back half is the same band mirrored, blurred and lifted so no cut line shows where
// the two halves meet. Background never gets in: every pixel outside the silhouette
// is replaced by that row's own colour before the band is drawn.
// The photo, not a band per part: left half is the figure's own pixels, right
// half the same mirrored, so the body wears the clothes it was photographed in.
function personPhotoAtlas(p) {
  const W = 1024; const HH = 1024;
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = HH;
  const g = cv.getContext("2d", { willReadFrequently: true });
  const m = p.m; const w = p.w; const h = p.h;
  let x0 = w; let x1 = -1; let y0 = h; let y1 = -1;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (!m[y * w + x]) continue;
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  if (x1 < x0 || y1 < y0) return cv;
  const bw = x1 - x0 + 1; const bh = y1 - y0 + 1;
  const half = W / 2;

  // One skin colour for the whole body. Painting the photo across the body is what
  // made the back read as bare skin and the chest as a stained patch: cloth belongs
  // to the skirt, skin belongs to the body, and they get separate halves of the atlas.
  let skin = [200, 170, 150];
  let hair = [70, 52, 40];
  try {
    const src = p.canvas.getContext("2d", { willReadFrequently: true })
      .getImageData(x0, y0, bw, bh).data;
    const band = [];
    const yA = Math.floor(bh * 0.03); const yB = Math.floor(bh * 0.13);
    for (let y = yA; y < yB; y += 2) {
      for (let x = Math.floor(bw * 0.3); x < Math.floor(bw * 0.7); x += 2) {
        if (!m[(y + y0) * w + (x + x0)]) continue;
        const o = (y * bw + x) * 4;
        const lum = src[o] * 0.3 + src[o + 1] * 0.59 + src[o + 2] * 0.11;
        band.push([lum, src[o], src[o + 1], src[o + 2]]);
      }
    }
    if (band.length > 40) {
      band.sort((a, b) => a[0] - b[0]);
      // the middle of the range is cheek and forehead; the darkest is hair, the
      // brightest is highlight
      // the face is the light cluster in the head band; the dark cluster is hair
      const lo = Math.floor(band.length * 0.72); const hi = Math.floor(band.length * 0.93);
      let r = 0; let gg = 0; let bb = 0; let n = 0;
      for (let i = lo; i < hi; i += 1) { r += band[i][1]; gg += band[i][2]; bb += band[i][3]; n += 1; }
      if (n) skin = [r / n, gg / n, bb / n];
      // the darkest part of the head band is the hair
      let hr = 0; let hg = 0; let hb = 0; let hn = 0;
      const hEnd = Math.max(1, Math.floor(band.length * 0.10));
      for (let i = 0; i < hEnd; i += 1) { hr += band[i][1]; hg += band[i][2]; hb += band[i][3]; hn += 1; }
      if (hn) hair = [hr / hn, hg / hn, hb / hn];
    }
  } catch (e) { /* keep the fallback tone */ }
  g.fillStyle = `rgb(${Math.round(skin[0])},${Math.round(skin[1])},${Math.round(skin[2])})`;
  g.fillRect(0, 0, W, HH);
  // A solid hair block the hair mesh samples: one colour, no atlas leak.
  g.fillStyle = `rgb(${Math.round(hair[0])},${Math.round(hair[1])},${Math.round(hair[2])})`;
  g.fillRect(W * 0.24, HH * 0.02, W * 0.12, HH * 0.16);
  // and a solid cloth block for the dress, sampled from the photo's own dress
  {
    let r = 60; let gg = 52; let bb = 48;
    try {
      const src = p.canvas.getContext("2d", { willReadFrequently: true })
        .getImageData(x0, y0, bw, bh).data;
      let sr = 0; let sg = 0; let sb = 0; let sn = 0;
      for (let y = Math.floor(bh * 0.35); y < Math.floor(bh * 0.62); y += 2) {
        for (let x = Math.floor(bw * 0.28); x < Math.floor(bw * 0.72); x += 2) {
          if (!m[(y + y0) * w + (x + x0)]) continue;
          const o = (y * bw + x) * 4;
          sr += src[o]; sg += src[o + 1]; sb += src[o + 2]; sn += 1;
        }
      }
      if (sn > 30) { r = sr / sn; gg = sg / sn; bb = sb / sn; }
    } catch (e) { /* keep the fallback */ }
    g.fillStyle = `rgb(${Math.round(r)},${Math.round(gg)},${Math.round(bb)})`;
    g.fillRect(W * 0.60, HH * 0.20, W * 0.12, HH * 0.15);
  }

  // Left half: the body. Only the head band carries photo pixels, because that is
  // the only part of the body the photo actually describes.
  {
    const headFrac = 0.155;               // of the figure, in the photo
    const destHead = HH * 0.130;          // the head is the top 13% of the mesh
    const hairFrac = 0.52;                // of the photo's head band
    const hairDest = destHead * 0.34;
    // the head crop keeps the photo's own alpha, so the background around the head
    // never paints over the skin and turns the face into a white mask
    const bhCut = Math.max(2, Math.round(bh * headFrac));
    const tmp = document.createElement("canvas");
    tmp.width = bw; tmp.height = bhCut;
    const tg = tmp.getContext("2d", { willReadFrequently: true });
    tg.drawImage(p.canvas, x0, y0, bw, bhCut, 0, 0, bw, bhCut);
    const id = tg.getImageData(0, 0, bw, bhCut);
    const px = id.data;
    for (let yy = 0; yy < bhCut; yy += 1) {
      const my = Math.round(y0 + yy);
      for (let xx = 0; xx < bw; xx += 1) {
        const mx = x0 + xx;
        const a = (mx >= 0 && mx < w && my >= 0 && my < h) ? m[my * w + mx] : 0;
        px[(yy * bw + xx) * 4 + 3] = Math.round(255 * Math.max(0, Math.min(1, a)));
      }
    }
    tg.putImageData(id, 0, 0);
    const hairH = Math.round(bhCut * hairFrac);
    // the body's front faces sample u 0..0.25 and the back 0.25..0.5, so the head
    // crop goes into the front quarter and a mirrored copy into the back quarter
    const q = half / 2;
    g.drawImage(tmp, 0, 0, bw, hairH, 0, 0, q, hairDest);
    // the face only covers the middle of the head, so the sides of the skull stay skin
    const faceW = q * 0.62; const faceX = (q - faceW) / 2;
    const fw = bw * 0.62; const fx = bw * 0.19;
    g.drawImage(tmp, fx, hairH, fw, bhCut - hairH, faceX, hairDest, faceW, destHead - hairDest);
    g.save();
    g.translate(half, 0); g.scale(-1, 1);
    try { g.filter = "blur(10px) brightness(0.92)"; } catch (e) { /* older canvas */ }
    g.drawImage(tmp, 0, 0, bw, hairH, 0, 0, q, hairDest);
    g.drawImage(tmp, fx, hairH, fw, bhCut - hairH, faceX, hairDest, faceW, destHead - hairDest);
    try { g.filter = "none"; } catch (e) { /* older canvas */ }
    g.restore();
  }
  // Right half: the dress, as cloth, wrapped around the skirt.
  {
    // the skirt samples rows 0.40..0.97 of the atlas, so the dress is stretched to
    // fill that band and the whole half width: no flat skin at the wrap edges
    const top = y0 + bh * 0.06; const bot = y0 + bh * 0.64;
    const left = x0 + bw * 0.20; const wid = bw * 0.60;
    g.drawImage(p.canvas, left, top, wid, bot - top, half, HH * 0.40, half, HH * 0.57);
  }
  return cv;
}
// Outside the silhouette the photo is still backdrop, and any face that samples
// there (the top of an extruded box, the sides of a shell) turns white. Every
// outside pixel takes its own row's average colour instead, so the edges of a
// model are the object's colour, never the studio's.
function fillOutside(canvas, mask, w, h) {
  const out = document.createElement("canvas");
  out.width = w; out.height = h;
  const g = out.getContext("2d");
  g.drawImage(canvas, 0, 0, w, h);
  let dat = null;
  try { dat = g.getImageData(0, 0, w, h); } catch (e) { return out; }
  const d = dat.data;
  for (let y = 0; y < h; y += 1) {
    let r = 0; let gg = 0; let b = 0; let n = 0;
    for (let x = 0; x < w; x += 1) {
      if (!mask[y * w + x]) continue;
      const k = (y * w + x) * 4;
      if (d[k + 3] < 200) continue;
      r += d[k]; gg += d[k + 1]; b += d[k + 2]; n += 1;
    }
    if (n < 3) continue;
    const ar = Math.round(r / n); const ag = Math.round(gg / n); const ab = Math.round(b / n);
    for (let x = 0; x < w; x += 1) {
      if (mask[y * w + x]) continue;
      const k = (y * w + x) * 4;
      d[k] = ar; d[k + 1] = ag; d[k + 2] = ab; d[k + 3] = 255;
    }
  }
  try { g.putImageData(dat, 0, 0); } catch (e) { /* keep the copy */ }
  return out;
}
function personAtlas(p) {
  const RH = 64; const ROWS = 8; const FW = 512; const W = FW * 2;
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = RH * ROWS;
  const g = cv.getContext("2d");
  g.fillStyle = "#b8b2aa"; g.fillRect(0, 0, W, cv.height);
  const m = p.m; const w = p.w; const h = p.h;
  let x0 = w; let x1 = -1; let y0 = h; let y1 = -1;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (!m[y * w + x]) continue;
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  if (x1 < x0 || y1 < y0) return cv;
  const src = document.createElement("canvas");
  src.width = w; src.height = h;
  const sg = src.getContext("2d");
  sg.drawImage(p.canvas, 0, 0, w, h);
  let dat = null;
  try { dat = sg.getImageData(0, 0, w, h); } catch (e) { return cv; }
  const d = dat.data;
  for (let y = 0; y < h; y += 1) {
    let r = 0; let gg = 0; let b = 0; let n = 0;
    for (let x = x0; x <= x1; x += 1) {
      if (!m[y * w + x]) continue;
      const k = (y * w + x) * 4;
      if (d[k + 3] < 200) continue;
      r += d[k]; gg += d[k + 1]; b += d[k + 2]; n += 1;
    }
    if (n < 4) continue;
    const ar = Math.round(r / n); const ag2 = Math.round(gg / n); const ab = Math.round(b / n);
    for (let x = 0; x < w; x += 1) {
      if (m[y * w + x]) continue;
      const k = (y * w + x) * 4;
      d[k] = ar; d[k + 1] = ag2; d[k + 2] = ab; d[k + 3] = 255;
    }
  }
  sg.putImageData(dat, 0, 0);
  // rows: skin, hair, shirt, trousers, shoes, then spares for the parts whose
  // colour nobody can see in the photo
  // each row samples the part of the figure that row is: torso from the chest band,
  // legs from the lower half. Bands that drifted read as the wrong clothes.
  const bands = [[0.03, 0.11], [0.0, 0.05], [0.18, 0.45], [0.55, 0.90], [0.94, 1.0], [0.12, 0.20], [0.45, 0.62], [0.62, 0.80]];
  const Hpx = y1 - y0 + 1;
  const bw = x1 - x0 + 1;
  // hair is the darkest cluster at the top of the figure. Averaging that band
  // instead caught the white margin of a photo card and gave the model a white
  // helmet, so the hair row is the darkest quarter of the top band, flat.
  let hairRGB = null;
  {
    const ya = Math.max(0, Math.round(y0 + Hpx * 0.0));
    const yb = Math.min(h - 1, Math.round(y0 + Hpx * 0.07));
    const lum = [];
    for (let y = ya; y <= yb; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        if (!m[y * w + x]) continue;
        const k = (y * w + x) * 4;
        if (d[k + 3] < 200) continue;
        lum.push([0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2], d[k], d[k + 1], d[k + 2]]);
      }
    }
    if (lum.length > 60) {
      lum.sort((a2, b2) => a2[0] - b2[0]);
      const q = lum.slice(0, Math.max(1, Math.floor(lum.length * 0.25)));
      let r = 0; let g2 = 0; let b2 = 0;
      for (const it of q) { r += it[1]; g2 += it[2]; b2 += it[3]; }
      hairRGB = [Math.round(r / q.length), Math.round(g2 / q.length), Math.round(b2 / q.length)];
    }
  }
  bands.forEach((bf, i) => {
    if (i === 1 && hairRGB) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = "rgb(" + hairRGB[0] + "," + hairRGB[1] + "," + hairRGB[2] + ")";
      g.fillRect(0, i * RH, W, RH);
      return;
    }
    const ya = Math.max(0, Math.round(y0 + Hpx * bf[0]));
    const yb = Math.min(h - 1, Math.round(y0 + Hpx * bf[1]));
    const bh = Math.max(2, yb - ya + 1);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(src, x0, ya, bw, bh, 0, i * RH, FW, RH);
    g.save();
    try { g.filter = "blur(6px) brightness(1.05)"; } catch (e) { /* no filter: plain mirror */ }
    g.translate(W, 0); g.scale(-1, 1);
    g.drawImage(src, x0, ya, bw, bh, 0, i * RH, FW, RH);
    g.restore();
    g.setTransform(1, 0, 0, 1, 0, 0);
  });
  return cv;
}
// A standing person is tall, narrow, and splits into two legs near the bottom.
// That split is what tells a person from a bottle, which is also tall and narrow.
function looksLikePerson(p) {
  if (!p || !p.m) return false;
  const w = p.w; const h = p.h;
  let x0 = w; let x1 = -1; let y0 = h; let y1 = -1;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (!p.m[y * w + x]) continue;
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  if (x1 < x0 || y1 < y0) return false;
  const bw = x1 - x0 + 1; const bh = y1 - y0 + 1;
  if (bh / bw < 2.0) return false;
  let two = 0; let rows = 0;
  for (let y = y0 + Math.floor(bh * 0.66); y <= y1; y += 1) {
    rows += 1;
    let runs = 0; let inRun = false;
    for (let x = x0; x <= x1; x += 1) {
      const on = !!p.m[y * w + x];
      if (on && !inRun) { runs += 1; inRun = true; } else if (!on) inRun = false;
    }
    if (runs >= 2) two += 1;
  }
  return rows > 0 && two / rows >= 0.3;
}
// the silhouette decides the build: a standing figure is tall and narrow
function personMeasure(p, S) {
  const mask = p.m; const mw = p.w; const mh = p.h;
  let y0 = -1; let y1 = -1; let x0 = mw; let x1 = -1;
  const lo = new Int32Array(mh).fill(-1); const hi = new Int32Array(mh).fill(-1);
  for (let y = 0; y < mh; y += 1) {
    for (let x = 0; x < mw; x += 1) {
      if (!mask[y * mw + x]) continue;
      if (y0 < 0) y0 = y;
      y1 = y;
      if (lo[y] < 0) lo[y] = x;
      hi[y] = x;
    }
  }
  if (y0 < 0 || x1 < x0) { x1 = -1; }
  for (let y = 0; y < mh; y += 1) { if (lo[y] >= 0) { if (lo[y] < x0) x0 = lo[y]; if (hi[y] > x1) x1 = hi[y]; } }
  if (y0 < 0 || x1 < x0) return null;
  const Hpx = y1 - y0 + 1;
  const span = (f0, f1, pick) => {
    let best = pick === "min" ? 1e9 : -1;
    const a = Math.floor(y0 + Hpx * f0); const b = Math.ceil(y0 + Hpx * f1);
    for (let y = a; y <= b; y += 1) {
      if (y < 0 || y >= mh || lo[y] < 0) continue;
      const w = hi[y] - lo[y] + 1;
      if (pick === "min") { if (w < best) best = w; } else if (w > best) best = w;
    }
    return best === 1e9 || best < 0 ? null : best;
  };
  const head = span(0.02, 0.13, "max");
  const shoulder = span(0.14, 0.26, "max");
  const chest = span(0.26, 0.36, "max");
  const waist = span(0.38, 0.50, "min");
  const hip = span(0.50, 0.60, "max");
  const f = (v, d) => (v ? v / Hpx : d);
  const H = 1.72;
  return {
    H,
    // a head is 0.12-0.19 m across on a 1.72 m body: cap the metres, not the ratio
    headW: Math.min(0.19, Math.max(0.115, f(head, 0.13) * H)),
    shoulderW: Math.min(0.34, Math.max(0.16, f(shoulder, 0.22))) * H,
    chestW: Math.min(0.32, Math.max(0.15, f(chest, 0.20))) * H,
    waistW: Math.min(0.28, Math.max(0.11, f(waist, 0.16))) * H,
    hipW: Math.min(0.30, Math.max(0.13, f(hip, 0.18))) * H,
  };
}

// The user knows what the thing is; a silhouette only guesses. These are the
// thickness-to-width ratios each kind needs, and "auto" falls back to the shape.
const TYPE_DEPTH = { auto: null, person: null, box: 0.40, cup: 0.55, bag: 0.30, chair: 0.40, phone: 0.14, book: 0.16, shoe: 0.35 };
function typeChoice() {
  const el = document.getElementById("objType");
  const v = el && el.value ? el.value : "auto";
  return TYPE_DEPTH[v] === undefined ? "auto" : v;
}

// One photo cannot measure depth, so the thickness comes from what the object
// looks like in silhouette. A filled rectangle taller than it is wide is a phone
// or a book: thin. A filled square is a box. Everything else gets a middle value.
function depthFor(mask, w, h) {
  let x0 = w; let x1 = -1; let y0 = h; let y1 = -1; let area = 0;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (!mask[y * w + x]) continue;
      area += 1;
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  if (x1 < x0 || y1 < y0 || !area) return { ratio: 0.35, kind: "thing" };
  const bw = x1 - x0 + 1; const bh = y1 - y0 + 1;
  const fill = area / (bw * bh);
  const aspect = bh / bw;
  if (fill > 0.80 && aspect >= 1.25 && aspect <= 2.4) return { ratio: 0.16, kind: "flat" };
  if (fill > 0.86 && aspect > 0.7 && aspect < 1.25) return { ratio: 0.40, kind: "box" };
  if (aspect > 1.6) return { ratio: 0.30, kind: "tall" };
  return { ratio: 0.35, kind: "thing" };
}

// one photo cannot measure depth. Give the mirrored shell a thickness that is a
// real fraction of the object's own width, then rebuild the normals (scaling z
// changes every face angle, and stale normals shade flat).
function shapeDepth(mesh, ratio) {
  const P = mesh.positions;
  let x0 = 1e9; let x1 = -1e9; let z0 = 1e9; let z1 = -1e9;
  for (let i = 0; i < P.length; i += 3) {
    if (P[i] < x0) x0 = P[i]; if (P[i] > x1) x1 = P[i];
    if (P[i + 2] < z0) z0 = P[i + 2]; if (P[i + 2] > z1) z1 = P[i + 2];
  }
  const wX = x1 - x0; const wZ = z1 - z0;
  if (!(wX > 1e-4) || !(wZ > 1e-4)) return mesh;
  const want = Math.max(0.10, Math.min(0.95, wX * ratio));
  const k = want / wZ;
  for (let i = 2; i < P.length; i += 3) P[i] *= k;
  const I = mesh.indices;
  const NN = new Float32Array(P.length);
  for (let t = 0; t < I.length; t += 3) {
    const ia = I[t] * 3; const ib = I[t + 1] * 3; const ic = I[t + 2] * 3;
    const e1x = P[ib] - P[ia]; const e1y = P[ib + 1] - P[ia + 1]; const e1z = P[ib + 2] - P[ia + 2];
    const e2x = P[ic] - P[ia]; const e2y = P[ic + 1] - P[ia + 1]; const e2z = P[ic + 2] - P[ia + 2];
    const nx = e1y * e2z - e1z * e2y; const ny = e1z * e2x - e1x * e2z; const nz = e1x * e2y - e1y * e2x;
    NN[ia] += nx; NN[ia + 1] += ny; NN[ia + 2] += nz;
    NN[ib] += nx; NN[ib + 1] += ny; NN[ib + 2] += nz;
    NN[ic] += nx; NN[ic + 1] += ny; NN[ic + 2] += nz;
  }
  for (let i = 0; i < NN.length; i += 3) {
    const l = Math.hypot(NN[i], NN[i + 1], NN[i + 2]) || 1;
    NN[i] /= l; NN[i + 1] /= l; NN[i + 2] /= l;
  }
  if (window.__m360) window.__m360.depthRatio = +(want / wX).toFixed(2);
  return { positions: P, normals: NN, uvs: mesh.uvs, indices: I };
}

// A shadow at the object's edge eats a bite out of the mask, and the mesh then
// wears that bite as a torn outline. Closing (dilate, then erode) bridges bites
// narrower than the window without growing the object, and fills pinholes.
function closeMask(mask, w, h, r) {
  const pass = (src, win, takeMax) => {
    const tmp = new Uint8Array(w * h);
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        let v = takeMax ? 0 : 255;
        for (let k = -win; k <= win; k += 1) {
          const xx = x + k;
          if (xx < 0 || xx >= w) continue;
          const s = src[y * w + xx];
          if (takeMax) { if (s > v) v = s; } else if (s < v) v = s;
        }
        tmp[y * w + x] = v;
      }
    }
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        let v = takeMax ? 0 : 255;
        for (let k = -win; k <= win; k += 1) {
          const yy = y + k;
          if (yy < 0 || yy >= h) continue;
          const s = tmp[yy * w + x];
          if (takeMax) { if (s > v) v = s; } else if (s < v) v = s;
        }
        out[y * w + x] = v;
      }
    }
    return out;
  };
  const dil = pass(pass(mask, r, true), r, true);
  const clo = pass(pass(dil, r, false), r, false);
  // a hole fully inside the object is a gap in the mask, not a shape
  const seen = new Uint8Array(w * h);
  const st = [];
  for (let x = 0; x < w; x += 1) { if (!clo[x]) { seen[x] = 1; st.push(x); } if (!clo[(h - 1) * w + x]) { const i = (h - 1) * w + x; if (!seen[i]) { seen[i] = 1; st.push(i); } } }
  for (let y = 0; y < h; y += 1) { const i = y * w; if (!clo[i] && !seen[i]) { seen[i] = 1; st.push(i); } const j = y * w + w - 1; if (!clo[j] && !seen[j]) { seen[j] = 1; st.push(j); } }
  while (st.length) {
    const i = st.pop();
    const x = i % w;
    const y = (i - x) / w;
    const nb = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1];
    for (const j of nb) {
      if (j < 0 || seen[j] || clo[j]) continue;
      seen[j] = 1;
      st.push(j);
    }
  }
  for (let i = 0; i < w * h; i += 1) if (!clo[i] && !seen[i]) clo[i] = 255;
  return clo;
}

// A light backdrop and a photo card's white margin end up inside the mask, and
// every colour band then samples paper. Flood the border through pixels close to
// the border's own colour and drop what it reaches, but never most of the subject.
function cutBackground(canvas, mask, w, h) {
  let dat = null;
  try { dat = canvas.getContext("2d").getImageData(0, 0, w, h).data; } catch (e) { return mask; }
  let r = 0; let g = 0; let b = 0; let n = 0;
  const ring = (x, y) => {
    const k = (y * w + x) * 4;
    if (dat[k + 3] < 200) return;
    r += dat[k]; g += dat[k + 1]; b += dat[k + 2]; n += 1;
  };
  for (let x = 0; x < w; x += 1) { ring(x, 0); ring(x, 1); ring(x, h - 1); ring(x, h - 2); }
  for (let y = 0; y < h; y += 1) { ring(0, y); ring(1, y); ring(w - 1, y); ring(w - 2, y); }
  if (n < 20) return mask;
  const br = r / n; const bg = g / n; const bb = b / n;
  const tol = 120;
  const near = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i += 1) {
    const k = i * 4;
    if (dat[k + 3] < 200) { near[i] = 1; continue; }
    const d = Math.abs(dat[k] - br) + Math.abs(dat[k + 1] - bg) + Math.abs(dat[k + 2] - bb);
    near[i] = d < tol ? 1 : 0;
  }
  const bgm = new Uint8Array(w * h);
  const st = [];
  const seed = (i) => { if (near[i] && !bgm[i]) { bgm[i] = 1; st.push(i); } };
  for (let x = 0; x < w; x += 1) { seed(x); seed((h - 1) * w + x); }
  for (let y = 0; y < h; y += 1) { seed(y * w); seed(y * w + w - 1); }
  while (st.length) {
    const i = st.pop();
    const x = i % w;
    const y = (i - x) / w;
    if (x > 0) seed(i - 1);
    if (x < w - 1) seed(i + 1);
    if (y > 0) seed(i - w);
    if (y < h - 1) seed(i + w);
  }
  let kept = 0; let was = 0; let removed = 0;
  const out = new Uint8Array(mask.length);
  for (let i = 0; i < mask.length; i += 1) {
    if (!mask[i]) continue;
    was += 1;
    if (bgm[i]) { removed += 1; continue; }
    // masks in this pipeline are 0/255, and the mesh samples them bilinearly:
    // 0/1 reads as "all background" and the build comes out empty
    out[i] = 255; kept += 1;
  }
  window.__bgCut = { was, removed, kept };
  if (was > 200 && kept < was * 0.4) return mask;
  return out;
}

async function run(file) {
  if (running) return;
  running = true;
  const started = performance.now();
  const cfg = MODES[quality];
  $("err").hidden = true;
  $("skel").hidden = false;
  $("dl").setAttribute("aria-disabled", "true");
  if ($("stlBtn")) $("stlBtn").setAttribute("aria-disabled", "true");
  resetStages();
  progress(3);

  try {
    setStage(0, "run");
    file = await maybeConvertHeic(file);
    const img = await prepare(file);
    setStage(0, "done"); progress(10);

    setStage(1, "run");
    const mod = await import(CDN);
    mod.env.allowLocalModels = false;
    const pipe = await mod.pipeline("depth-estimation", MODEL, {
      quantized: true,
      progress_callback: (e) => {
        if (e && e.status === "progress" && typeof e.progress === "number") progress(10 + e.progress * 0.35);
      },
    });
    progress(46);
    const raw = await mod.RawImage.fromURL(img.dataUrl);
    const out = await pipe(raw);
    const d = out.depth;
    const data = d.data instanceof Uint8Array ? d.data : new Uint8Array(d.data);
    setStage(1, "done"); progress(55);

    setStage(2, "run");
    let mask;
    let shape = data;
    try {
      mask = await cutMask(img.canvas, d.width, d.height);
      mask = cleanMask(mask, d.width, d.height, Math.max(1, Math.round(d.width * 0.015)));
      try {
        const mc = document.createElement("canvas");
        mc.width = d.width; mc.height = d.height;
        mc.getContext("2d").drawImage(img.canvas, 0, 0, d.width, d.height);
        mask = cutBackground(mc, mask, d.width, d.height);
        // closing never shrinks a convex shape and only fills what is narrower than
        // the window, so a wider window bridges a shadow bite without bloat
        mask = closeMask(mask, d.width, d.height, Math.max(3, Math.round(d.width * 0.025)));
        // a shadowed face of the object falls out of the cut and leaves a bite. The
        // depth map still sees that face as near, so grow the mask into it a few
        // cells, and no further.
        try {
          const dm = depthMask(data, d.width, d.height, cfg.pct);
          for (let pass = 0; pass < 6; pass += 1) {
            const prev = Uint8Array.from(mask);
            let added = 0;
            for (let y = 1; y < d.height - 1; y += 1) {
              for (let x = 1; x < d.width - 1; x += 1) {
                const i = y * d.width + x;
                if (prev[i] || !dm[i]) continue;
                if (prev[i - 1] || prev[i + 1] || prev[i - d.width] || prev[i + d.width]) { mask[i] = 255; added += 1; }
              }
            }
            if (!added) break;
          }
        } catch (e) { /* the depth union is an improvement, not a requirement */ }
      } catch (e) { /* the cut is an improvement, never a blocker */ }
      shape = reliefField(data, mask, d.width, d.height, 0.16);
      let on = 0;
      for (let i = 0; i < mask.length; i += 1) if (mask[i]) on += 1;
      window.__cutDbg = "cut cov=" + (on / mask.length * 100).toFixed(1) + "% relief=on";
    } catch (err) {
      window.__cutDbg = "fallback " + (err && err.message);
      mask = depthMask(data, d.width, d.height, cfg.pct);
    }
    // one photo of a standing person: the relief sheet is what turned a person into
    // a crumpled plate. A person is a body, built from the silhouette's own
    // measurements and textured with the photo.
    let mesh = null;
    let texCanvas = img.canvas;
    const pm0 = { m: mask, w: d.width, h: d.height };
    const picked = typeChoice();
    if ((picked === "person" || (picked === "auto" && looksLikePerson(pm0))) && !window.__personSolid) {
      const mc = document.createElement("canvas");
      mc.width = d.width; mc.height = d.height;
      mc.getContext("2d").drawImage(img.canvas, 0, 0, d.width, d.height);
      const meas = personMeasure({ m: mask, w: d.width, h: d.height }, 160);
      if (meas) {
        meas.proj = true; // the photo itself on the front, mirrored on the back
        try {
          const baseBody = await loadBasePerson();
          if (baseBody && baseBody.groups && baseBody.groups.body) {
            const pmb = personFromBase(baseBody, meas);
            pmb.palette = personPhotoAtlas({ m: mask, w: d.width, h: d.height, canvas: mc });
            window.__personAtlas = pmb.palette;
            try {
              let mx0 = d.width; let mx1 = -1; let my0 = d.height; let my1 = -1;
              for (let yy = 0; yy < d.height; yy += 1) {
                for (let xx = 0; xx < d.width; xx += 1) {
                  if (!mask[yy * d.width + xx]) continue;
                  if (xx < mx0) mx0 = xx; if (xx > mx1) mx1 = xx;
                  if (yy < my0) my0 = yy; if (yy > my1) my1 = yy;
                }
              }
              window.__personDbg = { w: d.width, h: d.height, x0: mx0, x1: mx1, y0: my0, y1: my1 };
            } catch (e) { /* debug only */ }
            mesh = pmb;
            texCanvas = pmb.palette;
            window.__smartInput = { canvas: mc, mask, w: d.width, h: d.height, H: meas.H };
            window.__m360 = {
              build: (import.meta.url.match(/[?&]v=([^&]+)/) || [])[1] || "0",
              photos: 1,
              method: "person-base",
              tris: pmb.indices.length / 3,
              personDims: [meas.shoulderW, meas.hipW, meas.waistW, meas.headW].map((v) => +v.toFixed(2)),
            };
          }
        } catch (e) { window.__baseErr = String(e && e.message || e); }
        const pm = mesh ? null : personGeometry(meas, { skin: 0, hair: 1, shirt: 2, trousers: 3, shoes: 4 });
        if (pm) {
        pm.person = true;
        pm.palette = personPhotoAtlas({ m: mask, w: d.width, h: d.height, canvas: mc });
        mesh = pm;
        texCanvas = pm.palette;
        window.__m360 = {
          build: (import.meta.url.match(/[?&]v=([^&]+)/) || [])[1] || "0",
          photos: 1,
          method: "person1",
          tris: pm.indices.length / 3,
          personDims: [meas.shoulderW, meas.hipW, meas.waistW, meas.headW].map((v) => +v.toFixed(2)),
        };
        }
      }
    }
    // a cup is turned, not inflated: revolve the silhouette's own half-width at
    // every row. The texture is cropped to the object so the wrap lines up.
    if (!mesh && picked === "cup") {
      try {
        window.__cupShape = null;
        const BUILD2 = (import.meta.url.match(/[?&]v=([^&]+)/) || [])[1] || "0";
        const m3 = await import("./m360.js?v=" + BUILD2);
        const eng = await import("./engine113.js?v=168");
        // a photo taken from above shows the opening, not the height. Revolving that
        // wide silhouette makes a pot. When the shape is round and about as wide as
        // it is tall, read it as a plan view: turn a cylinder whose height is
        // estimated from its own diameter, which is what a cup roughly is.
        let x0 = d.width; let x1 = -1; let y0 = d.height; let y1 = -1;
        for (let y = 0; y < d.height; y += 1) {
          for (let x = 0; x < d.width; x += 1) {
            if (!mask[y * d.width + x]) continue;
            if (x < x0) x0 = x; if (x > x1) x1 = x;
            if (y < y0) y0 = y; if (y > y1) y1 = y;
          }
        }
        let useMask = { m: mask, w: d.width, h: d.height };
        let latheH = d.height;
        const bw = x1 - x0 + 1; const bh = y1 - y0 + 1;
        window.__m360 = window.__m360 || {};
        window.__m360.cupMask = [bw, bh, +(bh / bw).toFixed(3)];
        // a mug photographed from a normal angle is wider than it is tall; the old
        // band only accepted a near-square footprint, so most real cup photos fell
        // through to the plain revolve
        if (bw > 8 && bh > 8 && bh / bw > 0.45 && bh / bw < 1.9) {
          const dia = Math.max(bw, bh);
          const hh = Math.round(dia * 0.8);
          const synth = new Uint8Array(dia * hh);
          for (let y = 0; y < hh; y += 1) {
            for (let x = 0; x < dia; x += 1) {
              const dx = x - dia / 2; const dy = y - hh / 2;
              if (Math.hypot(dx / (dia / 2), dy / (hh / 2)) <= 1) synth[y * dia + x] = 255;
            }
          }
          useMask = { m: synth, w: dia, h: hh };
          latheH = hh;
          window.__cupPlan = true;
        }
        // a plan view is an opening on top of a straight wall, not a revolved
        // ellipse (that came out as a pot, wide in the middle and pinched at the rim)
        // a cup is a vessel: build it hollow with a real opening and inner walls.
        // The closed cylinder stays as the fallback if the hollow build fails.
        // the hollow lathe is right for a vessel photographed from the side: a real
        // opening and inner walls. On a photo taken from above it revolves the
        // round outline into a squat pot, so that case keeps the straight cylinder.
        // decide here whether the photo looks down into the object, because the
        // builder below needs the answer before the uv block runs
        const planLikely = (() => {
          try {
            const sq = Math.abs(Math.log(Math.max(1e-3, bh / bw)));
            if (sq >= 0.35) return false;
            let ax0 = d.width; let ax1 = -1; let ay0 = d.height; let ay1 = -1;
            for (let yy = 0; yy < d.height; yy += 1) {
              for (let xx = 0; xx < d.width; xx += 1) {
                if (!mask[yy * d.width + xx]) continue;
                if (xx < ax0) ax0 = xx; if (xx > ax1) ax1 = xx;
                if (yy < ay0) ay0 = yy; if (yy > ay1) ay1 = yy;
              }
            }
            if (ax1 <= ax0 || ay1 <= ay0) return false;
            const pcv2 = document.createElement("canvas");
            pcv2.width = d.width; pcv2.height = d.height;
            pcv2.getContext("2d").drawImage(img.canvas, 0, 0, d.width, d.height);
            const px2 = pcv2.getContext("2d").getImageData(0, 0, d.width, d.height).data;
            const ccx = (ax0 + ax1) / 2; const ccy = (ay0 + ay1) / 2;
            const rad2 = Math.min(ax1 - ax0 + 1, ay1 - ay0 + 1) / 2;
            let cS2 = 0; let cN2 = 0; let rS2 = 0; let rN2 = 0;
            for (let yy = ay0; yy <= ay1; yy += 2) {
              for (let xx = ax0; xx <= ax1; xx += 2) {
                if (!mask[yy * d.width + xx]) continue;
                const dd = Math.hypot(xx - ccx, yy - ccy) / rad2;
                const o = (yy * d.width + xx) * 4;
                const lum = 0.2126 * px2[o] + 0.7152 * px2[o + 1] + 0.0722 * px2[o + 2];
                if (dd < 0.35) { cS2 += lum; cN2 += 1; } else if (dd > 0.6 && dd < 0.95) { rS2 += lum; rN2 += 1; }
              }
            }
            return cN2 && rN2 ? ((rS2 / rN2) - (cS2 / cN2)) > 12 : false;
          } catch (e) { return false; }
        })();
        let hollow = null;
        if (!planLikely) {
          try { hollow = eng.hollowLathe(useMask.m, useMask.w, useMask.h, { segments: 96, flatEnds: true }); } catch (e) { hollow = null; }
        }
        const g = (hollow && hollow.mesh && hollow.mesh.indices.length > 300)
          ? hollow.mesh
          : (window.__cupPlan && m3.cylinderBody
            ? m3.cylinderBody({ segments: 96, radius: 0.5, height: 0.75, wallUV: [0.5, 0.06] })
            : m3.latheBody(useMask, { segments: 96, extent: 1 }));
        const hollowUsed = !!(hollow && hollow.mesh && g === hollow.mesh);
        window.__m360 = window.__m360 || {};
        window.__m360.hollow = hollowUsed;
        if (g && g.indices && g.indices.length > 300) {
          const P3 = g.positions; const U3 = g.uvs;
          if (hollowUsed) {
            // hollowLathe's own uvs wrap the photo round the outside and darken
            // the inside; nothing to rewrite
          } else if (window.__cupPlan) {
            // two honest readings of one photo. Shot from above, the picture is the
            // opening: it belongs on the lid and the wall is one colour. Shot from
            // the side, the picture belongs wrapped round the wall. The lid shares
            // vertices with the wall's top rim, so pick by vertex order (wall first,
            // then top centre + lid ring, then bottom centre + base ring) rather
            // than by height, or the rim drags the photo down the wall.
            const segN = 96;
            const wallVerts = segN * 2;
            const aspect = bw / Math.max(1, bh);
            // keep the photo's own proportions: it covers as much of the wall as
            // its aspect allows, and the rest of the wall is the photo's edge pixel
            // the default has to show the picture: a full wrap across the front
            // reads as a printed cup, a narrow band reads as a blank one
            const span = 1;
            const wallPt = [0.5, 0.06];
            const square = Math.abs(Math.log(Math.max(1e-3, bh / bw)));
            const ambiguous = square < 0.18;
            // is the photo looking down into the object? A plan view has a round
            // outline and a darker middle (the opening). That is an analysis, not
            // a guess from the aspect alone, so the right face is chosen for the
            // user instead of leaving them a button to press.
            let planView = false;
            let planWhy = "outline is not round";
            try {
              if (square < 0.35) {
                const pcv = document.createElement("canvas");
                pcv.width = d.width; pcv.height = d.height;
                pcv.getContext("2d").drawImage(img.canvas, 0, 0, d.width, d.height);
                const px = pcv.getContext("2d").getImageData(0, 0, d.width, d.height).data;
                // the crop block below re-declares x0..y1 in this same scope, so
                // the box is measured again here under its own names
                let ax0 = d.width; let ax1 = -1; let ay0 = d.height; let ay1 = -1;
                for (let yy = 0; yy < d.height; yy += 1) {
                  for (let xx = 0; xx < d.width; xx += 1) {
                    if (!mask[yy * d.width + xx]) continue;
                    if (xx < ax0) ax0 = xx; if (xx > ax1) ax1 = xx;
                    if (yy < ay0) ay0 = yy; if (yy > ay1) ay1 = yy;
                  }
                }
                const cx2 = (ax0 + ax1) / 2; const cy2 = (ay0 + ay1) / 2;
                const rad = Math.min(ax1 - ax0 + 1, ay1 - ay0 + 1) / 2;
                let cS = 0; let cN = 0; let rS = 0; let rN = 0;
                for (let yy = ay0; yy <= ay1; yy += 2) {
                  for (let xx = ax0; xx <= ax1; xx += 2) {
                    if (!mask[yy * d.width + xx]) continue;
                    const dd = Math.hypot(xx - cx2, yy - cy2) / rad;
                    const o = (yy * d.width + xx) * 4;
                    const lum = 0.2126 * px[o] + 0.7152 * px[o + 1] + 0.0722 * px[o + 2];
                    if (dd < 0.35) { cS += lum; cN += 1; } else if (dd > 0.6 && dd < 0.95) { rS += lum; rN += 1; }
                  }
                }
                const dark = cN && rN ? (rS / rN) - (cS / cN) : 0;
                planView = dark > 12;
                planWhy = "middle is " + dark.toFixed(0) + " darker than the rim";
              }
            } catch (e) { planView = false; planWhy = "analysis failed: " + String((e && e.message) || e); }
            const applyCupUV = (mode) => {
              for (let v = 0; v * 2 < U3.length; v += 1) {
                const i2 = v * 2; const j2 = v * 3;
                const wall = v < wallVerts;
                if (mode === "lid") {
                  if (wall) { U3[i2] = wallPt[0]; U3[i2 + 1] = wallPt[1]; } else {
                    U3[i2] = 0.5 + P3[j2];
                    U3[i2 + 1] = 0.5 + P3[j2 + 2];
                  }
                } else if (wall) {
                  const th = Math.atan2(P3[j2 + 2], P3[j2]);
                  U3[i2] = 0.5 - 0.5 * Math.sin(th) * span;
                  U3[i2 + 1] = P3[j2 + 1] / 0.75;
                } else { U3[i2] = wallPt[0]; U3[i2 + 1] = wallPt[1]; }
              }
            };
            applyCupUV(planView ? "lid" : "wall");
            window.__cupUV = () => {
              let u0 = 9; let u1 = -9; let v0 = 9; let v1 = -9;
              for (let v = 0; v * 2 < U3.length; v += 1) {
                if (v >= wallVerts) continue;
                u0 = Math.min(u0, U3[v * 2]); u1 = Math.max(u1, U3[v * 2]);
                v0 = Math.min(v0, U3[v * 2 + 1]); v1 = Math.max(v1, U3[v * 2 + 1]);
              }
              return [window.__cupShape ? window.__cupShape.mode : '?', +u0.toFixed(3), +u1.toFixed(3), +v0.toFixed(3), +v1.toFixed(3)];
            };
            window.__cupShape = { mode: planView ? "lid" : "wall", ambiguous, planView, planWhy, span, apply: applyCupUV, uv: U3, wallPt };
          } else {
            // wrap the photo once across the front and mirror it on the back, the
            // way the body does. A plain 0..1 wrap smears the print into ghosts.
            for (let i2 = 0, j2 = 0; i2 < U3.length; i2 += 2, j2 += 3) {
              const th = Math.atan2(P3[j2 + 2], P3[j2]);
              U3[i2] = 0.5 - 0.5 * Math.cos(th);
            }
          }
          let x0 = d.width; let x1 = -1; let y0 = d.height; let y1 = -1;
          for (let y = 0; y < d.height; y += 1) {
            for (let x = 0; x < d.width; x += 1) {
              if (!mask[y * d.width + x]) continue;
              if (x < x0) x0 = x; if (x > x1) x1 = x;
              if (y < y0) y0 = y; if (y > y1) y1 = y;
            }
          }
          if (x1 > x0 && y1 > y0) {
            const cc = document.createElement("canvas");
            cc.width = x1 - x0 + 1; cc.height = y1 - y0 + 1;
            const cg = cc.getContext("2d");
            const mc2 = document.createElement("canvas");
            mc2.width = d.width; mc2.height = d.height;
            mc2.getContext("2d").drawImage(img.canvas, 0, 0, d.width, d.height);
            cg.drawImage(mc2, x0, y0, cc.width, cc.height, 0, 0, cc.width, cc.height);
            // the flat wall takes the object's own average colour: a single
            // pixel can be the white background, which read as an empty cup
            try {
              const px = cg.getImageData(0, 0, cc.width, cc.height).data;
              let sr = 0; let sg = 0; let sb = 0; let sn = 0;
              for (let yy = 0; yy < cc.height; yy += 2) {
                for (let xx = 0; xx < cc.width; xx += 2) {
                  const mx = xx + x0; const my = yy + y0;
                  if (mx >= d.width || my >= d.height || !mask[my * d.width + mx]) continue;
                  const o = (yy * cc.width + xx) * 4;
                  sr += px[o]; sg += px[o + 1]; sb += px[o + 2]; sn += 1;
                }
              }
              if (sn > 0 && window.__cupShape) {
                cg.fillStyle = `rgb(${Math.round(sr / sn)},${Math.round(sg / sn)},${Math.round(sb / sn)})`;
                cg.fillRect(0, 0, 4, 4);
                window.__cupShape.wallPt[0] = 2 / cc.width;
                window.__cupShape.wallPt[1] = 1 - (2 / cc.height);
                window.__cupShape.apply(window.__cupShape.mode);
              }
            } catch (e) { /* keep the single pixel */ }
            mesh = g;
            texCanvas = cc;
            window.__m360 = window.__m360 || {};
            window.__m360.method = "lathe1";
            window.__m360.tris = g.indices.length / 3;
          }
        }
      } catch (e) {
        // record why the turned cup fell back, so the next check can read it
        window.__m360 = window.__m360 || {};
        window.__m360.cupErr = String((e && e.message) || e);
      }
    }
    if (!mesh) {
      // one photo of a thing: the same shell, but the back is the front mirrored
      // through the middle, so the object is symmetric instead of a sheet. A photo
      // says nothing about depth, so the thickness is a mid estimate from the
      // silhouette's own width, and the page says so.
      const dp = depthFor(mask, d.width, d.height);
      const fixed = TYPE_DEPTH[picked];
      const ratio = fixed === null || fixed === undefined ? dp.ratio : fixed;
      window.__depthKind = fixed === null || fixed === undefined ? dp.kind : picked;
      // an inflated silhouette: a dome in the middle, thin where the object is thin,
      // a smoothed rim, and sides textured from just inside the outline
      // flat-faced kinds get a real extrusion; round and organic ones keep the
      // inflated body. One shape rule for everything is what made a box a cushion.
      const flatKind = picked === "box" || picked === "phone" || picked === "book"
        || (picked === "auto" && (window.__depthKind === "flat" || window.__depthKind === "box"));
      // a flat kind is a box: the soft top corners of the silhouette are shadow,
      // not shape. A row that is almost as wide as the widest row is squared out to
      // it, so the top face closes on one straight edge instead of two steps.
      if (flatKind) {
        try {
          const W2 = d.width; const H2 = d.height;
          let lo = W2; let hi = -1; let maxSpan = 0;
          for (let y = 0; y < H2; y += 1) {
            let a = -1; let b = -1;
            for (let x = 0; x < W2; x += 1) { if (mask[y * W2 + x]) { if (a < 0) a = x; b = x; } }
            if (b < 0) continue;
            if (a < lo) lo = a;
            if (b > hi) hi = b;
            const sp = b - a + 1;
            if (sp > maxSpan) maxSpan = sp;
          }
          if (maxSpan > 8) {
            for (let y = 0; y < H2; y += 1) {
              let a = -1; let b = -1;
              for (let x = 0; x < W2; x += 1) { if (mask[y * W2 + x]) { if (a < 0) a = x; b = x; } }
              if (b < 0) continue;
              const sp = b - a + 1;
              if (sp >= maxSpan * 0.85 && sp < maxSpan) {
                for (let x = lo; x <= hi; x += 1) mask[y * W2 + x] = 255;
              }
            }
          }
        } catch (e) { /* the silhouette stands as cut */ }
      }
      mesh = await buildInWorker({
        depth: shape, dw: d.width, dh: d.height, mask,
        segments: cfg.segments, solid: true,
        thickness: ratio, detail: flatKind ? 0 : 0.12, flat: flatKind,
      });
      window.__m360 = window.__m360 || {};
      window.__m360.method = flatKind ? "extrude" : "solid";
      window.__m360.depthKind = window.__depthKind;
      window.__m360.tris = mesh.indices.length / 3;
    }
    // whatever path built the body, a stray shard or a doubled face is what makes
    // it read as broken. Keep the shell's own biggest pieces and drop the rest.
    if (mesh && mesh.indices && mesh.indices.length) {
      try {
        const BQ = (import.meta.url.match(/[?&]v=([^&]+)/) || [])[1] || "0";
        const mr = await import("./m360.js?v=" + BQ);
        if (mr.repairMesh) {
          const rp = mr.repairMesh(mesh, { minFrac: 0.05 });
          if (rp && rp.indices && rp.indices.length > 300) {
            mesh = rp;
            window.__m360.removedTris = rp.removedTris || 0;
            window.__m360.tris = rp.indices.length / 3;
          }
        }
      } catch (e) { /* the model stands as built */ }
    }
    setStage(2, "done"); progress(72);

    setStage(3, "run");
    // only the plain photo needs it: the cup and the person build their own canvas
    if (texCanvas === img.canvas) {
      try { texCanvas = fillOutside(img.canvas, mask, d.width, d.height); } catch (e) { /* keep the photo */ }
    }
    const tex = await textureBlob(texCanvas, cfg.tex);
    const texBytes = new Uint8Array(await tex.arrayBuffer());
    setStage(3, "done"); progress(84);

    setStage(4, "run");
    const glb = writeGlb(mesh, texBytes);
    setStage(4, "done"); progress(94);

    setStage(5, "run");
    const url = URL.createObjectURL(glb);
    const stats = {
      tris: mesh.indices.length / 3,
      bytes: glb.size,
      ms: performance.now() - started,
      mode: quality,
    };
    await showModel(url, glb, stats);
    await setModel(mesh, texCanvas, stats, glb);
    // one photo cannot say which way the cup was shot: let it be flipped without
    // asking anyone, but only when the silhouette really is ambiguous
    const cs = window.__cupShape;
    const sb = document.getElementById("cupShapeBtn");
    if (cs && cs.planView) {
      const vv = window.__viewer;
      if (vv && vv.applyCam) { vv.pitch = 0.6; vv.applyCam(); }
    }
    if (sb) {
      if (cs && cs.ambiguous) {
        sb.hidden = false;
        sb.textContent = lang === "en" ? "Change shape" : "غيّر الشكل";
        sb.onclick = () => {
          cs.mode = cs.mode === "wall" ? "lid" : "wall";
          cs.apply(cs.mode);
          // push the new uvs straight into the geometry the viewer is drawing: the
          // buffer it wraps is not the same array the builder handed over, so the
          // values have to be copied in and flagged
          const v = window.__viewer;
          if (v && v.applyCam) { v.pitch = cs.mode === "lid" ? 0.6 : 0.12; v.applyCam(); }
          if (v && v.obj && v.obj.geometry && v.obj.geometry.attributes.uv) {
            const attr = v.obj.geometry.attributes.uv;
            attr.array.set(cs.uv);
            attr.needsUpdate = true;
          } else {
            setModel(mesh, texCanvas, stats, glb).catch((e) => { window.__cupErr2 = String((e && e.message) || e); });
          }
        };
      } else sb.hidden = true;
    }
    setStage(5, "done"); progress(100);
    await saveHistory(glb, thumb(img.canvas), file.name || "model", mesh, img.canvas.toDataURL("image/png"), stats);
  } catch (e) {
    const t = I18N[lang];
    const raw = String((e && e.message) || e || "");
    const host = (raw.match(/https?:\/\/([^/\s"')]+)/) || [])[1] || "";
    const status = (raw.match(/\b([45]\d\d)\b/) || [])[1] || "";
    // never hide the real reason: the status and the host are what tells us whether
    // the depth model could not be fetched or the page itself failed
    let msg = /read/i.test(raw) ? t.errRead : (/heic/i.test(raw) ? t.errHeic : (/img|image/.test(raw) ? t.errImage : t.errGeneric));
    const re0 = (window.__readErrs || [])[0];
    if (re0) msg += "\n" + [re0.name || "?", re0.type || "?", (re0.size || 0) + "B", re0.why || ""].join(" · ");
    if (status || host) msg += " — " + [status ? ("HTTP " + status) : "", host].filter(Boolean).join(" · ");
    if (status || host || /fetch|network|model|onnx|depth|load/i.test(raw)) msg += "\n" + t.netHint;
    $("err").textContent = msg;
    const retry = document.createElement("button");
    retry.type = "button";
    retry.textContent = t.retry;
    retry.style.cssText = "margin:8px 0 0;padding:8px 14px;border-radius:10px;border:1px solid #7c8cff;background:#3b46c9;color:#fff;font:600 13px system-ui,sans-serif;cursor:pointer";
    retry.onclick = () => {
      $("err").hidden = true;
      $("err").textContent = "";
      if (window.__lastFiles && window.__lastFiles.length) run(window.__lastFiles[0]);
    };
    $("err").appendChild(retry);
    $("err").hidden = false;
    resetStages();
    progress(0);
  } finally {
    $("skel").hidden = true;
    running = false;
  }
}


/* ---------- multi-photo 360: silhouettes -> calibrated visual hull + torus handle ---------- */
async function run360(files) {
  const cfg = MODES[quality];
  const BUILD = (import.meta.url.match(/[?&]v=([^&]+)/) || [])[1] || "0";
  window.__m360 = { build: BUILD, started: true };
  const started = performance.now();
  $("err").hidden = true;
  $("skel").hidden = false;
  $("dl").setAttribute("aria-disabled", "true");
  if ($("stlBtn")) $("stlBtn").setAttribute("aria-disabled", "true");
  resetStages();
  progress(3);

  setStage(0, "run");
  const prepped = [];
  let unreadable = 0;
  for (const f of files.slice(0, MAX_PHOTOS)) {
    // one photo the browser cannot decode must not sink the whole set
    try {
      const file = await maybeConvertHeic(f);
      prepped.push(await prepare(file));
    } catch (e) {
      unreadable += 1;
    }
  }
  if (!prepped.length) throw new Error("read");
  if (window.__m360) window.__m360.unreadable = unreadable;
  try {
    const items = prepped.map((p2) => ({ used: true, url: thumb(p2.canvas) }));
    for (let i = 0; i < unreadable; i += 1) items.push({ used: false, reason: lang === "ar" ? "فشلت في الفك" : "could not read" });
    for (let i = MAX_PHOTOS; i < files.length; i += 1) items.push({ used: false, reason: lang === "ar" ? "زيادة عن ٨" : "over 8" });
    renderUsedStrip(items);
    if (window.__m360) window.__m360.usedOf = prepped.length + "/" + files.length;
  } catch (e) { /* the strip is a proof, never a blocker */ }
  setStage(0, "done"); progress(18);

  setStage(1, "run");
  const src = [];
  for (const p of prepped) {
    const raw = await cutMask(p.canvas, p.w, p.h);
    const alpha = raw && raw.mask ? raw.mask : raw;
    const b = new Uint8Array(p.w * p.h);
    for (let i = 0; i < b.length; i += 1) b[i] = alpha[i] ? 1 : 0;
    src.push({ m: b, w: p.w, h: p.h, canvas: p.canvas });
  }
  setStage(1, "done"); progress(45);
  let depths = null;
  if (USE_DEPTH) {
    depths = [];
    for (let i = 0; i < prepped.length; i += 1) {
      depths.push(await depthOf(prepped[i].dataUrl));
      progress(45 + ((i + 1) / prepped.length) * 18);
    }
    window.__m360.depthMaps = depths.length;
  }

  setStage(2, "run");
  // the page is loaded as app.js?v=<build>; carry that build into the dynamic
  // imports, or the browser HTTP cache hands back the previous m360.js
  const m360 = await import("./m360.js?v=" + BUILD);
  const fc = await import("./fuse-core.js?v=" + BUILD);
  const S = 160;
  // which photo is the one taken from above is a guess; try every candidate as
  // the plan constraint and keep the one the side views agree with best
  let best = { score: -1 };
  const cands = [];
  for (let cand = 0; cand < src.length; cand += 1) {
    const others = src.filter((_, i) => i !== cand);
    if (others.length < 2) continue;
    const nrm = m360.normalizeShared(others.map((o) => ({ m: o.m, w: o.w, h: o.h })), S);
    const tp = m360.normalizeMask(src[cand], S, "width");
    const c = m360.calibrateAngles(nrm, tp, { R: 40, coarse: 12, refine: 6 });
    cands.push({ score: c.score, tp });
    if (c.score > best.score) best = { score: c.score, cand, nrm, tp, cal: c };
  }
  if (!best.nrm) throw new Error("need at least two side photos");
  const norm = best.nrm;
  const top = best.tp;
  const cal = best.cal;
  const topIdx = best.cand;
  // is the plan a circle? a solid of revolution has a round footprint; a box does
  // not, and its silhouettes still agree across views, so agreement alone cannot
  // tell them apart. Coefficient of variation of the boundary radius around the
  // centre: a circle is small, a rectangle is large.
  const planCvOf = (tpm) => {
    if (!tpm) return 1;
    const mm = tpm.m;
    let sx2 = 0; let sy2 = 0; let n = 0;
    for (let y = 0; y < S; y += 1) {
      for (let x = 0; x < S; x += 1) if (mm[y * S + x]) { sx2 += x; sy2 += y; n += 1; }
    }
    if (n < 50) return 1;
    const cx2 = sx2 / n; const cy2 = sy2 / n;
    const radii = [];
    const dirs = 72;
    for (let k = 0; k < dirs; k += 1) {
      const a = (k / dirs) * Math.PI * 2;
      const dx = Math.cos(a); const dy = Math.sin(a);
      let last = 0;
      for (let r = 1; r < S; r += 1) {
        const x = Math.round(cx2 + dx * r); const y = Math.round(cy2 + dy * r);
        if (x < 0 || y < 0 || x >= S || y >= S) break;
        if (mm[y * S + x]) last = r; else if (last) break;
      }
      if (last) radii.push(last);
    }
    if (radii.length < 12) return 1;
    const mean = radii.reduce((a2, r) => a2 + r, 0) / radii.length;
    const varr = radii.reduce((a2, r) => a2 + (r - mean) * (r - mean), 0) / radii.length;
    return mean > 0 ? Math.sqrt(varr) / mean : 1;
  };
  // the plan view is a guess, and two near-tied guesses can disagree about whether
  // the footprint is round. Take the least round of them, so the answer does not
  // depend on which photo happened to win the tie.
  // break a tie between equally good plan views by the widest mask, so the answer
  // does not depend on the order the photos were picked in. Taking the worst of the
  // near-ties instead turned real mugs into hulls.
  let planCv = planCvOf(best.tp);
  if (USE_PICK) {
    const rawA = (mm) => { let c = 0; for (let i = 0; i < mm.m.length; i += 1) c += mm.m[i] ? 1 : 0; return c; };
    let tie = best.tp;
    let tieArea = rawA(tie);
    for (const cd of cands) {
      if (Math.abs(cd.score - best.score) > 0.002) continue;
      const a2 = rawA(cd.tp);
      if (a2 > tieArea) { tie = cd.tp; tieArea = a2; }
    }
    planCv = planCvOf(tie);
  }
  if (window.__m360) window.__m360.planCv = +planCv.toFixed(3);
  // a standing figure is tall and narrow; it must never be revolved
  const personGuess = src.some((p2) => looksLikePerson(p2));
  if (window.__m360) window.__m360.personGuess = personGuess;
  const confident = !personGuess && best.score >= 0.7 && planCv <= 0.18;
  const flatDepth = new Uint8Array(S * S).fill(128);
  const sideIdx = src.map((_, i) => i).filter((i) => i !== topIdx);
  const sideDepth = depths
    ? m360.normalizeDepthShared(sideIdx.map((i) => src[i]), sideIdx.map((i) => depths[i]), S)
    : null;
  const views = norm.map((mm, i) => ({ mask: mm.m, w: S, h: S, depth: sideDepth ? sideDepth[i] : flatDepth, angle: cal.angles[i] }));
  // visible proof of what actually went into the hull: one entry per photo
  const areaOf = (mm) => { let c = 0; for (let i = 0; i < mm.m.length; i += 1) c += mm.m[i] ? 1 : 0; return c; };
  // which photos to carve with is a choice, not the first four in the picker.
  // Silhouettes that disagree carve each other into a sliver, so start from the
  // widest photo and only keep a new one while the hull still fills its box.
  const FILL_FLOOR = 0.20;
  const carveFill = (vv) => {
    const carved = m360.carveHull(vv.map((v) => ({ m: v.mask, w: S, h: S, angle: v.angle, sin: Math.sin(v.angle), cos: Math.cos(v.angle) })), 40, 1, top);
    let c = 0;
    for (let i = 0; i < carved.solid.length; i += 1) c += carved.solid[i];
    return c / (40 * 40 * 40);
  };
  let usedViews = views;
  const pickInfo = {};
  if (USE_PICK) {
    const rawArea = (m) => { let c = 0; for (let i = 0; i < m.length; i += 1) c += m[i] ? 1 : 0; return c; };
    if (views.length > 3) {
      // the widest five are the only candidates: a narrow silhouette carries the
      // least information, and every extra view costs a carve
      const pool = views.map((v, i) => ({ i, a: rawArea(v.mask) })).sort((p2, q2) => q2.a - p2.a).slice(0, 5).map((o) => o.i);
      const combos = [];
      const rec = (start, acc) => {
        if (acc.length === 3 || acc.length === 4) { combos.push(acc.slice()); return; }
        for (let k = start; k < pool.length; k += 1) { acc.push(pool[k]); rec(k + 1, acc); acc.pop(); }
      };
      rec(0, []);
      // two photos taken from nearly the same spot intersect into a sheet. Score a
      // set by how solid its hull is times how far apart its views are.
      const spreadOf = (set) => {
        let mn = Math.PI;
        for (let i = 0; i < set.length; i += 1) {
          for (let j = i + 1; j < set.length; j += 1) {
            let d = Math.abs(views[set[i]].angle - views[set[j]].angle) % (Math.PI * 2);
            if (d > Math.PI) d = Math.PI * 2 - d;
            if (d < mn) mn = d;
          }
        }
        return mn;
      };
      let bestSet = null; let bestFill = -1; let bestScore = -1;
      for (const cmb of combos) {
        const f = carveFill(cmb.map((k) => views[k]));
        const sc = f * (0.35 + spreadOf(cmb) / Math.PI);
        if (sc > bestScore) { bestScore = sc; bestFill = f; bestSet = cmb; }
      }
      pickInfo.bestFill = +bestFill.toFixed(3);
      if (bestSet && bestFill >= FILL_FLOOR) {
        pickInfo.chosen = bestSet.slice().sort((a, b) => a - b);
        pickInfo.weak = false;
      } else {
        // no three photos agree: the best pair is the least wrong shape there is,
        // and it is a prism, so it gets the stronger warning
        let pair = null; let pf = -1; let ps = -1;
        for (let i = 0; i < pool.length; i += 1) {
          for (let j = i + 1; j < pool.length; j += 1) {
            const f = carveFill([views[pool[i]], views[pool[j]]]);
            const sc = f * (0.35 + spreadOf([pool[i], pool[j]]) / Math.PI);
            if (sc > ps) { ps = sc; pf = f; pair = [pool[i], pool[j]]; }
          }
        }
        pickInfo.chosen = pair ? pair.sort((a, b) => a - b) : [0, 1];
        pickInfo.weak = true;
        pickInfo.pairFill = +pf.toFixed(3);
      }
    } else {
      pickInfo.chosen = views.map((_, i) => i);
      pickInfo.weak = views.length < 3;
    }
    usedViews = pickInfo.chosen.map((k) => views[k]);
    pickInfo.pickFill = +carveFill(usedViews).toFixed(3);
    pickInfo.allFill = +carveFill(views).toFixed(3);
  }
  window.__m360 = {
    build: BUILD,
    photos: prepped.length,
    dropped: Math.max(0, files.length - prepped.length),
    topIdx,
    topScore: best.score,
    sideViews: norm.length,
    areas: norm.map(areaOf),
    topArea: top ? areaOf(top) : 0,
    angles: cal.angles.map((a) => Math.round((a * 180) / Math.PI)),
    pick: USE_PICK,
    method: "lathe",
  };
  Object.assign(window.__m360, pickInfo, { planCv: +planCv.toFixed(3) });
  // The body is a solid of revolution: take the widest side silhouette, revolve
  // its profile, and attach the handle as its own piece. Intersecting every photo
  // on a voxel grid kept every jagged edge of every photo in the surface.
  // The profile source is the cleanest silhouette, not the biggest: a view the
  // handle was cut out of has a waist where the handle used to be, and revolving
  // that waist turns a mug into a thermos. Lowest row-radius spread wins.
  const rowSpread = (mask) => {
    const radii = [];
    for (let y = 0; y < S; y += 1) {
      let lo = S, hi = -1;
      for (let x = 0; x < S; x += 1) {
        if (!mask[y * S + x]) continue;
        if (x < lo) lo = x;
        if (x > hi) hi = x;
      }
      if (hi >= lo) radii.push((hi - lo + 1) / 2);
    }
    if (radii.length < 8) return 9;
    const mid = radii.slice(Math.floor(radii.length * 0.2), Math.ceil(radii.length * 0.8));
    const mx = Math.max(...mid);
    return mx > 0 ? (mx - Math.min(...mid)) / mx : 9;
  };
  let profIdx = 0, profSpread = 9;
  // the profile has to come from a side view. A shot from above is a disc, and
  // revolving a disc is the short fat cylinder that came out of a mug.
  const aspectOf = (mm) => {
    let y0 = -1; let y1 = -1; let x0 = S; let x1 = -1;
    for (let y = 0; y < S; y += 1) {
      for (let x = 0; x < S; x += 1) {
        if (!mm[y * S + x]) continue;
        if (y0 < 0) y0 = y;
        y1 = y;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
      }
    }
    if (y0 < 0 || x1 < x0) return 0;
    return (y1 - y0 + 1) / (x1 - x0 + 1);
  };
  let sideFound = false;
  norm.forEach((mm, i) => {
    if (aspectOf(mm.m) < 0.75) return;
    const split = m360.splitHandle({ m: mm.m, w: S, h: S }) || {};
    const sp = rowSpread(split.body || mm.m);
    if (!sideFound || sp < profSpread) { profSpread = sp; profIdx = i; sideFound = true; }
  });
  if (window.__m360) window.__m360.profAspect = +aspectOf(norm[profIdx].m).toFixed(2);
  const profSplit = m360.splitHandle({ m: norm[profIdx].m, w: S, h: S }) || {};
  if (window.__m360) { window.__m360.profileSpread = +profSpread.toFixed(3); window.__m360.profileIdx = profIdx; }
  const profMask = profSplit.body || norm[profIdx].m;
  const areaOfMask0 = (mm) => { let c = 0; for (let i = 0; i < mm.length; i += 1) c += mm[i] ? 1 : 0; return c; };
  const bodyArea0 = areaOfMask0(profMask);
  const handleArea0 = profSplit.handle ? areaOfMask0(profSplit.handle) : 0;
  // a handle-shaped blob is not enough on its own: the body wall has to be near
  // cylindrical too, or a chair with arms becomes a mug. Measure the middle band
  // of the profile (skip the rim and the foot) and require it to be close to a
  // straight wall; otherwise leave the shape as it is, rough is better than wrong
  const midSpread = (() => {
    const mm = profMask;
    let y0 = -1; let y1 = -1;
    for (let y = 0; y < S; y += 1) {
      let any = false;
      for (let x = 0; x < S; x += 1) if (mm[y * S + x]) { any = true; break; }
      if (any) { if (y0 < 0) y0 = y; y1 = y; }
    }
    if (y0 < 0 || y1 - y0 < 8) return 1;
    const a = Math.round(y0 + (y1 - y0) * 0.2);
    const b = Math.round(y0 + (y1 - y0) * 0.8);
    const rs = [];
    for (let y = a; y <= b; y += 1) {
      let lo = -1; let hi = -1;
      for (let x = 0; x < S; x += 1) if (mm[y * S + x]) { if (lo < 0) lo = x; hi = x; }
      if (hi > lo) rs.push((hi - lo) / 2);
    }
    if (rs.length < 4) return 1;
    const mean = rs.reduce((s2, r) => s2 + r, 0) / rs.length;
    return mean > 0 ? (Math.max(...rs) - Math.min(...rs)) / mean : 1;
  })();
  // a real mug handle sits on one side of the body. splitHandle also cuts the
  // wings off a wide silhouette (a chair with arms), and those come out on both
  // sides, so one-sidedness is what tells a handle from a pair of arms
  let hl = 0; let hr = 0;
  if (profSplit.handle) {
    const cxh = profSplit.cx === undefined ? S / 2 : profSplit.cx;
    for (let y = 0; y < S; y += 1) {
      for (let x = 0; x < S; x += 1) {
        if (!profSplit.handle[y * S + x]) continue;
        if (x < cxh) hl += 1; else hr += 1;
      }
    }
  }
  const sideDominance = hl && hr ? Math.max(hl, hr) / Math.min(hl, hr) : (hl || hr ? 99 : 0);
  const hasHandle0 = handleArea0 > bodyArea0 * 0.045 && sideDominance >= 3;
  let mesh;
  let boxUV = null;
  if (!confident || USE_DEPTH) {
    // the silhouette does not agree across views, so this is not a simple solid of
    // revolution. Revolving it anyway is what turned a chair into a vase: carve the
    // hull instead, which keeps the asymmetry, and if even that is too thin to be a
    // shape, say so instead of showing a wrong model
    const res = quality === "fast" ? 48 : quality === "ultra" ? 80 : 64;
    // a box is a box: carve the silhouettes and the steps show, fit the shape instead
    const bboxOf = (mm) => {
      let x0 = S; let x1 = -1; let y0 = -1; let y1 = -1; let n = 0;
      for (let y = 0; y < S; y += 1) {
        for (let x = 0; x < S; x += 1) {
          if (!mm.m[y * S + x]) continue;
          n += 1;
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y0 < 0) y0 = y;
          y1 = y;
        }
      }
      return x1 < x0 ? null : { x0, x1, y0, y1, n, w: x1 - x0 + 1, h: y1 - y0 + 1 };
    };
    const mapNorm = (i) => (pickInfo.chosen && pickInfo.chosen[i] !== undefined ? pickInfo.chosen[i] : i);
    const topBb = top ? bboxOf(top) : null;
    const topRectFill = topBb ? topBb.n / (topBb.w * topBb.h) : 0;
    // the plan photo is often a perspective shot, not a true top view. A box also
    // shows itself in a side silhouette: it nearly fills its own box, a mug does not.
    const maskArea = (m) => { let c = 0; for (let i = 0; i < m.length; i += 1) c += m[i] ? 1 : 0; return c; };
    const frPick = usedViews.map((v, i) => ({ i, a: maskArea(v.mask) })).sort((p2, q2) => q2.a - p2.a)[0].i;
    const frBb0 = bboxOf({ m: usedViews[frPick].mask });
    const frFill = frBb0 ? frBb0.n / (frBb0.w * frBb0.h) : 0;
    const boxLike = planCv >= 0.25 && (topRectFill >= 0.85 || frFill >= 0.88);
    if (window.__m360) { window.__m360.topRectFill = +topRectFill.toFixed(2); window.__m360.sideFill = +frFill.toFixed(2); window.__m360.boxLike = boxLike; }
    let fused = null;
    if (boxLike) {
      // front = the widest side view; side = the one closest to a right angle from it
      const fr = frPick;
      let si = -1; let sBest = 1e9;
      for (let i = 0; i < usedViews.length; i += 1) {
        if (i === fr) continue;
        let d = Math.abs(usedViews[i].angle - usedViews[fr].angle) % (Math.PI * 2);
        if (d > Math.PI) d = Math.PI * 2 - d;
        const off = Math.abs(d - Math.PI / 2);
        if (off < sBest) { sBest = off; si = i; }
      }
      // the left and right faces want the views nearest +90 and -90 from the front
      const pickSide = (want) => {
        let bestI = si; let bestD = 1e9;
        for (let i = 0; i < usedViews.length; i += 1) {
          if (i === fr) continue;
          let d = (usedViews[i].angle - usedViews[fr].angle) % (Math.PI * 2);
          if (d > Math.PI) d -= Math.PI * 2;
          if (d < -Math.PI) d += Math.PI * 2;
          const off = Math.abs(d - want);
          if (off < bestD) { bestD = off; bestI = i; }
        }
        return bestI;
      };
      const siR = pickSide(Math.PI / 2);
      const siL = pickSide(-Math.PI / 2);
      const frBb = bboxOf({ m: usedViews[fr].mask });
      const siBb = si >= 0 ? bboxOf({ m: usedViews[si].mask }) : null;
      if (frBb) {
        const W = frBb.w / S;
        const H = frBb.h / S;
        let D = siBb ? siBb.w / S : W * 0.55;
        if (D < W * 0.3) D = W * 0.3;
        const cellRect = (k, bb) => ({
          u0: (k + bb.x0 / S) / 2, u1: (k + (bb.x1 + 1) / S) / 2,
          v0: 1 - (bb.y1 + 1) / S, v1: 1 - bb.y0 / S,
        });
        const bbR = siR >= 0 ? bboxOf({ m: usedViews[siR].mask }) : siBb;
        const bbL = siL >= 0 ? bboxOf({ m: usedViews[siL].mask }) : bbR;
        const topUsable = !!(top && topRectFill >= 0.82 && topIdx >= 0 && src[topIdx]);
        boxUV = {
          front: fr, side: si, sideR: siR, sideL: siL, topUsable,
          rectF: cellRect(0, frBb), rectS: cellRect(1, siBb || frBb),
          bbF: frBb, bbS: siBb || frBb, bbR: bbR || frBb, bbL: bbL || bbR || frBb, W, H, D,
        };
        const bm = boxGeometry(W, H, D, boxUV.rectF, boxUV.rectS);
        window.__m360.boxDims = [+W.toFixed(2), +H.toFixed(2), +D.toFixed(2)];
        window.__m360.boxFront = fr;
        window.__m360.boxSide = si;
        mesh = bm;
        window.__m360.method = "box";
        window.__m360.hasHandle = false;
        window.__m360.hullTris = bm.indices.length / 3;
      }
    }
    if (!mesh && frBb0) {
      // a person is not a solid of revolution and never a carved silhouette: build
      // a body and fit it to the measurements instead
      const personLike = usedViews.some((v, i) => looksLikePerson(src[sideIdx[mapNorm(i)]]));
      if (personLike) {
        const frontPhoto = src[sideIdx[mapNorm(frPick)]] || src[sideIdx[frPick]];
        const meas = frontPhoto ? personMeasure(frontPhoto, S) : null;
        if (meas && frontPhoto) {
          const cols5 = personColours(frontPhoto);
          const rowsIdx = { skin: 0, hair: 1, shirt: 2, trousers: 3, shoes: 4 };
          const pm = personGeometry(meas, rowsIdx);
          pm.person = true;
          pm.palette = personPalette(cols5);
          mesh = pm;
          window.__m360.method = "person";
          window.__m360.hasHandle = false;
          window.__m360.hullTris = pm.indices.length / 3;
          window.__m360.personDims = [meas.shoulderW, meas.hipW, meas.waistW, meas.headW].map((v) => +v.toFixed(2));
          window.__m360.personCols = cols5;
          window.__m360.personTwo = false;
        }
      }
    }
    if (!mesh) {
    const fused0 = fc.fuseViews(usedViews, { resolution: res, extent: 1, atlasCols: 2 });
    fused = fused0;
    const tris = fused.indices.length / 3;
    window.__m360.method = USE_DEPTH ? "hull-depth" : "hull";
    window.__m360.hasHandle = false;
    window.__m360.hullTris = tris;
    // disagreeing silhouettes intersect into a thin sliver: that is a shape failure,
    // not a shape, so it gets the message instead of the model
    let bx0 = 1e9; let by0 = 1e9; let bz0 = 1e9; let bx1 = -1e9; let by1 = -1e9; let bz1 = -1e9;
    const P = fused.positions;
    for (let i = 0; i < P.length; i += 3) {
      if (P[i] < bx0) bx0 = P[i]; if (P[i] > bx1) bx1 = P[i];
      if (P[i + 1] < by0) by0 = P[i + 1]; if (P[i + 1] > by1) by1 = P[i + 1];
      if (P[i + 2] < bz0) bz0 = P[i + 2]; if (P[i + 2] > bz1) bz1 = P[i + 2];
    }
    const dims = [bx1 - bx0, by1 - by0, bz1 - bz0];
    const slim = Math.min(...dims) / Math.max(1e-6, Math.max(...dims));
    window.__m360.hullSlim = +slim.toFixed(3);
    // how much of the space the hull actually fills: silhouettes that disagree carve
    // each other down to a thin sheet, and a sheet is a failed shape, not a shape
    const VR = 40;
    const carved = m360.carveHull(usedViews.map((v) => ({ m: v.mask, w: S, h: S, angle: v.angle, sin: Math.sin(v.angle), cos: Math.cos(v.angle) })), VR, 1, top);
    let fill = 0;
    for (let i = 0; i < carved.solid.length; i += 1) fill += carved.solid[i];
    const bboxVol = Math.max(1e-6, dims[0] * dims[1] * dims[2]);
    const solidVol = (fill / (VR * VR * VR));
    const fillRatio = solidVol / bboxVol;
    window.__m360.hullFill = +fillRatio.toFixed(3);
    if (tris < 600 || (!USE_PICK && (slim < 0.18 || fillRatio < 0.20))) {
      window.__m360.refused = true;
      $("skel").hidden = true;
      $("err").hidden = false;
      $("err").textContent = I18N[lang].notSimple;
      progress(0);
      resetStages();
      clearModel();
      return;
    }
    if (USE_PICK) {
      // the carve is a block of voxel steps: at an angle it reads as stripes. Taubin
      // smoothing keeps the volume and takes the steps out; the normals have to be
      // re-derived because the vertices moved.
      const spikes = m360.despike({ positions: fused.positions, normals: fused.normals, uvs: fused.uvs, indices: fused.indices }, { rounds: 2 });
      const sm = m360.smoothMesh(spikes, { rounds: 30, lambda: 0.6 });
      const P2 = sm.positions; const N2 = new Float32Array(P2.length); const I2 = sm.indices;
      for (let t = 0; t < I2.length; t += 3) {
        const ia = I2[t] * 3; const ib = I2[t + 1] * 3; const ic = I2[t + 2] * 3;
        const e1x = P2[ib] - P2[ia]; const e1y = P2[ib + 1] - P2[ia + 1]; const e1z = P2[ib + 2] - P2[ia + 2];
        const e2x = P2[ic] - P2[ia]; const e2y = P2[ic + 1] - P2[ia + 1]; const e2z = P2[ic + 2] - P2[ia + 2];
        const nx = e1y * e2z - e1z * e2y; const ny = e1z * e2x - e1x * e2z; const nz = e1x * e2y - e1y * e2x;
        for (const ii of [ia, ib, ic]) { N2[ii] += nx; N2[ii + 1] += ny; N2[ii + 2] += nz; }
      }
      for (let i = 0; i < N2.length; i += 3) {
        const l = Math.hypot(N2[i], N2[i + 1], N2[i + 2]) || 1;
        N2[i] /= l; N2[i + 1] /= l; N2[i + 2] /= l;
      }
      // the carve emits faces with mixed winding, so half the normals pointed into
      // the solid and shaded black. Point every normal away from the centre.
      let cx2 = 0; let cy2 = 0; let cz2 = 0;
      const vn = P2.length / 3;
      for (let i = 0; i < P2.length; i += 3) { cx2 += P2[i]; cy2 += P2[i + 1]; cz2 += P2[i + 2]; }
      cx2 /= vn; cy2 /= vn; cz2 /= vn;
      for (let i = 0; i < N2.length; i += 3) {
        const dx = P2[i] - cx2; const dy = P2[i + 1] - cy2; const dz = P2[i + 2] - cz2;
        if (N2[i] * dx + N2[i + 1] * dy + N2[i + 2] * dz < 0) { N2[i] = -N2[i]; N2[i + 1] = -N2[i + 1]; N2[i + 2] = -N2[i + 2]; }
      }
      mesh = { positions: P2, normals: N2, uvs: sm.uvs, indices: I2 };
    } else {
      mesh = { positions: fused.positions, normals: fused.normals, uvs: fused.uvs, indices: fused.indices };
    }
    if (m360.repairMesh) {
      const rp = m360.repairMesh(mesh, { minFrac: 0.02 });
      if (rp && rp.indices && rp.indices.length > 300) {
        mesh = rp;
        window.__m360.removedTris = rp.removedTris || 0;
        window.__m360.tris = rp.indices.length / 3;
      }
    }
    }
  } else {
  const bodyMesh = m360.latheBody({ m: profMask, w: S, h: S }, {
    extent: 1,
    segments: quality === "fast" ? 48 : quality === "ultra" ? 96 : 72,
    profileSmooth: 7,
    hardStraighten: hasHandle0,
  });
  if (!bodyMesh.indices.length) throw new Error("profile too thin to revolve");
  const bodyR = bodyMesh.radius || 0.24;
  // the handle is its own piece: a vertical ring standing at the body's side,
  // overlapping the wall so the two read as one object
  // only a silhouette that really carries a handle gets one; a vase must come out
  // as a vase, not as a mug with a ring bolted on
  const bodyArea = bodyArea0;
  const handleArea = handleArea0;
  const hasHandle = hasHandle0;
  window.__m360.hasHandle = hasHandle;
  window.__m360.handleRatio = +(handleArea / Math.max(1, bodyArea)).toFixed(3);
  window.__m360.midSpread = +midSpread.toFixed(3);
  window.__m360.sideDominance = +sideDominance.toFixed(2);
  // the profile photo may be the angle the handle hides behind. Any other side
  // silhouette that shows a blob hanging off the body is the handle, and its size
  // in that photo sets the ring: no handle is invented when no view shows a gap.
  let hEst = null;
  if (!hasHandle) {
    for (let i = 0; i < norm.length; i += 1) {
      const sp2 = m360.splitHandle({ m: norm[i].m, w: S, h: S }) || {};
      if (!sp2.handle) continue;
      let ha = 0; let hl2 = 0; let hr2 = 0; let hx0 = S; let hx1 = -1; let hy0 = S; let hy1 = -1;
      const cxh2 = sp2.cx === undefined ? S / 2 : sp2.cx;
      for (let y = 0; y < S; y += 1) {
        for (let x = 0; x < S; x += 1) {
          if (!sp2.handle[y * S + x]) continue;
          ha += 1;
          if (x < cxh2) hl2 += 1; else hr2 += 1;
          if (x < hx0) hx0 = x;
          if (x > hx1) hx1 = x;
          if (y < hy0) hy0 = y;
          if (y > hy1) hy1 = y;
        }
      }
      const ba = areaOfMask0(sp2.body || norm[i].m) || 1;
      const dom = hl2 && hr2 ? Math.max(hl2, hr2) / Math.min(hl2, hr2) : 99;
      if (ha < ba * 0.02 || dom < 2.5 || hx1 < hx0 || hy1 < hy0) continue;
      let by0 = -1; let by1 = -1;
      for (let y = 0; y < S; y += 1) {
        for (let x = 0; x < S; x += 1) {
          if ((sp2.body || norm[i].m)[y * S + x]) { if (by0 < 0) by0 = y; by1 = y; break; }
        }
      }
      const bodyH = Math.max(1, by1 - by0);
      hEst = {
        rx: Math.min(0.24, Math.max(0.11, ((hx1 - hx0) / S) * 0.6)),
        ry: Math.min(0.46, Math.max(0.18, ((hy1 - hy0) / bodyH) * 0.5)),
        tube: 0.04,
        overlap: 0.035,
        view: i,
      };
      break;
    }
  }
  // a plate, a vase or a bag can carry a handle-shaped blob too. A ring belongs on
  // a tall round body only, so both the detected and the estimated handle need it.
  const bodyAspect = (() => {
    let y0 = -1; let y1 = -1; let x0 = S; let x1 = -1;
    for (let y = 0; y < S; y += 1) {
      for (let x = 0; x < S; x += 1) {
        if (!profMask[y * S + x]) continue;
        if (y0 < 0) y0 = y;
        y1 = y;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
      }
    }
    if (y0 < 0 || x1 < x0) return 0;
    return (y1 - y0 + 1) / (x1 - x0 + 1);
  })();
  // a real handle is a small fraction of the body. A jar with a lid and a neck can
  // split into a "handle" as big as the body, and that ring is nonsense.
  const ringOk = bodyAspect >= 0.85 && planCv <= 0.18 && handleArea0 <= bodyArea0 * 0.4;
  if (!ringOk) hEst = null;
  window.__m360.bodyAspect = +bodyAspect.toFixed(2);
  window.__m360.ringOk = ringOk;
  window.__m360.handleEstimated = !!hEst;
  const handleMesh = ((hasHandle && ringOk) || hEst) ? m360.mugHandle(bodyR, hEst || { rx: 0.17, ry: 0.34, tube: 0.04, overlap: 0.035 }) : null;
  mesh = handleMesh ? m360.appendGeometry(bodyMesh, handleMesh) : bodyMesh;
  }
  if (!mesh.box && !mesh.person) mesh = m360.upright(mesh);
  window.__m360.tris = mesh.indices.length / 3;
  setStage(2, "done"); progress(72);

  setStage(3, "run");
  // the model used to come out flat grey. Each view already has uv coordinates
  // pointing at its own cell of a 2-column atlas, so the photo goes into that cell
  // at the same scale and offset the mask was normalised with; the uv then lands on
  // the real pixels. Anything missing keeps the neutral grey.
  const isBox = !!(mesh && mesh.box);
  const isHull = !isBox && window.__m360 && (window.__m360.method === "hull" || window.__m360.method === "hull-depth");
  const isPerson = !!(mesh && mesh.person);
  let cylCanvas = null;
  if (!isBox && !isHull && !isPerson && usedViews && usedViews.length > 1) {
    try {
      const mapIdx = (i) => (pickInfo.chosen && pickInfo.chosen[i] !== undefined ? pickInfo.chosen[i] : i);
      cylCanvas = buildCylinderTex(usedViews, src, sideIdx, norm, S, quality === "fast" ? 320 : 448, mapIdx);
      if (window.__m360) window.__m360.cyl = !!cylCanvas;
    } catch (e) {
      cylCanvas = null;
      if (window.__m360) window.__m360.cylErr = String(e && e.message || e);
    }
  }
  const cell = quality === "fast" ? 256 : quality === "ultra" ? 512 : 384;
  const cols = isHull || isBox ? 2 : 1;
  const cellsN = isHull ? usedViews.length : (isBox ? 5 : 1);
  const rows = Math.max(1, Math.ceil(cellsN / cols));
  const atlas = document.createElement("canvas");
  atlas.width = cell * cols;
  atlas.height = cell * rows;
  const ag = atlas.getContext("2d");
  ag.fillStyle = "#c8cbd0";
  ag.fillRect(0, 0, atlas.width, atlas.height);
  let textured = 0;
  const toNorm = (u) => (pickInfo.chosen && pickInfo.chosen[u] !== undefined ? pickInfo.chosen[u] : u);
  try {
    if (isPerson && mesh.palette) {
      ag.setTransform(1, 0, 0, 1, 0, 0);
      ag.drawImage(mesh.palette, 0, 0, cell, cell);
      textured += 1;
    }
    if (cylCanvas) {
      ag.setTransform(1, 0, 0, 1, 0, 0);
      ag.drawImage(cylCanvas, 0, 0, cell, cell);
      textured += 1;
    }
    for (let k = 0; k < cellsN; k += 1) {
      if (cylCanvas || isPerson) break;
      // every cell holds the same photo: the uv picks a cell per face, and two
      // photos that do not line up to the pixel band the surface light/dark
      // the box picks its own front and side views; map them back to the norm index
      if (isBox && k === 4) continue;
      if (isBox && k === 3) {
        // the plan photo is only a lid if its silhouette is a filled rectangle
        if (!boxUV.topUsable) continue;
        const tp2 = src[topIdx];
        let x0 = tp2.w; let y0 = tp2.h; let x1 = -1; let y1 = -1;
        for (let y = 0; y < tp2.h; y += 1) {
          for (let x = 0; x < tp2.w; x += 1) {
            if (!tp2.m[y * tp2.w + x]) continue;
            if (x < x0) x0 = x; if (x > x1) x1 = x;
            if (y < y0) y0 = y; if (y > y1) y1 = y;
          }
        }
        if (x1 <= x0 || y1 <= y0) continue;
        const col3 = k % cols; const row3 = Math.floor(k / cols);
        ag.setTransform(1, 0, 0, 1, 0, 0);
        ag.drawImage(tp2.canvas, x0, y0, x1 - x0 + 1, y1 - y0 + 1, col3 * cell, row3 * cell, cell, cell);
        textured += 1;
        continue;
      }
      const vi = isBox
        ? (k === 0 ? toNorm(boxUV.front || 0)
          : k === 1 ? toNorm(boxUV.sideR !== undefined && boxUV.sideR >= 0 ? boxUV.sideR : (boxUV.side >= 0 ? boxUV.side : 0))
            : toNorm(boxUV.sideL !== undefined && boxUV.sideL >= 0 ? boxUV.sideL : (boxUV.sideR >= 0 ? boxUV.sideR : 0)))
        : (isHull ? 0 : profIdx);
      const ph = src[sideIdx[vi]];
      const st = norm[vi];
      if (!ph || !ph.canvas || !st || !st.cx) continue;
      const a = (cell * st.scale) / S;
      const col = k % cols;
      const row = Math.floor(k / cols);
      ag.setTransform(a, 0, 0, a, col * cell + cell * (0.5 - (st.cx * st.scale) / S), row * cell + cell * ((S - 1) / S - (st.maxy * st.scale) / S));
      ag.drawImage(ph.canvas, 0, 0);
      textured += 1;
    }
    ag.setTransform(1, 0, 0, 1, 0, 0);
  } catch (e) {
    ag.setTransform(1, 0, 0, 1, 0, 0);
    ag.fillStyle = "#c8cbd0";
    ag.fillRect(0, 0, atlas.width, atlas.height);
    textured = 0;
  }
  if (isBox && boxUV && boxUV.bbF) {
    const rectOf = (k, bb, vi) => {
      const st = norm[toNorm(vi)];
      if (!st || !st.cx) return { u0: (k % cols) / cols, u1: ((k % cols) + 1) / cols, v0: 1 - (Math.floor(k / cols) + 1) / rows, v1: 1 - Math.floor(k / cols) / rows };
      // the normalized mask is already in S space and the atlas draws it one for
      // one, so the silhouette bbox maps straight onto the cell
      const sc = cell / S;
      const ox = (k % cols) * cell;
      const oy = Math.floor(k / cols) * cell;
      const x0 = Math.max(0, ox + bb.x0 * sc); const x1 = Math.min(atlas.width, ox + (bb.x1 + 1) * sc);
      const y0 = Math.max(0, oy + bb.y0 * sc); const y1 = Math.min(atlas.height, oy + (bb.y1 + 1) * sc);
      if (x1 - x0 < 4 || y1 - y0 < 4) return { u0: (k % cols) / cols, u1: ((k % cols) + 1) / cols, v0: 1 - (Math.floor(k / cols) + 1) / rows, v1: 1 - Math.floor(k / cols) / rows };
      return { u0: x0 / atlas.width, u1: x1 / atlas.width, v0: 1 - y1 / atlas.height, v1: 1 - y0 / atlas.height };
    };
    const rF = rectOf(0, boxUV.bbF, boxUV.front);
    const rS1 = rectOf(1, boxUV.bbR, boxUV.sideR >= 0 ? boxUV.sideR : boxUV.front);
    const rS2 = rectOf(2, boxUV.bbL, boxUV.sideL >= 0 ? boxUV.sideL : (boxUV.sideR >= 0 ? boxUV.sideR : boxUV.front));
    const c3 = 3 % cols; const r3 = Math.floor(3 / cols);
    const rTop = { u0: (c3 + 0.04) / cols, u1: (c3 + 0.96) / cols, v0: 1 - (r3 + 0.96) / rows, v1: 1 - (r3 + 0.04) / rows };
    // flat swatch for lid and base: the average colour inside the front silhouette
    let col3 = [200, 190, 178];
    try {
      // average the object's own pixels, not a window that can land on the backdrop
      const ph = src[sideIdx[toNorm(boxUV.front)]];
      const pm = ph.m;
      const cg = ph.canvas.getContext("2d");
      const dat = cg.getImageData(0, 0, ph.canvas.width, ph.canvas.height).data;
      let r = 0; let g2 = 0; let b2 = 0; let n2 = 0;
      for (let y = 0; y < ph.canvas.height; y += 3) {
        for (let x = 0; x < ph.canvas.width; x += 3) {
          if (!pm[y * ph.w + x]) continue;
          const i = (y * ph.canvas.width + x) * 4;
          if (dat[i + 3] < 200) continue;
          r += dat[i]; g2 += dat[i + 1]; b2 += dat[i + 2]; n2 += 1;
        }
      }
      if (n2 > 50) col3 = [Math.round(r / n2), Math.round(g2 / n2), Math.round(b2 / n2)];
    } catch (e) { /* keep the default */ }
    const c2 = 4 % cols; const r2 = Math.floor(4 / cols);
    ag.setTransform(1, 0, 0, 1, 0, 0);
    // a flat fill read as dead card; a soft gradient of the object's own colour
    // keeps the lid and base looking like a surface without inventing a photo
    const gr = ag.createLinearGradient(c2 * cell, r2 * cell, c2 * cell, (r2 + 1) * cell);
    const up = (v) => Math.max(0, Math.min(255, Math.round(v)));
    gr.addColorStop(0, "rgb(" + up(col3[0] * 0.9) + "," + up(col3[1] * 0.9) + "," + up(col3[2] * 0.9) + ")");
    gr.addColorStop(1, "rgb(" + up(col3[0] * 0.6) + "," + up(col3[1] * 0.6) + "," + up(col3[2] * 0.6) + ")");
    window.__m360.lidColour = col3;
    ag.fillStyle = gr;
    ag.fillRect(c2 * cell, r2 * cell, cell, cell);
    textured += 1;
    const grad = { u0: (c2 + 0.2) / cols, u1: (c2 + 0.8) / cols, v0: 1 - (r2 + 0.8) / rows, v1: 1 - (r2 + 0.2) / rows };
    const rT = boxUV.topUsable ? rTop : grad;
    const bm2 = boxGeometry(boxUV.W, boxUV.H, boxUV.D, rF, rS1, rS2, rT, grad);
    mesh = bm2;
    window.__m360.hullTris = bm2.indices.length / 3;
    window.__m360.tris = bm2.indices.length / 3;
    window.__m360.faceRect = [+(rF.u1 - rF.u0).toFixed(3), +(rF.v1 - rF.v0).toFixed(3)];
  }
  if (window.__m360) window.__m360.textured = textured;
  if (isPerson) {
    // the body's uvs already point at its palette rows
  } else if (cylCanvas && mesh.uvs) {
    // the strip already carries the whole barrel: u is the angle, v the height
    const U = mesh.uvs; const P = mesh.positions;
    for (let i = 0, j = 0; i < U.length; i += 2, j += 3) {
      const th = Math.atan2(P[j + 2], P[j]);
      U[i] = th / (Math.PI * 2) + 0.5;
      U[i + 1] = 1 - U[i + 1];
    }
  } else if (!isHull && !isBox && mesh.uvs) {
    // u used to be stretched across the whole photo, background included, which is
    // where the long streaks came from. Wrap it around the object instead: at each
    // height, the front of the body samples the middle of that row's silhouette and
    // the sides sample its edges.
    const U = mesh.uvs;
    const P = mesh.positions;
    const span = new Array(S);
    for (let y = 0; y < S; y += 1) {
      let lo = -1; let hi = -1;
      for (let x = 0; x < S; x += 1) if (profMask[y * S + x]) { if (lo < 0) lo = x; hi = x; }
      span[y] = lo < 0 ? null : [lo, hi];
    }
    let lastSpan = [0, S - 1];
    for (let y = 0; y < S; y += 1) {
      if (span[y]) lastSpan = span[y];
      else span[y] = lastSpan;
    }
    for (let i = 0, j = 0; i < U.length; i += 2, j += 3) {
      const v = U[i + 1];
      const r = Math.min(S - 1, Math.max(0, Math.round(v * (S - 1))));
      const sp = span[r];
      const mid = (sp[0] + sp[1]) / 2 / S;
      const half = Math.max(1, (sp[1] - sp[0]) / 2) / S;
      const th = Math.atan2(P[j + 2], P[j]);
      U[i] = Math.min(1, Math.max(0, mid + Math.sin(th) * half));
      U[i + 1] = 1 - v;
    }
  }
  const tex = await textureBlob(atlas, cfg.tex || 1024);
  const texBytes = new Uint8Array(await tex.arrayBuffer());
  setStage(3, "done"); progress(84);

  setStage(4, "run");
  const glb = writeGlb(mesh, texBytes);
  setStage(4, "done"); progress(94);

  setStage(5, "run");
  const url = URL.createObjectURL(glb);
  const stats = {
    tris: mesh.indices.length / 3,
    bytes: glb.size,
    ms: performance.now() - started,
    mode: quality,
  };
  // the cross-view agreement is the only confidence signal there is: below it the
  // silhouette does not describe this object, so the shape is dimmed behind a plain
  // warning instead of being presented as a trustworthy result
  const mm2 = window.__m360 || {};
  showShapeWarning(confident ? null : (mm2.method === "person" ? "person" : (mm2.method === "hull" ? (mm2.weak ? "hull2" : "hull") : (mm2.method === "box" ? "hull" : "shape"))));
  await showModel(url, glb, stats);
  await setModel(mesh, atlas, stats, glb);
  setStage(5, "done"); progress(100);
  await saveHistory(glb, thumb(atlas), (files[0] && files[0].name) || "model-360", mesh, atlas.toDataURL("image/png"), stats);
  $("skel").hidden = true;
}

/* ---------- honesty banner for the multi-photo path ---------- */
function showShapeWarning(kind) {
  let el = document.getElementById("m360warn");
  const box = document.getElementById("viewerBox");
  if (!kind) {
    if (el) el.remove();
    if (box) box.style.filter = "";
    return;
  }
  if (!el) {
    el = document.createElement("div");
    el.id = "m360warn";
    el.setAttribute("role", "alert");
    el.style.cssText = "margin:0 0 10px;padding:10px 14px;border-radius:12px;border:1px solid #f0b429;background:#3a2c08;color:#ffe6a8;font:600 14px/1.7 system-ui,sans-serif";
    const host = box && box.parentElement ? box.parentElement : document.body;
    host.insertBefore(el, box);
  }
  if (kind === "person") {
    el.style.borderColor = "#4c8cff";
    el.style.background = "#0d2038";
    el.style.color = "#cfe2ff";
    el.textContent = lang === "en"
      ? "Built on a standard body: height and proportions come from your photos, and colours are sampled from them. The face is not a photo map, so fine facial detail is not carried."
      : "المجسم مبني على هيكل جسم قياسي: الطول والنسب من صورك، والألوان متاخدة منها. الوش مش خريطة صورة، فالتفاصيل الدقيقة للملامح مش موجودة.";
    return;
  }
  if (kind === "hull2") {
    el.textContent = lang === "en"
      ? "Very rough estimate: your photos disagree enough that only two could be used, so this shape is a rough approximation. Clearer photos, or one photo, will give a better result."
      : "تقدير خشن جدًا: صورك مش متوافقة كفاية، فاستخدمت صورتين بس، والشكل ده تقريب تقريبي. صور أوضح أو صورة واحدة هتديك نتيجة أحسن.";
    if (box) box.style.filter = "";
    return;
  }
  if (kind === "hull") {
    // a hull is shown on purpose: it keeps the object's own asymmetry, so it is an
    // estimate rather than a failure, and dimming it would hide what the user asked for
    el.style.cssText = "margin:0 0 8px;padding:7px 12px;border-radius:10px;border:1px solid #4a5b8f;background:#141a2a;color:#b9c6e6;font:600 12px/1.6 system-ui,sans-serif";
    el.textContent = lang === "en"
      ? "Rough estimate: this object is not a simple round one, so this is a hull cut from your silhouettes, not an exact model."
      : "تقدير خشن: الجسم ده مش بسيط، فالمجسم ده هيكل مقطوع من سيلويت صورك — مش موديل دقيق.";
    if (box) box.style.filter = "";
    return;
  }
  el.textContent = lang === "en"
    ? "Shape not guaranteed: multi-photo mode is tuned for simple objects like a mug, a vase or a jar. For anything else the result can be wrong, so treat this model as a rough draft. The 0.7 confidence score is a coarse filter for clearly wrong results, estimated from six samples, not a guarantee."
    : "الشكل ده مش مضمون: طريقة الصور المتعددة مظبوطة للأجسام البسيطة زي الكوباية والمزهرية والبرطمان. لأي جسم تاني النتيجة ممكن تطلع غلط، فاعتبرها مسودة. درجة الثقة (٠٫٧) فلتر خشن بيمسك الحالات الواضحة إنها غلط، وهي تقدير على ٦ عينات مش ضمان.";
  if (box) box.style.filter = "saturate(0.5) opacity(0.55)";
}

/* ---------- viewer (three.js core only, no addons, no external HDR) ---------- */
const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js";
let viewer = null;
let threePromise = null;

function loadThree() {
  if (!threePromise) threePromise = import(THREE_URL);
  return threePromise;
}

async function ensureViewer() {
  if (viewer) return viewer;
  const THREE = await loadThree();
  const box = $("viewerBox");
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none";
  box.insertBefore(canvas, box.firstChild);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x10152a);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.01, 100);

  scene.add(new THREE.HemisphereLight(0xe6eeff, 0x1b2236, 2.3));
  const key = new THREE.DirectionalLight(0xffffff, 2.7);
  key.position.set(0.9, 1.2, 1.3);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xa8c0ff, 1.15);
  fill.position.set(-1.1, 0.25, 0.8);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xc9aaff, 1.5);
  rim.position.set(0.2, 0.7, -1.4);
  scene.add(rim);

  const state = {
    THREE, renderer, scene, camera, root: null, radius: 0.6,
    yaw: 0.4, pitch: 0.12, dist: 2.6, autoRotate: true, raf: 0,
  };
  viewer = state;
  window.__viewer = state;

  const applyCam = () => {
    const cp = Math.cos(state.pitch);
    camera.position.set(
      state.dist * cp * Math.sin(state.yaw),
      state.dist * Math.sin(state.pitch),
      state.dist * cp * Math.cos(state.yaw)
    );
    camera.lookAt(0, 0, 0);
  };

  state.applyCam = applyCam;
  let dragging = false, lastX = 0, lastY = 0;
  canvas.addEventListener("pointerdown", (e) => {
    dragging = true; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    state.yaw -= (e.clientX - lastX) * 0.008;
    state.pitch = Math.max(-1.2, Math.min(1.2, state.pitch + (e.clientY - lastY) * 0.006));
    lastX = e.clientX; lastY = e.clientY;
    applyCam();
  });
  const stop = () => { dragging = false; };
  canvas.addEventListener("pointerup", stop);
  canvas.addEventListener("pointercancel", stop);
  canvas.addEventListener("pointerleave", stop);
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    state.dist = Math.max(state.radius * 1.15, Math.min(state.radius * 7, state.dist * (1 + Math.sign(e.deltaY) * 0.12)));
    applyCam();
  }, { passive: false });

  const resize = () => {
    const w = box.clientWidth || 1;
    const h = box.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener("resize", resize);
  applyCam();

  const tick = () => {
    state.raf = requestAnimationFrame(tick);
    if (state.root && state.autoRotate) {
      state.root.rotation.y += 0.006;
    }
    renderer.render(scene, camera);
  };
  tick();
  return state;
}
function setModel(mesh, texCanvas, stats, blob) {
  const t = I18N[lang];
  const mb = (stats.bytes / 1048576).toFixed(2);
  const secs = (stats.ms / 1000).toFixed(1);
  $("meta").innerHTML = `<span><b>${Math.round(stats.tris).toLocaleString("en-US")}</b> ${t.tris}</span>`
    + `<span><b>${mb}</b> MB</span>`
    + `<span><b>${secs}</b> s</span>`
    + `<span>${t.quality}: <b>${stats.mode}</b></span>`;

  return ensureViewer().then((v) => {
    window.__viewer = v;
    const THREE = v.THREE;
    if (v.root) {
      v.scene.remove(v.root);
      v.root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (o.material.map) o.material.map.dispose();
          o.material.dispose();
        }
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(mesh.positions, 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(mesh.normals, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(mesh.uvs, 2));
    geo.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
    geo.computeBoundingSphere();

    const texture = new THREE.CanvasTexture(texCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    texture.flipY = true;
    texture.needsUpdate = true;

    const mat = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.86, metalness: 0.02, side: THREE.DoubleSide });
    const obj = new THREE.Mesh(geo, mat);
    v.mat = mat;
    v.map = texture;
    v.obj = obj;
    const sphere = geo.boundingSphere;
    obj.position.sub(sphere.center);
    const root = new THREE.Group();
    root.add(obj);
    v.scene.add(root);
    v.root = root;
    v.radius = sphere.radius || 0.6;
    // fit the whole bounding box, not the bounding sphere: a tall mug kept its
    // top and bottom outside the frame
    const bbox = new THREE.Box3().setFromObject(obj);
    const size = new THREE.Vector3();
    bbox.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 1e-3);
    const vFov = (v.camera.fov * Math.PI) / 180;
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * (v.camera.aspect || 1));
    const fitDist = (maxDim / 2) / Math.tan(Math.min(vFov, hFov) / 2);
    v.dist = fitDist * 1.35;
    v.fitDist = v.dist;
    v.yaw = 0.45;
    v.pitch = 0.1;
    v.camera.near = v.radius * 0.02;
    v.camera.far = v.radius * 20;
    v.camera.updateProjectionMatrix();
    v.camera.position.set(
      v.dist * Math.cos(v.pitch) * Math.sin(v.yaw),
      v.dist * Math.sin(v.pitch),
      v.dist * Math.cos(v.pitch) * Math.cos(v.yaw)
    );
    v.camera.lookAt(0, 0, 0);
    applyMaterial();
    applyBackground();
    $("empty").hidden = true;
    return v;
  }).catch(() => {
    $("empty").hidden = false;
    $("empty").textContent = I18N[lang].errGeneric;
  });
}

async function showModel(url, blob, stats) {
  if (current && current.url && current.url !== url) URL.revokeObjectURL(current.url);
  current = { url, blob, stats };
  $("empty").hidden = true;
  $("dl").href = url;
  $("dl").setAttribute("download", "lite3d-" + Date.now() + ".glb");
  $("dl").removeAttribute("aria-disabled");
  const t = I18N[lang];
  const mb = (stats.bytes / 1048576).toFixed(2);
  const secs = (stats.ms / 1000).toFixed(1);
  $("meta").innerHTML = `<span><b>${Math.round(stats.tris).toLocaleString("en-US")}</b> ${t.tris}</span>`
    + `<span><b>${mb}</b> MB</span>`
    + `<span><b>${secs}</b> s</span>`
    + `<span>${t.quality}: <b>${stats.mode}</b></span>`;
}

/* ---------- history (IndexedDB) ---------- */
function openDb() {
  return new Promise((res, rej) => {
    const req = indexedDB.open("lite3d", 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("items")) db.createObjectStore("items", { keyPath: "id", autoIncrement: true });
    };
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}
async function saveHistory(blob, thumbUrl, name, mesh, texUrl, stats) {
  try {
    const db = await openDb();
    const tx = db.transaction("items", "readwrite");
    tx.objectStore("items").add({
      blob, thumb: thumbUrl, name, at: Date.now(),
      positions: mesh.positions, normals: mesh.normals, uvs: mesh.uvs, indices: mesh.indices,
      tex: texUrl, stats,
    });
    tx.oncomplete = () => { db.close(); renderHistory(); };
  } catch { /* private mode */ }
}
async function renderHistory() {
  try {
    const db = await openDb();
    const tx = db.transaction("items", "readonly");
    const req = tx.objectStore("items").getAll();
    req.onsuccess = () => {
      const items = (req.result || []).slice(-8).reverse();
      $("hist").innerHTML = "";
      items.forEach((item) => {
        const div = document.createElement("div");
        div.className = "hitem";
        const img = document.createElement("img");
        img.src = item.thumb;
        img.alt = item.name || "model";
        const del = document.createElement("button");
        del.type = "button";
        del.textContent = "×";
        del.setAttribute("aria-label", "delete");
        del.onclick = async (ev) => {
          ev.stopPropagation();
          const d2 = await openDb();
          const t2 = d2.transaction("items", "readwrite");
          t2.objectStore("items").delete(item.id);
          t2.oncomplete = () => { d2.close(); renderHistory(); };
        };
        div.onclick = async () => {
          const url = URL.createObjectURL(item.blob);
          await showModel(url, item.blob, item.stats || { tris: 0, bytes: item.blob.size, ms: 0, mode: "saved" });
          if (item.positions) {
            const im = await loadImage(item.tex);
            const c = document.createElement("canvas");
            c.width = im.width; c.height = im.height;
            c.getContext("2d").drawImage(im, 0, 0);
            setModel({ positions: item.positions, normals: item.normals, uvs: item.uvs, indices: item.indices }, c, item.stats || { tris: 0, bytes: item.blob.size, ms: 0, mode: "saved" }, item.blob);
          }
        };
        div.append(img, del);
        $("hist").appendChild(div);
      });
      db.close();
    };
  } catch { /* ignore */ }
}

/* ---------- toast ---------- */
let toastTimer = 0;
function toast(msg) {
  let el = $("toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "toast";
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3200);
}

/* ---------- HEIC ---------- */
function sniffKind(bytes) {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "png";
  const tag = String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]);
  const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  if (tag === "ftyp" && /hei|hev|mif1|msf1/.test(brand)) return "heic";
  if (tag === "RIFF" && String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]) === "WEBP") return "webp";
  return null;
}
async function maybeConvertHeic(file) {
  let head;
  try { head = new Uint8Array(await file.slice(0, 16).arrayBuffer()); } catch { return file; }
  if (sniffKind(head) !== "heic") return file;
  // Safari opens HEIC itself; everything else needs a decoder, loaded only when asked for
  try {
    // heic2any ships as a UMD bundle: a dynamic import() returns an empty module,
    // so it has to be loaded as a classic script and read off window.
    const convert = await new Promise((res, rej) => {
      if (window.heic2any) { res(window.heic2any); return; }
      const tag = document.createElement("script");
      tag.src = "https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js";
      tag.onload = () => (window.heic2any ? res(window.heic2any) : rej(new Error("heic-lib")));
      tag.onerror = () => rej(new Error("heic-lib"));
      document.head.append(tag);
    });
    const out = await convert({ blob: file, toType: "image/jpeg", quality: 0.92 });
    const blob = Array.isArray(out) ? out[0] : out;
    return new File([blob], (file.name || "photo").replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    throw new Error("heic");
  }
}

/* ---------- material + background ---------- */
let matMode = localStorage.getItem("l3d:mat") || "tex";
const BGS = ["#10152a", "#07080D", "#1b2442", "#2a1d45", "#6b7280", "#eef1fa"];
let bgColor = localStorage.getItem("l3d:bg") || BGS[0];

function applyMaterial() {
  const v = viewer;
  document.querySelectorAll("#matModes .mode").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.m === matMode)));
  if (!v || !v.mat) return;
  const m = v.mat;
  m.map = matMode === "tex" ? v.map : null;
  m.wireframe = matMode === "wire";
  m.color.set(matMode === "wire" ? 0x6ea8ff : (matMode === "solid" ? 0xb8bfd1 : 0xffffff));
  m.needsUpdate = true;
}
function applyBackground() {
  if (!viewer) return;
  viewer.scene.background = new viewer.THREE.Color(bgColor);
  document.querySelectorAll("#swatches button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.c === bgColor)));
}

/* ---------- fullscreen ---------- */
function setFs(on) {
  const box = $("viewerBox");
  box.classList.toggle("fs", on);
  $("fsBtn").textContent = on ? I18N[lang].fsExit : I18N[lang].fs;
  if (viewer) {
    const w = box.clientWidth || 1;
    const h = box.clientHeight || 1;
    viewer.renderer.setSize(w, h, false);
    viewer.camera.aspect = w / h;
    viewer.camera.updateProjectionMatrix();
  }
}
async function toggleFs() {
  const box = $("viewerBox");
  try {
    if (document.fullscreenElement) { await document.exitFullscreen(); setFs(false); return; }
    await box.requestFullscreen();
    setFs(true);
  } catch {
    setFs(!box.classList.contains("fs"));
  }
}

/* ---------- device fit ---------- */
function recommended() {
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  const small = Math.min(screen.width, screen.height) < 480;
  if (cores <= 4 || mem <= 3 || small) return "fast";
  if (cores >= 8 && mem >= 8) return "ultra";
  return "balanced";
}

/* ---------- AR ---------- */
async function startAr() {
  const v = viewer;
  const t = I18N[lang];
  if (!v) { toast(t.arWait); return; }
  try {
    if (!navigator.xr || !(await navigator.xr.isSessionSupported("immersive-ar"))) {
      toast(t.arNo);
      return;
    }
    const { ARButton } = await import("three/addons/webxr/ARButton.js");
    if (!v.arButton) {
      v.arButton = ARButton.createButton(v.renderer, { requiredFeatures: ["hit-test"] });
      v.arButton.style.display = "none";
      document.body.appendChild(v.arButton);
      v.renderer.xr.enabled = true;
      v.renderer.xr.addEventListener("sessionstart", () => {
        if (v.root) {
          v.root.position.set(0, -0.35, -1.1);
          v.root.scale.setScalar(0.45);
        }
      });
      v.renderer.xr.addEventListener("sessionend", () => {
        if (v.root) { v.root.position.set(0, 0, 0); v.root.scale.setScalar(1); }
        setFs(false);
      });
    }
    v.arButton.click();
  } catch {
    toast(t.arNo);
  }
}

/* ---------- object cut: u2netp, Apache-2.0, on-device ---------- */
let cutSession = null;
function loadOrt() {
  if (window.ort) return Promise.resolve(window.ort);
  return new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.19.2/dist/ort.min.js";
    s.onload = () => res(window.ort);
    s.onerror = () => rej(new Error("ort"));
    document.head.appendChild(s);
  });
}
function largestBlob(mask, w, h) {
  const label = new Int32Array(w * h).fill(-1);
  const stack = [];
  let best = -1;
  let bestSize = 0;
  let current = 0;
  for (let start = 0; start < mask.length; start += 1) {
    if (!mask[start] || label[start] !== -1) continue;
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
        if (next < 0 || !mask[next] || label[next] !== -1) continue;
        label[next] = current;
        stack.push(next);
      }
    }
    if (size > bestSize) {
      bestSize = size;
      best = current;
    }
    current += 1;
  }
  if (best < 0) return mask;
  const out = new Uint8Array(w * h);
  for (let i = 0; i < mask.length; i += 1) out[i] = label[i] === best ? 255 : 0;
  return out;
}
async function cutMask(canvas, W, H) {
  const ort = await loadOrt();
  if (!cutSession) {
    cutSession = await ort.InferenceSession.create("./models/u2netp.onnx", { executionProviders: ["wasm"] });
  }
  const S = 320;
  const small = document.createElement("canvas");
  small.width = S;
  small.height = S;
  const g = small.getContext("2d");
  g.drawImage(canvas, 0, 0, S, S);
  const px = g.getImageData(0, 0, S, S).data;
  const mean = [0.485, 0.456, 0.406];
  const std = [0.229, 0.224, 0.225];
  const input = new Float32Array(3 * S * S);
  for (let i = 0; i < S * S; i += 1) {
    for (let c = 0; c < 3; c += 1) {
      input[c * S * S + i] = (px[i * 4 + c] / 255 - mean[c]) / std[c];
    }
  }
  const feeds = {};
  feeds[cutSession.inputNames[0]] = new ort.Tensor("float32", input, [1, 3, S, S]);
  const out = await cutSession.run(feeds);
  const data = out[cutSession.outputNames[0]].data;
  let mn = Infinity;
  let mx = -Infinity;
  for (let i = 0; i < data.length; i += 1) {
    if (data[i] < mn) mn = data[i];
    if (data[i] > mx) mx = data[i];
  }
  const span = Math.max(1e-6, mx - mn);
  const big = document.createElement("canvas");
  big.width = S;
  big.height = S;
  const bg = big.getContext("2d");
  const img = bg.createImageData(S, S);
  for (let i = 0; i < S * S; i += 1) {
    const v = ((data[i] - mn) / span) * 255;
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = v;
    img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  bg.putImageData(img, 0, 0);
  const full = document.createElement("canvas");
  full.width = W;
  full.height = H;
  const fg = full.getContext("2d");
  fg.drawImage(big, 0, 0, W, H);
  const fullData = fg.getImageData(0, 0, W, H).data;
  const mask = new Uint8Array(W * H);
  for (let i = 0; i < mask.length; i += 1) mask[i] = fullData[i * 4] > 127 ? 255 : 0;
  return largestBlob(mask, W, H);
}


/* ---------- relief field: depth inside the cut, falling to zero at the cut edge ---------- */
function reliefField(depth, mask, W, H, rim = 0.14) {
  const INF = 1e9;
  const dist = new Float32Array(W * H);
  for (let i = 0; i < dist.length; i += 1) dist[i] = mask[i] ? INF : 0;
  const w1 = 1;
  const w2 = Math.SQRT2;
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const i = y * W + x;
      if (!dist[i]) continue;
      let v = dist[i];
      if (x > 0) v = Math.min(v, dist[i - 1] + w1);
      if (y > 0) v = Math.min(v, dist[i - W] + w1);
      if (x > 0 && y > 0) v = Math.min(v, dist[i - W - 1] + w2);
      if (x < W - 1 && y > 0) v = Math.min(v, dist[i - W + 1] + w2);
      dist[i] = v;
    }
  }
  for (let y = H - 1; y >= 0; y -= 1) {
    for (let x = W - 1; x >= 0; x -= 1) {
      const i = y * W + x;
      if (!dist[i]) continue;
      let v = dist[i];
      if (x < W - 1) v = Math.min(v, dist[i + 1] + w1);
      if (y < H - 1) v = Math.min(v, dist[i + W] + w1);
      if (x < W - 1 && y < H - 1) v = Math.min(v, dist[i + W + 1] + w2);
      if (x > 0 && y < H - 1) v = Math.min(v, dist[i + W - 1] + w2);
      dist[i] = v;
    }
  }
  let maxD = 0;
  let lo = 255;
  let hi = 0;
  for (let i = 0; i < dist.length; i += 1) {
    if (!mask[i]) continue;
    if (dist[i] > maxD) maxD = dist[i];
    if (depth[i] < lo) lo = depth[i];
    if (depth[i] > hi) hi = depth[i];
  }
  const span = Math.max(1, hi - lo);
  const edge = Math.max(1, maxD * rim);
  const field = new Uint8Array(W * H);
  for (let i = 0; i < field.length; i += 1) {
    if (!mask[i]) { field[i] = 0; continue; }
    const t = Math.min(1, dist[i] / edge);
    const fall = Math.sin(t * Math.PI / 2);
    const dn = (depth[i] - lo) / span;
    field[i] = Math.round(Math.max(0, Math.min(1, dn)) * fall * 255);
  }
  return field;
}

/* ---------- wire up ---------- */
applyLang();
applyTheme();
renderHistory();
document.querySelectorAll(".mode").forEach((b) => {
  b.setAttribute("aria-pressed", String(b.dataset.q === quality));
  b.onclick = () => {
    quality = b.dataset.q;
    localStorage.setItem("l3d:q", quality);
    document.querySelectorAll(".mode").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  };
});
$("langBtn").onclick = () => {
  lang = lang === "ar" ? "en" : "ar";
  localStorage.setItem("l3d:lang", lang);
  applyLang();
  if (current) showModel(current.url, current.blob, current.stats);
};
$("themeBtn").onclick = () => {
  const next = (localStorage.getItem("l3d:theme") || "dark") === "dark" ? "light" : "dark";
  localStorage.setItem("l3d:theme", next);
  applyTheme();
};
$("pickBtn").onclick = (e) => { e.stopPropagation(); $("file").click(); };
$("drop").onclick = () => $("file").click();
/* ---------- crop step: frame the object on the original photo ---------- */
// One frame, drawn over the first photo, applied at the same relative position to
// every selected photo. The background is the biggest cause of a wrong shape, so
// the user picks what counts as the object before anything is processed.
function openCrop(files, done) {
  const t = I18N[lang];
  const url = URL.createObjectURL(files[0]);
  const img = new Image();
  img.onload = () => {
    URL.revokeObjectURL(url);
    build(img);
  };
  img.onerror = () => { URL.revokeObjectURL(url); done(files); };
  img.src = url;

  function build(im) {
    const wrap = document.createElement("div");
    wrap.id = "cropModal";
    wrap.style.cssText = "position:fixed;inset:0;z-index:9999;background:rgba(6,10,20,.94);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:14px;font:14px/1.5 system-ui,sans-serif;color:#e8ecf5";
    const title = document.createElement("div");
    title.textContent = t.cropTitle;
    title.style.cssText = "font-weight:700;font-size:16px;text-align:center";
    const hint = document.createElement("div");
    hint.textContent = t.cropHint;
    hint.style.cssText = "opacity:.72;font-size:12px;text-align:center;max-width:36ch";
    const cv = document.createElement("canvas");
    cv.style.cssText = "touch-action:none;border-radius:12px;max-width:100%;background:#000;cursor:grab";
    const W = Math.min(window.innerWidth - 36, 460);
    const H = Math.round(W * (im.height / im.width));
    cv.width = Math.round(W * (window.devicePixelRatio || 1));
    cv.height = Math.round(H * (window.devicePixelRatio || 1));
    cv.style.width = W + "px";
    cv.style.height = H + "px";
    const ctx = cv.getContext("2d");
    let rect = { x: 0, y: 0, w: W, h: H };
    const pad = 8;
    function clampRect(r) {
      r.w = Math.max(24, Math.min(W, r.w));
      r.h = Math.max(24, Math.min(H, r.h));
      r.x = Math.max(0, Math.min(W - r.w, r.x));
      r.y = Math.max(0, Math.min(H - r.h, r.y));
      return r;
    }
    function paint() {
      const dpr = window.devicePixelRatio || 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(im, 0, 0, W, H);
      ctx.fillStyle = "rgba(4,8,16,.62)";
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.beginPath();
      ctx.rect(rect.x, rect.y, rect.w, rect.h);
      ctx.clip();
      ctx.drawImage(im, 0, 0, W, H);
      ctx.restore();
      ctx.strokeStyle = "#7c8cff";
      ctx.lineWidth = 2;
      ctx.strokeRect(rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2);
      ctx.fillStyle = "#7c8cff";
      const hs = 6;
      [[rect.x, rect.y], [rect.x + rect.w, rect.y], [rect.x, rect.y + rect.h], [rect.x + rect.w, rect.y + rect.h]]
        .forEach(([hx, hy]) => ctx.fillRect(hx - hs, hy - hs, hs * 2, hs * 2));
    }
    paint();

    let mode = null; let sx = 0; let sy = 0; let start = null;
    let autoMode = true;
    const pos = (ev) => {
      const b = cv.getBoundingClientRect();
      return { x: (ev.clientX - b.left) * (W / b.width), y: (ev.clientY - b.top) * (H / b.height) };
    };
    cv.addEventListener("pointerdown", (ev) => {
      autoMode = false;
      cv.setPointerCapture(ev.pointerId);
      const p = pos(ev);
      const near = (px, py) => Math.abs(p.x - px) < 18 && Math.abs(p.y - py) < 18;
      const corners = {
        nw: near(rect.x, rect.y), ne: near(rect.x + rect.w, rect.y),
        sw: near(rect.x, rect.y + rect.h), se: near(rect.x + rect.w, rect.y + rect.h),
      };
      mode = Object.keys(corners).find((k) => corners[k]) || "move";
      sx = p.x; sy = p.y; start = { ...rect };
    });
    cv.addEventListener("pointermove", (ev) => {
      if (!mode) return;
      const p = pos(ev);
      const dx = p.x - sx; const dy = p.y - sy;
      if (mode === "move") rect = clampRect({ ...start, x: start.x + dx, y: start.y + dy });
      else {
        const r = { ...start };
        if (mode.includes("w")) { r.x = start.x + dx; r.w = start.w - dx; }
        if (mode.includes("e")) { r.w = start.w + dx; }
        if (mode.includes("n")) { r.y = start.y + dy; r.h = start.h - dy; }
        if (mode.includes("s")) { r.h = start.h + dy; }
        rect = clampRect(r);
      }
      paint();
    });
    const stop = () => { mode = null; };
    cv.addEventListener("pointerup", stop);
    cv.addEventListener("pointercancel", stop);

    const row = document.createElement("div");
    row.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;justify-content:center";
    function btn(label, primary) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.style.cssText = "padding:11px 16px;border-radius:12px;border:1px solid " + (primary ? "#7c8cff" : "#39415c") + ";background:" + (primary ? "#3b46c9" : "#151a28") + ";color:#fff;font:600 14px system-ui,sans-serif;cursor:pointer";
      return b;
    }
    const auto = btn(t.cropAuto, false);
    auto.onclick = () => {
      const c = document.createElement("canvas");
      const sw = 160; const sh = Math.max(1, Math.round(sw * (im.height / im.width)));
      c.width = sw; c.height = sh;
      const g = c.getContext("2d");
      g.drawImage(im, 0, 0, sw, sh);
      const d = g.getImageData(0, 0, sw, sh).data;
      const corner = [0, 0, 0].map((_, k) => d[(0 * sw + 0) * 4 + k]);
      let x0 = sw; let y0 = sh; let x1 = -1; let y1 = -1;
      for (let y = 0; y < sh; y += 1) {
        for (let x = 0; x < sw; x += 1) {
          const i = (y * sw + x) * 4;
          const dist = Math.abs(d[i] - corner[0]) + Math.abs(d[i + 1] - corner[1]) + Math.abs(d[i + 2] - corner[2]);
          if (dist > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        }
      }
      if (x1 > x0 && y1 > y0) {
        const mx = (x1 - x0) * 0.08 + 2; const my = (y1 - y0) * 0.08 + 2;
        rect = clampRect({
          x: ((x0 - mx) / sw) * W, y: ((y0 - my) / sh) * H,
          w: ((x1 - x0 + 2 * mx) / sw) * W, h: ((y1 - y0 + 2 * my) / sh) * H,
        });
        paint();
      }
    };
    const skip = btn(t.cropSkip, false);
    const ok = btn(t.cropDone, true);
    row.append(auto, skip, ok);
    // start on the whole photo: the auto frame is one tap away, but a white object
    // on a white background can lose a thin part of itself to it
    wrap.append(title, hint, cv, row);
    document.body.appendChild(wrap);

    skip.onclick = () => { wrap.remove(); done(files); };
    ok.onclick = () => {
      const nx = rect.x / W; const ny = rect.y / H; const nw = rect.w / W; const nh = rect.h / H;
      ok.disabled = true;
      Promise.all(files.map((f) => cropFile(f, nx, ny, nw, nh, autoMode)))
        .then((out) => { wrap.remove(); done(out.filter(Boolean)); })
        .catch(() => { wrap.remove(); done(files); });
    };
  }
}

function autoBox(img) {
  // per photo: each shot frames the object differently, so a shared box would
  // cut a handle off on one of the angles
  const sw = 160; const sh = Math.max(1, Math.round(sw * (img.height / img.width)));
  const c = document.createElement("canvas");
  c.width = sw; c.height = sh;
  const g = c.getContext("2d");
  g.drawImage(img, 0, 0, sw, sh);
  const d = g.getImageData(0, 0, sw, sh).data;
  const corner = [0, 1, 2].map((k) => d[k]);
  let x0 = sw; let y0 = sh; let x1 = -1; let y1 = -1;
  for (let y = 0; y < sh; y += 1) {
    for (let x = 0; x < sw; x += 1) {
      const i = (y * sw + x) * 4;
      const dist = Math.abs(d[i] - corner[0]) + Math.abs(d[i + 1] - corner[1]) + Math.abs(d[i + 2] - corner[2]);
      if (dist > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
  }
  if (x1 <= x0 || y1 <= y0) return null;
  const mx = (x1 - x0) * 0.08 + 2; const my = (y1 - y0) * 0.08 + 2;
  return {
    x: Math.max(0, (x0 - mx) / sw), y: Math.max(0, (y0 - my) / sh),
    w: Math.min(1, (x1 - x0 + 2 * mx) / sw), h: Math.min(1, (y1 - y0 + 2 * my) / sh),
  };
}

function cropFile(file, nx, ny, nw, nh, auto) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      if (auto) {
        const b = autoBox(img);
        if (b) { nx = b.x; ny = b.y; nw = b.w; nh = b.h; }
      }
      const sx = Math.round(img.width * nx);
      const sy = Math.round(img.height * ny);
      const sw = Math.max(8, Math.round(img.width * nw));
      const sh = Math.max(8, Math.round(img.height * nh));
      const max = 1024;
      const k = Math.min(1, max / Math.max(sw, sh));
      const c = document.createElement("canvas");
      c.width = Math.round(sw * k); c.height = Math.round(sh * k);
      c.getContext("2d").drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
      // lossless: a JPEG round-trip softens the object's edge and the mask then
      // loses thin parts like a mug handle
      c.toBlob((b) => {
        resolve(b ? new File([b], (file.name || "photo").replace(/\.[^.]+$/, "") + "-crop.png", { type: "image/png" }) : file);
      }, "image/png");
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
    img.src = url;
  });
}

// Android can hand back a photo whose handle dies the moment the picker closes
// (Google Photos does this). Copy the bytes while the handle is still alive.
async function freezeFiles(list) {
  const out = [];
  for (const f of list) {
    try {
      const buf = await f.arrayBuffer();
      out.push(buf.byteLength ? new File([buf], f.name || "photo.jpg", { type: f.type || "image/jpeg" }) : f);
    } catch (e) {
      (window.__readErrs = window.__readErrs || []).push({ name: f.name, type: f.type, size: f.size, why: "freeze:" + String(e && e.name) });
      out.push(f);
    }
  }
  return out;
}
const takeFiles = async (e) => {
  const list = Array.from(e.target.files || []);
  if (!list.length) return;
  e.target.value = "";
  window.__readErrs = [];
  const frozen = await freezeFiles(list);
  openCrop(frozen, (picked) => startPipeline(picked));
};
$("file").onchange = takeFiles;
if ($("objType")) {
  try { const v = localStorage.getItem("l3d:type"); if (v) $("objType").value = v; } catch (e) { /* private mode */ }
  $("objType").onchange = () => { try { localStorage.setItem("l3d:type", $("objType").value); } catch (e) { /* ignore */ } };
}
if ($("cam")) $("cam").onchange = takeFiles;
if ($("camBtn")) $("camBtn").onclick = () => $("cam").click();
function renderUsedStrip(list) {
  const box = $("usedStrip");
  if (!box) return;
  box.innerHTML = "";
  if (!list || !list.length) { box.hidden = true; return; }
  const used = list.filter((x) => x.used).length;
  const line = document.createElement("p");
  line.className = "usedline";
  line.textContent = lang === "ar" ? ("استخدمت " + used + " من " + list.length + " صورة") : ("used " + used + " of " + list.length + " photos");
  box.appendChild(line);
  const row = document.createElement("div");
  row.className = "usedrow";
  list.forEach((it) => {
    const cell = document.createElement("figure");
    cell.className = "usedcell" + (it.used ? "" : " off");
    if (it.url) { const im = document.createElement("img"); im.src = it.url; im.alt = ""; cell.appendChild(im); }
    const cap = document.createElement("figcaption");
    cap.textContent = it.used ? (lang === "ar" ? "مستخدمة" : "used") : (it.reason || (lang === "ar" ? "متشالة" : "dropped"));
    cell.appendChild(cap);
    row.appendChild(cell);
  });
  box.appendChild(row);
  box.hidden = false;
}
function startPipeline(picked) {
  const list = picked;
  if (!list.length) return;
  window.__lastFiles = list;
  // one photo: the single-image pipeline, untouched. Three or four: the 360 hull.
  if (list.length > 1) {
    run360(list).catch((e) => {
      // never swap the result silently: say what the 360 pass hit, then fall back
      const t = I18N[lang];
      const raw2 = String((e && e.message) || e || "");
      let msg = /read/i.test(raw2) ? t.errRead : (t.errGeneric + " (" + raw2 + ")");
      const re = (window.__readErrs || [])[0];
      if (re) msg += "\n" + [re.name || "?", re.type || "?", (re.size || 0) + "B", re.why || ""].join(" · ");
      window.__errStack = e && e.stack ? String(e.stack).slice(0, 400) : "";
      run(list[0]).finally(() => { $("err").hidden = false; $("err").textContent = msg; });
    });
  }
  else run(list[0]);
};
const drop = $("drop");
["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("hot"); }));
["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove("hot"); }));
drop.addEventListener("drop", (e) => {
  const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
  if (f) openCrop([f], (picked) => startPipeline(picked));
});
$("shareBtn").onclick = async () => {
  if (!current) return;
  const file = new File([current.blob], "lite3d.glb", { type: "model/gltf-binary" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: "Lite3D Pro" }); } catch { /* cancelled */ }
  } else {
    try { await navigator.clipboard.writeText(location.href); $("shareBtn").textContent = "✓"; setTimeout(() => applyLang(), 1200); } catch { /* ignore */ }
  }
};
if ($("stlBtn")) {
  $("stlBtn").onclick = () => downloadStl();
  $("stlBtn").textContent = lang === "ar" ? "STL للطباعة" : "STL (print)";
}
$("rotBtn").onclick = () => {
  if (!viewer) return;
  viewer.autoRotate = !viewer.autoRotate;
  $("rotBtn").setAttribute("aria-pressed", String(viewer.autoRotate));
};
$("resetBtn").onclick = () => {
  if (!viewer) return;
  if (viewer.root) viewer.root.rotation.set(0, 0, 0);
  viewer.yaw = 0.45; viewer.pitch = 0.1; viewer.dist = viewer.fitDist || viewer.radius * 2.7;
  viewer.camera.position.set(
    viewer.dist * Math.cos(viewer.pitch) * Math.sin(viewer.yaw),
    viewer.dist * Math.sin(viewer.pitch),
    viewer.dist * Math.cos(viewer.pitch) * Math.cos(viewer.yaw)
  );
  viewer.camera.lookAt(0, 0, 0);
};
$("arBtn").onclick = () => startAr();
$("fsBtn").onclick = () => toggleFs();
document.addEventListener("fullscreenchange", () => setFs(!!document.fullscreenElement));
$("optBtn").onclick = () => {
  const pick = recommended();
  quality = pick;
  localStorage.setItem("l3d:q", quality);
  document.querySelectorAll(".mode[data-q]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.q === quality)));
  const t = I18N[lang];
  toast(pick === "fast" ? t.optFast : (pick === "ultra" ? t.optHigh : t.optOk));
};
document.querySelectorAll("#matModes .mode").forEach((b) => {
  b.onclick = () => { matMode = b.dataset.m; localStorage.setItem("l3d:mat", matMode); applyMaterial(); };
});
BGS.forEach((c) => {
  const b = document.createElement("button");
  b.type = "button";
  b.dataset.c = c;
  b.style.setProperty("--c", c);
  b.setAttribute("aria-label", c);
  b.setAttribute("aria-pressed", String(c === bgColor));
  b.onclick = () => { bgColor = c; localStorage.setItem("l3d:bg", c); applyBackground(); };
  $("swatches").appendChild(b);
});
applyMaterial();
if (navigator.xr && navigator.xr.isSessionSupported) {
  navigator.xr.isSessionSupported("immersive-ar").then((ok) => { if (ok) $("arBtn").hidden = false; }).catch(() => {});
}
// A stale cached shell is the one bug the user cannot see past: a phone kept
// build 43 for hours and every fix looked broken. Compare this copy's build with
// the one the server publishes, and if the server is ahead, drop the caches and
// come back on the current build once.
(async () => {
  try {
    const mine = (import.meta.url.match(/[?&]v=([^&]+)/) || [])[1] || "0";
    const res = await fetch("./index.html?cb=" + Date.now(), { cache: "no-store" });
    if (!res.ok) return;
    const html = await res.text();
    const m = html.match(/app\.js\?v=([0-9A-Za-z._-]+)/);
    const live = m && m[1];
    if (!live || live === mine) return;
    const a = Number(live); const b = Number(mine);
    if (a && b && a <= b) return;
    if (sessionStorage.getItem("l3d:reload") === live) return;
    sessionStorage.setItem("l3d:reload", live);
    try {
      if (window.caches) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch (e) { /* no cache storage: the reload still helps */ }
    try {
      if (navigator.serviceWorker) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } catch (e) { /* keep going */ }
    location.replace(location.pathname + "?v=" + live);
  } catch (e) { /* offline: keep what we have */ }
})();
if ("serviceWorker" in navigator) {
  // network-first shell: an update always wins while online, the cache is only an offline fallback
  navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).catch(() => {});
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });
}


// The optional smart model: TripoSR on WebGPU. Imported only when the button is
// pressed, so the fast on-device path never pays for it.
{
  const btn = document.getElementById("smartBtn");
  const note = document.getElementById("smartNote");
  const setNote = (html) => { if (note) { note.hidden = false; note.innerHTML = html; } };
  if (btn) {
    btn.addEventListener("click", async () => {
      const inp = window.__smartInput;
      if (!inp) { setNote("ارفع صورة «شخص» الأول."); return; }
      btn.disabled = true;
      setNote("بنحمّل الموديل أول مرة…");
      try {
        const BUILD = (import.meta.url.match(/[?&]v=([^&]+)/) || [])[1] || "0";
        const T = await import("./triposr.js?v=" + BUILD);
        const t0 = performance.now();
        const mesh = await T.smartPerson(inp, inp.H, (st) => {
          if (st.stage === "download") {
            const mb = Math.round(st.mb || 0); const tot = Math.round(st.totalMb || 485);
            setNote(`بنزّل الموديل ${mb} من ${tot} ميجا — التحميل مرة واحدة وبعدها محفوظ.`);
          } else if (st.stage === "triplane") setNote("بنقرا الصورة…");
          else if (st.stage === "surface") setNote(`بنبني السطح ${Math.round((st.frac || 0) * 100)}٪`);
          else if (st.stage === "mesh") setNote("بنطلّع الشبكة…");
        });
        mesh.palette = personPhotoAtlas({ m: inp.mask, w: inp.w, h: inp.h, canvas: inp.canvas });
        setModel(mesh, mesh.palette, {
          tris: mesh.tris, bytes: mesh.tris * 36, ms: performance.now() - t0, mode: "TripoSR",
        }, null);
        window.__m360 = Object.assign({}, window.__m360, { method: "triposr", tris: mesh.tris });
        setNote("خلص.");
      } catch (e) {
        const msg = String((e && e.message) || e);
        setNote(msg === "no-webgpu"
          ? "المتصفح ده مش بيدعم WebGPU، فالموديل الذكي مش هيشتغل عليه. جرّب كروم على الكمبيوتر، أو استخدم «واقعي» على الموبايل."
          : "الموديل الذكي ما اشتغلش: " + msg);
      } finally {
        btn.disabled = false;
      }
    });
  }
}
