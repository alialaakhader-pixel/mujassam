// Lite3D Pro — image → GLB, on-device. No server, no keys, no uploads.
import { buildMesh, depthMask } from "./mesh-core.js?v=232";
import { floodCutMask, shadeDetailField } from "./m360.js?v=232";
import { analyzePixels, cleanMesh, scaleDepth, STRATEGY } from "./engine111.js?v=232";
import { classifyObject, silhouetteFeatures, smartDepth, templateMesh, improveBackPixels, enhanceTexturePixels, smoothMesh, TYPE_AR } from "./engine112.js?v=232";
import { guidedDepthBytes, fillHoles, hollowLathe, applyMaskEdits, countMaskEdits, openMaskEditor, SAMPLES, sampleFile } from "./engine113.js?v=232";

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
    multiNote: "وضع فوتوجرامتري من غير AI: صوّر نفس الحاجة من ٨ لـ١٦ زاوية حوالينها (كل ٤٥ درجة، أو كل ٢٢٫٥ لو ١٦ صورة) — نفس الارتفاع والمسافة والإضاءة، خلفية سادة بلون مختلف عن الجسم، والجسم مالي الكادر. ارفعهم بالترتيب حوالين الجسم. كل زاوية زيادة = شكل وخامة أدق.",
    pick: "اختار صورة",
    q1: "سريع", q2: "متوازن", q3: "عالي",
    hist: "آخر اللي عملته",
    empty: "المجسم يظهر هنا بعد المعالجة",
    dl: "تحميل GLB", stl: "STL للطباعة", share: "مشاركة", rot: "دوران تلقائي", reset: "إعادة الزاوية",
    tips: "على موبايل ضعيف: اختار «سريع» واقفل باقي التطبيقات — المعالجة كلها على المعالج بتاعك.",
    foot: "مجاني للأبد · الصور مش بتطلع من جهازك · فوتوجرامتري من غير AI + WebGL",
    stages: ["تحميل ومعالجة الصور والتحليل الأولي", "قص الخلفية وخريطة عمق كلاسيكية (من غير AI)", "بناء الميش حسب نوع الجسم", "إسقاط الخامة وضبط UV", "تنظيف الميش وتقليل المثلثات", "تصدير GLB وSTL"],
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
    multiNote: "Photogrammetry, no AI: photograph the same subject from 8-16 angles around it (every 45 degrees, or 22.5 for 16) — same height, distance and light, a plain background that contrasts with the subject, subject filling the frame. Upload in order around it. Every extra angle sharpens shape and texture.",
    pick: "Choose photo",
    q1: "Fast", q2: "Balanced", q3: "Ultra",
    hist: "Recent",
    empty: "Your model appears here",
    dl: "Download GLB", stl: "STL (print)", share: "Share", rot: "Auto-rotate", reset: "Reset view",
    tips: "On a weak phone: pick Fast and close other apps — everything runs on your own CPU.",
    foot: "Free forever · Photos never leave your device · No-AI photogrammetry + WebGL",
    stages: ["Loading, preparing & initial analysis", "Background cut & classical depth (no AI)", "Building mesh by object type", "Texture projection & UV", "Mesh cleanup & decimation", "Exporting GLB & STL"],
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
// photogrammetry (no AI at all: flood-fill cut + silhouette carving + photo
// projection) is the default the user asked for; "ai" keeps the old
// depth-model + u2netp path as an explicit opt-in.
let buildMode = "photo"; // v111: classical engine only, no AI models at all
let cutSens = parseFloat(localStorage.getItem("l3d:sens") || "0.5");
if (!Number.isFinite(cutSens)) cutSens = 0.5;
const photoMode = () => buildMode !== "ai";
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
  if ($("stlBtn")) $("stlBtn").textContent = t.stl;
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
  if (viewer && viewer.shadow && viewer.scene) {
    viewer.scene.remove(viewer.shadow);
    viewer.shadow = null;
  }
  current = null;
  if ($("stlBtn")) $("stlBtn").setAttribute("aria-disabled", "true");
  $("empty").hidden = false;
  $("empty").textContent = I18N[lang].notSimple;
  $("dl").setAttribute("aria-disabled", "true");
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
  const coreUrl = new URL("./mesh-core.js?v=232", import.meta.url).href;
  const code = `
    self.onmessage = async (e) => {
      const { coreUrl, payload } = e.data;
      const core = await import(coreUrl);
      try {
        const mesh = payload.solid
          ? core.buildSolid(payload.depth, payload.dw, payload.dh, payload.mask, payload.segments, payload.thickness, payload.detail, !!payload.human, !!payload.flat)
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
    materials: [mesh && mesh.glass
      ? { pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0.0, roughnessFactor: 0.18 }, doubleSided: true, alphaMode: "BLEND" }
      : { pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0.0, roughnessFactor: 0.85 }, doubleSided: true }],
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

/* ---------- mask cleanup ---------- */
// Keep every component that is at least 2% of the largest and near it (hair,
// a separated arm, a handle): largest-only deleted real parts of the subject.
// Far small blobs are backdrop noise and still go.
function keepComponents(mask, w, h) {
  const n = w * h;
  const label = new Int32Array(n).fill(-1);
  const comps = [];
  const stack = new Int32Array(n);
  for (let start = 0; start < n; start += 1) {
    if (!mask[start] || label[start] !== -1) continue;
    const id = comps.length;
    let sp = 0; stack[sp++] = start; label[start] = id;
    let size = 0; let x0 = w; let x1 = -1; let y0 = h; let y1 = -1;
    while (sp) {
      const p = stack[--sp]; size += 1;
      const x = p % w; const y = (p - x) / w;
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = x + dx; const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const q = ny * w + nx;
          if (mask[q] && label[q] === -1) { label[q] = id; stack[sp++] = q; }
        }
      }
    }
    comps.push({ id, size, x0, x1, y0, y1 });
  }
  if (!comps.length) return new Uint8Array(n);
  comps.sort((a, b) => b.size - a.size);
  const big = comps[0];
  const near = Math.max(w, h) * 0.10;
  const keep = new Set([big.id]);
  for (const c of comps.slice(1)) {
    if (c.size < big.size * 0.02) continue;
    const dx = Math.max(0, Math.max(big.x0 - c.x1, c.x0 - big.x1));
    const dy = Math.max(0, Math.max(big.y0 - c.y1, c.y0 - big.y1));
    if (Math.hypot(dx, dy) <= near) keep.add(c.id);
  }
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i += 1) if (label[i] >= 0 && keep.has(label[i])) out[i] = 255;
  return out;
}
function morphMask(mask, w, h, dilate) {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      if (dilate) {
        out[i] = (mask[i] || (x > 0 && mask[i - 1]) || (x < w - 1 && mask[i + 1])
          || (y > 0 && mask[i - w]) || (y < h - 1 && mask[i + w])) ? 255 : 0;
      } else {
        out[i] = (mask[i] && (x === 0 || mask[i - 1]) && (x === w - 1 || mask[i + 1])
          && (y === 0 || mask[i - w]) && (y === h - 1 || mask[i + w])) ? 255 : 0;
      }
    }
  }
  return out;
}
// Clean without growing into the background: the old version dilated the mask
// by ~1.5% of the width, which pulled a halo of backdrop colour into every
// texture. Now: keep real components, close pinholes, fill interior holes,
// and only fill concave notches (a pixel with 3+ neighbours inside).
function cleanMask(mask, w, h, grow) {
  const n = w * h;
  let cur = keepComponents(mask, w, h);
  cur = morphMask(morphMask(cur, w, h, true), w, h, false); // close
  // holes inside the object become dents: flood the outside, fill the rest
  const outside = new Uint8Array(n);
  const stack = new Int32Array(n);
  let sp = 0;
  const push = (p) => { if (!cur[p] && !outside[p]) { outside[p] = 1; stack[sp++] = p; } };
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
  for (let i = 0; i < n; i += 1) if (!cur[i] && !outside[i]) cur[i] = 255;
  const rounds = Math.min(1, grow || 0);
  for (let r = 0; r < rounds; r += 1) {
    const nxt = Uint8Array.from(cur);
    for (let y = 1; y < h - 1; y += 1) {
      for (let x = 1; x < w - 1; x += 1) {
        const i = y * w + x;
        if (cur[i]) continue;
        const nb = (cur[i - 1] ? 1 : 0) + (cur[i + 1] ? 1 : 0) + (cur[i - w] ? 1 : 0) + (cur[i + w] ? 1 : 0);
        if (nb >= 3) nxt[i] = 255;
      }
    }
    cur = nxt;
  }
  return cur;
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
function personGeometry(m, rows) {
  const P = []; const N = []; const U = []; const I = [];
  // u runs with the ring angle: the front half of the texture is the photo, the
  // back half is its mirrored blur, so the two sides of the body always match.
  const pushV = (x, y, z, nx, ny, nz, row, u) => {
    P.push(x, y, z); N.push(nx, ny, nz);
    U.push(u === undefined ? 0.25 : u, 1 - (row + 0.5) / 8); // row 0 = atlas top; flipY + GLB flip agree on this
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
// Push foreground colours outward into the background (edge extension), so
// rim/side texels sample the object's own edge colour instead of the backdrop.
// Adapted from the user's own bleedEdges in their v47 copy.
function extendEdges(canvas, mask, mw, mh, reach) {
  const W = canvas.width; const H = canvas.height;
  const g = canvas.getContext("2d");
  let img;
  try { img = g.getImageData(0, 0, W, H); } catch (e) { return canvas; }
  const px = img.data;
  let cur = new Uint8Array(W * H);
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      cur[y * W + x] = mask[Math.min(mh - 1, Math.floor((y * mh) / H)) * mw + Math.min(mw - 1, Math.floor((x * mw) / W))] ? 1 : 0;
    }
  }
  // trust only pixels a couple of steps inside the cut: the outline itself
  // already carries background colour
  for (let p = 0; p < 2; p += 1) {
    const next = Uint8Array.from(cur);
    for (let i = W; i < cur.length - W; i += 1) {
      if (cur[i] && (!cur[i - 1] || !cur[i + 1] || !cur[i - W] || !cur[i + W])) next[i] = 0;
    }
    cur = next;
  }
  let edge = [];
  for (let i = 0; i < cur.length; i += 1) if (cur[i]) edge.push(i);
  const steps = reach || 28;
  for (let p = 0; p < steps && edge.length; p += 1) {
    const grown = [];
    for (const i of edge) {
      const x = i % W;
      const nb = [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W];
      for (const j of nb) {
        if (j < 0 || j >= cur.length || cur[j]) continue;
        cur[j] = 1;
        px[j * 4] = px[i * 4]; px[j * 4 + 1] = px[i * 4 + 1]; px[j * 4 + 2] = px[i * 4 + 2]; px[j * 4 + 3] = 255;
        grown.push(j);
      }
    }
    edge = grown;
  }
  g.putImageData(img, 0, 0);
  return canvas;
}
// two-panel texture for the inflated solid: left half = the photo with its
// edges extended, right half = the same mirrored and blurred (the back nobody
// photographed). buildSolid's UV is assumed two-panel always (front u in
// [0,.5], back u in [.5,1], v=1 at the photo top).

// v228: the obelisk carries a carved relief instead of the photo. Matte
// limestone under one even tone, and every incision is drawn twice - a shadow
// above and a highlight below - so the relief reads from shadow, not colour.
// Both atlas panels get the same relief, so all four shaft faces are identical.
// Line weights are sized for the screen: a face is only ~60 px wide in the
// viewer, so a 3 px groove disappears; 9 px grooves with a hard shadow read.
function obeliskAtlas(p) {
  // v237: the shaft is carved limestone, not a photo wrap. A photographed
  // obelisk face cropped and stretched over four faces gave hard seams and a
  // washed-out panel; the monument keeps the photo's stone tone and gets a
  // drawn relief instead - registers of incision, each line a shadow with a
  // highlight under it. Both panels are stamped from one offscreen face, so
  // the four sides are identical and no seam shows.
  const PANEL = 1024; const PLAIN = 64; const H = 2048;
  const c = document.createElement("canvas");
  c.width = PANEL * 2 + PLAIN; c.height = H;
  const g = c.getContext("2d", { willReadFrequently: true });

  // stone tone = the photograph's average colour inside the subject
  let tr = 198; let tg = 180; let tb = 152;
  const src = p && p.canvas ? p.canvas : null;
  if (src) {
    try {
      const sg = src.getContext("2d", { willReadFrequently: true });
      const d = sg.getImageData(0, 0, src.width, src.height).data;
      let r = 0; let gg = 0; let b = 0; let n = 0;
      for (let y = 0; y < src.height; y += 6) {
        for (let x = 0; x < src.width; x += 6) {
          if (p.mask && p.w && p.h) {
            const mx = Math.min(p.w - 1, Math.floor(x * p.w / src.width));
            const my = Math.min(p.h - 1, Math.floor(y * p.h / src.height));
            if (!p.mask[my * p.w + mx]) continue;
          }
          const o = (y * src.width + x) * 4;
          r += d[o]; gg += d[o + 1]; b += d[o + 2]; n += 1;
        }
      }
      if (n > 40) { tr = r / n; tg = gg / n; tb = b / n; }
    } catch (e) { /* tone sampling never blocks */ }
  }
  // pull the sampled tone toward limestone so a dark or colour-cast photo
  // still gives a stone monument instead of a painted one
  const mix = (v, t, k) => Math.round(v * (1 - k) + t * k);
  const R = Math.max(112, mix(tr, 182, 0.55));
  const G = Math.max(96, mix(tg, 162, 0.55));
  const B = Math.max(74, mix(tb, 130, 0.55));

  const face = document.createElement("canvas");
  face.width = PANEL; face.height = H;
  const f = face.getContext("2d", { willReadFrequently: true });

  // base stone, a touch darker toward the ground
  const grad = f.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, `rgb(${Math.min(255, R + 14)},${Math.min(255, G + 12)},${Math.min(255, B + 10)})`);
  grad.addColorStop(0.55, `rgb(${R},${G},${B})`);
  grad.addColorStop(1, `rgb(${Math.max(0, R - 16)},${Math.max(0, G - 15)},${Math.max(0, B - 13)})`);
  f.fillStyle = grad; f.fillRect(0, 0, PANEL, H);

  // fine grain
  let s = 20270101;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (let i = 0; i < 9000; i += 1) {
    const x = rnd() * PANEL; const y = rnd() * H; const r = 0.7 + rnd() * 2.2;
    const dark = rnd() > 0.5;
    f.fillStyle = dark ? "rgba(96,78,54,0.10)" : "rgba(255,248,232,0.10)";
    f.beginPath(); f.arc(x, y, r, 0, Math.PI * 2); f.fill();
  }

  // carved registers: a groove between bands, glyph cells inside each band
  const ink = (lw, a) => {
    f.lineCap = "round";
    f.strokeStyle = `rgba(38,26,12,${a})`; f.lineWidth = lw;
  };
  const lit = (lw, a) => {
    f.lineCap = "round";
    f.strokeStyle = `rgba(255,247,228,${a})`; f.lineWidth = lw;
  };
  const stroke = (pts, lw) => {
    ink(lw, 0.88);
    f.beginPath(); f.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i += 1) f.lineTo(pts[i][0], pts[i][1]);
    f.stroke();
    lit(Math.max(2, lw * 0.55), 0.42);
    f.beginPath(); f.moveTo(pts[0][0], pts[0][1] + lw * 0.55);
    for (let i = 1; i < pts.length; i += 1) f.lineTo(pts[i][0], pts[i][1] + lw * 0.55);
    f.stroke();
  };
  const BAND = 196; const GAP = 34; const MARGIN = 46;
  let y = MARGIN;
  while (y + BAND < H - 24) {
    // groove under the band
    stroke([[MARGIN * 0.5, y + BAND + GAP * 0.5], [PANEL - MARGIN * 0.5, y + BAND + GAP * 0.5]], 13);
    // glyph cells, 6 across, each a few incisions
    const COLS = 6; const cw = (PANEL - MARGIN * 2) / COLS;
    for (let cx = 0; cx < COLS; cx += 1) {
      const x0 = MARGIN + cx * cw + cw * 0.16;
      const w = cw * 0.68; const h = BAND * 0.62; const y0 = y + BAND * 0.16;
      const kind = Math.floor(rnd() * 5);
      if (kind === 0) {
        stroke([[x0 + w * 0.5, y0], [x0 + w * 0.5, y0 + h]], 12);
        stroke([[x0, y0 + h * 0.28], [x0 + w, y0 + h * 0.28]], 10);
      } else if (kind === 1) {
        stroke([[x0, y0 + h * 0.2], [x0 + w, y0 + h * 0.2], [x0 + w * 0.55, y0 + h]], 11);
      } else if (kind === 2) {
        stroke([[x0 + w * 0.15, y0], [x0 + w * 0.15, y0 + h], [x0 + w * 0.85, y0 + h], [x0 + w * 0.85, y0]], 11);
      } else if (kind === 3) {
        stroke([[x0, y0 + h * 0.5], [x0 + w * 0.35, y0], [x0 + w * 0.7, y0 + h * 0.5], [x0 + w, y0 + h * 0.1]], 11);
      } else {
        stroke([[x0 + w * 0.5, y0 + h * 0.12], [x0 + w * 0.18, y0 + h * 0.7], [x0 + w * 0.82, y0 + h * 0.7], [x0 + w * 0.5, y0 + h * 0.12]], 10);
      }
    }
    y += BAND + GAP;
  }
  // vertical border grooves so each face is framed
  stroke([[MARGIN * 0.45, 10], [MARGIN * 0.45, H - 10]], 14);
  stroke([[PANEL - MARGIN * 0.45, 10], [PANEL - MARGIN * 0.45, H - 10]], 14);

  g.drawImage(face, 0, 0);
  g.drawImage(face, PANEL, 0);
  // plain stone for the base and the pyramidion: dark half then light half
  g.fillStyle = `rgb(${Math.max(0, R - 30)},${Math.max(0, G - 28)},${Math.max(0, B - 24)})`;
  g.fillRect(PANEL * 2, 0, PLAIN / 2, H);
  g.fillStyle = `rgb(${Math.min(255, R + 18)},${Math.min(255, G + 16)},${Math.min(255, B + 14)})`;
  g.fillRect(PANEL * 2 + PLAIN / 2, 0, PLAIN / 2, H);
  return c;
}

function solidAtlas(p) {
  const W = p.canvas.width; const H = p.canvas.height;
  const front = document.createElement("canvas");
  front.width = W; front.height = H;
  front.getContext("2d").drawImage(p.canvas, 0, 0);
  if (p.m) extendEdges(front, p.m, p.w, p.h, 32);
  const out = document.createElement("canvas");
  out.width = W * 2; out.height = H;
  const g = out.getContext("2d");
  // v112 smart colour on the front, improved mirrored back (blurred,
  // desaturated, vignette) instead of a raw mirror stamp
  try {
    const fg = front.getContext("2d", { willReadFrequently: true });
    const fd = fg.getImageData(0, 0, W, H);
    fd.data.set(enhanceTexturePixels(fd.data, W, H));
    fg.putImageData(fd, 0, 0);
  } catch (e) { /* colour enhancement never blocks */ }
  g.drawImage(front, 0, 0);
  try {
    const fg = front.getContext("2d", { willReadFrequently: true });
    const fd = fg.getImageData(0, 0, W, H);
    const back = document.createElement("canvas");
    back.width = W; back.height = H;
    const bg = back.getContext("2d");
    const bd = bg.createImageData(W, H);
    bd.data.set(improveBackPixels(fd.data, W, H));
    bg.putImageData(bd, 0, 0);
    g.drawImage(back, W, 0);
  } catch (e) {
    g.save();
    try { g.filter = "blur(5px) brightness(1.04)"; } catch (e2) { /* plain mirror */ }
    g.translate(W * 2, 0); g.scale(-1, 1);
    g.drawImage(front, 0, 0);
    g.restore();
  }
  return out;
}
// One photo of a cup: a cup is turned, not inflated — revolve the
// silhouette's own half-width at every row, wrap the photo once across the
// front and mirror it on the back. A round, near-square silhouette is a
// plan view (shot from above): turn a cylinder whose height is estimated
// from its own diameter. (Merged from live gh-pages external work, v107.)
async function singleCupLathe(mask, w, h, canvas) {
  try {
    const BUILD2 = (import.meta.url.match(/[?&]v=([^&]+)/) || [])[1] || "0";
    const m3 = await import("./m360.js?v=" + BUILD2);
    let x0 = w; let x1 = -1; let y0 = h; let y1 = -1;
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        if (!mask[y * w + x]) continue;
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    if (x1 <= x0 || y1 <= y0) return null;
    let useMask = { m: mask, w, h };
    const bw = x1 - x0 + 1; const bh = y1 - y0 + 1;
    let plan = false;
    const sfPlan = silhouetteFeatures(mask, w, h);
    // a side-view mug with a handle is also near-square: only a filled,
    // symmetric disc is really a plan (top-down) view.
    // The silhouette test alone misses a glass mug on a table: its outline is
    // not a clean disc and the cut keeps some of the table. So read the picture
    // too: looking down into a cup, the middle of the silhouette is clearly
    // darker than its rim (the drink, the shadow inside).
    let darkCenter = 0;
    try {
      const pc = document.createElement("canvas");
      pc.width = w; pc.height = h;
      const pg = pc.getContext("2d", { willReadFrequently: true });
      pg.drawImage(canvas, 0, 0, w, h);
      const pdat = pg.getImageData(0, 0, w, h).data;
      const pcx = (x0 + x1) / 2; const pcy = (y0 + y1) / 2;
      const prad = Math.min(bw, bh) / 2;
      let cS = 0; let cN = 0; let rS = 0; let rN = 0;
      for (let y = y0; y <= y1; y += 2) {
        for (let x = x0; x <= x1; x += 2) {
          if (!mask[y * w + x]) continue;
          const dd = Math.hypot(x - pcx, y - pcy) / prad;
          const o = (y * w + x) * 4;
          const lum = 0.2126 * pdat[o] + 0.7152 * pdat[o + 1] + 0.0722 * pdat[o + 2];
          if (dd < 0.35) { cS += lum; cN += 1; } else if (dd > 0.6 && dd < 0.95) { rS += lum; rN += 1; }
        }
      }
      darkCenter = (cN && rN) ? ((rS / rN) - (cS / cN)) : 0;
    } catch (e) { darkCenter = 0; }
    const squareP = Math.abs(Math.log(Math.max(1e-3, bh / bw)));
    const looksDown = squareP < 0.35 && darkCenter > 12;
    window.__cupPlanWhy = { darkCenter: Math.round(darkCenter), squareP: Math.round(squareP * 100) / 100, fill: sfPlan ? Math.round(sfPlan.fill * 100) / 100 : null, sym: sfPlan ? Math.round(sfPlan.symmetry * 100) / 100 : null };
    if (looksDown || (bw > 8 && bh > 8 && bh / bw > 0.75 && bh / bw < 1.35 && sfPlan && sfPlan.fill > 0.68 && sfPlan.symmetry > 0.85)) {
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
      plan = true;
    }
    const g = m3.latheBody(useMask, { segments: 96, extent: 1 });
    if (!g || !g.indices || g.indices.length <= 300) return null;
    const P3 = g.positions; const U3 = g.uvs;
    for (let i = 0, j = 0; i < U3.length; i += 2, j += 3) {
      const th = Math.atan2(P3[j + 2], P3[j]);
      U3[i] = 0.5 - 0.5 * Math.cos(th);
    }
    const cc = document.createElement("canvas");
    cc.width = bw; cc.height = bh;
    const mc2 = document.createElement("canvas");
    mc2.width = w; mc2.height = h;
    mc2.getContext("2d").drawImage(canvas, 0, 0, w, h);
    cc.getContext("2d").drawImage(mc2, x0, y0, bw, bh, 0, 0, bw, bh);
    return { mesh: g, texCanvas: cc, plan };
  } catch (e) { return null; }
}
// v113 hollow lathe (engine-pro idea, vanilla): cup/vessel get a real
// opening and inner walls down to an inner floor instead of a closed lid.
// Same plan-view handling as singleCupLathe; fruit keeps the closed lathe.
async function hollowCupLathe(mask, w, h, canvas, flatEnds) {
  try {
    let x0 = w; let x1 = -1; let y0 = h; let y1 = -1;
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        if (!mask[y * w + x]) continue;
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    if (x1 <= x0 || y1 <= y0) return null;
    let useMask = mask; let uw = w; let uh = h; let plan = false;
    const bw = x1 - x0 + 1; const bh = y1 - y0 + 1;
    const sfPlan = silhouetteFeatures(mask, w, h);
    // a side-view mug with a handle is also near-square: only a filled,
    // symmetric disc is really a plan (top-down) view.
    // The silhouette test alone misses a glass mug on a table: its outline is
    // not a clean disc and the cut keeps some of the table. So read the picture
    // too: looking down into a cup, the middle of the silhouette is clearly
    // darker than its rim (the drink, the shadow inside).
    let darkCenter = 0;
    try {
      const pc = document.createElement("canvas");
      pc.width = w; pc.height = h;
      const pg = pc.getContext("2d", { willReadFrequently: true });
      pg.drawImage(canvas, 0, 0, w, h);
      const pdat = pg.getImageData(0, 0, w, h).data;
      const pcx = (x0 + x1) / 2; const pcy = (y0 + y1) / 2;
      const prad = Math.min(bw, bh) / 2;
      let cS = 0; let cN = 0; let rS = 0; let rN = 0;
      for (let y = y0; y <= y1; y += 2) {
        for (let x = x0; x <= x1; x += 2) {
          if (!mask[y * w + x]) continue;
          const dd = Math.hypot(x - pcx, y - pcy) / prad;
          const o = (y * w + x) * 4;
          const lum = 0.2126 * pdat[o] + 0.7152 * pdat[o + 1] + 0.0722 * pdat[o + 2];
          if (dd < 0.35) { cS += lum; cN += 1; } else if (dd > 0.6 && dd < 0.95) { rS += lum; rN += 1; }
        }
      }
      darkCenter = (cN && rN) ? ((rS / rN) - (cS / cN)) : 0;
    } catch (e) { darkCenter = 0; }
    const squareP = Math.abs(Math.log(Math.max(1e-3, bh / bw)));
    const looksDown = squareP < 0.35 && darkCenter > 12;
    window.__cupPlanWhy = { darkCenter: Math.round(darkCenter), squareP: Math.round(squareP * 100) / 100, fill: sfPlan ? Math.round(sfPlan.fill * 100) / 100 : null, sym: sfPlan ? Math.round(sfPlan.symmetry * 100) / 100 : null };
    if (looksDown || (bw > 8 && bh > 8 && bh / bw > 0.75 && bh / bw < 1.35 && sfPlan && sfPlan.fill > 0.68 && sfPlan.symmetry > 0.85)) {
      // a photo taken from above says nothing about the height, so build the
      // shape a cup actually has: straight sides with a slight taper, not the
      // ball an ellipse profile gives. The wall follows the mask row by row.
      const cupTpl = cupTemplate(x0, y0, bw, bh, canvas, mask, w, h);
      if (cupTpl) { window.__cupPlanWhy.tpl = "cup-template"; return cupTpl; }
      const dia = Math.max(bw, bh);
      const hh = Math.round(dia * 0.95);
      const synth = new Uint8Array(dia * hh);
      for (let y = 0; y < hh; y += 1) {
        const t = y / (hh - 1);
        const rw = (dia / 2) * (1 - 0.14 * t);
        for (let x = 0; x < dia; x += 1) {
          if (Math.abs(x - dia / 2) <= rw) synth[y * dia + x] = 255;
        }
      }
      useMask = synth; uw = dia; uh = hh; plan = true;
    }
    const hl = hollowLathe(useMask, uw, uh, { segments: 96, flatEnds: !!flatEnds });
    if (!hl || hl.mesh.indices.length <= 300) return null;
    const cc = document.createElement("canvas");
    cc.width = bw; cc.height = bh;
    const mc2 = document.createElement("canvas");
    mc2.width = w; mc2.height = h;
    mc2.getContext("2d").drawImage(canvas, 0, 0, w, h);
    cc.getContext("2d").drawImage(mc2, x0, y0, bw, bh, 0, 0, bw, bh);
    return { mesh: hl.mesh, texCanvas: cc, plan, hollow: hl };
  } catch (e) { return null; }
}

// v179 cup template (plan view): a photo taken from above says nothing about
// height, so the shape is built from a cup's own proportions — a straight,
// slightly tapered wall and a flat lid that carries the photo (looking down
// IS the photo's view). The wall takes one colour sampled from the photo's
// rim, so the picture never smears around the sides the way a wrapped photo
// does. Every pixel of the atlas is opaque: nothing can look cut open.
function cupTemplate(px0, py0, bw, bh, canvas, mask, mw, mh) {
  // the mask box is loose (it keeps table and shadow), so the cup is taken as
  // the disc with the mask's own area, centred on the mask's own centroid:
  // radius = sqrt(area/pi). That crops to the cup, not to the box.
  if (mask && mw) {
    let ax = 0; let ay = 0; let an = 0;
    for (let y = 0; y < mh; y += 1) {
      for (let x = 0; x < mw; x += 1) {
        if (!mask[y * mw + x]) continue;
        ax += x; ay += y; an += 1;
      }
    }
    if (an > 100) {
      const cx = ax / an; const cy = ay / an;
      let r = Math.sqrt(an / Math.PI);
      // the mask keeps table and shadow, so the area radius is too big. Find
      // the cup's own rim instead: walk out from the centre in rings and stop
      // where the ring's brightness jumps (the cup ends, the table starts).
      try {
        const sc = document.createElement("canvas");
        sc.width = mw; sc.height = mh;
        const sg = sc.getContext("2d", { willReadFrequently: true });
        sg.drawImage(canvas, 0, 0, mw, mh);
        const sd = sg.getImageData(0, 0, mw, mh).data;
        const ringLum = (rr) => {
          let sum = 0; let cnt = 0;
          for (let a = 0; a < 360; a += 6) {
            const x = Math.round(cx + Math.cos((a * Math.PI) / 180) * rr);
            const y = Math.round(cy + Math.sin((a * Math.PI) / 180) * rr);
            if (x < 0 || y < 0 || x >= mw || y >= mh) continue;
            const o = (y * mw + x) * 4;
            sum += 0.2126 * sd[o] + 0.7152 * sd[o + 1] + 0.0722 * sd[o + 2];
            cnt += 1;
          }
          return cnt ? sum / cnt : null;
        };
        let prev = ringLum(Math.max(6, r * 0.35));
        let found = 0;
        for (let rr = Math.max(8, r * 0.4); rr <= r * 1.25; rr += Math.max(2, r * 0.03)) {
          const cur = ringLum(rr);
          if (cur === null || prev === null) { prev = cur; continue; }
          if (Math.abs(cur - prev) > 9 && rr > r * 0.45) { found = rr; break; }
          prev = cur;
        }
        if (found > 12) r = found;
      } catch (e) { /* keep the area radius */ }
      const side = Math.round(r * 2);
      if (side > 12) {
        const nx = Math.round(cx - side / 2); const ny = Math.round(cy - side / 2);
        px0 = nx; py0 = ny; bw = side; bh = side;
        window.__cupCrop = { cx: Math.round(cx), cy: Math.round(cy), r: Math.round(r), side };
      }
    }
  }
  const cc = document.createElement("canvas");
  cc.width = bw; cc.height = bh;
  const mc = document.createElement("canvas");
  mc.width = canvas.width; mc.height = canvas.height;
  mc.getContext("2d").drawImage(canvas, 0, 0, canvas.width, canvas.height);
  cc.getContext("2d").drawImage(mc, px0, py0, bw, bh, 0, 0, bw, bh);
  const cg = cc.getContext("2d", { willReadFrequently: true });
  let dat;
  try { dat = cg.getImageData(0, 0, bw, bh).data; } catch (e) { dat = null; }
  // rim colour: the outer band of the crop is the cup's own wall
  let rs = 0; let gs = 0; let bs = 0; let n = 0;
  if (dat) {
    const cx = bw / 2; const cy = bh / 2; const rr = Math.min(bw, bh) / 2;
    for (let y = 0; y < bh; y += 2) {
      for (let x = 0; x < bw; x += 2) {
        const d = Math.hypot(x - cx, y - cy) / rr;
        if (d < 0.62 || d > 0.94) continue;
        const o = (y * bw + x) * 4;
        if (dat[o + 3] < 200) continue;
        rs += dat[o]; gs += dat[o + 1]; bs += dat[o + 2]; n += 1;
      }
    }
  }
  if (!n) { rs = 214; gs = 214; bs = 218; n = 1; }
  const base = [Math.round(rs / n), Math.round(gs / n), Math.round(bs / n)];
  const shade = (k) => `rgb(${Math.round(base[0] * k)},${Math.round(base[1] * k)},${Math.round(base[2] * k)})`;
  // atlas: photo in the top-right square, a vertical wall gradient strip on the
  // left, everything else filled with the rim colour so no uv can land on air
  const AT = 1024;
  const PH = 717; // photo square, uv [0.30,1] on both axes
  const at = document.createElement("canvas");
  at.width = AT; at.height = AT;
  const ag = at.getContext("2d");
  ag.fillStyle = shade(0.92);
  ag.fillRect(0, 0, AT, AT);
  ag.drawImage(cc, AT - PH, 0, PH, PH);
  // wall colour: a glass wall is not the beige of the table it stands on. Take
  // the rim band, pull it towards a neutral cool white, and let the highlight
  // strip below do the rest of the work.
  const lum0 = 0.2126 * base[0] + 0.7152 * base[1] + 0.0722 * base[2];
  const wallBase = [
    Math.max(0, Math.min(255, Math.round(base[0] * 0.35 + lum0 * 0.97 * 0.65))),
    Math.max(0, Math.min(255, Math.round(base[1] * 0.35 + lum0 * 1.00 * 0.65))),
    Math.max(0, Math.min(255, Math.round(base[2] * 0.35 + lum0 * 1.07 * 0.65))),
  ];
  const WX = 8; const WW = 96;
  // normalise the wall to a mid tone first, so the highlight has headroom:
  // a near-white base clips and the wall goes flat again
  const lumW = 0.2126 * wallBase[0] + 0.7152 * wallBase[1] + 0.0722 * wallBase[2];
  const nrm = Math.min(1, Math.max(0.45, 168 / Math.max(1, lumW)));
  for (let i = 0; i < 3; i += 1) {
    wallBase[i] = Math.max(0, Math.min(255, Math.round(wallBase[i] * nrm)));
  }
  // v195: transparency was tried and reverted. With nothing behind the cup a
  // BLEND wall just renders dark, which reads as a black bucket - worse than
  // the flat wall it replaced. The wall stays opaque; the glass has to come
  // from contrast and reflection inside the texture, not from alpha.
  for (let i = 0; i < WW; i += 1) {
    const u = i / (WW - 1);
    // v196: glass is painted, not blended. ONE sharp specular on one side only
    // (two made it look like a painted drum), and a cool tint where the wall
    // falls into shadow, because a warm grey wall reads as a bucket.
    const hi = 1.55 * Math.exp(-Math.pow((u - 0.27) / 0.055, 2))
      + 0.22 * Math.exp(-Math.pow((u - 0.62) / 0.16, 2));
    const k = 0.46 + hi;
    const cool = Math.max(0, 1 - hi) * 12;
    ag.fillStyle = `rgb(${Math.min(255, Math.round(wallBase[0] * k))},${Math.min(255, Math.round(wallBase[1] * k + cool * 0.35))},${Math.min(255, Math.round(wallBase[2] * k + cool))})`;
    ag.fillRect(WX + i, 0, 1, AT);
  }
  // a thin bright rim at the very top of the wall: the cut edge of the glass
  ag.fillStyle = "rgba(248,252,255,0.92)";
  ag.fillRect(WX, AT * 0.055, WW, AT * 0.022);
  ag.fillStyle = "rgba(210,224,236,0.55)";
  ag.fillRect(WX, AT * 0.078, WW, AT * 0.012);
  // a thick dark line at the base: a glass bottom is thicker and darker
  ag.fillStyle = "rgba(38,44,52,0.78)";
  ag.fillRect(WX, AT * 0.905, WW, AT * 0.032);
  ag.fillStyle = "rgba(120,134,148,0.45)";
  ag.fillRect(WX, AT * 0.885, WW, AT * 0.018);
  const grad = ag.createLinearGradient(0, 0, 0, AT);
  grad.addColorStop(0, "rgba(255,255,255,0.18)");
  grad.addColorStop(0.5, "rgba(0,0,0,0)");
  grad.addColorStop(1, "rgba(0,0,0,0.28)");
  ag.fillStyle = grad;
  ag.fillRect(WX, 0, WW, AT);
  const S = 96;
  const hgt = 0.95; const rTop = 0.5; const rBot = 0.47;
  const WALL = 16;
  const ringsDef = [{ r: 0, y: -hgt / 2, kind: "flat" }, { r: rBot, y: -hgt / 2, kind: "flat" }];
  for (let i = 1; i <= WALL; i += 1) {
    const t = i / WALL;
    ringsDef.push({ r: rBot + (rTop - rBot) * t, y: -hgt / 2 + hgt * t, kind: "wall", t });
  }
  // the lid is concentric rings, not one fan from the centre: a fan left a
  // hairline gap along its first wedge that showed as a dark line on the photo
  const LIDR = 6;
  for (let i = 0; i <= LIDR; i += 1) {
    ringsDef.push({ r: rTop * (1 - i / LIDR), y: hgt / 2, kind: "lid" });
  }
  const pos = []; const uv = []; const idx = []; const rings = [];
  const U0 = 0.30; const SPAN = 0.70;
  for (const rd of ringsDef) {
    const start = pos.length / 3;
    const count = rd.r === 0 ? 1 : S + 1;
    for (let j = 0; j < count; j += 1) {
      const th = (j / S) * Math.PI * 2;
      const x = Math.sin(th) * rd.r; const z = Math.cos(th) * rd.r;
      pos.push(x, rd.y, z);
      if (rd.kind === "lid") {
        // the crop is the mask bbox, so the cup is the circle inside it: sample
        // that circle, never the table around it
        const f = rd.r === 0 ? 0 : Math.hypot(x, z) / rTop;
        const ang = Math.atan2(x, z);
        uv.push(U0 + SPAN * (0.5 + 0.5 * f * Math.sin(ang)), U0 + SPAN * (0.5 + 0.5 * f * Math.cos(ang)));
      } else if (rd.kind === "wall") {
        // u runs around the wall so the highlight strip lands as a reflection,
        // not as one flat colour repeated on every vertex
        const uu = th / (Math.PI * 2);
        uv.push((WX + 2 + uu * (WW - 4)) / AT, 0.06 + 0.88 * rd.t);
      } else {
        uv.push((WX + 2 + 0.5 * (WW - 4)) / AT, 0.02);
      }
    }
    rings.push({ start, count });
  }
  const vert = (i, j) => rings[i].start + (rings[i].count === 1 ? 0 : j);
  for (let i = 0; i < ringsDef.length - 1; i += 1) {
    for (let j = 0; j < S; j += 1) {
      const a = vert(i, j); const b = vert(i, j + 1); const c = vert(i + 1, j + 1); const d = vert(i + 1, j);
      if (a !== b && b !== c) idx.push(a, b, c);
      if (a !== c && c !== d) idx.push(a, c, d);
    }
  }
  const positions = new Float32Array(pos);
  const indices = new Uint32Array(idx);
  // smooth normals: duplicated rings keep the lid edge and the base rim crisp
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3; const b = indices[i + 1] * 3; const c = indices[i + 2] * 3;
    const ux = positions[b] - positions[a]; const uy = positions[b + 1] - positions[a + 1]; const uz = positions[b + 2] - positions[a + 2];
    const vx = positions[c] - positions[a]; const vy = positions[c + 1] - positions[a + 1]; const vz = positions[c + 2] - positions[a + 2];
    const nx = uy * vz - uz * vy; const ny = uz * vx - ux * vz; const nz = ux * vy - uy * vx;
    normals[a] += nx; normals[a + 1] += ny; normals[a + 2] += nz;
    normals[b] += nx; normals[b + 1] += ny; normals[b + 2] += nz;
    normals[c] += nx; normals[c + 1] += ny; normals[c + 2] += nz;
  }
  for (let i = 0; i < normals.length; i += 3) {
    const l = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    normals[i] /= l; normals[i + 1] /= l; normals[i + 2] /= l;
  }
  if (!indices.length) return null;
  return {
    mesh: { positions, uvs: new Float32Array(uv), indices, normals, closed: true, template: "cup" },
    texCanvas: at,
    plan: true,
    hollow: { openingRadius: +(rTop * 0.92).toFixed(3), outerTopRadius: rTop, wall: 0.04, innerFloorY: 0.02 },
  };
}

// v180 box template: a carton is the one shape a photo already describes
// completely — a rectangle with a thickness. Extruding the cut followed the
// shadow on the floor and left torn teeth along the bottom, so the box is
// built as a box: six flat faces with correct winding, the photo on the front,
// its own edge columns on the sides and its own edge rows on the lid and base.
// The atlas is filled edge to edge with the photo's own colours, so no face
// can sample transparent pixels and look cut open.
// v190: a carton is a mathematical box, not an extracted silhouette.
// The photo is only a texture: trim the plain background off it (corner colour),
// take the front face's aspect from that trim, and give the box a real depth.
// No depth model, no mask, no extrude - the box is right on the first try.
function regularBoxPhoto(canvas, ratio, hRatio) {
  const cw = canvas.width; const chh = canvas.height;
  const mc = document.createElement("canvas");
  mc.width = cw; mc.height = chh;
  const mg = mc.getContext("2d", { willReadFrequently: true });
  mg.drawImage(canvas, 0, 0);
  let px = null;
  try { px = mg.getImageData(0, 0, cw, chh).data; } catch (e) { px = null; }
  let x0 = 0; let y0 = 0; let x1 = cw - 1; let y1 = chh - 1;
  let trimmed = false;
  if (px) {
    const col = (x, y) => { const i = (y * cw + x) * 4; return [px[i], px[i + 1], px[i + 2]]; };
    const cs = [col(0, 0), col(cw - 1, 0), col(0, chh - 1), col(cw - 1, chh - 1)];
    const bg = [0, 1, 2].map((k) => { const v = cs.map((c) => c[k]).sort((a, b) => a - b); return (v[1] + v[2]) / 2; });
    const near = (c) => Math.abs(c[0] - bg[0]) + Math.abs(c[1] - bg[1]) + Math.abs(c[2] - bg[2]) < 72;
    let nx0 = cw; let ny0 = chh; let nx1 = -1; let ny1 = -1;
    for (let y = 0; y < chh; y += 2) {
      for (let x = 0; x < cw; x += 2) {
        const i = (y * cw + x) * 4;
        if (px[i + 3] < 40) continue;
        if (near([px[i], px[i + 1], px[i + 2]])) continue;
        if (x < nx0) nx0 = x; if (x > nx1) nx1 = x;
        if (y < ny0) ny0 = y; if (y > ny1) ny1 = y;
      }
    }
    // only trust the trim when it leaves a real rectangle and is not the whole frame
    if (nx1 > nx0 + 16 && ny1 > ny0 + 16 && (nx1 - nx0) < cw - 4) {
      x0 = nx0; y0 = ny0; x1 = nx1; y1 = ny1; trimmed = true;
    }
  }
  const bw = Math.max(8, x1 - x0 + 1); const bh = Math.max(8, y1 - y0 + 1);
  const cc = document.createElement("canvas");
  cc.width = bw; cc.height = bh;
  const cg = cc.getContext("2d", { willReadFrequently: true });
  cg.drawImage(mc, x0, y0, bw, bh, 0, 0, bw, bh);
  const AT = 1024;
  const at = document.createElement("canvas");
  at.width = AT; at.height = AT;
  const ag = at.getContext("2d");
  let rs = 0; let gs = 0; let bs = 0; let n = 0;
  try {
    const d0 = cg.getImageData(0, 0, bw, bh).data;
    for (let i = 0; i < d0.length; i += 16) {
      if (d0[i + 3] < 200) continue;
      rs += d0[i]; gs += d0[i + 1]; bs += d0[i + 2]; n += 1;
    }
  } catch (e) { n = 0; }
  if (!n) { rs = 200; gs = 200; bs = 200; n = 1; }
  const body = `rgb(${Math.round(rs / n)},${Math.round(gs / n)},${Math.round(bs / n)})`;
  ag.fillStyle = body;
  ag.fillRect(0, 0, AT, AT);
  const PW = 700;
  const PHt = Math.max(48, Math.min(960, Math.round(PW * (bh / bw))));
  ag.drawImage(cc, 0, 0, PW, PHt);                                       // front: the carton's own rectangle
  const colW = 30;
  // v192: sides and lid are the carton's own body colour, not the photo's
  // outer 3px (that is background, and it made the box look like painted glass)
  const rowY = PHt + 6;
  const rowH = 30;
  ag.fillStyle = `rgb(${Math.min(255, Math.round(rs / n) + 14)},${Math.min(255, Math.round(gs / n) + 14)},${Math.min(255, Math.round(bs / n) + 14)})`;
  ag.fillRect(0, rowY, PW, rowH);                                        // lid: a touch lighter
  ag.fillStyle = `rgb(${Math.round(rs / n)},${Math.round(gs / n)},${Math.round(bs / n)})`;
  ag.fillRect(PW, 0, colW * 2, PHt);                                     // sides: body colour
  ag.fillRect(0, rowY + rowH + 4, PW, rowH);                             // base
  ag.globalAlpha = 0.26; ag.fillStyle = "#0a0d14"; ag.fillRect(PW, 0, colW * 2, PHt);
  ag.globalAlpha = 0.14; ag.fillRect(0, rowY + rowH + 4, PW, rowH);
  ag.globalAlpha = 0.05; ag.fillRect(0, rowY, PW, rowH);
  ag.globalAlpha = 1;
  const rect = (X, Y, Wp, Hp) => ({ X, Y, Wp, Hp });
  const photoR = rect(0, 0, PW, PHt);
  const leftR = rect(PW, 0, colW, PHt);
  const rightR = rect(PW + colW, 0, colW, PHt);
  const topR = rect(0, rowY, PW, rowH);
  const botR = rect(0, rowY + rowH + 4, PW, rowH);
  const W = 1;
  // real carton proportions, not the photo's: 1.2 x 0.62 x 0.46 for a box.
  // The photo is a texture; letting it set the height is what made a slab.
  const H = Math.max(0.2, Math.min(1.8, hRatio || 0.52));
  const D = Math.max(0.08, ratio || 0.45);
  const pos = []; const nor = []; const uv = []; const idx = [];
  const uvOf = (r, s, t) => [(r.X + s * r.Wp) / AT, 1 - (r.Y + (1 - t) * r.Hp) / AT];
  const face = (nn, c, t1, t2, a, b, r) => {
    const base = pos.length / 3;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const s = (sx + 1) / 2; const t = (sy + 1) / 2;
      pos.push(c[0] + t1[0] * a * sx + t2[0] * b * sy,
               c[1] + t1[1] * a * sx + t2[1] * b * sy,
               c[2] + t1[2] * a * sx + t2[2] * b * sy);
      nor.push(nn[0], nn[1], nn[2]);
      const u = uvOf(r, s, t);
      uv.push(u[0], u[1]);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  face([0, 0, 1], [0, 0, D / 2], [1, 0, 0], [0, 1, 0], W / 2, H / 2, photoR);
  face([0, 0, -1], [0, 0, -D / 2], [-1, 0, 0], [0, 1, 0], W / 2, H / 2, photoR);
  face([1, 0, 0], [W / 2, 0, 0], [0, 0, -1], [0, 1, 0], D / 2, H / 2, rightR);
  face([-1, 0, 0], [-W / 2, 0, 0], [0, 0, 1], [0, 1, 0], D / 2, H / 2, leftR);
  face([0, 1, 0], [0, H / 2, 0], [1, 0, 0], [0, 0, -1], W / 2, D / 2, topR);
  face([0, -1, 0], [0, -H / 2, 0], [1, 0, 0], [0, 0, 1], W / 2, D / 2, botR);
  return {
    mesh: {
      positions: new Float32Array(pos), normals: new Float32Array(nor),
      uvs: new Float32Array(uv), indices: new Uint32Array(idx), closed: true, template: "box",
    },
    texCanvas: at,
    dims: { W, H, D, bw, bh, trimmed },
  };
}

function boxTemplate2(px0, py0, bw, bh, canvas, ratio) {
  const cc = document.createElement("canvas");
  cc.width = bw; cc.height = bh;
  const mc = document.createElement("canvas");
  mc.width = canvas.width; mc.height = canvas.height;
  mc.getContext("2d").drawImage(canvas, 0, 0, canvas.width, canvas.height);
  cc.getContext("2d").drawImage(mc, px0, py0, bw, bh, 0, 0, bw, bh);
  const AT = 1024;
  const at = document.createElement("canvas");
  at.width = AT; at.height = AT;
  const ag = at.getContext("2d");
  // base fill: the photo's average colour, opaque everywhere
  let rs = 0; let gs = 0; let bs = 0; let n = 0;
  try {
    const d0 = cc.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, bw, bh).data;
    for (let i = 0; i < d0.length; i += 16) {
      if (d0[i + 3] < 200) continue;
      rs += d0[i]; gs += d0[i + 1]; bs += d0[i + 2]; n += 1;
    }
  } catch (e) { n = 0; }
  if (!n) { rs = 200; gs = 200; bs = 200; n = 1; }
  ag.fillStyle = `rgb(${Math.round(rs / n)},${Math.round(gs / n)},${Math.round(bs / n)})`;
  ag.fillRect(0, 0, AT, AT);
  const PW = 640;
  const PHt = Math.max(64, Math.min(960, Math.round(PW * (bh / bw))));
  ag.drawImage(cc, 0, 0, PW, PHt);              // front face: the photo itself
  const colW = 26;
  ag.drawImage(cc, 0, 0, 3, bh, PW, 0, colW, PHt);                     // left edge
  ag.drawImage(cc, Math.max(0, bw - 3), 0, 3, bh, PW + colW, 0, colW, PHt); // right edge
  const rowY = PHt + 6;
  const rowH = 26;
  ag.drawImage(cc, 0, 0, bw, 3, 0, rowY, PW, rowH);                    // top edge
  ag.drawImage(cc, 0, Math.max(0, bh - 3), bw, 3, 0, rowY + rowH + 4, PW, rowH); // bottom edge
  // a little shading so the sides and the base read as turns, not as stickers
  ag.globalAlpha = 0.22; ag.fillStyle = "#0a0d14";
  ag.fillRect(PW, 0, colW * 2, PHt);
  ag.globalAlpha = 0.16;
  ag.fillRect(0, rowY + rowH + 4, PW, rowH);
  ag.globalAlpha = 0.06;
  ag.fillRect(0, rowY, PW, rowH);
  ag.globalAlpha = 1;
  const rect = (X, Y, Wp, Hp) => ({ X, Y, Wp, Hp });
  const photoR = rect(0, 0, PW, PHt);
  const leftR = rect(PW, 0, colW, PHt);
  const rightR = rect(PW + colW, 0, colW, PHt);
  const topR = rect(0, rowY, PW, rowH);
  const botR = rect(0, rowY + rowH + 4, PW, rowH);
  const W = 1; const H = bh / bw; const D = Math.max(0.08, ratio || 0.4);
  const pos = []; const nor = []; const uv = []; const idx = [];
  const uvOf = (r, s, t) => [(r.X + s * r.Wp) / AT, 1 - (r.Y + (1 - t) * r.Hp) / AT];
  const face = (n, c, t1, t2, a, b, r) => {
    const base = pos.length / 3;
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const [sx, sy] of corners) {
      const s = (sx + 1) / 2; const t = (sy + 1) / 2;
      pos.push(c[0] + t1[0] * a * sx + t2[0] * b * sy,
               c[1] + t1[1] * a * sx + t2[1] * b * sy,
               c[2] + t1[2] * a * sx + t2[2] * b * sy);
      nor.push(n[0], n[1], n[2]);
      const [uu, vv] = uvOf(r, s, t);
      uv.push(uu, vv);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  face([0, 0, 1], [0, 0, D / 2], [1, 0, 0], [0, 1, 0], W / 2, H / 2, photoR);
  face([0, 0, -1], [0, 0, -D / 2], [-1, 0, 0], [0, 1, 0], W / 2, H / 2, photoR);
  face([1, 0, 0], [W / 2, 0, 0], [0, 0, -1], [0, 1, 0], D / 2, H / 2, rightR);
  face([-1, 0, 0], [-W / 2, 0, 0], [0, 0, 1], [0, 1, 0], D / 2, H / 2, leftR);
  face([0, 1, 0], [0, H / 2, 0], [1, 0, 0], [0, 0, -1], W / 2, D / 2, topR);
  face([0, -1, 0], [0, -H / 2, 0], [1, 0, 0], [0, 0, 1], W / 2, D / 2, botR);
  return {
    mesh: {
      positions: new Float32Array(pos), normals: new Float32Array(nor),
      uvs: new Float32Array(uv), indices: new Uint32Array(idx), closed: true, template: "box",
    },
    texCanvas: at,
  };
}

// A carton is the one shape a photo already tells us completely: a rectangle
// with a thickness. Extruding the cut instead gave torn teeth along the bottom
// because the cut follows the shadow on the floor, so a box is built as a box:
// six flat faces, the photo on the front, its own edge columns on the sides and
// its own top/bottom rows on the lid and base.
function boxTemplate(mask, w, h, ratio) {
  let x0 = w; let x1 = -1; let y0 = h; let y1 = -1;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (!mask[y * w + x]) continue;
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  if (x1 <= x0 || y1 <= y0) return null;
  const bw = x1 - x0 + 1; const bh = y1 - y0 + 1;
  const W3 = Math.max(0.2, bw / bh); const H3 = 1;
  const D3 = Math.max(0.08, Math.min(1.6, W3) * (ratio || 0.4));
  const hx = W3 / 2; const hy = H3 / 2; const hz = D3 / 2;
  // the photo crop, in uv space of the atlas solidAtlas builds
  const u0 = x0 / w; const u1 = (x1 + 1) / w;
  const v0 = 1 - (y1 + 1) / h; const v1 = 1 - y0 / h;
  const ew = Math.max(0.004, 0.02 * (u1 - u0)); // side sliver of the photo
  const eh = Math.max(0.004, 0.02 * (v1 - v0));
  const pos = []; const nrm = []; const uv = []; const idx = [];
  const quad = (a, b, c, d, n, uvs) => {
    const start = pos.length / 3;
    [a, b, c, d].forEach((p) => { pos.push(p[0], p[1], p[2]); nrm.push(n[0], n[1], n[2]); });
    uvs.forEach((t) => uv.push(t[0], t[1]));
    // both windings: a face must never vanish because of the renderer's
    // culling order, and a box has few enough faces for the cost to be nil
    idx.push(start, start + 1, start + 2, start, start + 2, start + 3);
    idx.push(start, start + 2, start + 1, start, start + 3, start + 2);
  };
  // front (z+): the picture, upright
  quad([-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz], [0, 0, 1],
    [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
  // back (z-): the same picture, mirrored so text reads right from that side
  quad([hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz], [0, 0, -1],
    [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
  // right (x+): the photo's right edge column
  quad([hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz], [1, 0, 0],
    [[u1 - ew, v0], [u1, v0], [u1, v1], [u1 - ew, v1]]);
  // left (x-)
  quad([-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz], [-1, 0, 0],
    [[u0 + ew, v0], [u0, v0], [u0, v1], [u0 + ew, v1]]);
  // top (y+): the photo's top row
  quad([-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz], [0, 1, 0],
    [[u0, v1 - eh], [u1, v1 - eh], [u1, v1], [u0, v1]]);
  // bottom (y-)
  quad([-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz], [0, -1, 0],
    [[u0, v0], [u1, v0], [u1, v0 + eh], [u0, v0 + eh]]);
  return { positions: new Float32Array(pos), normals: new Float32Array(nrm), uvs: new Float32Array(uv), indices: new Uint32Array(idx), closed: true };
}

// Prepare one photo for atlas bands: outside the silhouette every pixel takes
// its row's own average colour, so bands never sample the backdrop.
function atlasSource(p) {
  const m = p.m; const w = p.w; const h = p.h;
  let x0 = w; let x1 = -1; let y0 = h; let y1 = -1;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (!m[y * w + x]) continue;
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  if (x1 < x0 || y1 < y0) return null;
  const src = document.createElement("canvas");
  src.width = w; src.height = h;
  const sg = src.getContext("2d");
  sg.drawImage(p.canvas, 0, 0, w, h);
  let dat = null;
  try { dat = sg.getImageData(0, 0, w, h); } catch (e) { return null; }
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
    const ar = Math.round(r / n); const ag = Math.round(gg / n); const ab = Math.round(b / n);
    for (let x = 0; x < w; x += 1) {
      if (m[y * w + x]) continue;
      const k = (y * w + x) * 4;
      d[k] = ar; d[k + 1] = ag; d[k + 2] = ab; d[k + 3] = 255;
    }
  }
  sg.putImageData(dat, 0, 0);
  return { src, data: d, x0, x1, y0, y1, bw: x1 - x0 + 1, Hpx: y1 - y0 + 1, w, h, m };
}
// The body's texture is the photo itself, not five flat swatches: one row per
// part, the front half of each row is the real pixels (so the face lands on
// the face). The back half is a real back photo's bands when one was given
// (mirrored: seen from behind, left and right swap), otherwise the front band
// mirrored, blurred and lifted so no cut line shows where the halves meet.
// Row 0 is the top strip of the canvas; geometry v = 1-(row+.5)/8 matches it
// under the viewer's flipY and writeGlb's glTF v-flip.
function personAtlas(p, backP, bandsIn) {
  const RH = 64; const ROWS = 8; const FW = 512; const W = FW * 2;
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = RH * ROWS;
  const g = cv.getContext("2d");
  g.fillStyle = "#b8b2aa"; g.fillRect(0, 0, W, cv.height);
  const front = atlasSource(p);
  if (!front) return cv;
  const back = backP && backP.canvas && backP.m ? atlasSource(backP) : null;
  const bands = bandsIn || [[0.03, 0.11], [0.0, 0.05], [0.18, 0.45], [0.55, 0.90], [0.94, 1.0], [0.12, 0.20], [0.45, 0.62], [0.62, 0.80]];
  // hair is the darkest cluster at the top of the figure. Averaging that band
  // instead caught the white margin of a photo card and gave the model a white
  // helmet, so the hair row is the darkest quarter of the top band, flat.
  let hairRGB = null;
  {
    const { m, w, h, x0, x1, y0, Hpx, data: d } = front;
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
  const drawBand = (S, bf, row, rightHalf, mirror, blur) => {
    const ya = Math.max(0, Math.round(S.y0 + S.Hpx * bf[0]));
    const yb = Math.min(S.h - 1, Math.round(S.y0 + S.Hpx * bf[1]));
    const bh = Math.max(2, yb - ya + 1);
    g.save();
    if (blur) { try { g.filter = "blur(6px) brightness(1.05)"; } catch (e) { /* plain */ } }
    if (mirror) {
      // draw into the right half flipped left-right
      g.translate(W, 0); g.scale(-1, 1);
      g.drawImage(S.src, S.x0, ya, S.bw, bh, 0, row * RH, FW, RH);
    } else {
      g.drawImage(S.src, S.x0, ya, S.bw, bh, rightHalf ? FW : 0, row * RH, FW, RH);
    }
    g.restore();
    g.setTransform(1, 0, 0, 1, 0, 0);
  };
  bands.forEach((bf, i) => {
    if (i === 1 && hairRGB && !back) {
      g.fillStyle = "rgb(" + hairRGB[0] + "," + hairRGB[1] + "," + hairRGB[2] + ")";
      g.fillRect(0, i * RH, W, RH);
      return;
    }
    drawBand(front, bf, i, false, false, false);
    if (back) drawBand(back, bf, i, true, true, false);
    else drawBand(front, bf, i, true, true, true);
  });
  return cv;
}

/* ---------- multi-angle texture: every photo paints the side it saw ---------- */
// Angle convention (shared with m360/fuse-core): a view's angle is the azimuth
// of the camera around the subject, 0 = front (+z), +90deg = the subject's
// left side (+x), 180 = back. The body/barrel UV runs u = 0.25 - theta/2pi,
// so the front centre lands at u=0.25 and the back centre at u=0.75.
// Each atlas pixel blends every photo that can see that surface direction,
// weighted by cos^2 of the angle between them (square-on photos dominate,
// grazing photos only fill seams), with per-photo exposure normalised to the
// median so a brighter side photo does not leave a visible step. Vertical
// registration is by silhouette bbox (top/bottom landmarks), horizontal by
// each row's own silhouette span, so different crops/distances still line up.
const wrapPi = (a) => { let d = a % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
function multiAngleAtlas(views, bandsIn, optsIn) {
  const bands = bandsIn || [[0, 1]];
  const ROWS = bands.length;
  const sharp = !!(optsIn && optsIn.sharp);
  const W = sharp ? 2048 : 1024; const H = ROWS === 1 ? (sharp ? 1024 : 512) : 64 * ROWS;
  const RH = H / ROWS;
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const g = cv.getContext("2d");
  g.fillStyle = "#b8b2aa"; g.fillRect(0, 0, W, H);
  const prep = [];
  for (const v of views || []) {
    if (!v || !v.p || !v.p.canvas || !v.p.m) continue;
    const S = atlasSource(v.p);
    if (!S) continue;
    const lo = new Int32Array(S.h).fill(-1); const hi = new Int32Array(S.h).fill(-1);
    let lum = 0; let ln = 0;
    for (let y = 0; y < S.h; y += 1) {
      for (let x = 0; x < S.w; x += 1) {
        if (!S.m[y * S.w + x]) continue;
        if (lo[y] < 0) lo[y] = x;
        hi[y] = x;
        if ((x + y) % 3 === 0) { const k = (y * S.w + x) * 4; lum += 0.299 * S.data[k] + 0.587 * S.data[k + 1] + 0.114 * S.data[k + 2]; ln += 1; }
      }
    }
    prep.push({ S, lo, hi, angle: v.angle || 0, lum: ln ? lum / ln : 128, gain: 1 });
  }
  if (!prep.length) return cv;
  const lums = prep.map((q) => q.lum).sort((a, b) => a - b);
  const medLum = lums[lums.length >> 1] || 128;
  for (const q of prep) q.gain = Math.min(1.14, Math.max(0.88, medLum / Math.max(20, q.lum)));
  const img = g.createImageData(W, H);
  const out = img.data;
  for (let row = 0; row < ROWS; row += 1) {
    const bf = bands[row];
    for (let yy = 0; yy < RH; yy += 1) {
      const y = row * RH + yy;
      const vf = (yy + 0.5) / RH;
      // per-view source row for this atlas row (bbox-registered)
      const srcY = prep.map((q) => Math.round(q.S.y0 + q.S.Hpx * (bf[0] + (bf[1] - bf[0]) * vf)));
      for (let x = 0; x < W; x += 1) {
        const thetaS = Math.PI / 2 - ((x + 0.5) / W) * Math.PI * 2;
        let r = 0; let gg = 0; let b = 0; let wsum = 0;
        let best = null; let bestAbs = 1e9;
        for (let i = 0; i < prep.length; i += 1) {
          const q = prep[i];
          const d = wrapPi(thetaS - q.angle);
          const ad = Math.abs(d);
          if (ad < bestAbs) { bestAbs = ad; best = { q, d, py: srcY[i] }; }
          if (ad >= Math.PI / 2) continue;
          const py = srcY[i];
          if (py < 0 || py >= q.S.h) continue;
          const lo = q.lo[py]; const hi = q.hi[py];
          if (lo < 0) continue;
          const mid = (lo + hi) / 2; const half = Math.max(1, (hi - lo) / 2);
          const fpx = mid + Math.sin(d) * half;
          if (fpx < 0 || fpx >= q.S.w) continue;
          // bilinear sample: nearest-neighbour stepped hard where the sample
          // crossed a content edge (arm/shirt) inside the photo
          const x0 = Math.floor(fpx); const x1 = Math.min(q.S.w - 1, x0 + 1); const fx = fpx - x0;
          const k0 = (py * q.S.w + x0) * 4; const k1 = (py * q.S.w + x1) * 4;
          if (q.S.data[k0 + 3] < 8 && q.S.data[k1 + 3] < 8) continue;
          const cd = Math.cos(d);
          let w = sharp ? Math.pow(cd, 8) : cd * cd;
          // soft silhouette factor: a sample near the mask edge (arm gap,
          // hair edge) fades out instead of stepping to row-average filler
          let mf = 0;
          for (let ox = -2; ox <= 2; ox += 1) {
            const xx = Math.round(fpx) + ox;
            if (xx >= 0 && xx < q.S.w && q.S.m[py * q.S.w + xx]) mf += 1;
          }
          w *= 0.08 + 0.92 * (mf / 5);
          r += (q.S.data[k0] * (1 - fx) + q.S.data[k1] * fx) * q.gain * w;
          gg += (q.S.data[k0 + 1] * (1 - fx) + q.S.data[k1 + 1] * fx) * q.gain * w;
          b += (q.S.data[k0 + 2] * (1 - fx) + q.S.data[k1 + 2] * fx) * q.gain * w;
          wsum += w;
        }
        const o = (y * W + x) * 4;
        if (wsum > 0.02) {
          out[o] = Math.min(255, r / wsum); out[o + 1] = Math.min(255, gg / wsum); out[o + 2] = Math.min(255, b / wsum); out[o + 3] = 255;
        } else if (best) {
          // no photo saw this direction: stretch the nearest view's edge,
          // slightly darkened, instead of a grey hole
          const q = best.q; const py = Math.min(q.S.h - 1, Math.max(0, best.py));
          const lo = q.lo[py]; const hi = q.hi[py];
          if (lo >= 0) {
            const mid = (lo + hi) / 2; const half = Math.max(1, (hi - lo) / 2);
            const dc = Math.max(-1.35, Math.min(1.35, best.d));
            const px = Math.min(q.S.w - 1, Math.max(0, Math.round(mid + Math.sin(dc) * half)));
            const k = (py * q.S.w + px) * 4;
            out[o] = q.S.data[k] * q.gain * 0.92; out[o + 1] = q.S.data[k + 1] * q.gain * 0.92; out[o + 2] = q.S.data[k + 2] * q.gain * 0.92; out[o + 3] = 255;
          }
        }
      }
    }
  }
  g.putImageData(img, 0, 0);
  return cv;
}
// scale a built body/bust in z (depth measured from a side photo) and rebuild
// normals, since scaling z changes every face angle
function scaleMeshZ(mesh, f) {
  if (!mesh || !f || Math.abs(f - 1) < 0.02) return mesh;
  const P = mesh.positions;
  for (let i = 2; i < P.length; i += 3) P[i] *= f;
  const NN = new Float32Array(P.length);
  const I = mesh.indices;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3; const b = I[t + 1] * 3; const c = I[t + 2] * 3;
    const e1x = P[b] - P[a]; const e1y = P[b + 1] - P[a + 1]; const e1z = P[b + 2] - P[a + 2];
    const e2x = P[c] - P[a]; const e2y = P[c + 1] - P[a + 1]; const e2z = P[c + 2] - P[a + 2];
    const nx = e1y * e2z - e1z * e2y; const ny = e1z * e2x - e1x * e2z; const nz = e1x * e2y - e1y * e2x;
    for (const ii of [a, b, c]) { NN[ii] += nx; NN[ii + 1] += ny; NN[ii + 2] += nz; }
  }
  for (let i = 0; i < NN.length; i += 3) {
    const l = Math.hypot(NN[i], NN[i + 1], NN[i + 2]) || 1;
    NN[i] /= l; NN[i + 1] /= l; NN[i + 2] /= l;
  }
  mesh.normals = NN;
  return mesh;
}

function applyStripUV(mesh, isHull) {
  // unweld first: seam shifting moves a vertex by +1 in u, and a welded
  // vertex shared with a non-seam face would drag that face across the strip
  {
    const P0 = mesh.positions; const N0 = mesh.normals; const U0 = mesh.uvs; const I0 = mesh.indices;
    const P = new Float32Array(I0.length * 3); const N = new Float32Array(I0.length * 3);
    const U = new Float32Array(I0.length * 2); const I = new Uint32Array(I0.length);
    for (let t = 0; t < I0.length; t += 1) {
      const vi = I0[t];
      P.set(P0.subarray(vi * 3, vi * 3 + 3), t * 3);
      if (N0) N.set(N0.subarray(vi * 3, vi * 3 + 3), t * 3);
      if (U0) U.set(U0.subarray(vi * 2, vi * 2 + 2), t * 2);
      I[t] = t;
    }
    mesh.positions = P; mesh.normals = N; mesh.uvs = U; mesh.indices = I;
  }
  const U = mesh.uvs; const P = mesh.positions;
  let yMin = 1e9; let yMax = -1e9;
  for (let j = 1; j < P.length; j += 3) { if (P[j] < yMin) yMin = P[j]; if (P[j] > yMax) yMax = P[j]; }
  const yRange = Math.max(1e-6, yMax - yMin);
  for (let i = 0, j = 0; i < U.length; i += 2, j += 3) {
    U[i] = 0.25 - Math.atan2(P[j], P[j + 2]) / (Math.PI * 2);
    U[i + 1] = isHull ? (P[j + 1] - yMin) / yRange : 1 - U[i + 1];
  }
  const I2 = mesh.indices;
  for (let t = 0; t < I2.length; t += 3) {
    const us = [U[I2[t] * 2], U[I2[t + 1] * 2], U[I2[t + 2] * 2]];
    if (Math.max(...us) - Math.min(...us) > 0.5) {
      for (let k = 0; k < 3; k += 1) if (U[I2[t + k] * 2] < 0.5) U[I2[t + k] * 2] += 1;
    }
    // near the axis (cap centres) azimuth is meaningless and u jumps around
    // the strip: pin those vertices to their face's other corners
    for (let k = 0; k < 3; k += 1) {
      const vi = I2[t + k];
      if (Math.hypot(P[vi * 3], P[vi * 3 + 2]) < 0.02) {
        const o1 = U[I2[t + ((k + 1) % 3)] * 2]; const o2 = U[I2[t + ((k + 2) % 3)] * 2];
        U[vi * 2] = (o1 + o2) / 2;
      }
    }
  }
  return mesh;
}
const ANGLE_LABELS = [
  [0, "وش", "front"], [45, "وش يمين", "front-right"], [90, "جنب يمين", "right"],
  [135, "ضهر يمين", "back-right"], [180, "ضهر", "back"], [225, "ضهر شمال", "back-left"],
  [270, "جنب شمال", "left"], [315, "وش شمال", "front-left"],
];
function angleLabel(deg) {
  const d = ((Math.round(deg) % 360) + 360) % 360;
  let best = ANGLE_LABELS[0]; let bd = 1e9;
  for (const L of ANGLE_LABELS) {
    const dd = Math.min(Math.abs(d - L[0]), 360 - Math.abs(d - L[0]));
    if (dd < bd) { bd = dd; best = L; }
  }
  return (lang === "ar" ? best[1] : best[2]) + " " + d + "°";
}

/* ---------- figure classification: full body / bust crop / thing ---------- */
// A cropped torso (head + shoulders + chest, no legs) used to fail the old
// full-body test and fall into the inflated-silhouette path, which turned a
// person into a stretched plate. Classify from the row-width profile instead:
// a head is narrow, the shoulders jump wide right under it, and the torso
// stays wide to the cut. A cup/box/phone fills its box with straight edges;
// a vase bulges low; a bottle is a straight tube under a cap. Self-contained
// (no DOM, no globals) so it can be unit-tested in node on synthetic masks.
function classifyFigure(p) {
  if (!p || !p.m || !p.w || !p.h) return "thing";
  const w = p.w; const h = p.h; const m = p.m;
  let x0 = w; let x1 = -1; let y0 = h; let y1 = -1; let area = 0;
  const rowCount = new Float64Array(h);
  const rowSpan = new Float64Array(h);
  for (let y = 0; y < h; y += 1) {
    let lo = -1; let hi = -1; let c = 0;
    for (let x = 0; x < w; x += 1) {
      if (!m[y * w + x]) continue;
      if (lo < 0) lo = x;
      hi = x; c += 1;
    }
    rowCount[y] = c;
    rowSpan[y] = hi >= lo ? hi - lo + 1 : 0;
    if (c) {
      area += c;
      if (lo < x0) x0 = lo;
      if (hi > x1) x1 = hi;
      if (y < y0) y0 = y;
      y1 = y;
    }
  }
  if (x1 < x0 || y1 < y0 || area < 40) return "thing";
  const bw = x1 - x0 + 1; const bh = y1 - y0 + 1;
  const aspect = bh / bw;
  const fill = area / (bw * bh);
  // effective width = filled pixels in the row (two bag handles span wide but
  // fill little; a head fills its span)
  const prof = [];
  for (let y = y0; y <= y1; y += 1) prof.push(rowCount[y] / bw);
  const band = (f0, f1, pick) => {
    const a = Math.max(0, Math.floor(bh * f0));
    const b = Math.min(bh - 1, Math.ceil(bh * f1));
    const vals = [];
    for (let i = a; i <= b; i += 1) if (prof[i] > 0.02) vals.push(prof[i]);
    if (!vals.length) return 0;
    vals.sort((u, v) => u - v);
    if (pick === "max") return vals[vals.length - 1];
    if (pick === "min") return vals[0];
    return vals[vals.length >> 1]; // median: one stray row must not decide
  };
  const headW = band(0.03, 0.14, "med");
  const shoulderW = band(0.14, 0.62, "max"); // a bust head can fill the top third
  const chestW = band(0.55, 0.82, "med");
  const waistW = band(0.62, 0.90, "min");
  const bottomW = band(0.88, 0.99, "med");
  const topW = band(0.0, 0.05, "med");
  let straight = 0;
  for (let i = 0; i < bh; i += 1) if (prof[i] >= 0.92) straight += 1;
  straight /= bh;
  let argmax = 0;
  for (let i = 0; i < bh; i += 1) if (prof[i] > prof[argmax]) argmax = i;
  const argmaxF = argmax / Math.max(1, bh - 1);
  // two separated leg runs in the bottom third, each a real leg not a notch
  let two = 0; let legRows = 0;
  for (let y = y0 + Math.floor(bh * 0.66); y <= y1; y += 1) {
    legRows += 1;
    let runs = 0; let runLen = 0; let bigRuns = 0;
    for (let x = x0; x <= x1; x += 1) {
      if (m[y * w + x]) { runLen += 1; }
      else {
        if (runLen >= bw * 0.07) bigRuns += 1;
        if (runLen) runs += 1;
        runLen = 0;
      }
    }
    if (runLen >= bw * 0.07) bigRuns += 1;
    if (bigRuns >= 2) two += 1;
    void runs;
  }
  const legSplit = legRows ? two / legRows : 0;
  const headRatio = shoulderW > 0 ? headW / shoulderW : 1;
  // a head fills its span; bag handles / chair slats span wide and fill little
  const solids = [];
  for (let i = Math.floor(bh * 0.03); i <= Math.ceil(bh * 0.14) && i < bh; i += 1) {
    const span = rowSpan[y0 + i];
    if (span > bw * 0.08) solids.push(rowCount[y0 + i] / span);
  }
  solids.sort((u, v) => u - v);
  const headSolid = solids.length ? solids[solids.length >> 1] : 0;
  classifyFigure.last = { aspect: +aspect.toFixed(2), fill: +fill.toFixed(2), headW: +headW.toFixed(2), shoulderW: +shoulderW.toFixed(2), chestW: +chestW.toFixed(2), waistW: +waistW.toFixed(2), bottomW: +bottomW.toFixed(2), straight: +straight.toFixed(2), argmaxF: +argmaxF.toFixed(2), legSplit: +legSplit.toFixed(2), headSolid: +headSolid.toFixed(2) };
  // hard thing guards first: a filled rectangle / straight tube is never a
  // person, however narrow its top is (phone, box, bottle, cup body)
  if (fill > 0.86 && straight > 0.62) return "thing";
  if (aspect < 0.92) return "thing"; // wider than tall: no head+torso crop
  if (topW > 0.82 && headRatio > 0.8) return "thing"; // flat wide top: cup/box/chair back
  const headNarrow = headRatio <= 0.68 && shoulderW >= 0.62;
  const shoulderJump = shoulderW >= headW * 1.45;
  if (!headNarrow || !shoulderJump || headSolid < 0.6) return "thing";
  // full body: tall, legs split (or legs together but clearly narrower than
  // the hips/shoulders with a waist), head small against the whole height
  if (aspect >= 1.95 && legSplit >= 0.22) return "full";
  if (aspect >= 2.3 && bottomW >= shoulderW * 1.12 && waistW <= bottomW * 0.82) return "full"; // dress flare
  if (aspect >= 2.55 && bottomW <= shoulderW * 0.78 && waistW <= shoulderW * 0.92 && fill < 0.82) return "full";
  // bust: shoulders are the widest part and sit in the upper third, the torso
  // is still wide at the cut (a vase narrows to a foot, a bottle never tapers)
  if (aspect >= 0.95 && aspect <= 2.45 && shoulderW >= 0.78 && argmaxF <= 0.62
    && bottomW >= shoulderW * 0.52 && chestW >= shoulderW * 0.58) {
    if (fill > 0.84 && straight > 0.45) return "thing";
    if (straight > 0.6 && waistW > shoulderW * 0.97) return "thing"; // a tube under a cap
    return "bust";
  }
  return "thing";
}
function looksLikePerson(p) { return classifyFigure(p) !== "thing"; }

/* ---------- bust: head + neck + shoulders + torso, capped, no invented legs ---------- */
// Proportions come from the silhouette's own row profile, in units where the
// bust height is 1. Widths are fractions of the silhouette height, capped to
// anatomy so a wide crop does not become a barrel.
function bustMeasure(p) {
  const m = p.m; const w = p.w; const h = p.h;
  let y0 = -1; let y1 = -1; let x0 = w; let x1 = -1;
  const lo = new Int32Array(h).fill(-1); const hi = new Int32Array(h).fill(-1);
  const cnt = new Float64Array(h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (!m[y * w + x]) continue;
      if (y0 < 0) y0 = y;
      y1 = y;
      if (lo[y] < 0) lo[y] = x;
      hi[y] = x;
      cnt[y] += 1;
    }
  }
  for (let y = 0; y < h; y += 1) if (lo[y] >= 0) { if (lo[y] < x0) x0 = lo[y]; if (hi[y] > x1) x1 = hi[y]; }
  if (y0 < 0 || x1 < x0) return null;
  const bh = y1 - y0 + 1; const bw = x1 - x0 + 1;
  const bandW = (f0, f1, pick) => {
    const vals = [];
    for (let i = Math.floor(bh * f0); i <= Math.ceil(bh * f1) && i < bh; i += 1) {
      if (cnt[y0 + i] > 2) vals.push(cnt[y0 + i] / bh);
    }
    if (!vals.length) return null;
    vals.sort((a, b) => a - b);
    return pick === "max" ? vals[vals.length - 1] : pick === "min" ? vals[0] : vals[vals.length >> 1];
  };
  const cap = (v, lo2, hi2, dflt) => Math.min(hi2, Math.max(lo2, v === null || v === undefined ? dflt : v));
  const headW = cap(bandW(0.04, 0.16, "max"), 0.13, 0.34, 0.2);
  const shoulderW = cap(bandW(0.16, 0.62, "max"), headW * 1.5, 0.92, 0.62);
  const chestW = cap(bandW(0.45, 0.72, "med"), 0.3, shoulderW, shoulderW * 0.86);
  const waistW = cap(bandW(0.62, 0.9, "min"), 0.26, chestW, chestW * 0.9);
  const bottomW = cap(bandW(0.9, 0.995, "med"), 0.28, shoulderW, waistW);
  // where the shoulders actually start: first row reaching 85% of shoulder width
  let shoulderF = 0.34;
  for (let i = Math.floor(bh * 0.1); i < bh; i += 1) {
    if (cnt[y0 + i] / bh >= shoulderW * 0.85) { shoulderF = i / bh; break; }
  }
  shoulderF = Math.min(0.55, Math.max(0.2, shoulderF));
  return {
    H: 1, headW, shoulderW, chestW, waistW, bottomW,
    headH: Math.min(0.42, Math.max(0.2, shoulderF * 0.82)),
    shoulderF, aspect: bh / bw,
    arms: shoulderW >= headW * 1.9,
  };
}
function bustGeometry(m, rows) {
  const P = []; const U = []; const I = [];
  // v: row 0 is the TOP strip of the atlas canvas. The viewer samples with
  // flipY (v=1 = canvas top) and writeGlb flips v for glTF (v=0 = top), so
  // v = 1-(row+.5)/8 is the one value both paths agree on. The old
  // (row+.5)/8 put the skin row on the leg band and hair on the waist band.
  const pushV = (x, y, z, row, u) => {
    P.push(x, y, z);
    U.push(u === undefined ? 0.25 : u, 1 - (row + 0.5) / 8);
    return P.length / 3 - 1;
  };
  // rings bottom->top, angle x=cos z=sin: (a,d,c,b) winds outward
  const loft = (rings, sides, row, capTop, capBottom) => {
    const base = P.length / 3;
    const n = sides + 1;
    for (const r of rings) {
      for (let s = 0; s <= sides; s += 1) {
        const a = (s / sides) * Math.PI * 2;
        pushV((r.cx || 0) + Math.cos(a) * r.rx, r.y, Math.sin(a) * r.rz, row, s / sides);
      }
    }
    for (let i = 0; i < rings.length - 1; i += 1) {
      for (let s = 0; s < sides; s += 1) {
        const a = base + i * n + s; const b = a + 1;
        const d = base + (i + 1) * n + s; const c = d + 1;
        I.push(a, d, c, a, c, b);
      }
    }
    if (capBottom) {
      const c0 = pushV(rings[0].cx || 0, rings[0].y, 0, row, 0.25);
      for (let s = 0; s < sides; s += 1) I.push(c0, base + s, base + s + 1);
    }
    if (capTop) {
      const last = base + (rings.length - 1) * n;
      const rl = rings[rings.length - 1];
      const c1 = pushV(rl.cx || 0, rl.y, 0, row, 0.25);
      for (let s = 0; s < sides; s += 1) I.push(c1, last + s + 1, last + s);
    }
  };
  const limb = (p0, p1, r0, r1, sides, row, capEnd) => {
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
    for (const t of [0, 0.55, 1]) {
      const cx = p0[0] + dx * t; const cy = p0[1] + dy * t; const cz = p0[2] + dz * t;
      const rr = r0 + (r1 - r0) * t;
      for (let k = 0; k <= sides; k += 1) {
        const a = (k / sides) * Math.PI * 2;
        const ca = Math.cos(a); const sa = Math.sin(a);
        pushV(cx + (sx * ca + ux * sa) * rr, cy + (sy * ca + uy * sa) * rr, cz + (sz * ca + uz * sa) * rr, row, k / sides);
      }
    }
    for (let i = 0; i < 2; i += 1) {
      for (let k = 0; k < sides; k += 1) {
        const a = base + i * n + k; const b = a + 1;
        const dd = base + (i + 1) * n + k; const c = dd + 1;
        I.push(a, dd, c, a, c, b);
      }
    }
    if (capEnd) {
      const c1 = pushV(p1[0] + d[0] * r1 * 0.7, p1[1] + d[1] * r1 * 0.7, p1[2] + d[2] * r1 * 0.7, row, 0.25);
      const last = base + 2 * n;
      for (let k = 0; k < sides; k += 1) I.push(c1, last + k + 1, last + k);
    }
  };
  const H = m.H;
  const shoulderY = H * (1 - m.shoulderF);
  const chinY = H - m.headH;
  const chestY = shoulderY - 0.16 * H;
  const waistY = Math.max(0.14 * H, shoulderY - 0.34 * H);
  const depth = (wd, k) => Math.max(0.07 * H, wd * k);
  // torso: rounded closed bottom (the crop cut, capped like a bust statue),
  // elliptical sections measured from the silhouette
  loft([
    { y: 0.012 * H, rx: m.bottomW * 0.30, rz: depth(m.bottomW, 0.22) },
    { y: 0.055 * H, rx: m.bottomW * 0.47, rz: depth(m.bottomW, 0.34) },
    { y: Math.max(0.09 * H, waistY - 0.1 * H), rx: m.waistW * 0.5, rz: depth(m.waistW, 0.36) },
    { y: waistY, rx: m.waistW * 0.5, rz: depth(m.waistW, 0.37) },
    { y: chestY, rx: m.chestW * 0.5, rz: depth(m.chestW, 0.40) },
    { y: shoulderY, rx: m.shoulderW * 0.5, rz: depth(m.shoulderW, 0.36) },
    { y: shoulderY + 0.045 * H, rx: m.shoulderW * 0.33, rz: depth(m.shoulderW, 0.25) },
    { y: shoulderY + 0.075 * H, rx: m.headW * 0.52, rz: m.headW * 0.46 },
  ], 20, rows.shirt, true, true);
  // neck + head + hair shell, same construction as the full body
  limb([0, shoulderY - 0.02 * H, 0], [0, chinY + 0.02 * H, 0], m.headW * 0.30, m.headW * 0.26, 12, rows.skin, false);
  const hr = m.headW * 0.5;
  loft([
    { y: chinY - 0.01 * H, rx: hr * 0.60, rz: hr * 0.62 },
    { y: chinY + m.headH * 0.28, rx: hr * 0.95, rz: hr * 0.96 },
    { y: chinY + m.headH * 0.58, rx: hr, rz: hr * 1.04 },
    { y: H - m.headH * 0.16, rx: hr * 0.74, rz: hr * 0.80 },
    { y: H, rx: hr * 0.16, rz: hr * 0.18 },
  ], 18, rows.skin, true, true);
  loft([
    { y: chinY + m.headH * 0.42, rx: hr * 1.06, rz: hr * 1.08 },
    { y: H - m.headH * 0.14, rx: hr * 0.94, rz: hr * 0.98 },
    { y: H + 0.012 * H, rx: hr * 0.32, rz: hr * 0.34 },
  ], 18, rows.hair, true, false);
  // faint face features in the hair colour, as on the full body
  const blob = (cx, cy, cz, rx, ry, rz, row) => {
    const n = 8; const mm = 4;
    const base = P.length / 3;
    for (let i = 0; i <= mm; i += 1) {
      const phi = (i / mm) * Math.PI;
      const y = cy + Math.cos(phi) * ry;
      const rr = Math.sin(phi);
      for (let k = 0; k <= n; k += 1) {
        const a = (k / n) * Math.PI * 2;
        pushV(cx + Math.cos(a) * rr * rx, y, cz + Math.sin(a) * rr * rz, row, k / n);
      }
    }
    for (let i = 0; i < mm; i += 1) {
      for (let k = 0; k < n; k += 1) {
        const a = base + i * (n + 1) + k; const b = a + 1;
        const d = base + (i + 1) * (n + 1) + k; const c = d + 1;
        I.push(a, b, c, a, c, d);
      }
    }
  };
  const eyeY = chinY + m.headH * 0.52;
  for (const sgn of [-1, 1]) {
    blob(sgn * hr * 0.36, eyeY, hr * 0.86, hr * 0.15, hr * 0.11, hr * 0.16, rows.hair);
    blob(sgn * hr * 0.37, eyeY + m.headH * 0.16, hr * 0.82, hr * 0.21, hr * 0.045, hr * 0.14, rows.hair);
  }
  blob(0, chinY + m.headH * 0.18, hr * 0.86, hr * 0.24, hr * 0.05, hr * 0.14, rows.hair);
  // short upper arms, only when the silhouette is wide enough to carry them
  if (m.arms) {
    for (const sgn of [-1, 1]) {
      const top = [sgn * m.shoulderW * 0.44, shoulderY - 0.01 * H, 0];
      const end = [sgn * m.shoulderW * 0.56, Math.max(0.1 * H, shoulderY - 0.30 * H), 0.01 * H];
      limb(top, end, m.shoulderW * 0.085, m.shoulderW * 0.068, 12, rows.shirt, true);
    }
  }
  // smooth normals from the (outward-wound) faces
  const NN = new Float32Array(P.length);
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3; const b = I[t + 1] * 3; const c = I[t + 2] * 3;
    const e1x = P[b] - P[a]; const e1y = P[b + 1] - P[a + 1]; const e1z = P[b + 2] - P[a + 2];
    const e2x = P[c] - P[a]; const e2y = P[c + 1] - P[a + 1]; const e2z = P[c + 2] - P[a + 2];
    const nx = e1y * e2z - e1z * e2y; const ny = e1z * e2x - e1x * e2z; const nz = e1x * e2y - e1y * e2x;
    for (const ii of [a, b, c]) { NN[ii] += nx; NN[ii + 1] += ny; NN[ii + 2] += nz; }
  }
  for (let i = 0; i < NN.length; i += 3) {
    const l = Math.hypot(NN[i], NN[i + 1], NN[i + 2]) || 1;
    NN[i] /= l; NN[i + 1] /= l; NN[i + 2] /= l;
  }
  return { positions: new Float32Array(P), normals: NN, uvs: new Float32Array(U), indices: new Uint32Array(I), person: true, bust: true, closed: true };
}
// bust bands: face / hair / shirt chest / shirt lower / bottom cut / neck / spares
function bustAtlas(p, backP) {
  return personAtlas(p, backP, [[0.05, 0.17], [0.0, 0.06], [0.30, 0.58], [0.58, 0.88], [0.86, 1.0], [0.17, 0.28], [0.42, 0.70], [0.70, 0.95]]);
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
const TYPE_DEPTH = { auto: null, person: null, box: 0.40, cup: 0.55, bag: 0.30, chair: 0.40, phone: 0.14, book: 0.16, shoe: 0.35, vessel: 0.62, fruit: 0.85, generic: 0.35, obelisk: 0.30, sarcophagus: 0.35, statue: 0.30, wall: 0.22 };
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
  if (was > 200 && removed > was * 0.25) return mask; // never delete more than a quarter of the subject
  return out;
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
async function run(file, backFile) {
  if (running) return;
  running = true;
  const started = performance.now();
  const cfg = MODES[quality];
  $("err").hidden = true;
  $("skel").hidden = false;
  $("dl").setAttribute("aria-disabled", "true");
  resetStages();
  progress(3);

  try {
    setStage(0, "run");
    file = await maybeConvertHeic(file);
    const img = await prepare(file);
    setStage(0, "done"); progress(10);

    setStage(1, "run");
    if (photoMode()) {
      // one photo, no AI: flood cut + shading-detail relief. Honest ceiling:
      // a relief of the front, the back is estimated — many angles is where
      // photogrammetry gets real.
      const W = img.w; const H = img.h;
      let mask = await cutMask(img.canvas, W, H);
      mask = cleanMask(mask, W, H, 1);
      // v113 manual mask edits: saved per file, re-applied on every rebuild
      const maskKey = (file.name || "photo") + ":" + (file.size || 0);
      window.__maskState = { canvas: img.canvas, mask: Uint8Array.from(mask), w: W, h: H, key: maskKey };
      const mb = document.getElementById("maskBtn");
      if (mb) mb.hidden = false;
      let maskEditInfo = null;
      if (window.__maskEdits && window.__maskEdits.key === maskKey
          && window.__maskEdits.w === W && window.__maskEdits.h === H) {
        const ap = applyMaskEdits(mask, W, H, window.__maskEdits.edits);
        mask = ap.mask;
        maskEditInfo = { added: ap.added, erased: ap.erased };
      }
      window.__maskEditInfo = maskEditInfo;
      const g = img.canvas.getContext("2d", { willReadFrequently: true });
      const px = g.getImageData(0, 0, W, H).data;
      const analysis = analyzePixels(px, mask, W, H);
      // v113 guided filter: depth smoothed flat, sharp edges kept sharp
      const shape = guidedDepthBytes(smartDepth(px, mask, W, H, { detail: 0.16 }), mask, W, H);
      setStage(1, "done"); progress(55);
      setStage(2, "run");
      const pm0 = { m: mask, w: W, h: H };
      const pickedRaw = typeChoice();
      const figure = classifyFigure(pm0);
      // v112: our engine recognises the object itself (silhouette rules,
      // no AI model) and shows its confidence; a manual pick always wins.
      const detected = classifyObject(mask, W, H, figure, px);
      const picked = pickedRaw === "auto"
        ? (detected.confidence >= 0.45 ? detected.type : "generic")
        : pickedRaw;
      window.__detected = { ...detected, picked, manual: pickedRaw !== "auto" };
      const dl2 = document.getElementById("detectedLine");
      if (dl2) {
        dl2.hidden = false;
        dl2.textContent = lang === "ar"
          ? `🧠 المحرك عرفها: ${TYPE_AR[detected.type] || detected.type} — ثقة ${Math.round(detected.confidence * 100)}٪${detected.reasons.length ? " (" + detected.reasons.join("، ") + ")" : ""}${pickedRaw !== "auto" ? " — واختيارك اليدوي هو اللي اتنفذ" : " — غيّر النوع فوق لو غلط"}`
          : `Detected: ${detected.type} (${Math.round(detected.confidence * 100)}%)`;
      }
      if (pickedRaw === "auto") {
        toast(lang === "ar"
          ? `المحرك عرفها: ${TYPE_AR[picked] || picked} (ثقة ${Math.round(detected.confidence * 100)}٪) — غيّر النوع لو غلط`
          : `Detected: ${picked} (${Math.round(detected.confidence * 100)}% confidence)`);
      }
      const wantFigure = picked === "person";
      let mesh = null; let texCanvas = img.canvas;
      if (wantFigure) {
        const front = { m: mask, w: W, h: H, canvas: img.canvas };
        let back = null;
        if (backFile) {
          try {
            const bimg = await prepare(await maybeConvertHeic(backFile));
            let bmask = await cutMask(bimg.canvas, bimg.w, bimg.h);
            bmask = cleanMask(bmask, bimg.w, bimg.h, 1);
            back = { m: bmask, w: bimg.w, h: bimg.h, canvas: bimg.canvas };
          } catch (e) { back = null; }
        }
        const kind = figure === "full" ? "full" : "bust";
        if (kind === "full") {
          const meas = personMeasure(front, 160);
          if (meas) { mesh = personGeometry(meas, { skin: 0, hair: 1, shirt: 2, trousers: 3, shoes: 4 }); mesh.person = true; mesh.palette = personAtlas(front, back); texCanvas = mesh.palette; }
        } else {
          const meas = bustMeasure(front);
          if (meas) { mesh = bustGeometry(meas, { skin: 0, hair: 1, shirt: 2 }); mesh.palette = bustAtlas(front, back); texCanvas = mesh.palette; }
        }
        if (mesh) window.__m360 = { build: "113", photos: back ? 2 : 1, method: kind + "1-photo", figure: kind, picked, detected: window.__detected, maskEdits: maskEditInfo, backReal: !!back, tris: mesh.indices.length / 3 };
      }
      if (!mesh && (picked === "chair" || picked === "bag" || picked === "shoe" || picked === "obelisk")) {
        // v112 parametric template fitted to the silhouette, photo-coloured
        try {
          const tm = templateMesh(picked, silhouetteFeatures(mask, W, H), W, H);
          if (tm && tm.indices.length > 90) {
            mesh = tm;
            // the obelisk is a stone monument, not a photo wrap: it carries a
            // carved relief that is identical on all four faces
            texCanvas = picked === "obelisk" ? obeliskAtlas({ canvas: img.canvas, mask, w: W, h: H }) : solidAtlas({ m: mask, w: W, h: H, canvas: img.canvas });
            if (picked === "chair" && tm.positions && tm.uvs) {
              // one wood, shaded top-to-bottom: the photo per-part wrap left one
              // leg pale and the other grey and the seat speckled
              try {
                const pc2 = document.createElement("canvas");
                pc2.width = W; pc2.height = H;
                const pg2 = pc2.getContext("2d", { willReadFrequently: true });
                pg2.drawImage(img.canvas, 0, 0, W, H);
                const dd = pg2.getImageData(0, 0, W, H).data;
                // v193: take the wood from the warmest pixels inside the mask
                // (largest R-B), never a fixed band: that band fell on the wall
                // behind the chair and the wood came out grey-blue.
                const cand = [];
                for (let y = 0; y < H; y += 2) {
                  for (let x = 0; x < W; x += 2) {
                    if (!mask[y * W + x]) continue;
                    const o = (y * W + x) * 4;
                    const r0 = dd[o]; const g0 = dd[o + 1]; const b0 = dd[o + 2];
                    if (r0 + g0 + b0 < 60) continue;          // drop near-black shadow
                    cand.push([r0, g0, b0, r0 - b0]);
                  }
                }
                cand.sort((u, v) => v[3] - u[3]);
                // a percentile is not enough: a bright wall still has a small
                // warm bias, so the top 22% averaged back to near-white. Keep
                // only pixels that are actually warm - within 65% of the
                // warmest one in the picture.
                const warmMax = cand.length ? cand[0][3] : 0;
                const cut = Math.max(26, Math.round(warmMax * 0.65));
                let keep = cand.filter((c) => c[3] >= cut);
                if (keep.length < 24) keep = cand.slice(0, Math.max(24, Math.round(cand.length * 0.04)));
                let cr = 0; let cg = 0; let cb = 0; let cn = keep.length;
                for (const c of keep) { cr += c[0]; cg += c[1]; cb += c[2]; }
                if (!cn) { cr = 168; cg = 112; cb = 62; cn = 1; }
                // a wood that came out too grey still reads as wood: warm it up
                if (cr - cb < 34) { const k = (34 - (cr - cb)) / cn; cr += k * cn * 0.8; cb -= k * cn * 0.2; }
                const wc = [cr / cn, cg / cn, cb / cn];
                const wood = document.createElement("canvas");
                wood.width = 32; wood.height = 256;
                const wg = wood.getContext("2d");
                const grd = wg.createLinearGradient(0, 0, 0, 256);
                const tone = (k) => `rgb(${Math.min(255, Math.round(wc[0] * k))},${Math.min(255, Math.round(wc[1] * k))},${Math.min(255, Math.round(wc[2] * k))})`;
                grd.addColorStop(0, tone(1.16));
                grd.addColorStop(0.5, tone(1));
                grd.addColorStop(1, tone(0.74));
                wg.fillStyle = grd; wg.fillRect(0, 0, 32, 256);
                const P2 = tm.positions;
                let lo = Infinity; let hiY = -Infinity;
                for (let i = 1; i < P2.length; i += 3) { if (P2[i] < lo) lo = P2[i]; if (P2[i] > hiY) hiY = P2[i]; }
                const span = (hiY - lo) || 1;
                for (let i = 0; i < tm.uvs.length; i += 2) {
                  tm.uvs[i] = 0.5;
                  tm.uvs[i + 1] = 1 - ((P2[(i / 2) * 3 + 1] - lo) / span);
                }
                texCanvas = wood;
              } catch (e) { /* keep the photo atlas */ }
            }
            window.__m360 = { build: "113", photos: 1, method: "template-" + picked, picked, detected: window.__detected, maskEdits: maskEditInfo, figure, tris: mesh.indices.length / 3 };
          }
        } catch (e) { mesh = null; }
      }
      // boxTemplate is parked until its atlas is right: it draws the carton as
      // six flat faces, but the side faces need an opaque edge atlas and the
      // current one leaves the box looking cut open. The extrude path renders
      // (with a rough bottom edge) until that is solved.
      if (!mesh && (picked === "box" || picked === "book")) {
        // v190: a carton/book is a mathematical box; the photo is only its texture.
        // The old path measured the cut mask, and a portrait mask turned a
        // landscape carton into a tall slab. Geometry no longer depends on the cut.
        try {
          const rb = regularBoxPhoto(img.canvas, picked === "book" ? TYPE_DEPTH.book : TYPE_DEPTH.box, picked === "book" ? 1.45 : 0.52);
          if (rb && rb.mesh.indices.length === 36) {
            mesh = rb.mesh; texCanvas = rb.texCanvas;
            window.__m360 = { build: "192", photos: 1, method: "regular-box", picked, detected: window.__detected, maskEdits: maskEditInfo, figure, dims: rb.dims, tris: mesh.indices.length / 3 };
          }
        } catch (e) { mesh = null; }
      }
      if (!mesh && STRATEGY[picked] === "lathe") {
        // v113: cup/vessel are hollow (opening + inner walls); fruit is solid
        const cup = (picked === "cup" || picked === "vessel")
          ? await hollowCupLathe(mask, W, H, img.canvas, picked === "cup")
          : await singleCupLathe(mask, W, H, img.canvas);
        if (cup) {
          mesh = cup.mesh; texCanvas = cup.texCanvas;
          window.__m360 = { build: "113", photos: 1, method: cup.hollow ? "hollow-lathe1-photo" : "lathe1-photo", figure, picked, detected: window.__detected, maskEdits: maskEditInfo, cupPlan: cup.plan, hollow: cup.hollow ? { openingRadius: cup.hollow.openingRadius, outerTopRadius: cup.hollow.outerTopRadius, wall: cup.hollow.wall, innerFloorY: cup.hollow.innerFloorY } : null, tris: mesh.indices.length / 3 };
        }
      }
      if (!mesh) {
        const dp = depthFor(mask, W, H);
        const fixed = TYPE_DEPTH[picked];
        const ratio = fixed === null || fixed === undefined ? dp.ratio : fixed;
        // flat-faced kinds get a real extrusion; round/organic keep inflation
        const flatKind = picked === "box" || picked === "phone" || picked === "book"
          || (picked === "auto" && (dp.kind === "flat" || dp.kind === "box"));
        mesh = await buildInWorker({ depth: shape, dw: W, dh: H, mask, segments: cfg.segments, solid: true, human: false, thickness: ratio, detail: flatKind ? 0 : 0.1, flat: flatKind });
        mesh.closed = true;
        texCanvas = solidAtlas({ m: mask, w: W, h: H, canvas: img.canvas });
        window.__m360 = { build: "113", photos: 1, method: flatKind ? "extrude-photo" : "solid-photo", strategy: STRATEGY[picked] || "auto", picked, detected: window.__detected, maskEdits: maskEditInfo, analysis, figure, tris: mesh.indices.length / 3 };
      }
      setStage(2, "done"); progress(72);
      window.__srcCanvas = img.canvas;   // الصورة الأصلية — بتتحوّل texture للتابوت بدل ما تتقص
      await finishBuild(mesh, texCanvas, file.name || "model", started, cfg);
      return;
    }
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
      mask = cleanMask(mask, d.width, d.height, 1);
      const mc = document.createElement("canvas");
      mc.width = d.width; mc.height = d.height;
      mc.getContext("2d").drawImage(img.canvas, 0, 0, d.width, d.height);
      try {
        mask = cutBackground(mc, mask, d.width, d.height);
        // closing never shrinks a convex shape and only fills what is narrower than
        // the window, so a wider window bridges a shadow bite without bloat
        mask = closeMask(mask, d.width, d.height, Math.max(3, Math.round(d.width * 0.025)));
        // a shadowed face of the object falls out of the cut and leaves a bite. The
        // depth map still sees that face as near, so grow the mask into it a few
        // cells, and no further. (merged from live v103)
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
      shape = reliefField(data, mask, d.width, d.height, 0.16, mc);
      let on = 0;
      for (let i = 0; i < mask.length; i += 1) if (mask[i]) on += 1;
      window.__cutDbg = "cut cov=" + (on / mask.length * 100).toFixed(1) + "% relief=on";
    } catch (err) {
      window.__cutDbg = "fallback " + (err && err.message);
      mask = depthMask(data, d.width, d.height, cfg.pct);
    }
    // One photo of a person is a body, never an inflated silhouette plate:
    // full body when the legs are in frame, a capped bust when the crop cuts
    // at the torso. Manual "person" respects the crop the same way — a torso
    // photo must not grow invented legs. A second photo, when given, is the
    // real back and paints the atlas back half.
    let mesh = null;
    let texCanvas = img.canvas;
    const pm0 = { m: mask, w: d.width, h: d.height };
    const picked = typeChoice();
    const figure = classifyFigure(pm0);
    const wantFigure = picked === "person" || (picked === "auto" && figure !== "thing");
    if (window.__m360 !== undefined) window.__classify = { figure, picked, info: classifyFigure.last };
    if (wantFigure) {
      const mc = document.createElement("canvas");
      mc.width = d.width; mc.height = d.height;
      mc.getContext("2d").drawImage(img.canvas, 0, 0, d.width, d.height);
      const front = { m: mask, w: d.width, h: d.height, canvas: mc };
      let back = null;
      if (backFile) {
        try {
          const bimg = await prepare(await maybeConvertHeic(backFile));
          let bmask = await cutMask(bimg.canvas, bimg.w, bimg.h);
          bmask = cleanMask(bmask, bimg.w, bimg.h, 1);
          back = { m: bmask, w: bimg.w, h: bimg.h, canvas: bimg.canvas };
        } catch (e) {
          back = null; // mirrored-blur back instead; never block the build
          toast(lang === "ar" ? "ما قدرتش أقص صورة الضهر، فالضهر تقديري." : "Could not cut out the back photo; the back is estimated.");
        }
      }
      const kind = figure === "full" ? "full" : "bust";
      if (kind === "full") {
        const meas = personMeasure(front, 160);
        if (meas) {
          const pm = personGeometry(meas, { skin: 0, hair: 1, shirt: 2, trousers: 3, shoes: 4 });
          pm.person = true;
          pm.palette = personAtlas(front, back);
          mesh = pm;
          texCanvas = pm.palette;
          window.__m360 = {
            build: (import.meta.url.match(/[?&]v=([^&]+)/) || [])[1] || "0",
            photos: back ? 2 : 1, method: "person1", figure: kind, backReal: !!back,
            tris: pm.indices.length / 3,
            personDims: [meas.shoulderW, meas.hipW, meas.waistW, meas.headW].map((v) => +v.toFixed(2)),
          };
        }
      } else {
        const meas = bustMeasure(front);
        if (meas) {
          const bm = bustGeometry(meas, { skin: 0, hair: 1, shirt: 2 });
          bm.palette = bustAtlas(front, back);
          mesh = bm;
          texCanvas = bm.palette;
          window.__m360 = {
            build: (import.meta.url.match(/[?&]v=([^&]+)/) || [])[1] || "0",
            photos: back ? 2 : 1, method: "bust1", figure: kind, backReal: !!back,
            tris: bm.indices.length / 3,
            personDims: [meas.shoulderW, meas.chestW, meas.waistW, meas.headW].map((v) => +v.toFixed(2)),
          };
        }
      }
    }
    if (!mesh && picked === "cup") {
      const cup = await singleCupLathe(mask, d.width, d.height, img.canvas);
      if (cup) {
        mesh = cup.mesh; texCanvas = cup.texCanvas;
        window.__m360 = window.__m360 || {};
        window.__m360.method = "lathe1";
        window.__m360.cupPlan = cup.plan;
        window.__m360.tris = mesh.indices.length / 3;
      }
    }
    if (!mesh) {
      // one photo of a thing: an inflated silhouette with a two-panel texture
      // (front photo, edges extended + mirrored-blur back). buildSolid is
      // assumed to always emit two-panel UVs, so human=false is passed and
      // the atlas below is built to match that layout either way.
      const dp = depthFor(mask, d.width, d.height);
      const fixed = TYPE_DEPTH[picked];
      const ratio = fixed === null || fixed === undefined ? dp.ratio : fixed;
      window.__depthKind = fixed === null || fixed === undefined ? dp.kind : picked;
      const flatKind = picked === "box" || picked === "phone" || picked === "book"
        || (picked === "auto" && (window.__depthKind === "flat" || window.__depthKind === "box"));
      mesh = await buildInWorker({
        depth: shape, dw: d.width, dh: d.height, mask,
        segments: cfg.segments, solid: true, human: false,
        thickness: ratio, detail: flatKind ? 0 : 0.12, flat: flatKind,
      });
      mesh.closed = true;
      const mc2 = document.createElement("canvas");
      mc2.width = d.width; mc2.height = d.height;
      mc2.getContext("2d").drawImage(img.canvas, 0, 0, d.width, d.height);
      texCanvas = solidAtlas({ m: mask, w: d.width, h: d.height, canvas: mc2 });
      window.__m360 = window.__m360 || {};
      window.__m360.method = flatKind ? "extrude" : "solid";
      window.__m360.figure = figure;
      window.__m360.depthKind = window.__depthKind;
      window.__m360.tris = mesh.indices.length / 3;
    }
    setStage(2, "done"); progress(72);

    setStage(3, "run");
    const tex = await textureBlob(texCanvas, texCanvas.width > texCanvas.height * 1.4 ? cfg.tex * 2 : cfg.tex);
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
    setStage(5, "done"); progress(100);
    await saveHistory(glb, thumb(img.canvas), file.name || "model", mesh, texCanvas.toDataURL("image/png"), stats);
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


/* ---------- shared finish: texture -> GLB -> viewer -> history ---------- */

/* ---------- تابوت مصري: هندسة حقيقية، مش بلوكات ----------
   المواصفات (من صاحب المشروع):
   - القاعدة ٢٫١ طول، العرض ٠٫٧٨ عند الراس بيضيق لـ٠٫٦٠ عند الرجلين (الجانبين مايلين).
   - الجسم ٠٫٦٠ ارتفاع.
   - الغطاء ٠٫١٢ ارتفاع، بارز ٣ سم من كل ناحية، وبيرتفع ٢ سم عند الراس بس (مش سقف مايل).
   - قناع راس ٠٫٣٠ عرض × ٠٫٤٠ ارتفاع × ٠٫٢٥ عمق عند طرف الراس.
   - كل الحواف مشطوفة (chamfer)، والمجسم مش أقل من ٢٠٠ مثلث.
   - التكستشر: الصورة مفرودة مرة واحدة على وش الغطاء، والجوانب شرايط لون من الصورة
     (بتاخد شريط أفقي من الصورة) مش الصورة متكررة على كل وجه.
   كل الحساب هنا بالمتر، والمحور x على طول التابوت (الراس عند -x). */
function buildSarcophagus() {
  const P = []; const N = []; const UV = []; const I = [];
  const LEN = 2.00; const HX = LEN / 2;
  const HZ_HEAD = 0.41; const HZ_FEET = 0.27;     // نص العرض: ٠٫٨٢ عند الراس، ٠٫٥٤ عند الرجلين
  const BODY_H = 0.60;
  const LID_H = 0.12; const OVER = 0.03; const RISE = 0.02;
  const MASK_W = 0.30; const MASK_H = 0.40; const MASK_D = 0.25;
  const ROUND = 7;      // أسّ الشكل المستدير-المستطيل: كل ما زاد يبقى الحد أقرب للمستقيم
  const RING = 36;      // نقطة في كل حلقة

  // نقطة على محيط المقطع الأفقي. shrink بيدخّل النقطة لجوه (للشطف).
  function plan(theta, shrink, grow) {
    const g = grow || 0;
    const c = Math.cos(theta); const s = Math.sin(theta);
    const hx = HX + g;
    const x = hx * Math.sign(c) * Math.pow(Math.abs(c), 2 / ROUND);
    const t = (x + hx) / (2 * hx);
    const hz = (HZ_HEAD + (HZ_FEET - HZ_HEAD) * t) + g;
    const z = hz * Math.sign(s) * Math.pow(Math.abs(s), 2 / ROUND);
    const k = 1 - (shrink || 0);
    return [x * k, z * k];
  }

  function vtx(p, n, u) {
    const i = P.length / 3;
    P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); UV.push(u[0], u[1]);
    return i;
  }
  function nrm(a, b, c) {
    const ux = b[0] - a[0]; const uy = b[1] - a[1]; const uz = b[2] - a[2];
    const vx = c[0] - a[0]; const vy = c[1] - a[1]; const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy; let ny = uz * vx - ux * vz; let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    return [nx / len, ny / len, nz / len];
  }
  // شريط بين حلقتين: (x,z) لكل نقطة + y + uv لكل نقطة
  function strip(ringA, ringB, uvA, uvB) {
    for (let k = 0; k < ringA.length; k += 1) {
      const k2 = (k + 1) % ringA.length;
      const a0 = ringA[k]; const a1 = ringA[k2]; const b0 = ringB[k]; const b1 = ringB[k2];
      const n = nrm(a0, a1, b1);
      const i0 = vtx(a0, n, uvA[k]); const i1 = vtx(a1, n, uvA[k2]);
      const i2 = vtx(b1, n, uvB[k2]); const i3 = vtx(b0, n, uvB[k]);
      I.push(i0, i1, i2, i0, i2, i3);
    }
  }
  function cap(ring, y, up, uvRect, centreAt) {
    const n = up ? [0, 1, 0] : [0, -1, 0];
    const centre = centreAt ? [centreAt[0], y, centreAt[1]] : [0, y, 0];
    const ur = uvRect || [0.02, 0.02, 0.98, 0.98];
    for (let k = 0; k < ring.length; k += 1) {
      const k2 = (k + 1) % ring.length;
      const a = ring[k]; const b = ring[k2];
      const ua = [ur[0] + (ur[2] - ur[0]) * (k / ring.length), ur[1]];
      const ub = [ur[0] + (ur[2] - ur[0]) * ((k + 1) / ring.length), ur[1]];
      const uc = [ur[0] + (ur[2] - ur[0]) * ((k + 0.5) / ring.length), ur[3]];
      const i0 = vtx(up ? b : a, n, ua);
      const i1 = vtx(up ? a : b, n, ub);
      const i2 = vtx(centre, n, uc);
      I.push(i0, i1, i2);
    }
  }

  // غطاء أفقي بصور مفرودة مرة واحدة: u على العرض، v على الطول (الراس فوق)
  function planarCap(ring, y, up) {
    const n = up ? [0, 1, 0] : [0, -1, 0];
    let x0 = 1e9; let x1 = -1e9; let z0 = 1e9; let z1 = -1e9;
    for (let k = 0; k < ring.length; k += 1) {
      if (ring[k][0] < x0) x0 = ring[k][0];
      if (ring[k][0] > x1) x1 = ring[k][0];
      if (ring[k][2] < z0) z0 = ring[k][2];
      if (ring[k][2] > z1) z1 = ring[k][2];
    }
    const uvOf = (p) => [
      0.06 + 0.88 * ((p[2] - z0) / ((z1 - z0) || 1)),
      0.06 + 0.88 * (1 - (p[0] - x0) / ((x1 - x0) || 1)),   // وش الصورة عند الراس
    ];
    const cx = (x0 + x1) / 2; const cz = (z0 + z1) / 2;
    const centre = [cx, y, cz];
    const iC = vtx(centre, n, uvOf(centre));
    for (let k = 0; k < ring.length; k += 1) {
      const k2 = (k + 1) % ring.length;
      const a = ring[k]; const b = ring[k2];
      const ia = vtx(up ? b : a, n, uvOf(up ? b : a));
      const ib = vtx(up ? a : b, n, uvOf(up ? a : b));
      I.push(ia, ib, iC);
    }
  }

  // حلقة كاملة عند ارتفاع y (مع إمكانية ميل بسيط: riseAtHead)
  function ring(y, shrink, grow, riseAtHead) {
    const out = [];
    for (let k = 0; k < RING; k += 1) {
      const th = (k / RING) * Math.PI * 2;
      const q = plan(th, shrink, grow);
      const t = (q[0] + HX + (grow || 0)) / (2 * (HX + (grow || 0)));   // 0 عند الراس
      const yy = y + (riseAtHead || 0) * (1 - t);
      out.push([q[0], yy, q[1]]);
    }
    return out;
  }
  // uv للجوانب: شريط أفقي واحد من الصورة (لون مش صورة مكرّرة)
  // الجوانب: شريط لون واحد من الصورة (مش الصورة نفسها مكرّرة على كل وجه)
  function sideUVs(v0, v1) {
    const out = [];
    for (let k = 0; k < RING; k += 1) out.push([0.5, k % 2 ? v1 : v0]);
    return out;
  }
  function ringUV(v) {
    const out = [];
    for (let k = 0; k < RING; k += 1) out.push([0.5, v]);
    return out;
  }

  /* ===== ١) الجسم ===== */
  const bBotC = ring(0.00, 0.10, 0, 0);        // شطف تحت
  const bBot = ring(0.03, 0, 0, 0);
  const bTop = ring(BODY_H - 0.03, 0, 0, 0);
  const bTopC = ring(BODY_H, 0.10, 0, 0);      // شطف فوق
  strip(bBotC, bBot, sideUVs(0.10, 0.10), sideUVs(0.16, 0.16));
  strip(bBot, bTop, sideUVs(0.16, 0.16), sideUVs(0.30, 0.30));
  strip(bTop, bTopC, sideUVs(0.30, 0.30), sideUVs(0.36, 0.36));
  cap(bBotC, 0, false, [0.5, 0.12, 0.5, 0.12]);   // قاع: لون واحد من الصورة، مش الصورة مفرودة في مروحة
  cap(bTopC, BODY_H, true, [0.06, 0.06, 0.94, 0.36]);   // سقف الجسم — الغطاء بيقعد فوقه، مفيش فتحة

  /* ===== ٢) الغطاء الأنثروبومورفي =====
     الغطاء هو المجسم: راس عند طرف الراس، نمس (طرحة) نازلة على الكتاف،
     كتاف أعرض نقطة، وباقي الغطاء بيضيق مع الجسم. مقاسات المالك:
     راس ٠٫٣٥ × ٠٫٣٢ × ٠٫٢٨ فوق سطح الجسم، النمس ٠٫٦٢ عند ٠٫٥ م،
     الكتاف ٠٫٦٤ عند ٠٫٥٥ م، الرجلين ٠٫٥٠، الارتفاع ٠٫٩٥ عند الراس و٠٫٦٨ عند الرجلين. */
  const LID_BASE = BODY_H - 0.015;                 // مدفون ١٫٥ سم في الجسم: مفيش فتحة
  const W_TAB = [[0.00, 0.32], [0.12, 0.40], [0.25, 0.50], [0.40, 0.58], [0.50, 0.62], [0.55, 0.64], [0.75, 0.62], [1.00, 0.585], [1.50, 0.53], [2.00, 0.50]];
  const T_TAB = [[0.00, 0.95], [0.08, 0.935], [0.18, 0.90], [0.30, 0.83], [0.45, 0.77], [0.60, 0.735], [0.80, 0.722], [1.00, 0.718], [1.50, 0.70], [2.00, 0.68]];
  function tab(t, d) {
    if (d <= t[0][0]) return t[0][1];
    for (let i = 0; i < t.length - 1; i += 1) {
      const a = t[i]; const b = t[i + 1];
      if (d <= b[0]) {
        const u = (d - a[0]) / ((b[0] - a[0]) || 1);
        const sm = 0.5 - 0.5 * Math.cos(Math.PI * u);
        return a[1] + (b[1] - a[1]) * sm;
      }
    }
    return t[t.length - 1][1];
  }
  const ST = 56; const SEG = 40;
  const lidRing = []; const lidUV = [];
  for (let i = 0; i <= ST; i += 1) {
    const d = (i / ST) * LEN;
    const x = -HX + d;
    const nose = 0.70 + 0.30 * Math.min(1, d / 0.10);      // نهاية الراس مدوّرة مش حيطة
    const hw = (tab(W_TAB, d) / 2) * nose;
    const yt = LID_BASE + (tab(T_TAB, d) - LID_BASE) * nose;
    const cy = (LID_BASE + yt) / 2; const hy = (yt - LID_BASE) / 2;
    const pts = []; const uvs = [];
    for (let k = 0; k < SEG; k += 1) {
      const th = (k / SEG) * Math.PI * 2;
      const c = Math.cos(th); const s2 = Math.sin(th);
      const z = hw * Math.sign(c) * Math.pow(Math.abs(c), 2 / 5);
      const y = cy + hy * Math.sign(s2) * Math.pow(Math.abs(s2), 2 / 5);
      pts.push([x, y, z]);
      uvs.push([0.06 + 0.88 * ((z + 0.34) / 0.68), 0.06 + 0.88 * (1 - d / LEN)]);
    }
    lidRing.push(pts); lidUV.push(uvs);
  }
  for (let i = 0; i < ST; i += 1) strip(lidRing[i], lidRing[i + 1], lidUV[i], lidUV[i + 1]);
  // وش الراس ووش الرجلين: مروحة بلون واحد من الصورة
  function capX(ring, x) {
    let cy = 0; let cz = 0;
    for (let k = 0; k < ring.length; k += 1) { cy += ring[k][1]; cz += ring[k][2]; }
    cy /= ring.length; cz /= ring.length;
    const n = [Math.sign(x) || 1, 0, 0];
    const iC = vtx([x, cy, cz], n, [0.5, 0.5]);
    for (let k = 0; k < ring.length; k += 1) {
      const k2 = (k + 1) % ring.length;
      const ia = vtx(ring[k], n, [0.5, 0.5]);
      const ib = vtx(ring[k2], n, [0.5, 0.5]);
      I.push(ia, ib, iC);
    }
  }
  capX(lidRing[0], -HX);
  capX(lidRing[ST], HX);

  /* ===== ٤) نورمالز ناعمة: كل رأس بياخد متوسط نورمالز الأوجه اللي بتشترك في نفس
     النقطة، عشان السطح يبقى حجر مصقول مش بلوكات ملوّنة (كانت كل حاجة faceted). ===== */
  (function smoothNormals() {
    const keyOf = (i) => Math.round(P[i * 3] * 2000) + "|" + Math.round(P[i * 3 + 1] * 2000) + "|" + Math.round(P[i * 3 + 2] * 2000);
    const acc = new Map();
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t]; const b = I[t + 1]; const c = I[t + 2];
      const pa = [P[a * 3], P[a * 3 + 1], P[a * 3 + 2]];
      const pb = [P[b * 3], P[b * 3 + 1], P[b * 3 + 2]];
      const pc = [P[c * 3], P[c * 3 + 1], P[c * 3 + 2]];
      const n = nrm(pa, pb, pc);
      [a, b, c].forEach((i) => {
        const k = keyOf(i);
        const e = acc.get(k) || [0, 0, 0];
        e[0] += n[0]; e[1] += n[1]; e[2] += n[2];
        acc.set(k, e);
      });
    }
    for (let i = 0; i < P.length / 3; i += 1) {
      const e = acc.get(keyOf(i)) || [0, 1, 0];
      const len = Math.hypot(e[0], e[1], e[2]) || 1;
      N[i * 3] = e[0] / len; N[i * 3 + 1] = e[1] / len; N[i * 3 + 2] = e[2] / len;
    }
  })();

  return {
    positions: new Float32Array(P),
    normals: new Float32Array(N),
    uvs: new Float32Array(UV),
    indices: new Uint32Array(I),
    closed: false,      // DoubleSide: وجه مقلوب مايعملش فتحة سودة في المجسم
    parametric: true,
    template: "sarcophagus",
  };
}


/* ---------- مسلة فرعونية: جسم حجري متضيّق + هرمون + قاعدة ----------
   المقاسات: قاعدة ١٫١٠ × ١٫١٠ × ٠٫٢٢، الساق ٠٫٤٢ عند القاعدة بتضيق لـ٠٫٢٨
   على ارتفاع ٢٫٦٠، والهرمون ٠٫٣٤. الحواف مشطوفة، والسطح عليه النقش من الأطلس. */
function buildObelisk() {
  const P = []; const N = []; const UV = []; const I = [];
  const RING = 40;
  const PL = 0.55; const PLH = 0.22;              // نص عرض القاعدة وارتفاعها
  const SH_BASE = 0.21; const SH_TOP = 0.14;      // نص عرض الساق تحت وفوق
  const SH_Y0 = PLH; const SH_Y1 = PLH + 2.60;
  const PYR_H = 0.34;

  function vtx(p, n, u) {
    const i = P.length / 3;
    P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); UV.push(u[0], u[1]);
    return i;
  }
  function nrm(a, b, c) {
    const ux = b[0] - a[0]; const uy = b[1] - a[1]; const uz = b[2] - a[2];
    const vx = c[0] - a[0]; const vy = c[1] - a[1]; const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy; let ny = uz * vx - ux * vz; let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    return [nx / len, ny / len, nz / len];
  }
  function strip(ra, rb, ua, ub) {
    for (let k = 0; k < ra.length; k += 1) {
      const k2 = (k + 1) % ra.length;
      const n = nrm(ra[k], ra[k2], rb[k2]);
      const i0 = vtx(ra[k], n, ua[k]); const i1 = vtx(ra[k2], n, ua[k2]);
      const i2 = vtx(rb[k2], n, ub[k2]); const i3 = vtx(rb[k], n, ub[k]);
      I.push(i0, i1, i2, i0, i2, i3);
    }
  }
  function fan(ring, centre, n, u) {
    const iC = vtx(centre, n, u);
    for (let k = 0; k < ring.length; k += 1) {
      const k2 = (k + 1) % ring.length;
      const ia = vtx(ring[k], n, u); const ib = vtx(ring[k2], n, u);
      I.push(ia, ib, iC);
    }
  }
  // مربع بحروف مدوّرة شوية (شطف) — 2/ROUND قريبة من الصفر = مربع
  function squareRing(y, hw, shrink) {
    const out = [];
    const R = 12;
    for (let k = 0; k < RING; k += 1) {
      const th = (k / RING) * Math.PI * 2;
      const c = Math.cos(th); const s2 = Math.sin(th);
      const x = hw * Math.sign(c) * Math.pow(Math.abs(c), 2 / R);
      const z = hw * Math.sign(s2) * Math.pow(Math.abs(s2), 2 / R);
      const kk = 1 - (shrink || 0);
      out.push([x * kk, y, z * kk]);
    }
    return out;
  }
  const faceUV = (y0, y1) => {
    const o = [];
    for (let k = 0; k < RING; k += 1) o.push([(k / RING), y0 + (y1 - y0) * 0]);
    return o;
  };
  // uv: كل وش بياخد شريط رأسي من الأطلس
  // v237: the base and the pyramidion are plain stone, so they sample the
  // narrow plain strip at the right edge of the atlas (u 0.978), never the
  // glyph panel - a thin slice of the panel painted streaks on the plinth.
  const PLAIN_U = 0.978;
  const sideUV = (v0, v1) => {
    const o = [];
    for (let k = 0; k < RING; k += 1) o.push([PLAIN_U, k % 2 ? v1 : v0]);
    return o;
  };

  /* القاعدة */
  const plB = squareRing(0.00, PL, 0.00);
  const plT = squareRing(PLH - 0.03, PL, 0.00);
  const plC = squareRing(PLH, PL, 0.04);
  strip(plB, plT, sideUV(0.06, 0.10), sideUV(0.10, 0.14));
  strip(plT, plC, sideUV(0.10, 0.14), sideUV(0.14, 0.16));
  fan(plB, [0, 0, 0], [0, -1, 0], [PLAIN_U, 0.05]);
  fan(plC, [0, PLH, 0], [0, 1, 0], [PLAIN_U, 0.16]);

  /* الساق */
  const s0 = squareRing(SH_Y0, SH_BASE, 0.00);
  const s1 = squareRing(SH_Y0 + 0.04, SH_BASE, 0.00);
  const s2 = squareRing(SH_Y1 - 0.04, SH_TOP, 0.00);
  const s3 = squareRing(SH_Y1, SH_TOP, 0.02);
  // كل وش بياخد الأطلس كامل: u بيلف ٤ مرات حوالين المحيط، v على الارتفاع
  // الأطلس فيه لوحتين (الصورة + انعكاسها) وعرض ٢١١٢ بكسل: كل وش بياخد لوحة واحدة
  const atlasU = (k) => {
    const face = Math.floor(k / (RING / 4));            // ٠..٣
    const local = (k % (RING / 4)) / (RING / 4);        // ٠..١ جوه الوش
    const panel = face % 2 === 0 ? 0 : 0.485;           // لوحة ١ أو ٢
    return panel + local * 0.485;
  };
  const faceUVat = (y0) => {
    const o = [];
    for (let k = 0; k < RING; k += 1) o.push([atlasU(k), y0]);
    return o;
  };
  const faceUVy = (y1) => {
    const o = [];
    for (let k = 0; k < RING; k += 1) o.push([atlasU(k), y1]);
    return o;
  };
  strip(s0, s1, faceUVat(0.0), faceUVat(0.02));
  strip(s1, s2, faceUVat(0.02), faceUVy(0.96));
  strip(s2, s3, faceUVy(0.96), faceUVy(0.99));

  /* الهرمون */
  const p0 = squareRing(SH_Y1, SH_TOP, 0.00);
  const p1 = squareRing(SH_Y1 + PYR_H * 0.35, SH_TOP * 0.62, 0.00);
  const p2 = squareRing(SH_Y1 + PYR_H * 0.72, SH_TOP * 0.30, 0.00);
  strip(p0, p1, sideUV(0.90, 0.93), sideUV(0.93, 0.96));
  strip(p1, p2, sideUV(0.93, 0.96), sideUV(0.96, 0.99));
  fan(p2, [0, SH_Y1 + PYR_H, 0], [0, 1, 0], [PLAIN_U, 0.99]);

  /* نورمالز ناعمة */
  (function smoothNormals() {
    const keyOf = (i) => Math.round(P[i * 3] * 2000) + "|" + Math.round(P[i * 3 + 1] * 2000) + "|" + Math.round(P[i * 3 + 2] * 2000);
    const acc = new Map();
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t]; const b = I[t + 1]; const c = I[t + 2];
      const n = nrm([P[a * 3], P[a * 3 + 1], P[a * 3 + 2]], [P[b * 3], P[b * 3 + 1], P[b * 3 + 2]], [P[c * 3], P[c * 3 + 1], P[c * 3 + 2]]);
      [a, b, c].forEach((i) => {
        const k = keyOf(i);
        const e = acc.get(k) || [0, 0, 0];
        e[0] += n[0]; e[1] += n[1]; e[2] += n[2];
        acc.set(k, e);
      });
    }
    for (let i = 0; i < P.length / 3; i += 1) {
      const e = acc.get(keyOf(i)) || [0, 1, 0];
      const len = Math.hypot(e[0], e[1], e[2]) || 1;
      N[i * 3] = e[0] / len; N[i * 3 + 1] = e[1] / len; N[i * 3 + 2] = e[2] / len;
    }
  })();

  return {
    positions: new Float32Array(P),
    normals: new Float32Array(N),
    uvs: new Float32Array(UV),
    indices: new Uint32Array(I),
    closed: false,
    parametric: true,
    template: "obelisk",
  };
}


// v238: «فراعنة» — التمثال الواقف والحيطة الهيروغليفية على نفس بايبلاين المسلة:
// مقاطع أفقية (stations) بتتحوّل حِلَق، والأطلس بيتولّد في الكانفس بنفس أسلوب
// النقش، فمفيش صورة ممدودة ولا خياطة بين الأوش. الحجر الغرانيت للتمثال
// والحجر الرملي المنقوش للحيطة.

function stoneAtlas(cfg) {
  const PANEL = 1024; const PLAIN = 64; const H = 2048;
  const EXTRA = cfg.eyeSwatch ? 64 : 0;   // عمود فحمي للعيون المحفورة
  const c = document.createElement("canvas");
  c.width = PANEL * 2 + PLAIN + EXTRA; c.height = H;
  const g = c.getContext("2d", { willReadFrequently: true });
  const face = document.createElement("canvas");
  face.width = PANEL; face.height = H;
  const f = face.getContext("2d", { willReadFrequently: true });
  const R = cfg.R; const G = cfg.G; const B = cfg.B;
  const grad = f.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, `rgb(${Math.min(255, R + 12)},${Math.min(255, G + 12)},${Math.min(255, B + 12)})`);
  grad.addColorStop(0.6, `rgb(${R},${G},${B})`);
  grad.addColorStop(1, `rgb(${Math.max(0, R - 12)},${Math.max(0, G - 12)},${Math.max(0, B - 12)})`);
  f.fillStyle = grad; f.fillRect(0, 0, PANEL, H);

  let s = cfg.seed || 7;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const grains = cfg.grains || 12000;
  for (let i = 0; i < grains; i += 1) {
    const x = rnd() * PANEL; const y = rnd() * H; const r = 0.6 + rnd() * (cfg.grain || 2.4);
    f.fillStyle = rnd() > 0.5 ? `rgba(${Math.max(0, R - 60)},${Math.max(0, G - 56)},${Math.max(0, B - 52)},0.16)` : `rgba(${Math.min(255, R + 55)},${Math.min(255, G + 52)},${Math.min(255, B + 48)},0.14)`;
    f.beginPath(); f.arc(x, y, r, 0, Math.PI * 2); f.fill();
  }
  if (cfg.streaks) {
    for (let i = 0; i < cfg.streaks; i += 1) {
      const x = rnd() * PANEL; const w = 2 + rnd() * 9;
      f.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.05)";
      f.fillRect(x, 0, w, H);
    }
  }
  if (cfg.bands) {
    const ink = (lw, a) => { f.lineCap = "round"; f.strokeStyle = `rgba(${cfg.ink || "74,56,34"},${a})`; f.lineWidth = lw; };
    const lit = (lw, a) => { f.lineCap = "round"; f.strokeStyle = `rgba(255,247,228,${a})`; f.lineWidth = lw; };
    const stroke = (pts, lw) => {
      ink(lw, 0.88); f.beginPath(); f.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i += 1) f.lineTo(pts[i][0], pts[i][1]);
      f.stroke();
      lit(Math.max(2, lw * 0.55), 0.42); f.beginPath(); f.moveTo(pts[0][0], pts[0][1] + lw * 0.55);
      for (let i = 1; i < pts.length; i += 1) f.lineTo(pts[i][0], pts[i][1] + lw * 0.55);
      f.stroke();
    };
    const BAND = cfg.bandH || 196; const GAP = cfg.gap || 34; const MARGIN = cfg.margin || 46;
    let y = MARGIN;
    while (y + BAND < H - 20) {
      stroke([[MARGIN * 0.5, y + BAND + GAP * 0.5], [PANEL - MARGIN * 0.5, y + BAND + GAP * 0.5]], cfg.lineW || 8);
      const COLS = cfg.cols || 6; const cw = (PANEL - MARGIN * 2) / COLS;
      for (let cx = 0; cx < COLS; cx += 1) {
        const x0 = MARGIN + cx * cw + cw * 0.16; const w = cw * 0.68; const h = BAND * 0.62; const y0 = y + BAND * 0.16;
        const kind = Math.floor(rnd() * 5);
        if (kind === 0) { stroke([[x0 + w * 0.5, y0], [x0 + w * 0.5, y0 + h]], 9); stroke([[x0, y0 + h * 0.28], [x0 + w, y0 + h * 0.28]], 10); }
        else if (kind === 1) { stroke([[x0, y0 + h * 0.2], [x0 + w, y0 + h * 0.2], [x0 + w * 0.55, y0 + h]], 11); }
        else if (kind === 2) { stroke([[x0 + w * 0.15, y0], [x0 + w * 0.15, y0 + h], [x0 + w * 0.85, y0 + h], [x0 + w * 0.85, y0]], 11); }
        else if (kind === 3) { stroke([[x0, y0 + h * 0.5], [x0 + w * 0.35, y0], [x0 + w * 0.7, y0 + h * 0.5], [x0 + w, y0 + h * 0.1]], 11); }
        else { stroke([[x0 + w * 0.5, y0 + h * 0.12], [x0 + w * 0.18, y0 + h * 0.7], [x0 + w * 0.82, y0 + h * 0.7], [x0 + w * 0.5, y0 + h * 0.12]], 10); }
      }
      y += BAND + GAP;
    }
    stroke([[MARGIN * 0.45, 8], [MARGIN * 0.45, H - 8]], 10);
    stroke([[PANEL - MARGIN * 0.45, 8], [PANEL - MARGIN * 0.45, H - 8]], 10);
  }
  g.drawImage(face, 0, 0);
  g.drawImage(face, PANEL, 0);
  g.fillStyle = `rgb(${Math.max(0, R - 26)},${Math.max(0, G - 26)},${Math.max(0, B - 26)})`;
  g.fillRect(PANEL * 2, 0, PLAIN / 2, H);
  g.fillStyle = `rgb(${Math.min(255, R + 16)},${Math.min(255, G + 16)},${Math.min(255, B + 16)})`;
  g.fillRect(PANEL * 2 + PLAIN / 2, 0, PLAIN / 2, H);
  if (EXTRA) {
    g.fillStyle = "rgb(26,22,18)";
    g.fillRect(PANEL * 2 + PLAIN, 0, EXTRA, H);
  }
  return c;
}

const STATUE_STATIONS = [
  // y, half width, half depth  — plinth top / ankles / knees / kilt / waist /
  // chest / shoulders / neck / nemes / crown
  [0.12, 0.235, 0.150],
  [0.22, 0.232, 0.148],
  [0.46, 0.215, 0.140],
  [0.62, 0.205, 0.136],
  [0.80, 0.222, 0.150],
  [0.96, 0.262, 0.168],
  [1.06, 0.220, 0.142],
  [1.24, 0.252, 0.162],
  [1.38, 0.272, 0.172],
  [1.44, 0.268, 0.170],
];

function buildStatue() {
  // v239: تمثال واقف بالمقاسات اللي طلبها: نمس بيفتح على الكتاف وينزل عليهم
  // (مش مخروط)، وش مسطح بذقن وعينين محفورتين، كتاف أعرض من الوسط بـ٢٠٪،
  // دراعات ملزوقة في الجسم من غير أي فراغ، كيلت واسع لحد تحت الركبة،
  // ورجلين فيها ركبة بفتحة ٣ سم بينهم.
  const P = []; const N = []; const UV = []; const I = [];
  const RING = 72;
  // الأطلس بقى عرضه ٢١٧٦ بكسل: شريط الحجر الغامق، الفاتح، وبعده عمود فحمي
  const PLAIN_D = (1024 * 2 + 16) / (1024 * 2 + 64 + 64);
  const PLAIN_U = (1024 * 2 + 48) / (1024 * 2 + 64 + 64);
  const EYE_U = (1024 * 2 + 64 + 32) / (1024 * 2 + 64 + 64);
  function vtx(p, n, u) { const i = P.length / 3; P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); UV.push(u[0], u[1]); return i; }
  function nrm(a, b, c) {
    const ux = b[0] - a[0]; const uy = b[1] - a[1]; const uz = b[2] - a[2];
    const vx = c[0] - a[0]; const vy = c[1] - a[1]; const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy; let ny = uz * vx - ux * vz; let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    return [nx / len, ny / len, nz / len];
  }
  function strip(ra, rb, ua, ub) {
    for (let k = 0; k < ra.length; k += 1) {
      const k2 = (k + 1) % ra.length;
      const n = nrm(ra[k], ra[k2], rb[k2]);
      const i0 = vtx(ra[k], n, ua[k]); const i1 = vtx(ra[k2], n, ua[k2]);
      const i2 = vtx(rb[k2], n, ub[k2]); const i3 = vtx(rb[k], n, ub[k]);
      I.push(i0, i1, i2, i0, i2, i3);
    }
  }
  function fan(ring, centre, n, u) {
    const iC = vtx(centre, n, u);
    for (let k = 0; k < ring.length; k += 1) {
      const k2 = (k + 1) % ring.length;
      const ia = vtx(ring[k], n, u); const ib = vtx(ring[k2], n, u);
      I.push(ia, ib, iC);
    }
  }
  function ring(y, hw, hd, pow, cx, cz) {
    const out = [];
    for (let k = 0; k < RING; k += 1) {
      const th = (k / RING) * Math.PI * 2;
      const c = Math.cos(th); const s2 = Math.sin(th);
      const x = hw * Math.sign(c) * Math.pow(Math.abs(c), 2 / pow);
      const z = hd * Math.sign(s2) * Math.pow(Math.abs(s2), 2 / pow);
      out.push([x + (cx || 0), y, z + (cz || 0)]);
    }
    return out;
  }
  const uvR = (y) => {
    const v = Math.max(0.01, Math.min(0.99, y / 2.0));
    const o = [];
    for (let k = 0; k < RING; k += 1) o.push([(k / RING) * 0.485, v]);
    return o;
  };
  // st: [y, half width, half depth, centre x, centre z]
  function loftS(st, pow, capBot, capTop) {
    let prev = ring(st[0][0], st[0][1], st[0][2], pow, st[0][3], st[0][4]);
    const first = prev;
    for (let i = 1; i < st.length; i += 1) {
      const cur = ring(st[i][0], st[i][1], st[i][2], pow, st[i][3], st[i][4]);
      strip(prev, cur, uvR(st[i - 1][0]), uvR(st[i][0]));
      prev = cur;
    }
    const last = st[st.length - 1];
    if (capBot) fan(first, [st[0][3], st[0][0], st[0][4]], [0, -1, 0], [PLAIN_U, 0.10]);
    if (capTop) fan(prev, [last[3], last[0], last[4]], [0, 1, 0], [PLAIN_U, 0.60]);
  }
  function plate(pts, u0, v0, u1, v1) {
    const n = nrm(pts[0], pts[1], pts[2]);
    const i0 = vtx(pts[0], n, [u0, v0]);
    const i1 = vtx(pts[1], n, [u1, v0]);
    const i2 = vtx(pts[2], n, [u1, v1]);
    const i3 = vtx(pts[3], n, [u0, v1]);
    I.push(i0, i1, i2, i0, i2, i3);
  }

  /* القاعدة */
  loftS([[0.00, 0.360, 0.260, 0, 0], [0.10, 0.360, 0.260, 0, 0], [0.13, 0.335, 0.240, 0, 0]], 8, true, true);

  /* الرجلين: ركبة وسمانة، والفتحة بينهم ٣ سم */
  const LEG = [[0.13, 0.058, 0.078], [0.24, 0.062, 0.084], [0.40, 0.070, 0.098], [0.55, 0.076, 0.104], [0.72, 0.082, 0.108], [0.88, 0.088, 0.112], [0.99, 0.090, 0.114]];
  [1, -1].forEach((side) => {
    loftS(LEG.map((r) => [r[0], r[1], r[2], side * (0.015 + r[1]), 0.004]), 2.8, true, true);
  });

  /* الكيلت: واسع من الوسط لحد تحت الركبة */
  loftS([[0.50, 0.286, 0.190, 0, 0.004], [0.62, 0.278, 0.186, 0, 0.004], [0.76, 0.266, 0.178, 0, 0.004],
    [0.90, 0.250, 0.168, 0, 0.004], [1.02, 0.232, 0.156, 0, 0.004], [1.13, 0.212, 0.142, 0, 0.004]], 2.6, true, false);

  /* الجسم: الوسط أضيق من الكتاف بـ٢٠٪ */
  const TORSO = [[1.11, 0.205, 0.140], [1.22, 0.220, 0.149], [1.33, 0.238, 0.158], [1.42, 0.252, 0.165], [1.49, 0.248, 0.161], [1.52, 0.185, 0.140]];
  loftS(TORSO.map((r) => [r[0], r[1], r[2], 0, 0.004]), 2.6, true, true);
  const torsoHw = (y) => {
    for (let i = 1; i < TORSO.length; i += 1) {
      if (y <= TORSO[i][0]) {
        const t = (y - TORSO[i - 1][0]) / (TORSO[i][0] - TORSO[i - 1][0]);
        return TORSO[i - 1][1] + t * (TORSO[i][1] - TORSO[i - 1][1]);
      }
    }
    return TORSO[TORSO.length - 1][1];
  };

  /* النمس: بيفتح على الكتاف وينزل عليهم، وبيضيق لفوق */
  loftS([[1.47, 0.172, 0.152, 0, 0.004], [1.54, 0.166, 0.147, 0, 0.006], [1.62, 0.152, 0.137, 0, 0.006],
    [1.70, 0.133, 0.123, 0, 0.006], [1.78, 0.109, 0.103, 0, 0.006], [1.84, 0.076, 0.074, 0, 0.006],
    [1.88, 0.030, 0.030, 0, 0.006]], 2.6, false, true);

  /* الوش: سطح مقوّس خفيف مدمج في النمس — مش لوح طاير. العينين والبوق
     محفورين على نفس السطح، والذقن بارز لقدام شوية. */
  const FACE_ROWS = [
    // y, half width, z of the centre line
    [1.548, 0.052, 0.152], [1.596, 0.066, 0.164], [1.648, 0.072, 0.169],
    [1.700, 0.071, 0.167], [1.752, 0.065, 0.152], [1.792, 0.050, 0.122],
  ];
  const faceZ = (y, x) => {
    let row = FACE_ROWS[FACE_ROWS.length - 1];
    for (let i = 1; i < FACE_ROWS.length; i += 1) {
      if (y <= FACE_ROWS[i][0]) {
        const t = (y - FACE_ROWS[i - 1][0]) / (FACE_ROWS[i][0] - FACE_ROWS[i - 1][0]);
        row = [y, FACE_ROWS[i - 1][1] + t * (FACE_ROWS[i][1] - FACE_ROWS[i - 1][1]),
          FACE_ROWS[i - 1][2] + t * (FACE_ROWS[i][2] - FACE_ROWS[i - 1][2])];
        break;
      }
    }
    const k = Math.min(1, Math.abs(x) / Math.max(0.001, row[1]));
    return row[2] - 0.026 * k * k;
  };
  (function faceSurface() {
    const NX = 8;
    const grid = [];
    for (let r = 0; r < FACE_ROWS.length; r += 1) {
      const [y, hw] = FACE_ROWS[r];
      const line = [];
      for (let i = 0; i < NX; i += 1) {
        const x = -hw + (2 * hw * i) / (NX - 1);
        line.push([x, y, faceZ(y, x)]);
      }
      grid.push(line);
    }
    for (let r = 0; r < grid.length - 1; r += 1) {
      for (let i = 0; i < NX - 1; i += 1) {
        const a = grid[r][i]; const b = grid[r][i + 1];
        const c = grid[r + 1][i + 1]; const d = grid[r + 1][i];
        const n = nrm(a, b, c);
        const u0 = 0.10 + (i / (NX - 1)) * 0.10; const u1 = 0.10 + ((i + 1) / (NX - 1)) * 0.10;
        const v0 = 0.40 + (r / (grid.length - 1)) * 0.40; const v1 = 0.40 + ((r + 1) / (grid.length - 1)) * 0.40;
        const i0 = vtx(a, n, [u0, v0]); const i1 = vtx(b, n, [u1, v0]);
        const i2 = vtx(c, n, [u1, v1]); const i3 = vtx(d, n, [u0, v1]);
        I.push(i0, i1, i2, i0, i2, i3);
      }
    }
  })();
  // عينين محفورتين غامقين
  [[1, 0.032], [-1, 0.032]].forEach(([side, dx]) => {
    const cx = side * dx; const z = faceZ(1.708, cx) + 0.0015;
    plate([[cx - 0.015, 1.700, z], [cx + 0.015, 1.704, z], [cx + 0.015, 1.714, z], [cx - 0.015, 1.710, z]], EYE_U, 0.5, EYE_U, 0.6);
  });
  // البق
  (function mouth() {
    const z = faceZ(1.606, 0) + 0.0015;
    plate([[-0.019, 1.602, z], [0.019, 1.602, z], [0.019, 1.609, z], [-0.019, 1.609, z]], EYE_U, 0.5, EYE_U, 0.6);
  })();
  // المنخار
  plate([[-0.010, 1.700, faceZ(1.700, 0) + 0.012], [0.010, 1.700, faceZ(1.700, 0) + 0.012],
    [0.013, 1.740, faceZ(1.740, 0)], [-0.013, 1.740, faceZ(1.740, 0)]], 0.14, 0.58, 0.16, 0.70);

  /* الدراعات: ملزوقة في الجسم، من الكتف للفخذ، من غير فراغ */
  const ARM = [[1.50, 0.066, 0.080], [1.40, 0.062, 0.074], [1.24, 0.058, 0.067], [1.06, 0.056, 0.063], [0.94, 0.058, 0.066], [0.85, 0.062, 0.072]];
  [1, -1].forEach((side) => {
    const st = ARM.map((r) => {
      const bodyHw = r[0] >= 1.11 ? torsoHw(r[0]) : 0.264;
      return [r[0], r[1], r[2], side * (bodyHw - 0.032 + r[1]), 0.004];
    });
    loftS(st, 3.2, true, true);
  });

  /* عمود الضهر */
  (function pillar() {
    const x0 = -0.105; const x1 = 0.105; const z0 = -0.252; const z1 = -0.120; const y0 = 0.13; const y1 = 1.40;
    plate([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], 0.02, 0.10, 0.20, 0.95);
    plate([[x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1]], 0.02, 0.10, 0.20, 0.95);
    plate([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], 0.02, 0.10, 0.20, 0.95);
    plate([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], 0.02, 0.10, 0.20, 0.95);
  })();

  (function smoothNormals() {
    const keyOf = (i) => Math.round(P[i * 3] * 2000) + "|" + Math.round(P[i * 3 + 1] * 2000) + "|" + Math.round(P[i * 3 + 2] * 2000);
    const acc = new Map();
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t]; const b = I[t + 1]; const c = I[t + 2];
      const n = nrm([P[a * 3], P[a * 3 + 1], P[a * 3 + 2]], [P[b * 3], P[b * 3 + 1], P[b * 3 + 2]], [P[c * 3], P[c * 3 + 1], P[c * 3 + 2]]);
      [a, b, c].forEach((i) => {
        const k = keyOf(i);
        const e = acc.get(k) || [0, 0, 0];
        e[0] += n[0]; e[1] += n[1]; e[2] += n[2];
        acc.set(k, e);
      });
    }
    for (let i = 0; i < P.length / 3; i += 1) {
      const e = acc.get(keyOf(i));
      if (!e) continue;
      const len = Math.hypot(e[0], e[1], e[2]) || 1;
      N[i * 3] = e[0] / len; N[i * 3 + 1] = e[1] / len; N[i * 3 + 2] = e[2] / len;
    }
  })();

  return {
    positions: new Float32Array(P),
    normals: new Float32Array(N),
    uvs: new Float32Array(UV),
    indices: new Uint32Array(I),
    closed: false,
    parametric: true,
    template: "statue",
  };
}

function buildWall() {
  const P = []; const N = []; const UV = []; const I = [];
  const PLAIN_U = 0.978;
  function quad(a, b, c, d, n, ua, ub, uc, ud) {
    const i0 = P.length / 3;
    [[a, ua], [b, ub], [c, uc], [d, ud]].forEach(([p, u]) => {
      P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); UV.push(u[0], u[1]);
    });
    I.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
  }
  const W = 1.30; const D = 0.09;      // نص العرض ونص العمق
  const H0 = 0.0; const H1 = 1.86;
  const SW = 1.40; const SD = 0.15; const SH = 0.14;   // القاعدة
  // القاعدة
  quad([-SW, 0, SD], [SW, 0, SD], [SW, SH, SD], [-SW, SH, SD], [0, 0, 1], [PLAIN_U, 0.02], [PLAIN_U, 0.02], [PLAIN_U, 0.06], [PLAIN_U, 0.06]);
  quad([SW, 0, -SD], [-SW, 0, -SD], [-SW, SH, -SD], [SW, SH, -SD], [0, 0, -1], [PLAIN_U, 0.02], [PLAIN_U, 0.02], [PLAIN_U, 0.06], [PLAIN_U, 0.06]);
  quad([SW, 0, SD], [SW, 0, -SD], [SW, SH, -SD], [SW, SH, SD], [1, 0, 0], [PLAIN_U, 0.02], [PLAIN_U, 0.02], [PLAIN_U, 0.06], [PLAIN_U, 0.06]);
  quad([-SW, 0, -SD], [-SW, 0, SD], [-SW, SH, SD], [-SW, SH, -SD], [-1, 0, 0], [PLAIN_U, 0.02], [PLAIN_U, 0.02], [PLAIN_U, 0.06], [PLAIN_U, 0.06]);
  quad([-SW, SH, SD], [SW, SH, SD], [SW, SH, -SD], [-SW, SH, -SD], [0, 1, 0], [PLAIN_U, 0.05], [PLAIN_U, 0.05], [PLAIN_U, 0.05], [PLAIN_U, 0.05]);
  // الحيطة نفسها — الوش القدّام بياخد اللوحة المنقوشة كاملة
  const y0 = SH; const y1 = H1;
  quad([-W, y0, D], [W, y0, D], [W, y1, D], [-W, y1, D], [0, 0, 1], [0.02, 0.98], [0.465, 0.98], [0.465, 0.02], [0.02, 0.02]);
  quad([W, y0, -D], [-W, y0, -D], [-W, y1, -D], [W, y1, -D], [0, 0, -1], [0.51, 0.98], [0.955, 0.98], [0.955, 0.02], [0.51, 0.02]);
  quad([W, y0, D], [W, y0, -D], [W, y1, -D], [W, y1, D], [1, 0, 0], [PLAIN_U, 0.02], [PLAIN_U, 0.02], [PLAIN_U, 0.96], [PLAIN_U, 0.96]);
  quad([-W, y0, -D], [-W, y0, D], [-W, y1, D], [-W, y1, -D], [-1, 0, 0], [PLAIN_U, 0.02], [PLAIN_U, 0.02], [PLAIN_U, 0.96], [PLAIN_U, 0.96]);
  quad([-W, y1, D], [W, y1, D], [W, y1, -D], [-W, y1, -D], [0, 1, 0], [PLAIN_U, 0.96], [PLAIN_U, 0.96], [PLAIN_U, 0.96], [PLAIN_U, 0.96]);

  return {
    positions: new Float32Array(P),
    normals: new Float32Array(N),
    uvs: new Float32Array(UV),
    indices: new Uint32Array(I),
    closed: true,
    parametric: true,
    template: "wall",
  };
}

async function finishBuild(mesh, texCanvas, name, started, cfg) {
  // التابوت بيتعاد بناؤه هندسيًا هنا: الصورة تبقى texture، والجسم يبقى تابوت بمقاسات
  if (typeof typeChoice === "function" && typeChoice() === "obelisk") {
    mesh = buildObelisk();
    window.__m360 = { build: "obelisk", photos: 1, method: "parametric-obelisk", picked: "obelisk", tris: mesh.indices.length / 3 };
  }
  if (typeof typeChoice === "function" && typeChoice() === "statue") {
    mesh = buildStatue();
    texCanvas = stoneAtlas({ R: 104, G: 98, B: 92, seed: 991, grains: 22000, grain: 2.0, streaks: 90, eyeSwatch: true });
    window.__m360 = { build: "statue", photos: 1, method: "parametric-statue", picked: "statue", tris: mesh.indices.length / 3 };
  }
  if (typeof typeChoice === "function" && typeChoice() === "wall") {
    mesh = buildWall();
    texCanvas = stoneAtlas({ R: 186, G: 166, B: 136, seed: 4417, grains: 14000, grain: 2.6, bands: true, bandH: 120, gap: 18, cols: 12, margin: 40, lineW: 6 });
    window.__m360 = { build: "wall", photos: 1, method: "parametric-wall", picked: "wall", tris: mesh.indices.length / 3 };
  }
  if (typeof typeChoice === "function" && typeChoice() === "sarcophagus") {
    mesh = buildSarcophagus();
    texCanvas = window.__srcCanvas || texCanvas;
    window.__m360 = { build: "sarco", photos: 1, method: "parametric-sarcophagus", picked: "sarcophagus", tris: mesh.indices.length / 3 };
  }
  if (!mesh.parametric) {
  try { mesh = cleanMesh(mesh); } catch (e) { /* cleanup never blocks */ }
  // v113 fillHoles: cap small open loops (tube ends, missing patches);
  // a hollow cup is already closed geometry, so its opening stays open
  try {
    const fh = fillHoles(mesh);
    if (fh.filled) mesh = fh.mesh;
    if (window.__m360) { window.__m360.holesFilled = fh.filled; window.__m360.holesSkippedLarge = fh.skippedLarge; }
  } catch (e) { /* hole filling never blocks */ }
  try { if (!mesh.person) smoothMesh(mesh, (mesh.template || mesh.hollow) ? 1 : 2, (mesh.template || mesh.hollow) ? 0.18 : 0.3); } catch (e) { /* smoothing never blocks */ }
  }
  window.__lastMesh = mesh; window.__lastTex = texCanvas; window.__depthApplied = 1;
  const ds = $("depthStrength"); if (ds) ds.value = "100";
  setStage(3, "run");
  const tex = await textureBlob(texCanvas, texCanvas.width > texCanvas.height * 1.4 ? cfg.tex * 2 : cfg.tex);
  const texBytes = new Uint8Array(await tex.arrayBuffer());
  setStage(3, "done"); progress(84);
  setStage(4, "run");
  const glb = writeGlb(mesh, texBytes);
  setStage(4, "done"); progress(94);
  setStage(5, "run");
  const url = URL.createObjectURL(glb);
  const stats = { tris: mesh.indices.length / 3, bytes: glb.size, ms: performance.now() - started, mode: quality };
  await showModel(url, glb, stats);
  await setModel(mesh, texCanvas, stats, glb);
  // setModel's plan-cup camera is written before the viewer fits the model and
  // the fit resets yaw/pitch to the default level angle, which hides the lid.
  // Re-apply it on the next frame, after the fit has run.
  if (window.__m360 && window.__m360.cupPlan && window.__viewer) {
    const v = window.__viewer;
    requestAnimationFrame(() => {
      v.yaw = 0.35; v.pitch = 0.95;
      if (v.fitDist) v.dist = v.fitDist;
      v.camera.position.set(
        v.dist * Math.cos(v.pitch) * Math.sin(v.yaw),
        v.dist * Math.sin(v.pitch),
        v.dist * Math.cos(v.pitch) * Math.cos(v.yaw)
      );
      v.camera.lookAt(0, 0, 0);
    });
  }
  setStage(5, "done"); progress(100);
  await saveHistory(glb, thumb(texCanvas), name, mesh, texCanvas.toDataURL("image/png"), stats);
  $("skel").hidden = true;
}

/* ---------- multi-photo 360: silhouettes -> calibrated visual hull + torus handle ---------- */
async function run360(files) {
  const cfg = MODES[quality];
  const BUILD = (import.meta.url.match(/[?&]v=([^&]+)/) || [])[1] || "0";
  window.__m360 = { build: BUILD, started: true };
  window.__lumMed = null;
  const started = performance.now();
  $("err").hidden = true;
  $("skel").hidden = false;
  $("dl").setAttribute("aria-disabled", "true");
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
    for (let i = MAX_PHOTOS; i < files.length; i += 1) items.push({ used: false, reason: lang === "ar" ? "زيادة عن ١٦" : "over 16" });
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
  if (USE_DEPTH && !photoMode()) {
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
  const S = photoMode() ? 256 : 160;
  // Person/torso set (manual, or the majority of photos classify as a
  // figure): build the body/bust directly. Front = widest silhouette, back =
  // the next widest that is plausibly the opposite view (similar width); a
  // narrow side profile painted on the back reads worse than a mirrored
  // blur, so without a plausible opposite the back stays estimated. Row
  // atlas over a cylinder wrap: the face lands on the face and a real back
  // photo can paint the back half, which a barrel unwrap cannot do cleanly.
  const figures = src.map((p2) => classifyFigure(p2));
  const personish = figures.filter((f) => f !== "thing").length;
  const personMode = typeChoice() === "person" || (typeChoice() === "auto" && personish > src.length / 2);
  if (window.__m360) { window.__m360.figures = figures; window.__m360.personMode = personMode; }
  if (personMode) {
    const ratio = src.map((p2) => {
      let x0 = p2.w; let x1 = -1; let y0 = p2.h; let y1 = -1;
      for (let y = 0; y < p2.h; y += 1) for (let x = 0; x < p2.w; x += 1) {
        if (!p2.m[y * p2.w + x]) continue;
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
      return x1 < x0 ? 0 : (x1 - x0 + 1) / Math.max(1, y1 - y0 + 1);
    });
    const order = src.map((_, i) => i).sort((a, b) => ratio[b] - ratio[a]);
    const frontIdx = order.find((i) => figures[i] !== "thing") ?? order[0];
    const fullCount = figures.filter((f) => f === "full").length;
    const bustCount = figures.filter((f) => f === "bust").length;
    const kind = fullCount > bustCount ? "full" : "bust";
    const front = src[frontIdx];
    // --- view angles: manual labels win; else calibrate silhouettes against
    // each other (seeded evenly in upload order, so walking around the subject
    // in order is respected), rotated so the widest figure photo is the front.
    // If calibration cannot agree, fall back to even spacing in upload order.
    const manual = Array.isArray(window.__manualAngles) ? window.__manualAngles : [];
    let angles = null; let angleMethod = "even";
    if (src.length > 1) {
      try {
        const nrmP = m360.normalizeShared(src.map((o) => ({ m: o.m, w: o.w, h: o.h })), S);
        const init = src.map((_, i) => (i / src.length) * Math.PI * 2);
        const calP = m360.calibrateAngles(nrmP, null, { R: photoMode() ? 48 : 40, coarse: 12, refine: 6, initial: init });
        if (calP && calP.score >= 0.38) {
          angles = calP.angles.map((a) => wrapPi(a - calP.angles[frontIdx]));
          angleMethod = "calibrated";
        }
      } catch (e) { angles = null; }
    }
    if (!angles) {
      angles = src.map((_, i) => wrapPi(((i - frontIdx) / Math.max(1, src.length)) * Math.PI * 2));
    }
    let manualUsed = 0;
    angles = angles.map((a, i) => {
      const mv = manual[i];
      if (mv !== null && mv !== undefined && Number.isFinite(mv)) { manualUsed += 1; return (mv * Math.PI) / 180; }
      return a;
    });
    if (manualUsed) angleMethod = "manual";
    const viewsP = src.map((p2, i) => ({ p: p2, angle: angles[i] }));
    // depth from the view closest to a true side: its width/height ratio over
    // the front's is the body's depth-to-width ratio
    let depthRatio = null;
    {
      let sideI = -1; let sideOff = 1e9;
      angles.forEach((a, i) => {
        const off = Math.abs(Math.abs(wrapPi(a)) - Math.PI / 2);
        if (off < sideOff) { sideOff = off; sideI = i; }
      });
      if (sideI >= 0 && sideOff < 0.6 && ratio[frontIdx] > 0.05) {
        depthRatio = Math.min(1.0, Math.max(0.45, ratio[sideI] / ratio[frontIdx]));
      }
    }
    const bandsP = kind === "full"
      ? [[0.03, 0.11], [0.0, 0.05], [0.18, 0.45], [0.55, 0.90], [0.94, 1.0], [0.12, 0.20], [0.45, 0.62], [0.62, 0.80]]
      : [[0.05, 0.17], [0.0, 0.06], [0.30, 0.58], [0.58, 0.88], [0.86, 1.0], [0.17, 0.28], [0.42, 0.70], [0.70, 0.95]];
    let mesh = null;
    let atlas = null;
    if (kind === "full") {
      const meas = personMeasure(front, S);
      if (meas) {
        mesh = personGeometry(meas, { skin: 0, hair: 1, shirt: 2, trousers: 3, shoes: 4 });
        mesh.person = true;
      }
    } else {
      const meas = bustMeasure(front);
      if (meas) mesh = bustGeometry(meas, { skin: 0, hair: 1, shirt: 2 });
    }
    if (mesh) {
      if (depthRatio) scaleMeshZ(mesh, Math.min(1.35, Math.max(0.6, depthRatio / 0.76)));
      atlas = multiAngleAtlas(viewsP, bandsP, { sharp: photoMode() });
    }
    if (mesh && atlas) {
      mesh.palette = atlas;
      const anglesDeg = angles.map((a) => Math.round(((a * 180) / Math.PI + 360) % 360));
      window.__m360 = {
        build: BUILD, photos: prepped.length, figures, personMode: true,
        method: kind === "full" ? "person" : "bust", figure: kind,
        frontIdx, anglesDeg, angleMethod, depthRatio: depthRatio ? +depthRatio.toFixed(2) : null,
        viewsUsed: viewsP.length, tris: mesh.indices.length / 3,
      };
      try {
        renderUsedStrip(src.map((p2, i) => ({ used: true, url: thumb(p2.canvas), angleDeg: anglesDeg[i], idx: i })));
      } catch (e) { /* strip is proof, never a blocker */ }
      setStage(2, "done"); progress(72);
      showShapeWarning("person");
      await finishBuild(mesh, atlas, (files[0] && files[0].name) || "model-360", started, cfg);
      return;
    }
  }
  // Classify first, and respect the manual type. A person set never goes
  // through plan/lathe/hull at all (handled above); here a top view is a
  // hypothesis that has to earn its place against the all-side-views one.
  const picked360 = typeChoice();
  const bboxStat = (p2) => {
    let x0 = p2.w; let x1 = -1; let y0 = p2.h; let y1 = -1; let n = 0;
    for (let y = 0; y < p2.h; y += 1) {
      for (let x = 0; x < p2.w; x += 1) {
        if (!p2.m[y * p2.w + x]) continue;
        n += 1;
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; y1 = y;
      }
    }
    if (x1 < x0) return { aspect: 0, fill: 0, bw: 0, bh: 0 };
    const bw = x1 - x0 + 1; const bh = y1 - y0 + 1;
    return { aspect: bh / bw, fill: n / (bw * bh), bw, bh };
  };
  const stats360 = src.map(bboxStat);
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
  // all-side hypothesis: every photo is a side view, angles calibrated with
  // no plan constraint. This is the default; a top view must beat it clearly.
  const nrmAll = m360.normalizeShared(src.map((o) => ({ m: o.m, w: o.w, h: o.h })), S);
  const calAll = m360.calibrateAngles(nrmAll, null, { R: photoMode() ? 48 : 40, coarse: 12, refine: 6 });
  let best = { score: calAll.score, cand: -1, nrm: nrmAll, tp: null, cal: calAll };
  let topAccepted = false;
  const cands = [];
  for (let cand = 0; cand < src.length; cand += 1) {
    const others = src.filter((_, i) => i !== cand);
    if (others.length < 2) continue;
    const st = stats360[cand];
    const otherAspects = stats360.filter((_, i) => i !== cand).map((o) => o.aspect).sort((a, b) => a - b);
    const medOther = otherAspects[otherAspects.length >> 1] || 0;
    // a real top view is near-round/square, filled, and the side views are
    // clearly taller than it. A torso photo fails all three.
    const roundish = st.aspect >= 0.7 && st.aspect <= 1.42 && st.fill >= 0.6;
    const taller = medOther >= st.aspect + 0.22 && medOther >= 1.02;
    const eligible = picked360 === "cup" ? (roundish || st.aspect <= 1.6) : (roundish && taller);
    if (!eligible) continue;
    const nrm = m360.normalizeShared(others.map((o) => ({ m: o.m, w: o.w, h: o.h })), S);
    const tp = m360.normalizeMask(src[cand], S, "width");
    const cv = planCvOf(tp);
    if (picked360 !== "cup" && cv > 0.3) continue; // footprint not round/square
    const c = m360.calibrateAngles(nrm, tp, { R: photoMode() ? 48 : 40, coarse: 12, refine: 6 });
    cands.push({ score: c.score, tp, cand, cv });
    // accept only on a clear improvement over all-side, not a tie
    if (c.score >= calAll.score + 0.04 && c.score > (topAccepted ? best.score : -1)) {
      best = { score: c.score, cand, nrm, tp, cal: c };
      topAccepted = true;
    }
  }
  const norm = best.nrm;
  const top = topAccepted ? best.tp : null;
  const cal = best.cal;
  const topIdx = topAccepted ? best.cand : -1;
  let planCv = top ? planCvOf(top) : 1;
  if (top && cands.length > 1) {
    // near-tied plan guesses: take the widest mask so the answer does not
    // depend on photo order
    const rawA = (mm) => { let c = 0; for (let i = 0; i < mm.m.length; i += 1) c += mm.m[i] ? 1 : 0; return c; };
    let tie = top; let tieArea = rawA(tie);
    for (const cd of cands) {
      if (Math.abs(cd.score - best.score) > 0.002) continue;
      const a2 = rawA(cd.tp);
      if (a2 > tieArea) { tie = cd.tp; tieArea = a2; }
    }
    planCv = planCvOf(tie);
  }
  if (window.__m360) {
    window.__m360.planCv = +planCv.toFixed(3);
    window.__m360.topAccepted = topAccepted;
    window.__m360.allSideScore = +calAll.score.toFixed(3);
    window.__m360.picked = picked360;
  }
  // lathe only for auto/cup with a round plan that clearly won; a manual
  // chair/bag/box/phone type is never revolved into a vase
  const confident = topAccepted && (picked360 === "auto" || picked360 === "cup")
    && best.score >= (picked360 === "cup" ? 0.55 : 0.7)
    && planCv <= (picked360 === "cup" ? 0.3 : 0.18);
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
  { // view picking is the default now, not a ?pick experiment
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
    if (photoMode() && views.length > usedViews.length) {
      // photogrammetry: every angle carves. Add views greedily (widest angle
      // spread first); a view whose silhouette disagrees so much that the
      // hull volume collapses is skipped instead of eating the model.
      const volOf = (vv) => {
        const carved = m360.carveHull(vv.map((v) => ({ m: v.mask, w: S, h: S, angle: v.angle, sin: Math.sin(v.angle), cos: Math.cos(v.angle) })), 40, 1, top);
        let c = 0; for (let i = 0; i < carved.solid.length; i += 1) c += carved.solid[i];
        return c;
      };
      let cur = pickInfo.chosen.slice();
      let curVol = volOf(cur.map((k) => views[k]));
      const rest = views.map((_, i) => i).filter((i) => !cur.includes(i));
      for (const k of rest) {
        const trial = cur.concat([k]);
        const v = volOf(trial.map((j) => views[j]));
        if (v >= curVol * 0.45) { cur = trial; curVol = v; }
      }
      cur.sort((a, b) => a - b);
      pickInfo.chosen = cur;
      pickInfo.greedyViews = cur.length + "/" + views.length;
      usedViews = cur.map((k) => views[k]);
    }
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
    pick: true, topAccepted, allSideScore: +calAll.score.toFixed(3), figures, picked: picked360,
    method: "lathe",
  };
  Object.assign(window.__m360, pickInfo, { planCv: +planCv.toFixed(3) });
  try {
    const stripAngles = src.map((_, i) => {
      const vi = sideIdx.indexOf(i);
      return vi >= 0 ? Math.round(((cal.angles[vi] * 180) / Math.PI + 360) % 360) : null;
    });
    window.__m360.stripAnglesDeg = stripAngles;
    renderUsedStrip(src.map((p2, i) => ({ used: true, url: thumb(p2.canvas), angleDeg: stripAngles[i], idx: i })));
  } catch (e) { /* strip is proof, never a blocker */ }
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
    const res = photoMode() ? (quality === "fast" ? 64 : quality === "ultra" ? 128 : 96) : (quality === "fast" ? 48 : quality === "ultra" ? 80 : 64);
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
    const boxLike = picked360 === "box" || (planCv >= 0.25 && (topRectFill >= 0.85 || frFill >= 0.88));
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
        if (frontPhoto) {
          const kind2 = classifyFigure(frontPhoto) === "full" ? "full" : "bust";
          let pm = null;
          if (kind2 === "full") {
            const meas = personMeasure(frontPhoto, S);
            if (meas) { pm = personGeometry(meas, { skin: 0, hair: 1, shirt: 2, trousers: 3, shoes: 4 }); pm.palette = personAtlas(frontPhoto, null); }
          } else {
            const meas = bustMeasure(frontPhoto);
            if (meas) { pm = bustGeometry(meas, { skin: 0, hair: 1, shirt: 2 }); pm.palette = bustAtlas(frontPhoto, null); }
          }
          if (pm) {
            pm.person = true;
            mesh = pm;
            window.__m360.method = kind2 === "full" ? "person" : "bust";
            window.__m360.hasHandle = false;
            window.__m360.hullTris = pm.indices.length / 3;
          }
        }
      }
    }
    if (!mesh) {
    // registered colours in the same S space as the masks: space carving
    // (photo-consistency) and occlusion-aware texture choice need them.
    // Same transform the atlas uses, so colour and silhouette line up.
    let fuseViewsIn = usedViews;
    if (photoMode() && usedViews.length >= 3) {
      try {
        fuseViewsIn = usedViews.map((v, vi) => {
          const ni = pickInfo.chosen && pickInfo.chosen[vi] !== undefined ? pickInfo.chosen[vi] : vi;
          const ph = src[sideIdx[ni]];
          const st = norm[ni];
          if (!ph || !ph.canvas || !st || !st.cx) return v;
          const cc = document.createElement("canvas");
          cc.width = S; cc.height = S;
          const cg = cc.getContext("2d", { willReadFrequently: true });
          cg.fillStyle = "#888"; cg.fillRect(0, 0, S, S);
          const k = ph.canvas.width / Math.max(1, ph.w);
          cg.setTransform(st.scale / k, 0, 0, st.scale / k, S / 2 - st.cx * st.scale, (S - 1) - st.maxy * st.scale);
          cg.drawImage(ph.canvas, 0, 0);
          const dat = cg.getImageData(0, 0, S, S).data;
          return { ...v, color: dat };
        });
        if (m360.checkPhotoOrder) {
          const ordViews = fuseViewsIn.map((v) => ({ m: v.mask, w: S, h: S, color: v.color }));
          const ord = m360.checkPhotoOrder(ordViews);
          // v110: real feature evidence on top of silhouette+histogram —
          // jsfeat FAST+ORB matches between neighbouring photos (lazy-loaded,
          // classical CV, no AI). Abstains on plain objects; never blocks.
          try {
            const enh = await import("./enhance110.js?v=" + BUILD);
            const jsfeat = await enh.loadJsfeat(BUILD);
            const feat = enh.featureOrderCheck(ordViews, jsfeat);
            window.__m360.featureMatches = feat.adjacentMatches;
            window.__m360.featureKeypoints = feat.keypoints;
            window.__m360.featureAbstained = feat.abstained;
            for (const w of feat.warnings) {
              if (!ord.warnings.some((x) => x.type === w.type && x.i === w.i && x.j === w.j)) ord.warnings.push(w);
            }
          } catch (e) { window.__m360.featureErr = String(e && e.message || e); }
          window.__m360.orderWarnings = ord.warnings;
          window.__m360.orderAdjacent = ord.adjacent;
          if (ord.warnings.length) {
            toast(lang === "ar"
              ? "تنبيه: صورة مكررة أو ترتيب الصور مش مظبوط — راجع الزوايا تحت."
              : "Heads up: a duplicate photo or the photo order looks off — check the angles below.");
          }
        }
      } catch (e) { fuseViewsIn = usedViews; }
    }
    const fused0 = fc.fuseViews(fuseViewsIn, { resolution: res, extent: 1, atlasCols: photoMode() ? 4 : 2, fieldSmooth: 1, spaceCarve: photoMode() });
    if (window.__m360) window.__m360.spaceCarved = fused0.spaceCarved || 0;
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
    if (tris < 600 || fillRatio < 0.06) {
      window.__m360.refused = true;
      $("skel").hidden = true;
      $("err").hidden = false;
      $("err").textContent = I18N[lang].notSimple;
      progress(0);
      resetStages();
      clearModel();
      return;
    }
    { // despike + Taubin smoothing are the default, not a ?pick experiment
      // the carve is a block of voxel steps: at an angle it reads as stripes. Taubin
      // smoothing keeps the volume and takes the steps out; the normals have to be
      // re-derived because the vertices moved.
      const spikes = m360.despike({ positions: fused.positions, normals: fused.normals, uvs: fused.uvs, indices: fused.indices }, { rounds: 2 });
      const sm0 = m360.smoothMesh(spikes, { rounds: fused0.spaceCarved ? 8 : (photoMode() ? (quality === "ultra" ? 16 : 22) : 30), lambda: 0.6 });
      let sm = m360.repairMesh ? m360.repairMesh(sm0) : sm0;
      // tablet budget: simplify only when the hull is heavy (ultra res).
      // v110: meshoptimizer edge-collapse first (lazy-loaded, MIT) — it
      // preserves shape/UVs far better than vertex clustering, with atlas
      // seam vertices locked so texture never smears across photos. The
      // v109 clustering stays as the fallback if the library cannot load.
      if (sm.indices.length / 3 > 55000) {
        const simpOpts = { targetTris: 55000, atlasCols: photoMode() ? 4 : 2, atlasRows: Math.ceil(usedViews.length / (photoMode() ? 4 : 2)) };
        let simp = null;
        try {
          const enh = await import("./enhance110.js?v=" + BUILD);
          const MeshoptSimplifier = await enh.loadMeshopt(BUILD);
          simp = enh.simplifyWithMeshopt(sm, simpOpts, MeshoptSimplifier);
          if (simp) {
            window.__m360.simplifyVia = "meshoptimizer";
            window.__m360.simplifyError = simp.simplifyError;
          }
        } catch (e) { window.__m360.simplifyErr = String(e && e.message || e); simp = null; }
        if (!simp && m360.simplifyMesh) {
          simp = m360.simplifyMesh(sm, simpOpts);
          if (simp && simp.indices.length < sm.indices.length) window.__m360.simplifyVia = "clustering";
        }
        if (simp && simp.indices.length < sm.indices.length) {
          window.__m360.simplifiedFrom = sm.indices.length / 3;
          // meshopt output carries no normals: repairMesh only recomputes
          // them when present, so seed zeros and let the welded-normal pass
          // below (sm.normals length check) rebuild them from the faces.
          if (!simp.normals) simp.normals = new Float32Array(simp.positions.length);
          sm = m360.repairMesh ? m360.repairMesh(simp) : simp;
        }
      }
      const P2 = sm.positions; const I2 = sm.indices;
      // fuseViews duplicates vertices per face (per-face UV), so recomputing
      // normals from raw indices would flat-shade every triangle. smoothMesh
      // welds by position and returns smooth normals — use those.
      const N2 = sm.normals && sm.normals.length === P2.length ? Float32Array.from(sm.normals) : new Float32Array(P2.length);
      for (let t = 0; !(sm.normals && sm.normals.length === P2.length) && t < I2.length; t += 3) {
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
  // photogrammetry hull: per-face best-view projection into an atlas of the
  // actual photos (fuseViews already chose, per triangle, the view that saw
  // that face most square-on). Blending a strip would wash the detail out.
  const photoHull = photoMode() && isHull;
  if (!photoHull && !isBox && !isPerson && views && views.length > 1) {
    // blended strip from EVERY side photo (even ones the carve dropped):
    // each direction of the barrel is painted by the photos that saw it,
    // weighted square-on, exposure-normalised. Hull and lathe share it.
    try {
      const manualA = Array.isArray(window.__manualAngles) ? window.__manualAngles : [];
      const stripViews = views.map((v, i) => {
        const srcI = sideIdx[i];
        const mv = manualA[srcI];
        return { p: src[srcI], angle: (mv !== null && mv !== undefined && Number.isFinite(mv)) ? (mv * Math.PI) / 180 : v.angle };
      });
      cylCanvas = multiAngleAtlas(stripViews, [[0, 1]], { sharp: photoMode() });
      if (window.__m360) { window.__m360.cyl = !!cylCanvas; window.__m360.stripViews = stripViews.length; }
    } catch (e) {
      cylCanvas = null;
      if (window.__m360) window.__m360.cylErr = String(e && e.message || e);
    }
  }
  const cell = photoHull ? (quality === "fast" ? 384 : 512) : (quality === "fast" ? 256 : quality === "ultra" ? 512 : 384);
  const cols = isBox ? 2 : (photoHull ? 4 : 1);
  const cellsN = isBox ? 5 : (photoHull ? usedViews.length : 1);
  const rows = Math.max(1, Math.ceil(cellsN / cols));
  const atlas = document.createElement("canvas");
  atlas.width = isPerson && mesh.palette ? mesh.palette.width : (cylCanvas ? cylCanvas.width : cell * cols);
  atlas.height = isPerson && mesh.palette ? mesh.palette.height : (cylCanvas ? cylCanvas.height : cell * rows);
  const ag = atlas.getContext("2d");
  ag.fillStyle = "#c8cbd0";
  ag.fillRect(0, 0, atlas.width, atlas.height);
  let textured = 0;
  const toNorm = (u) => (pickInfo.chosen && pickInfo.chosen[u] !== undefined ? pickInfo.chosen[u] : u);
  try {
    if (isPerson && mesh.palette) {
      ag.setTransform(1, 0, 0, 1, 0, 0);
      ag.drawImage(mesh.palette, 0, 0, atlas.width, atlas.height);
      textured += 1;
    }
    if (cylCanvas) {
      ag.setTransform(1, 0, 0, 1, 0, 0);
      ag.drawImage(cylCanvas, 0, 0, atlas.width, atlas.height);
      textured += 1;
    }
    for (let k = 0; k < cellsN; k += 1) {
      if (cylCanvas || isPerson) break;
      // each hull cell holds its own view's photo: fuseViews is assumed to
      // emit per-face UVs into this 2-column atlas (cell = usedViews order),
      // so no triangle interpolates across cells any more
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
        : (isHull ? toNorm(k) : profIdx);
      const ph = src[sideIdx[vi]];
      const st = norm[vi];
      if (!ph || !ph.canvas || !st || !st.cx) continue;
      const a = (cell * st.scale) / S;
      const col = k % cols;
      const row = Math.floor(k / cols);
      ag.setTransform(a, 0, 0, a, col * cell + cell * (0.5 - (st.cx * st.scale) / S), row * cell + cell * ((S - 1) / S - (st.maxy * st.scale) / S));
      if (photoHull) {
        // exposure-match this photo to the set median so seams do not step
        try {
          const dat = ph.canvas.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, ph.canvas.width, ph.canvas.height).data;
          let lum = 0; let ln = 0;
          for (let y = 0; y < ph.h; y += 3) for (let x = 0; x < ph.w; x += 3) {
            if (!ph.m[y * ph.w + x]) continue;
            const kk = (y * ph.canvas.width + x) * 4;
            lum += 0.299 * dat[kk] + 0.587 * dat[kk + 1] + 0.114 * dat[kk + 2]; ln += 1;
          }
          const mean = ln ? lum / ln : 128;
          if (!window.__lumMed) {
            const means = usedViews.map((v, vi2) => {
              const p2 = src[sideIdx[toNorm(vi2)]];
              if (!p2) return 128;
              const d2 = p2.canvas.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, p2.canvas.width, p2.canvas.height).data;
              let l2 = 0; let n2 = 0;
              for (let y = 0; y < p2.h; y += 4) for (let x = 0; x < p2.w; x += 4) {
                if (!p2.m[y * p2.w + x]) continue;
                const kk = (y * p2.canvas.width + x) * 4;
                l2 += 0.299 * d2[kk] + 0.587 * d2[kk + 1] + 0.114 * d2[kk + 2]; n2 += 1;
              }
              return n2 ? l2 / n2 : 128;
            }).sort((p2, q2) => p2 - q2);
            window.__lumMed = means[means.length >> 1] || 128;
          }
          const gain = Math.min(1.18, Math.max(0.85, window.__lumMed / Math.max(20, mean)));
          ag.filter = "brightness(" + gain.toFixed(3) + ")";
        } catch (e) { /* uncalibrated is still a texture */ }
      }
      ag.drawImage(ph.canvas, 0, 0);
      ag.filter = "none";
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
    bm2.closed = true;
    mesh = bm2;
    window.__m360.hullTris = bm2.indices.length / 3;
    window.__m360.tris = bm2.indices.length / 3;
    window.__m360.faceRect = [+(rF.u1 - rF.u0).toFixed(3), +(rF.v1 - rF.v0).toFixed(3)];
  }
  if (window.__m360) window.__m360.textured = textured;
  if (isPerson) {
    // the body's uvs already point at its palette rows
  } else if (!mesh.parametric && cylCanvas && mesh.uvs && !photoHull) {
    // the strip carries the whole barrel: u = 0.25 - azimuth/2pi (front
    // centre at 0.25), v = height. Faces crossing the u seam get +1 on the
    // wrapped side (wrapS repeat) so no triangle streaks across the strip.
    applyStripUV(mesh, isHull);
  } else if (!mesh.parametric && !isHull && !isBox && mesh.uvs) {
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
  try {
    const fh = fillHoles(mesh);
    if (fh.filled) mesh = fh.mesh;
    if (window.__m360) window.__m360.holesFilled = fh.filled;
  } catch (e) { /* hole filling never blocks */ }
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
  showShapeWarning(confident ? null : ((mm2.method === "person" || mm2.method === "bust") ? "person" : (mm2.method === "hull" ? (mm2.weak ? "hull2" : "hull") : (mm2.method === "box" ? "hull" : "shape"))));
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
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.matchMedia && window.matchMedia("(pointer: coarse)").matches ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x10152a);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.01, 100);

  // image-based light from a tiny generated gradient (no external HDR):
  // soft sky above, dark floor below, one warm bounce — standard materials
  // stop looking flat without any network fetch
  try {
    const ec = document.createElement("canvas");
    ec.width = 64; ec.height = 32;
    const eg = ec.getContext("2d");
    const grad = eg.createLinearGradient(0, 0, 0, 32);
    grad.addColorStop(0, "#dfe9ff");
    grad.addColorStop(0.45, "#8fa3c8");
    grad.addColorStop(0.55, "#3a4358");
    grad.addColorStop(1, "#141824");
    eg.fillStyle = grad;
    eg.fillRect(0, 0, 64, 32);
    eg.fillStyle = "rgba(255,214,170,0.85)";
    eg.beginPath(); eg.arc(46, 10, 6, 0, Math.PI * 2); eg.fill();
    const etex = new THREE.CanvasTexture(ec);
    etex.mapping = THREE.EquirectangularReflectionMapping;
    etex.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromEquirectangular(etex).texture;
    etex.dispose();
    pmrem.dispose();
  } catch (e) { /* lights below still carry the scene */ }
  scene.add(new THREE.HemisphereLight(0xe6eeff, 0x1b2236, 1.15));
  const key = new THREE.DirectionalLight(0xffffff, 2.1);
  key.position.set(0.9, 1.2, 1.3);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xa8c0ff, 0.8);
  fill.position.set(-1.1, 0.25, 0.8);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xc9aaff, 1.25);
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
    const THREE = v.THREE;
    // a photo taken looking down into a cup: the picture lives on the opening,
    // so the default camera has to be high enough to show it, not a blank wall
    if (window.__m360 && window.__m360.cupPlan) {
      v.yaw = 0.35; v.pitch = 0.62;
      if (v.fitDist) v.dist = v.fitDist;
      v.camera.position.set(
        v.dist * Math.cos(v.pitch) * Math.sin(v.yaw),
        v.dist * Math.sin(v.pitch),
        v.dist * Math.cos(v.pitch) * Math.cos(v.yaw)
      );
      v.camera.lookAt(0, 0, 0);
    }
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
    texture.wrapS = THREE.RepeatWrapping;
    texture.needsUpdate = true;

    const mat = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.82, metalness: 0.02, envMapIntensity: 0.55, side: mesh.closed ? THREE.FrontSide : THREE.DoubleSide });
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
    // blob contact shadow: a radial-gradient disc under the model, sized to
    // its footprint. It does not rotate with the model (a circle would not
    // show it) and grounds the object instead of floating it in space.
    if (v.shadow) { v.scene.remove(v.shadow); v.shadow.material.map.dispose(); v.shadow.material.dispose(); v.shadow.geometry.dispose(); v.shadow = null; }
    try {
      const sc = document.createElement("canvas");
      sc.width = 128; sc.height = 128;
      const sg = sc.getContext("2d");
      const rg = sg.createRadialGradient(64, 64, 4, 64, 64, 62);
      rg.addColorStop(0, "rgba(0,0,0,0.55)");
      rg.addColorStop(0.6, "rgba(0,0,0,0.28)");
      rg.addColorStop(1, "rgba(0,0,0,0)");
      sg.fillStyle = rg;
      sg.fillRect(0, 0, 128, 128);
      const stex = new THREE.CanvasTexture(sc);
      const smat = new THREE.MeshBasicMaterial({ map: stex, transparent: true, depthWrite: false });
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), smat);
      shadow.rotation.x = -Math.PI / 2;
      v.shadow = shadow;
      v.scene.add(shadow);
    } catch (e) { /* shadow is polish, never a blocker */ }
    v.radius = sphere.radius || 0.6;
    // fit the whole bounding box, not the bounding sphere: a tall mug kept its
    // top and bottom outside the frame
    const bbox = new THREE.Box3().setFromObject(obj);
    const size = new THREE.Vector3();
    bbox.getSize(size);
    if (v.shadow) {
      const fp = Math.max(size.x, size.z) * 1.45;
      v.shadow.scale.set(fp, fp, 1);
      v.shadow.position.set(0, -size.y / 2 - Math.max(0.01, size.y * 0.02), 0);
    }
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
  if ($("stlBtn")) $("stlBtn").removeAttribute("aria-disabled");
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

/* ---------- STL export (3D printing), from the user's own v47 copy ---------- */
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
  const SIZE = 100; // model height in millimetres
  g.computeBoundingBox();
  const bb = g.boundingBox;
  const k = SIZE / Math.max(1e-6, bb.max.y - bb.min.y);
  for (let t = 0; t < n; t += 1) {
    const ia = idx[t * 3] * 3; const ib = idx[t * 3 + 1] * 3; const ic = idx[t * 3 + 2] * 3;
    const e1x = p[ib] - p[ia]; const e1y = p[ib + 1] - p[ia + 1]; const e1z = p[ib + 2] - p[ia + 2];
    const e2x = p[ic] - p[ia]; const e2y = p[ic + 1] - p[ia + 1]; const e2z = p[ic + 2] - p[ia + 2];
    let nx = e1y * e2z - e1z * e2y; let ny = e1z * e2x - e1x * e2z; let nz = e1x * e2y - e1y * e2x;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    // STL is Z-up: (x, y, z) -> (x, -z, y), normals included
    dv.setFloat32(o, nx, true); dv.setFloat32(o + 4, -nz, true); dv.setFloat32(o + 8, ny, true);
    o += 12;
    for (let c = 0; c < 3; c += 1) {
      const i = idx[t * 3 + c] * 3;
      dv.setFloat32(o, (p[i] - (bb.min.x + bb.max.x) / 2) * k, true);
      dv.setFloat32(o + 4, -(p[i + 2] - (bb.min.z + bb.max.z) / 2) * k, true);
      dv.setFloat32(o + 8, (p[i + 1] - bb.min.y) * k, true);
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
async function cutMask(canvas, W, H) {
  if (photoMode()) {
    // no AI: border flood fill on colour distance, sensitivity from the UI
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(canvas, 0, 0, W, H);
    const px = g.getImageData(0, 0, W, H).data;
    return floodCutMask(px, W, H, { sensitivity: cutSens });
  }
  const ort = await loadOrt();
  if (!cutSession) {
    cutSession = await ort.InferenceSession.create("./models/u2netp.onnx", { executionProviders: ["wasm"] });
  }
  const S = 320;
  // letterbox, never squash: stretching a tall photo to a square distorted
  // every silhouette the classifier and the hull then measured. Pad with the
  // photo's own border colour so the model sees backdrop, not a black frame.
  const scale = Math.min(S / W, S / H);
  const dw = Math.max(1, Math.round(W * scale));
  const dh = Math.max(1, Math.round(H * scale));
  const ox = Math.floor((S - dw) / 2);
  const oy = Math.floor((S - dh) / 2);
  const small = document.createElement("canvas");
  small.width = S;
  small.height = S;
  const g = small.getContext("2d");
  try {
    const probe = canvas.getContext("2d").getImageData(0, 0, Math.min(4, W), Math.min(4, H)).data;
    g.fillStyle = "rgb(" + probe[0] + "," + probe[1] + "," + probe[2] + ")";
  } catch (e) { g.fillStyle = "#808080"; }
  g.fillRect(0, 0, S, S);
  g.drawImage(canvas, 0, 0, W, H, ox, oy, dw, dh);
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
  // raw probability, no min-max: stretching the output to full range forced a
  // foreground even when the model was unsure. Hysteresis instead: seeds the
  // model is sure about (>0.65), grown through pixels it leans towards (>0.35).
  let mx = -Infinity;
  for (let i = 0; i < data.length; i += 1) if (data[i] > mx) mx = data[i];
  const prob = new Float32Array(S * S);
  for (let i = 0; i < S * S; i += 1) {
    prob[i] = mx > 1.5 ? 1 / (1 + Math.exp(-data[i])) : Math.max(0, Math.min(1, data[i]));
  }
  const grown = new Uint8Array(S * S);
  const stack = [];
  for (let y = oy; y < oy + dh; y += 1) {
    for (let x = ox; x < ox + dw; x += 1) {
      const i = y * S + x;
      if (prob[i] > 0.65) { grown[i] = 1; stack.push(i); }
    }
  }
  while (stack.length) {
    const i = stack.pop();
    const x = i % S; const y = (i - x) / S;
    const nb = [x > ox ? i - 1 : -1, x < ox + dw - 1 ? i + 1 : -1, y > oy ? i - S : -1, y < oy + dh - 1 ? i + S : -1];
    for (const j of nb) {
      if (j >= 0 && !grown[j] && prob[j] > 0.35) { grown[j] = 1; stack.push(j); }
    }
  }
  // back to photo size: crop the letterbox out, scale up smoothly, threshold
  const crop = document.createElement("canvas");
  crop.width = dw; crop.height = dh;
  const cg = crop.getContext("2d");
  const cimg = cg.createImageData(dw, dh);
  for (let y = 0; y < dh; y += 1) {
    for (let x = 0; x < dw; x += 1) {
      const v = grown[(y + oy) * S + (x + ox)] ? 255 : 0;
      const k = (y * dw + x) * 4;
      cimg.data[k] = v; cimg.data[k + 1] = v; cimg.data[k + 2] = v; cimg.data[k + 3] = 255;
    }
  }
  cg.putImageData(cimg, 0, 0);
  const full = document.createElement("canvas");
  full.width = W;
  full.height = H;
  const fg = full.getContext("2d");
  fg.imageSmoothingEnabled = true;
  fg.drawImage(crop, 0, 0, W, H);
  const fullData = fg.getImageData(0, 0, W, H).data;
  let mask = new Uint8Array(W * H);
  for (let i = 0; i < mask.length; i += 1) mask[i] = fullData[i * 4] > 127 ? 255 : 0;
  mask = keepComponents(mask, W, H);
  // shave the 1px outline: it is half backdrop colour and it is what smeared
  let on = 0;
  for (let i = 0; i < mask.length; i += 1) if (mask[i]) on += 1;
  if (on > W * H * 0.01) mask = morphMask(mask, W, H, false);
  return mask;
}


/* ---------- relief field: depth inside the cut, falling to zero at the cut edge ---------- */
// Percentile-normalised inside the mask (one outlier pixel used to flatten the
// whole relief) and smoothed with an edge-aware bilateral pass guided by the
// photo's own colours when available, so depth steps at real edges survive
// instead of turning rubbery.
function reliefField(depth, mask, W, H, rim = 0.14, guideCanvas) {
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
  const hist = new Float64Array(256);
  let inside = 0;
  for (let i = 0; i < dist.length; i += 1) {
    if (!mask[i]) continue;
    if (dist[i] > maxD) maxD = dist[i];
    hist[Math.max(0, Math.min(255, depth[i] | 0))] += 1;
    inside += 1;
  }
  let lo = 0; let hi = 255;
  if (inside > 50) {
    let acc = 0;
    for (let v = 0; v < 256; v += 1) { acc += hist[v]; if (acc >= inside * 0.02) { lo = v; break; } }
    acc = 0;
    for (let v = 255; v >= 0; v -= 1) { acc += hist[v]; if (acc >= inside * 0.02) { hi = v; break; } }
    if (hi - lo < 12) { lo = Math.max(0, lo - 6); hi = Math.min(255, hi + 6); }
  }
  const span = Math.max(1, hi - lo);
  // normalised depth, then two bilateral passes (radius 2). The range weight
  // comes from colour difference when a guide image is given, else from the
  // depth difference itself (guided by its own edges).
  let dn = new Float32Array(W * H);
  for (let i = 0; i < dn.length; i += 1) dn[i] = Math.max(0, Math.min(1, (depth[i] - lo) / span));
  let guide = null;
  if (guideCanvas) {
    try {
      const gc = document.createElement("canvas");
      gc.width = W; gc.height = H;
      const gg = gc.getContext("2d");
      gg.drawImage(guideCanvas, 0, 0, W, H);
      guide = gg.getImageData(0, 0, W, H).data;
    } catch (e) { guide = null; }
  }
  const R = 2;
  for (let pass = 0; pass < 2; pass += 1) {
    const out = Float32Array.from(dn);
    for (let y = 0; y < H; y += 1) {
      for (let x = 0; x < W; x += 1) {
        const i = y * W + x;
        if (!mask[i]) continue;
        let sum = 0; let wsum = 0;
        for (let dy = -R; dy <= R; dy += 1) {
          const yy = y + dy;
          if (yy < 0 || yy >= H) continue;
          for (let dx = -R; dx <= R; dx += 1) {
            const xx = x + dx;
            if (xx < 0 || xx >= W) continue;
            const j = yy * W + xx;
            if (!mask[j]) continue;
            const spatial = Math.exp(-(dx * dx + dy * dy) / 4.5);
            let range;
            if (guide) {
              const dr = guide[i * 4] - guide[j * 4];
              const dg = guide[i * 4 + 1] - guide[j * 4 + 1];
              const db = guide[i * 4 + 2] - guide[j * 4 + 2];
              range = Math.exp(-(dr * dr + dg * dg + db * db) / 2600);
            } else {
              const dd = dn[i] - dn[j];
              range = Math.exp(-(dd * dd) / 0.008);
            }
            const wt = spatial * (0.15 + 0.85 * range);
            sum += dn[j] * wt; wsum += wt;
          }
        }
        if (wsum > 0) out[i] = sum / wsum;
      }
    }
    dn = out;
  }
  const edge = Math.max(1, maxD * rim);
  const field = new Uint8Array(W * H);
  for (let i = 0; i < field.length; i += 1) {
    if (!mask[i]) { field[i] = 0; continue; }
    const t = Math.min(1, dist[i] / edge);
    const fall = Math.sin(t * Math.PI / 2);
    field[i] = Math.round(Math.max(0, Math.min(1, dn[i])) * fall * 255);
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
  window.__manualAngles = [];
  openCrop(frozen, (picked) => startPipeline(picked));
};
$("file").onchange = takeFiles;
if ($("objType")) {
  try { const v = localStorage.getItem("l3d:type"); if (v) $("objType").value = v; } catch (e) { /* private mode */ }
  $("objType").onchange = () => { try { localStorage.setItem("l3d:type", $("objType").value); } catch (e) { /* ignore */ } if (window.__lastFiles && window.__lastFiles.length && !running) startPipeline(window.__lastFiles); };
}
if ($("buildMode")) {
  $("buildMode").value = buildMode;
  const syncSens = () => { if ($("sensRow")) $("sensRow").style.display = photoMode() ? "" : "none"; };
  syncSens();
  $("buildMode").onchange = () => {
    buildMode = $("buildMode").value === "ai" ? "ai" : "photo";
    try { localStorage.setItem("l3d:build", buildMode); } catch (e) { /* ignore */ }
    syncSens();
  };
}
if ($("cutSens")) {
  $("cutSens").value = String(Math.round(cutSens * 100));
  $("cutSens").oninput = () => {
    cutSens = Math.min(1, Math.max(0, Number($("cutSens").value) / 100));
    try { localStorage.setItem("l3d:sens", String(cutSens)); } catch (e) { /* ignore */ }
  };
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
  let anyAngle = false;
  list.forEach((it) => {
    const cell = document.createElement("figure");
    cell.className = "usedcell" + (it.used ? "" : " off");
    if (it.url) { const im = document.createElement("img"); im.src = it.url; im.alt = ""; cell.appendChild(im); }
    const cap = document.createElement("figcaption");
    cap.textContent = it.used
      ? (it.angleDeg !== undefined && it.angleDeg !== null ? angleLabel(it.angleDeg) : (lang === "ar" ? "مستخدمة" : "used"))
      : (it.reason || (lang === "ar" ? "متشالة" : "dropped"));
    cell.appendChild(cap);
    if (it.used && it.idx !== undefined && used > 1) {
      anyAngle = true;
      const sel = document.createElement("select");
      sel.setAttribute("aria-label", lang === "ar" ? "زاوية الصورة" : "photo angle");
      sel.style.cssText = "width:100%;margin-top:4px;padding:6px 2px;border-radius:8px;border:1px solid #33406b;background:#141a2c;color:#e8ecf5;font:600 11px system-ui,sans-serif";
      const auto = document.createElement("option");
      auto.value = "";
      auto.textContent = lang === "ar" ? "تلقائي" : "auto";
      sel.appendChild(auto);
      for (const L of ANGLE_LABELS) {
        const o = document.createElement("option");
        o.value = String(L[0]);
        o.textContent = (lang === "ar" ? L[1] : L[2]) + " " + L[0] + "°";
        sel.appendChild(o);
      }
      const cur = Array.isArray(window.__manualAngles) ? window.__manualAngles[it.idx] : null;
      sel.value = cur === null || cur === undefined ? "" : String(cur);
      sel.onchange = () => {
        if (!Array.isArray(window.__manualAngles)) window.__manualAngles = [];
        window.__manualAngles[it.idx] = sel.value === "" ? null : Number(sel.value);
      };
      cell.appendChild(sel);
    }
    row.appendChild(cell);
  });
  box.appendChild(row);
  if (anyAngle && window.__lastFiles && window.__lastFiles.length > 1) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn ghost";
    btn.style.cssText = "margin-top:8px;width:100%";
    btn.textContent = lang === "ar" ? "أعد البناء بالزوايا دي" : "Rebuild with these angles";
    btn.onclick = () => { if (window.__lastFiles) startPipeline(window.__lastFiles); };
    box.appendChild(btn);
    const hint = document.createElement("p");
    hint.className = "usedline";
    hint.style.marginTop = "6px";
    hint.textContent = lang === "ar"
      ? "الزاوية تحت كل صورة تقدير تلقائي — لو صورة متسمية غلط، صححها واضغط إعادة البناء."
      : "The angle under each photo is an automatic estimate — fix any wrong one and rebuild.";
    box.appendChild(hint);
  }
  box.hidden = false;
}
async function startPipeline(picked) {
  const list = picked;
  if (!list.length) return;
  if (list.length > 1) { const mb = document.getElementById("maskBtn"); if (mb) mb.hidden = true; }
  window.__lastFiles = list;
  if (list.length === 2 && (typeChoice() === "person" || typeChoice() === "auto")) {
    // two photos of a person are front + back, not a 360 set with a fake top
    try {
      const first = await prepare(await maybeConvertHeic(list[0]));
      const m0 = await cutMask(first.canvas, first.w, first.h);
      const fig = classifyFigure({ m: cleanMask(m0, first.w, first.h, 1), w: first.w, h: first.h });
      if (typeChoice() === "person" || fig !== "thing") {
        run(list[0], list[1]);
        return;
      }
    } catch (e) { /* fall through to the multi path */ }
  }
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
if ($("depthStrength")) {
  let depthTimer = 0;
  $("depthStrength").oninput = () => {
    const mesh = window.__lastMesh;
    if (!mesh || !viewer || !viewer.obj) return;
    const want = Math.max(0.2, Math.min(2, Number($("depthStrength").value) / 100));
    const applied = window.__depthApplied || 1;
    if (Math.abs(want - applied) < 0.01) return;
    scaleDepth(mesh, want / applied);
    window.__depthApplied = want;
    const geo = viewer.obj.geometry;
    geo.attributes.position.needsUpdate = true;
    geo.setAttribute("normal", new viewer.THREE.BufferAttribute(mesh.normals, 3));
    geo.computeBoundingSphere();
    // re-export GLB so the download matches what is on screen (debounced)
    clearTimeout(depthTimer);
    depthTimer = setTimeout(async () => {
      try {
        const tex = await textureBlob(window.__lastTex, MODES[quality].tex);
        const glb = writeGlb(mesh, new Uint8Array(await tex.arrayBuffer()));
        if (current && current.url) URL.revokeObjectURL(current.url);
        const url = URL.createObjectURL(glb);
        current = { url, blob: glb, stats: current ? current.stats : null };
        $("dl").href = url;
      } catch (e) { /* viewer already updated; download keeps previous */ }
    }, 450);
  };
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
if ($("stlBtn")) $("stlBtn").onclick = () => downloadStl();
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
/* ---------- v113: try-it samples + manual mask editor ---------- */
document.querySelectorAll("[data-sample]").forEach((b) => {
  b.onclick = async () => {
    if (running) return;
    const s = SAMPLES.find((x) => x.key === b.dataset.sample);
    if (!s) return;
    try {
      const f = await sampleFile(s.key);
      window.__sample = s.key;
      window.__maskEdits = null; // a fresh sample starts with a clean mask
      window.__manualAngles = [];
      const sel = document.getElementById("objType");
      if (sel) sel.value = s.type;
      startPipeline([f]); // drawn sample: build immediately, no crop step
    } catch (e) { toast(I18N[lang].errGeneric); }
  };
});
if ($("maskBtn")) {
  $("maskBtn").onclick = () => {
    const st = window.__maskState;
    if (!st || running) return;
    openMaskEditor({
      canvas: st.canvas, mask: st.mask, w: st.w, h: st.h, lang,
      edits: window.__maskEdits && window.__maskEdits.key === st.key ? window.__maskEdits.edits : null,
      onApply: (edits) => {
        window.__maskEdits = edits ? { key: st.key, w: st.w, h: st.h, edits } : null;
        const c = countMaskEdits(edits);
        window.__maskEditCount = c;
        toast(lang === "ar"
          ? (edits ? `اتحفظ تعديل القناع (${c.total} بكسل) — بعيد البناء` : "مفيش تعديلات — بعيد البناء بالقناع التلقائي")
          : "Mask edits saved — rebuilding");
        if (window.__lastFiles && window.__lastFiles.length) startPipeline(window.__lastFiles);
      },
    });
  };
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

// deep link: /pro/?type=obelisk preselects the object type, so the library's
// "our pieces" cards land on the right template instead of "auto"
try {
  const want = new URLSearchParams(location.search).get("type");
  const sel = document.getElementById("objType");
  if (want && sel && [...sel.options].some((o) => o.value === want)) {
    sel.value = want;
    sel.dispatchEvent(new Event("change", { bubbles: true }));
  }
} catch (e) { /* a bad query string must not break the page */ }
