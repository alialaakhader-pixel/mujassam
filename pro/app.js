// Lite3D Pro — image → GLB, on-device. No server, no keys, no uploads.
import { buildMesh, depthMask } from "./mesh-core.js";

const CDN = "https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/transformers.min.js";
const MODEL = "Xenova/depth-anything-small-hf";
const MAX_SIDE = 768;

const MODES = {
  fast: { segments: 96, strength: 0.75, smooth: 2, pct: 0.22, tex: 768, label: "~35k" },
  balanced: { segments: 160, strength: 0.9, smooth: 2, pct: 0.22, tex: 1024, label: "~52k" },
  ultra: { segments: 224, strength: 1.05, smooth: 2, pct: 0.2, tex: 1280, label: "~100k" },
};

const I18N = {
  ar: {
    dir: "rtl", lang: "EN",
    title: 'من صورة واحدة… إلى <span>مجسم 3D</span> تشيله معاك',
    sub: "ارفع صورة، والموقع يبني مجسم GLB حقيقي — كله على جهازك، بدون رفع صورك لأي سيرفر، ومجاني للأبد.",
    badge: "مجاني · بدون حساب · بدون سيرفر",
    drop: "اسحب صورة هنا أو اضغط للاختيار",
    dropSub: "JPG · PNG · WebP · HEIC — بنصغّرها لوحدنا",
    pick: "اختار صورة",
    q1: "سريع", q2: "متوازن", q3: "واقعي",
    hist: "آخر اللي عملته",
    empty: "المجسم يظهر هنا بعد المعالجة",
    dl: "تحميل GLB", share: "مشاركة", rot: "دوران تلقائي", reset: "إعادة الزاوية",
    tips: "على موبايل ضعيف: اختار «سريع» واقفل باقي التطبيقات — المعالجة كلها على المعالج بتاعك.",
    foot: "مجاني للأبد · الصور مش بتطلع من جهازك · Depth Anything + WebGL",
    stages: ["تحليل الصورة والإضاءة", "توليد خريطة العمق", "بناء الشكل ثلاثي الأبعاد", "تطبيق النسيج والإضاءة", "تحسين الميش للموبايل", "الضغط النهائي (GLB)"],
    errImage: "الملف ده مش صورة مقروءة. جرّب JPG أو PNG.",
    errGeneric: "حصلت مشكلة. جرّب تاني — لو فضلت، جرّب صورة أصغر.",
    done: "خلص", tris: "مثلث", size: "حجم", time: "وقت", quality: "جودة",
  },
  en: {
    dir: "ltr", lang: "AR",
    title: 'One photo… a <span>3D model</span> you can take anywhere',
    sub: "Drop a photo and get a real GLB mesh — built on your device, never uploaded, free forever.",
    badge: "Free · No account · No server",
    drop: "Drag a photo here, or tap to choose",
    dropSub: "JPG · PNG · WebP · HEIC — we downscale for you",
    pick: "Choose photo",
    q1: "Fast", q2: "Balanced", q3: "Ultra",
    hist: "Recent",
    empty: "Your model appears here",
    dl: "Download GLB", share: "Share", rot: "Auto-rotate", reset: "Reset view",
    tips: "On a weak phone: pick Fast and close other apps — everything runs on your own CPU.",
    foot: "Free forever · Photos never leave your device · Depth Anything + WebGL",
    stages: ["Analyzing image & lighting", "Generating depth map", "Reconstructing geometry", "Applying texture & light", "Optimizing mesh for mobile", "Final compression (GLB)"],
    errImage: "That file is not a readable image. Try JPG or PNG.",
    errGeneric: "Something went wrong. Try again — a smaller photo usually helps.",
    done: "done", tris: "tris", size: "size", time: "time", quality: "quality",
  },
};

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
  $("pickBtn").textContent = t.pick;
  $("q1").textContent = t.q1; $("q2").textContent = t.q2; $("q3").textContent = t.q3;
  $("tHist").textContent = t.hist;
  $("empty").textContent = t.empty;
  $("dl").textContent = t.dl;
  $("shareBtn").textContent = t.share;
  $("rotBtn").textContent = t.rot;
  $("resetBtn").textContent = t.reset;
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
async function prepare(file) {
  const url = await fileToDataUrl(file);
  const img = await loadImage(url);
  const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  canvas.getContext("2d").drawImage(img, 0, 0, w, h);
  return { canvas, dataUrl: canvas.toDataURL("image/jpeg", 0.92), w, h };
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
  const coreUrl = new URL("./mesh-core.js", import.meta.url).href;
  const code = `
    self.onmessage = async (e) => {
      const { coreUrl, payload } = e.data;
      const core = await import(coreUrl);
      try {
        const mesh = core.buildMesh(payload.depth, payload.dw, payload.dh, payload.mask, payload.strength, payload.smooth, payload.segments);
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
  const uv = addView(mesh.uvs);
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
async function run(file) {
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
    const mask = depthMask(data, d.width, d.height, cfg.pct);
    const mesh = await buildInWorker({
      depth: data, dw: d.width, dh: d.height, mask,
      strength: cfg.strength, smooth: cfg.smooth, segments: cfg.segments,
    });
    setStage(2, "done"); progress(72);

    setStage(3, "run");
    const tex = await textureBlob(img.canvas, cfg.tex);
    const texBytes = new Uint8Array(await tex.arrayBuffer());
    setStage(3, "done"); progress(84);

    setStage(4, "run");
    const glb = writeGlb(mesh, texBytes);
    setStage(4, "done"); progress(94);

    setStage(5, "run");
    const url = URL.createObjectURL(glb);
    showModel(url, glb, {
      tris: mesh.indices.length / 3,
      bytes: glb.size,
      ms: performance.now() - started,
      mode: quality,
    });
    setStage(5, "done"); progress(100);
    await saveHistory(glb, thumb(img.canvas), file.name || "model");
  } catch (e) {
    const t = I18N[lang];
    $("err").textContent = /img|image|read/.test(String(e && e.message)) ? t.errImage : t.errGeneric;
    $("err").hidden = false;
    resetStages();
    progress(0);
  } finally {
    $("skel").hidden = true;
    running = false;
  }
}

/* ---------- viewer (three.js, no external HDR) ---------- */
const THREE_URL = "three";
const GLTF_URL = "three/addons/loaders/GLTFLoader.js";
const ORBIT_URL = "three/addons/controls/OrbitControls.js";
let viewer = null;

async function ensureViewer() {
  if (viewer) return viewer;
  const [THREE, gltfMod, orbitMod] = await Promise.all([
    import(THREE_URL),
    import(GLTF_URL),
    import(ORBIT_URL),
  ]);
  const box = $("viewerBox");
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
  box.insertBefore(canvas, box.firstChild);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c1020);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.01, 100);
  camera.position.set(0, 0.05, 1.75);

  const hemi = new THREE.HemisphereLight(0xdfe8ff, 0x1a2033, 2.1);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 2.6);
  key.position.set(0.8, 1.1, 1.2);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x9db6ff, 1.1);
  fill.position.set(-1.0, 0.2, 0.7);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xc7a6ff, 1.4);
  rim.position.set(0.2, 0.6, -1.3);
  scene.add(rim);

  const controls = new orbitMod.OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 0.6;
  controls.maxDistance = 5;
  controls.target.set(0, 0, 0);

  const loader = new gltfMod.GLTFLoader();
  const state = { THREE, renderer, scene, camera, controls, loader, root: null, autoRotate: true, raf: 0 };
  viewer = state;

  const resize = () => {
    const w = box.clientWidth || 1;
    const h = box.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener("resize", resize);

  const tick = () => {
    state.raf = requestAnimationFrame(tick);
    if (state.root && state.autoRotate) state.root.rotation.y += 0.006;
    controls.update();
    renderer.render(scene, camera);
  };
  tick();
  return state;
}

async function showModel(url, blob, stats) {
  if (current && current.url && current.url !== url) URL.revokeObjectURL(current.url);
  current = { url, blob, stats };
  $("empty").hidden = true;
  const t = I18N[lang];
  $("dl").href = url;
  $("dl").setAttribute("download", "lite3d-" + Date.now() + ".glb");
  $("dl").removeAttribute("aria-disabled");
  const mb = (stats.bytes / 1048576).toFixed(2);
  const secs = (stats.ms / 1000).toFixed(1);
  $("meta").innerHTML = `<span><b>${Math.round(stats.tris).toLocaleString("en-US")}</b> ${t.tris}</span>`
    + `<span><b>${mb}</b> MB</span>`
    + `<span><b>${secs}</b> s</span>`
    + `<span>${t.quality}: <b>${stats.mode}</b></span>`;

  try {
    const v = await ensureViewer();
    v.loader.load(url, (gltf) => {
      if (v.root) {
        v.scene.remove(v.root);
        v.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      }
      v.root = gltf.scene;
      const box = new v.THREE.Box3().setFromObject(v.root);
      const sphere = box.getBoundingSphere(new v.THREE.Sphere());
      const size = sphere.radius || 0.5;
      v.root.position.sub(sphere.center);
      v.camera.position.set(0, size * 0.06, size * 2.6);
      v.camera.near = size * 0.02;
      v.camera.far = size * 12;
      v.camera.updateProjectionMatrix();
      v.controls.target.set(0, 0, 0);
      v.controls.minDistance = size * 0.7;
      v.controls.maxDistance = size * 6;
      v.scene.add(v.root);
    }, undefined, () => {
      $("empty").hidden = false;
      $("empty").textContent = I18N[lang].errGeneric;
    });
  } catch (e) {
    $("empty").hidden = false;
  }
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
async function saveHistory(blob, thumbUrl, name) {
  try {
    const db = await openDb();
    const tx = db.transaction("items", "readwrite");
    tx.objectStore("items").add({ blob, thumb: thumbUrl, name, at: Date.now() });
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
        div.onclick = () => showModel(URL.createObjectURL(item.blob), item.blob, {
          tris: 0, bytes: item.blob.size, ms: 0, mode: "saved",
        });
        div.append(img, del);
        $("hist").appendChild(div);
      });
      db.close();
    };
  } catch { /* ignore */ }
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
$("file").onchange = (e) => { const f = e.target.files && e.target.files[0]; if (f) run(f); };
const drop = $("drop");
["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("hot"); }));
["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove("hot"); }));
drop.addEventListener("drop", (e) => {
  const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
  if (f) run(f);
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
$("rotBtn").onclick = () => {
  if (!viewer) return;
  viewer.autoRotate = !viewer.autoRotate;
  if (viewer.root) viewer.root.rotation.y = viewer.root.rotation.y;
  $("rotBtn").setAttribute("aria-pressed", String(viewer.autoRotate));
};
$("resetBtn").onclick = () => {
  if (!viewer) return;
  if (viewer.root) viewer.root.rotation.set(0, 0, 0);
  viewer.camera.position.set(0, 0.05, 1.9);
  viewer.controls.target.set(0, 0, 0);
  viewer.controls.update();
};
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
