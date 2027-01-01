import * as THREE from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js';
import { OrbitControls } from './lib/OrbitControls.js';
import { RoomEnvironment } from './lib/RoomEnvironment.js';
import { THEME, logoMarkup } from './theme.js';
import { createHandAnimator } from './lib/hand-anim.js';
import { openOnlineEntry, closeOnlineEntry, setRoomSize, setSpatial } from './lib/online.js';
window.NET = { setSpatial };   // الجسر اللي spatialTick بينادي عليه
import { createMafiaAudio } from './lib/mafia-audio.js';
import { createEyesScene } from './lib/eyes-scene/eyes-scene.js';

/* ============================== AUDIO (Muse) ============================== */
import { MeshoptDecoder } from './lib/meshopt_decoder.mjs';
const SFX = createMafiaAudio();
addEventListener('pointerdown', () => SFX.mountMuteButton(document.body), { once: true });

/* ============================== CAST ============================== */
const ROSTER = [
  { slug: 'gangster-in-pinstripe-suit',      name: 'المعلم سليم' },
  { slug: 'man-in-black-suit',               name: 'أبو دومة' },
  { slug: 'old-man-in-suit',                 name: 'رجب العشري' },
  { slug: 'man-in-business-suit',            name: 'حمدي الشامي' },
  { slug: 'bodyguard-in-black-suit',         name: 'سيد القهوجي' },
  { slug: 'detective',                       name: 'اللواء فؤاد' },
  { slug: 'arab-sheikh-in-bisht',            name: 'الشيخ مسعود' },
  { slug: 'egyptian-man-in-galabeya',        name: 'عم صابر' },
  { slug: 'businesswoman-character',         name: 'مدام سعاد' },
  { slug: 'judge-in-black-robe',             name: 'القاضي ناصر' },
  { slug: 'priest-in-black-cassock',         name: 'القس مينا' },
  { slug: 'barber-character',                name: 'الأسطى عنتر' },
  { slug: 'butcher-character',               name: 'عم شعبان' },
  { slug: 'punk-rocker',                     name: 'زيزو' },
  { slug: 'realistic-young-arab-man',        name: 'كريم' },
  { slug: 'ancient-egyptian-pharaoh',        name: 'الفرعون' },
  { slug: 'anime-assassin-character',        name: 'الظل' },
  { slug: 'man-sitting-on-chair',            name: 'الحاج محروس' },
  { slug: 'afghan-man-in-perahan-tunban',    name: 'أبو تراب' },
  { slug: 'blonde-man',                      name: 'الفرنساوي' },
];

const ROLES = {
  leader:   { name: 'زعيم المافيا', team: 'mafia', desc: 'تقود الفريق، وقرارك نهائي في اختيار ضحية الليل لو اختلفتوا.' },
  mafia:    { name: 'فرد مافيا',    team: 'mafia', desc: 'تعرف بقية المافيا وتشاركهم الاختيار والتضليل في النهار.' },
  silencer: { name: 'مسكّت المافيا', team: 'mafia', desc: 'تختار لاعب يمنع من الكلام والدفاع في النهار اللي بعده.' },
  citizen:  { name: 'مواطن صالح',   team: 'good',  desc: 'مفيش قدرة ليلية. سلاحك التحليل والتصويت.' },
  doctor:   { name: 'الطبيب',       team: 'good',  desc: 'تحمي لاعب كل ليلة من اغتيال المافيا. مش تحمي نفسك ليلتين ورا بعض.' },
  detective:{ name: 'المحقق',       team: 'good',  desc: 'تفحص لاعب في الليل وتعرف هل هو مافيا ولا صالح.' },
  sniper:   { name: 'القناص',       team: 'good',  desc: 'طلقة واحدة في اللعبة كلها. تستخدمها لما الحكم يوقظك.' },
  mayor:    { name: 'العمدة',       team: 'good',  desc: 'صوتك يكسر التعادل في التصويت.' },
  avenger:  { name: 'الولد الصالح المنتقم', team: 'good', desc: 'لو خرجت من اللعبة، تختار لاعب يخرج معاك فورًا.' },
  judge:    { name: 'الحكم', team: 'judge', desc: 'مش لاعب. بيوزّع الكروت، بيقود الليل والنهار، وبيعرف كل الأدوار. مش بيتصوّت عليه ومش بيموت.' },
};


/* ============================== أيقونات SVG (بدل الإيموجي — مش مضمون يرسم على كل جهاز) ============================== */
const ICON = {
  moon: '<path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.6 6.6 0 0 0 9.8 9.8z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/>',
  people: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.4 6-5.4s6 2.1 6 5.4"/><path d="M16.5 11a3 3 0 1 0-1.4-5.7"/><path d="M17 14.8c2.3.5 4 2.3 4 5.2"/>',
  mask: '<path d="M4 5.5h7a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H4z"/><path d="M20 5.5h-3.5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2H20z"/><path d="M7 10.5h.01M11 10.5h.01M15 10.5h.01M18 10.5h.01"/>',
  sound: '<path d="M4 9.5h3l4-3.5v12l-4-3.5H4z"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  mute: '<path d="M4 9.5h3l4-3.5v12l-4-3.5H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  voice: '<path d="M8 8.5h8v4a4 4 0 0 1-8 0z"/><path d="M12 16.5V20"/><path d="M9 20h6"/><path d="M17.5 6.5a6 6 0 0 1 0 8"/>',
  list: '<path d="M4 6h16M4 12h16M4 18h10"/>',
};
function ic(name, size) {
  const s = size || 14;
  return '<span class="ic"><svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" ' +
    'stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + (ICON[name] || '') + '</svg></span>';
}

/* ============================== STATE ============================== */
let LABELS_ON = true;   // أسماء اللاعبين فوق روسهم — في النهار بس
function setLabelsVisible(v) { LABELS_ON = !!v; try { charObjs.forEach(c => { if (c.label) c.label.visible = LABELS_ON; }); } catch (e) {} }

const S = {
  N: 16, cast: [], players: [], myId: 0, day: 1, phase: 'night', night: 1,
  kill: null, protect: null, protectPrev: null, mute: null, check: null, shot: null,
  votes: {}, busy: false, over: false, mutedToday: null, checkLog: [],
  lastProtected: null,
};

/* ============================== THREE SETUP ============================== */
const canvas = document.getElementById('c');
const LITE = new URLSearchParams(location.search).has('lite');
const NOEYES = new URLSearchParams(location.search).has('noeyes');   // مشهد العين من Muse ثقيل — مفتاح للتحقق وللأجهزة الضعيفة
const WEAK = (navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
const MOBILE = !!(WEAK || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches));   // موبايل = ظلال أقل ودقة أقل
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !MOBILE, powerPreference: 'high-performance' });
// الموديلات ستاتيك (مفيش عظام) — فبنقصّ الجسم عند مستوى القعدة عشان يبان قاعد على الكرسي
renderer.localClippingEnabled = true;
const SEAT_TOP = 0.45;   // تحت سطح الطاولة (٠٫٨٠) بـ٢سم: بيقص الساعد والكف، وحرف الطاولة بيخفي خط القص من أي زاوية   // مستوى القص = ارتفاع قعدة الكرسي (مش حرف الطاولة) — الجسم بيقطع عند القعدة فبيبان قاعد فعلاً
const SEAT_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), -SEAT_TOP);
const SEAT_CLIP = [SEAT_PLANE];          // مصفوفة واحدة ثابتة (مصفوفة جديدة كل مرة = recompile للشيدر)
const DEAD_GREY = new THREE.Color(0x565c62);   // لون الميت: رمادي بارد
const CHAIR_TOP = 0.82;   // سطح الطاولة (٠٫٧٢) + ٠٫١٠م   // قمة المسند = سطح الطاولة (٠٫٨٠) + ٠٫١٠م   // قمة المسند = سطح الطاولة + 0.10                                     // قمة مسند الكرسي = كتف القاعد
const CHAIR_PLANE = new THREE.Plane(new THREE.Vector3(0, -1, 0), CHAIR_TOP);   // بيقص اللي فوق المستوى ده
const DPR_PARAM = parseFloat(new URLSearchParams(location.search).get('dpr') || '0');
const DEVICE_DPR = window.devicePixelRatio || 1;
const DPR_MAX = DPR_PARAM > 0 ? DPR_PARAM : Math.max(LITE ? 1.5 : 0, Math.min(DEVICE_DPR, MOBILE ? 1.75 : 3));
let QUALITY = DPR_MAX;
renderer.setPixelRatio(QUALITY);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = !LITE && !MOBILE;   // الظلال أغلى حاجة على الموبايل
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050508);
scene.fog = new THREE.FogExp2(0x06060b, 0.038);

const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 120);
camera.position.set(0, 4.1, 9.2);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 3.5;
controls.maxDistance = 18;
controls.maxPolarAngle = 1.42;
controls.minPolarAngle = 0.28;
controls.enablePan = false;
controls.target.set(0, 1.05, 0);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.035).texture;
scene.environmentIntensity = 0.32;

/* ============================== EL6 ENGINE ==============================
   طبقة المحرك: HDRI + ظلال + bloom + tone mapping + ميزانية موبايل.
   ?engine=0 يشيلها (للمقارنة قبل/بعد) — أي فشل فيها مايوقفش اللعبة. */
const ENGINE_ON = new URLSearchParams(location.search).get('engine') !== '0';
let ENG = null;
// استيراد ديناميكي: لو ملفات المحرك مش موجودة، اللعبة تكمل زي ما هي وماتقعش
const ENG_PROMISE = !ENGINE_ON ? Promise.resolve(null) : import('./engine/index.js').then(m => {
  try {
    const e = m.createEngine({
      renderer, scene, camera, mobile: MOBILE, lite: LITE,
      hdri: { url: './engine/assets/hdri/council_512.hdr', intensity: 0.9 },
    });
    window.__ENG = e;
    return e;
  } catch (err) { console.warn('EL6 engine init failed', err); return null; }
}).catch(err => { console.warn('EL6 engine load failed', err); return null; });

/* ============================== LIGHTS ============================== */
const hemi = new THREE.HemisphereLight(0x50607f, 0x101014, 0.62);
scene.add(hemi);

const key = new THREE.DirectionalLight(0xffc98a, 0.5);
key.position.set(4, 9, 5);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.near = 1; key.shadow.camera.far = 30;
key.shadow.camera.left = -12; key.shadow.camera.right = 12;
key.shadow.camera.top = 12; key.shadow.camera.bottom = -12;
key.shadow.bias = -0.0006;
scene.add(key);

const chandelierLight = new THREE.PointLight(0xffb060, 10, 13, 2.2);
chandelierLight.position.set(0, 3.0, 0);
scene.add(chandelierLight);

const charFill = new THREE.PointLight(0xffe3bd, 26, 22, 1.6);
charFill.position.set(0, 3.4, 6.2);
scene.add(charFill);

const charFill2 = new THREE.PointLight(0xffd9a8, 18, 20, 1.7);
charFill2.position.set(0, 3.2, -6.4);
scene.add(charFill2);

const fill = new THREE.PointLight(0x5c7bff, 0, 16, 2.4); // night blue
fill.position.set(0, 2.4, 5.4);
scene.add(fill);

// ---- El6 mafia cinematic rig: gold spot from above, blood-red rim, drifting smoke
const tableSpot = new THREE.SpotLight(0xffcf8a, 78, 18, 0.95, 0.62, 1.5);
tableSpot.position.set(0, 4.05, 0);
tableSpot.target.position.set(0, 0.8, 0);
tableSpot.castShadow = true;
tableSpot.shadow.mapSize.set(1024, 1024);
tableSpot.shadow.bias = -0.0008;
scene.add(tableSpot); scene.add(tableSpot.target);

const redRim = new THREE.PointLight(0xff2233, 9, 12, 2.3);
redRim.position.set(0, 2.1, -4.6);
scene.add(redRim);

const redRim2 = new THREE.PointLight(0xff3322, 6, 10, 2.4);
redRim2.position.set(-4.5, 1.8, 2.6);
scene.add(redRim2);

function smokeTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 8, 128, 128, 128);
  grd.addColorStop(0, 'rgba(190,190,205,0.55)');
  grd.addColorStop(0.55, 'rgba(150,150,170,0.18)');
  grd.addColorStop(1, 'rgba(120,120,140,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const smokeTex = smokeTexture();
const smokeSprites = [];
for (let i = 0; i < 9; i++) {
  const m = new THREE.SpriteMaterial({ map: smokeTex, transparent: true, opacity: 0.04, depthWrite: false, blending: THREE.AdditiveBlending });
  const sp = new THREE.Sprite(m);
  sp.scale.set(3 + Math.random() * 3, 2 + Math.random() * 2, 1);
  // بعيد عن الطاولة والكاميرا: مفيش دايرة رمادية في نص الشاشة
  const ang = Math.random() * Math.PI * 2, rad = 4.4 + Math.random() * 3.2;
  sp.position.set(Math.cos(ang) * rad, 2.1 + Math.random() * 1.4, Math.sin(ang) * rad - 1.2);
  sp.userData = { speed: 0.05 + Math.random() * 0.09, phase: Math.random() * 6.28, baseY: sp.position.y };
  scene.add(sp); smokeSprites.push(sp);
}

/* ============================== MATERIALS ============================== */
const loader = withMeshopt(new GLTFLoader());
const texLoader = new THREE.TextureLoader();
function tex(name, rep = 1) {
  const t = texLoader.load('./assets/tex/' + name);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rep, rep);
  t.anisotropy = 4;
  return t;
}
function texData(name, rep = 1) {
  const t = texLoader.load('./assets/tex/' + name);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rep, rep);
  return t;
}


// مشربية: شبكة نجوم ذهبية على خشب غامق — الحيطة كانت فاضية ورا اللاعبين
function makeMashrabiyaTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#170f09'; g.fillRect(0, 0, 512, 512);
  const s = 64;
  g.strokeStyle = 'rgba(198,152,76,0.8)'; g.lineWidth = 4;
  for (let y = 0; y < 512; y += s) for (let x = 0; x < 512; x += s) {
    const cx = x + s / 2, cy = y + s / 2, r = s * 0.40;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
      i ? g.lineTo(px, py) : g.moveTo(px, py);
    }
    g.closePath(); g.stroke();
    g.beginPath(); g.arc(cx, cy, r * 0.26, 0, Math.PI * 2); g.stroke();
  }
  g.strokeStyle = 'rgba(120,86,40,0.55)'; g.lineWidth = 3;
  for (let i = 0; i <= 512; i += s) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1.5);
  return t;
}

/* ============================== ROOM ============================== */
const ROOM = { w: 15.5, d: 11.5, h: 4.3 };
const room = new THREE.Group();
scene.add(room);


/* ============================== ROOM SHELL ==============================
   قشرة مقفولة حوالين القاعة: سقف + غلاف خارجي غامق، عشان مفيش فراغ أسود يبان من أي زاوية. */
function addRoomShell() {
  try {
    if (scene.getObjectByName('__shell')) return;
    const g = new THREE.Group(); g.name = '__shell';
    // سقف القاعة
    const ceilMat = new THREE.MeshBasicMaterial({ color: 0x3a2a1c, side: THREE.DoubleSide });
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w + 2, ROOM.d + 2), ceilMat);
    ceil.rotation.x = Math.PI / 2; ceil.position.set(0, ROOM.h - 0.02, 0);
    g.add(ceil);
    // غلاف خارجي: أي فراغ بين الألواح بيبان خشب غامق مش أسود
    const shellMat = new THREE.MeshBasicMaterial({ color: 0x2b1e14, side: THREE.BackSide });
    const shell = new THREE.Mesh(new THREE.BoxGeometry(ROOM.w + 6, ROOM.h + 6, ROOM.d + 6), shellMat);
    shell.position.set(0, ROOM.h / 2, 0);
    g.add(shell);
    // إضاءة غسيل على الحيطان الأربعة — الحيطة المقابلة للكاميرا كانت بتطلع سوده
    const wx = ROOM.w / 2 - 1.1, wz = ROOM.d / 2 - 1.1;
    [[-wx, -wz], [wx, -wz], [-wx, wz], [wx, wz]].forEach(([x, z]) => {
      const l = new THREE.PointLight(0xffd9a8, 26, 11, 1.7);
      l.position.set(x, 2.7, z);
      g.add(l);
    });
    scene.add(g);
  } catch (e) { try { console.error('shell', e && e.message); } catch (_) {} }
}

function buildRoom() {
  const floorMat = new THREE.MeshStandardMaterial({
    map: tex('floor_Diffuse.jpg', 6), normalMap: texData('floor_nor_gl.jpg', 6),
    roughnessMap: texData('floor_Rough.jpg', 6), roughness: 0.72, metalness: 0.02, color: 0x4a3324,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.d), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  room.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({
    map: tex('walls_Diffuse.jpg', 1), normalMap: texData('walls_nor_gl.jpg', 1),
    roughnessMap: texData('walls_Rough.jpg', 1), roughness: 0.97, metalness: 0.0, color: 0x6d4a2e,
    emissive: 0x3a2415, emissiveIntensity: 0.85, envMapIntensity: 0.18,
  });
  const wallGeo = new THREE.PlaneGeometry(ROOM.w, ROOM.h);
  const back = new THREE.Mesh(wallGeo, wallMat);
  back.position.set(0, ROOM.h / 2, -ROOM.d / 2); back.receiveShadow = true; room.add(back);
  const front = back.clone(); front.position.z = ROOM.d / 2; front.rotation.y = Math.PI; room.add(front);
  const sideGeo = new THREE.PlaneGeometry(ROOM.d, ROOM.h);
  const sideL = new THREE.Mesh(sideGeo, wallMat);
  sideL.position.set(-ROOM.w / 2, ROOM.h / 2, 0); sideL.rotation.y = Math.PI / 2; sideL.receiveShadow = true; room.add(sideL);
  const sideR = sideL.clone(); sideR.position.x = ROOM.w / 2; sideR.rotation.y = -Math.PI / 2; room.add(sideR);

  // ---- ديكور الحيطة: مشربية + شريط خشب — الحيطة كانت فراغ رمادي
  const mashTex = makeMashrabiyaTexture();
  const mashMat = new THREE.MeshStandardMaterial({ map: mashTex, color: 0xc09a5c, roughness: 0.72, metalness: 0.18,
    emissive: 0x2a1a06, emissiveIntensity: 0.5 });
  const decorFrame = new THREE.MeshStandardMaterial({ color: 0x2b1d12, roughness: 0.86, metalness: 0.12 });
  const panelGeo = new THREE.PlaneGeometry(2.3, 1.9);
  const panelFrameGeo = new THREE.BoxGeometry(2.46, 2.06, 0.08);
  const shelfGeo = new THREE.BoxGeometry(2.4, 0.10, 0.30);
  function panelAt(x, y, z, ry) {
    const fr = new THREE.Mesh(panelFrameGeo, decorFrame);
    fr.position.set(x, y, z); fr.rotation.y = ry; room.add(fr);
    const pl = new THREE.Mesh(panelGeo, mashMat);
    const nx = Math.sin(ry), nz = Math.cos(ry);
    pl.position.set(x + nx * 0.06, y, z + nz * 0.06); pl.rotation.y = ry; room.add(pl);
    const sh = new THREE.Mesh(shelfGeo, decorFrame);
    sh.position.set(x, y - 1.10, z); sh.rotation.y = ry; room.add(sh);
  }
  [-4.8, -1.6, 1.6, 4.8].forEach(x => {
    panelAt(x, 2.15, -ROOM.d / 2 + 0.12, 0);
    panelAt(x, 2.15, ROOM.d / 2 - 0.12, Math.PI);
  });
  [-3.4, 0, 3.4].forEach(z => {
    panelAt(-ROOM.w / 2 + 0.12, 2.15, z, Math.PI / 2);
    panelAt(ROOM.w / 2 - 0.12, 2.15, z, -Math.PI / 2);
  });

  const ceilMat = new THREE.MeshStandardMaterial({
    map: tex('ceiling_Diffuse.jpg', 5), roughnessMap: texData('ceiling_Rough.jpg', 5), roughness: 0.9, color: 0x2a1d14,
  });
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.d), ceilMat);
  ceil.rotation.x = Math.PI / 2; ceil.position.y = ROOM.h; room.add(ceil);
  // غطا صلب فوق السقف + حوائط علوية: يقفل الفراغ اللي كان بيبان من أي زاوية عالية
  const lidMat = new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 1.0, metalness: 0.0 });
  const lid = new THREE.Mesh(new THREE.BoxGeometry(ROOM.w + 1.2, 0.5, ROOM.d + 1.2), lidMat);
  lid.position.y = ROOM.h + 0.3; room.add(lid);
  const capGeo = new THREE.BoxGeometry(ROOM.w + 1.2, 0.9, 0.25);
  const capB = new THREE.Mesh(capGeo, lidMat); capB.position.set(0, ROOM.h + 0.35, -ROOM.d / 2 - 0.1); room.add(capB);
  const capF = new THREE.Mesh(capGeo, lidMat); capF.position.set(0, ROOM.h + 0.35, ROOM.d / 2 + 0.1); room.add(capF);
  const capSideGeo = new THREE.BoxGeometry(ROOM.d + 1.2, 0.9, 0.25);
  const capL = new THREE.Mesh(capSideGeo, lidMat); capL.position.set(-ROOM.w / 2 - 0.1, ROOM.h + 0.35, 0); capL.rotation.y = Math.PI / 2; room.add(capL);
  const capR = new THREE.Mesh(capSideGeo, lidMat); capR.position.set(ROOM.w / 2 + 0.1, ROOM.h + 0.35, 0); capR.rotation.y = Math.PI / 2; room.add(capR);

  // baseboard + beams — خشب مطفي، مش معدن لامع (كان بيعمل شريط فاتح بيلمع في نص الحيطة)
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x241a12, roughness: 0.94, metalness: 0.0 });
  const woodTrim = new THREE.MeshStandardMaterial({ color: 0x1b130d, roughness: 0.9, metalness: 0.0 });
  const beamGeo = new THREE.BoxGeometry(ROOM.w, 0.22, 0.22);
  for (let i = -2; i <= 2; i++) {
    const b = new THREE.Mesh(beamGeo, woodDark);
    b.position.set(0, ROOM.h - 0.12, i * 2.6); room.add(b);
  }
  // حواف السقف على الأربع حوائط (بتقفل الفراغ اللي كان باين حوالين النجفة)
  const corniceGeo = new THREE.BoxGeometry(ROOM.w, 0.26, 0.16);
  const corniceB = new THREE.Mesh(corniceGeo, woodTrim);
  corniceB.position.set(0, ROOM.h - 0.16, -ROOM.d / 2 + 0.09); room.add(corniceB);
  const corniceF = new THREE.Mesh(corniceGeo, woodTrim);
  corniceF.position.set(0, ROOM.h - 0.16, ROOM.d / 2 - 0.09); room.add(corniceF);
  const corniceSideGeo = new THREE.BoxGeometry(ROOM.d, 0.26, 0.16);
  const corniceL = new THREE.Mesh(corniceSideGeo, woodTrim);
  corniceL.position.set(-ROOM.w / 2 + 0.09, ROOM.h - 0.16, 0); corniceL.rotation.y = Math.PI / 2; room.add(corniceL);
  const corniceR = new THREE.Mesh(corniceSideGeo, woodTrim);
  corniceR.position.set(ROOM.w / 2 - 0.09, ROOM.h - 0.16, 0); corniceR.rotation.y = Math.PI / 2; room.add(corniceR);

  // إزار خشب (wainscot) بارتفاع متر — طابع كلاسيكي بدل الحيطة السادة
  const wainsH = 1.05;
  const wainsMat = new THREE.MeshStandardMaterial({ color: 0x503522, roughness: 0.9, metalness: 0.0, emissive: 0x2e1d10, emissiveIntensity: 0.85 });
  const wB = new THREE.Mesh(new THREE.BoxGeometry(ROOM.w - 0.02, wainsH, 0.06), wainsMat);
  wB.position.set(0, wainsH / 2, -ROOM.d / 2 + 0.04); room.add(wB);
  const wF = new THREE.Mesh(new THREE.BoxGeometry(ROOM.w - 0.02, wainsH, 0.06), wainsMat);
  wF.position.set(0, wainsH / 2, ROOM.d / 2 - 0.04); room.add(wF);
  const wSide = new THREE.BoxGeometry(ROOM.d - 0.02, wainsH, 0.06);
  const wL = new THREE.Mesh(wSide, wainsMat);
  wL.position.set(-ROOM.w / 2 + 0.04, wainsH / 2, 0); wL.rotation.y = Math.PI / 2; room.add(wL);
  const wR = new THREE.Mesh(wSide, wainsMat);
  wR.position.set(ROOM.w / 2 - 0.04, wainsH / 2, 0); wR.rotation.y = Math.PI / 2; room.add(wR);
  // شريط الإزار العلوي (خط الخشب اللي بيقفل الإزار)
  const railMat = new THREE.MeshStandardMaterial({ color: 0x3a2718, roughness: 0.85, metalness: 0.0, emissive: 0x241608, emissiveIntensity: 0.7 });
  const railB = new THREE.Mesh(new THREE.BoxGeometry(ROOM.w - 0.02, 0.09, 0.09), railMat);
  railB.position.set(0, wainsH + 0.03, -ROOM.d / 2 + 0.05); room.add(railB);
  const railF = new THREE.Mesh(new THREE.BoxGeometry(ROOM.w - 0.02, 0.09, 0.09), railMat);
  railF.position.set(0, wainsH + 0.03, ROOM.d / 2 - 0.05); room.add(railF);
  const railSideGeo = new THREE.BoxGeometry(ROOM.d - 0.02, 0.09, 0.09);
  const railL = new THREE.Mesh(railSideGeo, railMat);
  railL.position.set(-ROOM.w / 2 + 0.05, wainsH + 0.03, 0); railL.rotation.y = Math.PI / 2; room.add(railL);
  const railR = new THREE.Mesh(railSideGeo, railMat);
  railR.position.set(ROOM.w / 2 - 0.05, wainsH + 0.03, 0); railR.rotation.y = Math.PI / 2; room.add(railR);

  const skirting = new THREE.Mesh(new THREE.BoxGeometry(ROOM.w, 0.3, 0.1), woodDark);
  skirting.position.set(0, 0.15, -ROOM.d / 2 + 0.05); room.add(skirting);
}

/* ============================== TABLE / CHAIRS ============================== */
const tableGroup = new THREE.Group();
scene.add(tableGroup);
let TABLE = { len: 6, wid: 1.75, h: 0.72 };

function seatPositions(n, R) {
  // seats spaced evenly around the circle, each one facing the centre of the table
  const pos = [];
  const step = (Math.PI * 2) / n;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + i * step;
    const x = Math.cos(a) * R, z = Math.sin(a) * R;
    pos.push({ x, z, rot: Math.atan2(x, z) });
  }
  return pos;
}

/* ============================== CHARACTERS ============================== */
const charGroup = new THREE.Group();
scene.add(charGroup);
const charObjs = [];

function makeLabel(text) {
  const c = document.createElement('canvas');
  const dpr = 2;
  c.width = 512 * dpr; c.height = 128 * dpr;
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  g.fillStyle = 'rgba(10,9,7,0.82)';
  g.strokeStyle = 'rgba(200,162,74,0.85)';
  g.lineWidth = 3;
  const r = 22, w = 512, h = 128;
  g.beginPath();
  g.moveTo(r, 2); g.lineTo(w - r, 2); g.quadraticCurveTo(w - 2, 2, w - 2, r);
  g.lineTo(w - 2, h - r); g.quadraticCurveTo(w - 2, h - 2, w - r, h - 2);
  g.lineTo(r, h - 2); g.quadraticCurveTo(2, h - 2, 2, h - r);
  g.lineTo(2, r); g.quadraticCurveTo(2, 2, r, 2);
  g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#f2e7cf';
  g.font = '700 46px Cairo, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 3);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  // اللافتة فوق كل حاجة: مفيش طاولة ولا لاعب يقصّها
  const m = new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false });
  const s = new THREE.Sprite(m);
  s.scale.set(0.98, 0.245, 1);
  s.renderOrder = 1001;
  return s;
}


/* ============================== قعدة حقيقية ==============================
   الموديلات ستاتيك (مفيش عضم)، فبنبرم كل الفيرتكس اللي تحت خط الحوض ٩٠° حوالين محور الحوض.
   الرجلين بتبقى أفقية (حِجر) وبتختفي تحت الطاولة، والجسم يبان قاعد مش واقف. */
function bendLegsSeated(root) {
  if (!root) return;
  root.traverse(o => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
    const g = o.geometry;
    if (g.userData && g.userData.__bent) return;
    g.computeBoundingBox();
    const bb = g.boundingBox;
    const h = bb.max.y - bb.min.y;
    if (!(h > 0.2)) return;                       // قطع صغيرة (شعر/عيون) مش جسم
    const hipY = bb.min.y + h * 0.52;             // خط الحوض ≈ ٥٢٪ من طول الجسم
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y >= hipY) continue;
      const d = hipY - y;                         // المسافة تحت الحوض = الطول الأفقي بعد اللف
      pos.setY(i, hipY);
      pos.setZ(i, pos.getZ(i) + d);
    }
    pos.needsUpdate = true;
    g.computeBoundingBox();
    g.computeBoundingSphere();
    if (!g.userData) g.userData = {};
    g.userData.__bent = true;
  });
}

/* ============================== FIRST-PERSON HAND ============================== */
const SHOW_FP_HAND = false;   // مفيش دراع/إيد منظور أول في الكادر نهائيًا
const FP = { active: false, yaw: 0, pitch: 0, target: null, onPick: null, group: null, anim: null, arm: null, confirmT: 0, mode: 'kill' };
/* GLTFLoader sanitises node names (dots are stripped: Hand.R_027 -> HandR_027),
   so restore the names hand-anim.js expects before it walks the skeleton. */
function normalizeBoneNames(root) {
  const pats = [
    [/^Finger_?(\d)\.?(\d)\.?([LR])_?(\d+)$/, (m) => `Finger_${m[1]}.${m[2]}.${m[3]}_${m[4]}`],
    [/^Shoulder_2\.?([LR])_?(\d+)$/, (m) => `Shoulder_2.${m[1]}_${m[2]}`],
    [/^Shoulder\.?([LR])_?(\d+)$/, (m) => `Shoulder.${m[1]}_${m[2]}`],
    [/^Forearm\.?([LR])_?(\d+)$/, (m) => `Forearm.${m[1]}_${m[2]}`],
    [/^Hand\.?([LR])_?(\d+)$/, (m) => `Hand.${m[1]}_${m[2]}`],
  ];
  let n = 0;
  root.traverse((node) => {
    for (const [re, fix] of pats) {
      const m = re.exec(node.name);
      if (m) { node.name = fix(m); n++; break; }
    }
  });
  return n;
}

async function setupHand() {
  if (HIDE_HAND) { console.log('hand skipped on mobile'); return; }
  let src;
  // KTX2/Basis أولاً (نفس الجودة، ربع حجم الـGPU) — ولو فشل لأي سبب نرجع للـJPG الأصلي
  try {
    let L = withMeshopt(new GLTFLoader());
    try {
      const { KTX2Loader } = await import('./engine/vendor/loaders/KTX2Loader.js');
      const ktx = new KTX2Loader().setTranscoderPath('./engine/vendor/libs/basis/').detectSupport(renderer);
      L.setKTX2Loader(ktx);
    } catch (e) { console.warn('hand: ktx2 unavailable', e && e.message); }
    src = (await L.loadAsync('./assets/hand/scene.gltf')).scene;
  } catch (e) {
    console.warn('hand: ktx2 load failed, falling back to jpg', e && e.message);
    try { src = (await withMeshopt(new GLTFLoader()).loadAsync('./assets/hand/scene-jpg.gltf')).scene; }
    catch (e2) { console.warn('hand: load failed', e2.message); return; }
  }

  // The arm is a skinned mesh whose vertices follow its bones in world space, so moving a
  // parent does not move it. Render it in its own scene with a fixed camera (classic FPS
  // view-model pass) and draw that on top of the room.
  const handScene = new THREE.Scene();
  handScene.add(new THREE.HemisphereLight(0xfff0dd, 0x2a2028, 1.6));
  const key = new THREE.DirectionalLight(0xffe8c8, 2.4); key.position.set(1.2, 2.0, 1.4); handScene.add(key);
  handScene.add(new THREE.AmbientLight(0xfff2e0, 0.55));
  const rim = new THREE.DirectionalLight(0xbfd4ff, 0.8); rim.position.set(-1.5, 1.0, -1.0); handScene.add(rim);

  src.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false;
    if (o.material) { o.material = o.material.clone(); o.material.envMapIntensity = 0.9; }
  });
  const handRoot = new THREE.Group();
  handRoot.add(src);
  handScene.add(handRoot);

  const handCam = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.01, 20);
  let handBone = null, shoulderBone = null;
  src.traverse((o) => {
    if (!o.isBone) return;
    if (/^Hand\.?R/.test(o.name)) handBone = o;
    if (/^Shoulder\.?R/.test(o.name)) shoulderBone = o;
  });
  src.updateMatrixWorld(true);
  const hp = new THREE.Vector3(), sp = new THREE.Vector3();
  if (handBone) handBone.getWorldPosition(hp);
  if (shoulderBone) shoulderBone.getWorldPosition(sp);
  // exactly the framing that worked in handdiag.html: stand off the hand bone and look at it
  const armDir = hp.clone().sub(sp).normalize();
  handCam.position.copy(hp).addScaledVector(armDir, -0.95).add(new THREE.Vector3(0.20, 0.34, 0));
  handCam.lookAt(hp.clone().addScaledVector(armDir, 0.55).add(new THREE.Vector3(-0.08, -0.12, 0)));
  console.log('HAND handPos ' + [hp.x, hp.y, hp.z].map(n => +n.toFixed(2)).join(',') +
    ' camPos ' + [handCam.position.x, handCam.position.y, handCam.position.z].map(n => +n.toFixed(2)).join(','));
  FP.scene = handScene; FP.cam = handCam; FP.arm = src; FP.rig = handRoot;
  FP.handBone = handBone; FP.shoulderBone = shoulderBone;
  if (new URLSearchParams(location.search).get('noanim') !== '1') {
    try {
      FP.anim = createHandAnimator(THREE, src, { side: 'R', aimRoot: handRoot });
      FP.anim.lower();
      console.log('HAND ready');
    } catch (e) { console.warn('hand animator:', e.message); }
  } else { console.log('HAND animator skipped'); }
  FP.show = false;
}
// Framing for the hand view-model, kept in the arm's own axes so the shape (arm crossing
// in from the lower right, fist toward the target) is the same everywhere. The only thing
// that adapts to the screen is the distance: a tall phone frame is narrower in width, so the
// whole rig is pushed back by a capped factor, which keeps the hand from filling the frame.
function fpFrame() {
  const cam = FP.cam, hb = FP.handBone;
  if (!cam || !hb) return;
  const aspect = cam.aspect || 1.6;
  const hp = new THREE.Vector3(); hb.getWorldPosition(hp);
  const sp = new THREE.Vector3();
  const armDir = FP.shoulderBone
    ? (FP.shoulderBone.getWorldPosition(sp), hp.clone().sub(sp).normalize())
    : new THREE.Vector3(0, 0, -1);
  const up0 = new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3().crossVectors(armDir, up0).normalize();
  const upv = new THREE.Vector3().crossVectors(side, armDir).normalize();
  const dir = armDir.clone()
    .addScaledVector(side, 0.55)
    .addScaledVector(upv, 0.42)
    .normalize();
  const tanV = Math.tan((cam.fov * Math.PI / 180) / 2);
  const handSize = 0.62;
  const aiming = !!FP.aim;
  const O = FP.frame || {};
  const want = O.want != null ? O.want : (aiming ? 0.24 : (aspect < 1 ? 0.28 : 0.24));
  const px = O.px != null ? O.px : (aiming ? 0.38 : 0.62);
  const py = O.py != null ? O.py : (aiming ? -0.34 : -0.60);
  const dist = handSize / (2 * tanV * want);
  cam.up.copy(upv);
  cam.position.copy(hp).addScaledVector(dir, -dist);
  const right = new THREE.Vector3().crossVectors(dir, upv).normalize();
  const vh = 2 * tanV * dist, vw = vh * aspect;
  cam.position.addScaledVector(right, -0.30 * vw).addScaledVector(upv, -0.45 * vh);
  const tgt = hp.clone().addScaledVector(armDir, 0.35);
  cam.lookAt(tgt); cam.updateMatrixWorld();
  for (let i = 0; i < 3; i++) {
    const pr = hp.clone().project(cam);
    const dx = pr.x - px, dy = pr.y - py;
    if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) break;
    const d2 = cam.position.distanceTo(hp);
    const vh2 = 2 * Math.tan((cam.fov * Math.PI / 180) / 2) * d2, vw2 = vh2 * aspect;
    const rr = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
    const uu = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    tgt.addScaledVector(rr, dx * vw2 / 2).addScaledVector(uu, dy * vh2 / 2);
    cam.lookAt(tgt); cam.updateMatrixWorld();
  }
}
// ===== منظور أول من مقعد اللاعب =====
const EYE = { on: false, baseYaw: 0, yaw: 0, pitch: -0.16, dragging: false, lx: 0, ly: 0, forceAim: false };
function eyeEnter() {
  const meP = S.players[S.myId];
  const o = objOf(meP) || (charObjs[S.myId] || null);
  if (!o || !o.model) return false;
  EYE.on = true; EYE.enteredAt = Date.now();
  controls.enabled = false;
  charObjs.forEach((c, i) => { if (c.model) c.model.visible = i !== S.myId; });   // جسمي مش في كادرى
  const pos = o.model.position;
  EYE.pos = new THREE.Vector3(pos.x, 1.62, pos.z);
  camera.position.copy(EYE.pos);
  const dir = new THREE.Vector3(-pos.x, 0, -pos.z).normalize();
  EYE.baseYaw = Math.atan2(-dir.x, -dir.z);
  EYE.yaw = 0; EYE.pitch = -0.16; EYE.pitchRest = -0.16; EYE.lastMove = 0;
  if (FP.scene) { FP.show = true; if (FP.anim) FP.anim.lower(); }
  if (new URLSearchParams(location.search).get('point') === '1') {
    EYE.forceAim = true;
    setTimeout(() => { try { FP.anim && FP.anim.point(); } catch (e) {} }, 400);
  }
  camera.rotation.order = 'YXZ';
  camera.rotation.set(EYE.pitch, EYE.baseYaw, 0);
  return true;
}
function eyeExit() {
  EYE.on = false; FP.aim = false;
  FP.show = false;
  controls.enabled = true;
  charObjs.forEach(c => { if (c.model) c.model.visible = true; });
}
function eyeUpdate() {
  if (!EYE.on || !EYE.pos) return;
  // رجوع ناعم للنص بعد سكون
  if (!EYE.dragging && EYE.lastMove && performance.now() - EYE.lastMove > 2600) {
    EYE.yaw += (0 - EYE.yaw) * 0.06;
    EYE.pitch += (EYE.pitchRest - EYE.pitch) * 0.06;
  }
  camera.position.copy(EYE.pos);
  camera.rotation.order = 'YXZ';
  camera.rotation.set(EYE.pitch, EYE.baseYaw + EYE.yaw, 0);
  if (FP.scene && FP.active && !FP.show) FP.show = true;   // الإيد في وضع التصويب بس — كانت بتظهر كدراع عايمة
  // الجسم يلف مع الراس
  const own = charObjs[S.myId];
  if (own && own.model) own.model.rotation.y = own.baseRot + EYE.yaw * 0.5;
  // الإيد مرتاحة في الوضع المحايد، وبتأشر بس وهو بيأشر فعلاً
  if (FP.anim) {
    const hit = fpAimTarget();
    FP.aim = !!(EYE.forceAim || (EYE.dragging && hit));
    if (EYE.dragging && hit && FP.lastAim !== hit.p.id) { FP.lastAim = hit.p.id; FP.anim.point(); }
    if (!EYE.dragging && FP.lastAim) { FP.lastAim = null; FP.aim = false; FP.anim.lower(); }
    if (FP.rig) {
      const d = hit ? hit.head.clone().sub(camera.position) : new THREE.Vector3(0, 0, -1);
      const yaw = Math.atan2(-d.x, -d.z) - (EYE.baseYaw + EYE.yaw);
      const pitch = Math.atan2(d.y - camera.position.y, Math.hypot(d.x, d.z)) - EYE.pitch;
      const cy = Math.max(-0.5, Math.min(0.5, yaw));
      const cp = Math.max(-0.28, Math.min(0.28, pitch));
      FP.rig.rotation.y += (cy * 0.9 - FP.rig.rotation.y) * 0.15;
      FP.rig.rotation.x += (-cp * 0.7 - FP.rig.rotation.x) * 0.15;
    }
    FP.anim.update(1 / 60);
  }
}
const EYE_YAW_MAX_DEG = 80;                 // الحد النظري يمين/شمال
function eyeYawMax() {
  const n = (S && S.cast && S.cast.length) || 10;
  // كل ما اللاعبين يزيدوا، المقاعد تقرب من بعضها؛ نقلل اللفة عشان الكاميرا ما تدخلش في جارك
  return Math.min(EYE_YAW_MAX_DEG, Math.max(45, 1200 / n)) * Math.PI / 180;
}
const EYE_PITCH_MIN = -35 * Math.PI / 180; // تحت
const EYE_PITCH_MAX = 35 * Math.PI / 180;  // فوق
function eyeBindDrag() {
  const el = renderer.domElement;
  el.style.touchAction = 'none';           // عشان السحب باللمس مايعملش scroll للصفحة
  const start = (e) => {
    if (!EYE.on) return;
    EYE.dragging = true; EYE.lx = e.clientX; EYE.ly = e.clientY; EYE.lastMove = performance.now();
    if (el.setPointerCapture && e.pointerId != null) { try { el.setPointerCapture(e.pointerId); } catch (err) {} }
  };
  const move = (e) => {
    if (!EYE.on || !EYE.dragging) return;
    const ym = eyeYawMax();
    EYE.yaw = Math.max(-ym, Math.min(ym, EYE.yaw - (e.clientX - EYE.lx) * 0.0045));
    EYE.pitch = Math.max(EYE_PITCH_MIN, Math.min(EYE_PITCH_MAX, EYE.pitch - (e.clientY - EYE.ly) * 0.0032));
    EYE.lx = e.clientX; EYE.ly = e.clientY; EYE.lastMove = performance.now();
    if (e.cancelable) e.preventDefault();
  };
  const end = () => { EYE.dragging = false; EYE.lastMove = performance.now(); };
  el.addEventListener('pointerdown', start);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('pointerleave', end);
  addEventListener('pointermove', (e) => { if (EYE.dragging) move(e); });
  addEventListener('pointerup', end);
}
eyeBindDrag();

function objOf(p) { return p ? (charObjs.find(o => o.pid === p.id) || null) : null; }
function fpHeadPos(p) {
  const o = objOf(p);
  const seat = o ? o.seat : { x: 0, z: 3.2 };
  const k = 0.95;
  return new THREE.Vector3(seat.x * k, 1.62, seat.z * k);
}
// اسم الهدف: عند نقطة اللمس نفسها، ومخبّي خالص طول ما مفيش لمس (الموبايل مش hover)
function fpAimName(txt, pt) {
  let el = document.getElementById('fpAimName');
  if (!el) {
    el = document.createElement('div');
    el.id = 'fpAimName';
    el.style.cssText = 'position:fixed;z-index:41;transform:translate(-50%,0);' +
      'background:rgba(12,10,12,.9);border:1px solid rgba(212,175,55,.5);border-radius:10px;' +
      'padding:5px 14px;color:#f6e9c8;font-family:Cairo,sans-serif;font-weight:800;font-size:13px;' +
      'display:none;pointer-events:none;white-space:nowrap';
    document.body.appendChild(el);
  }
  const fresh = pt && pt.t && (performance.now() - pt.t < 1400 || pt.down);
  if (!txt || !fresh) { el.style.display = 'none'; return el; }
  const w = el.offsetWidth || 120;
  const x = Math.max(w / 2 + 8, Math.min(innerWidth - w / 2 - 8, pt.x));
  const y = Math.min(innerHeight - 60, pt.y + 46);
  el.style.left = x + 'px'; el.style.top = y + 'px';
  el.textContent = String(txt);
  el.style.display = 'block';
  return el;
}
function fpNameEl() {
  let el = document.getElementById('fpName');
  if (!el) {
    el = document.createElement('div');
    el.id = 'fpName';
    el.style.cssText = 'position:fixed;top:58px;left:50%;transform:translateX(-50%);z-index:40;' +
      'background:rgba(12,10,12,.92);border:1px solid rgba(212,175,55,.55);border-radius:12px;' +
      'padding:8px 26px;color:#f2e6c6;font-family:Cairo,sans-serif;font-weight:700;font-size:20px;' +
      'display:none;pointer-events:none;white-space:nowrap;box-shadow:0 10px 30px rgba(0,0,0,.5)';
    document.body.appendChild(el);
  }
  return el;
}
function enterFP(player, onPick, mode) {
  FP.lookMode = false;
  // لو الإيد ماحمّلتش مندخلش القائمة على طول — التصويب بالكاميرا لازم يشتغل في كل الأحوال،
  // والقائمة موجودة كزر جوه وضع التصويب (اختيار من الأسماء).
  // مهم: نخرج من وضع «منظور العين» الأول، وإلا كاميرا العين بترجّع الكاميرا لمستوى الكرسي كل فريم
  try { if (EYE.on) eyeExit(); } catch (e) {}
  FP.active = true; FP.onPick = onPick; FP.mode = mode || 'kill'; FP.confirmT = 0; FP.shooter = player; FP.noChips = true;
  // الكاميرا بتقف مكان اللاعب اللي بيصوّب — لازم نخفي موديله وإلا رأسه/كتفه يسدّوا الشاشة
  try {
    const camO = objOf(player) || charObjs[S.myId] || null;
    FP.hidMine = camO;
    // الليبل بيطفو في الهوا لو خبّينا الموديل بس — نخبّيه معاه
    charObjs.forEach(c => {
      const hide = !!(camO && c === camO);
      if (c.model) c.model.visible = !hide;
      if (c.label) c.label.visible = !hide;
    });
  } catch (e) {}
  try { judgeHud(); } catch (e) {}
  // الحكم بيقف في الناحية المقابلة للاعب عشان يبان في الكادر
  try { placeJudgeFacing(player); } catch (e) {}
  FP.show = true;
  controls.enabled = false;
  const pos = fpHeadPos(player);
  camera.position.copy(pos);
  FP.yaw = Math.atan2(-pos.x, -pos.z);
  FP.pitch = -0.10;
  camera.rotation.order = 'YXZ';
  camera.rotation.set(FP.pitch, FP.yaw, 0);
  camera.fov = mode === 'kill' || mode === 'avenger' ? 92 : 70; camera.updateProjectionMatrix();
  FP.startedAt = performance.now();
  FP.aimTried = false;
  // كاميرا التصويب: من كرسي اللاعب، على مستوى عين واقف، مزحزحة ٠.٣ م لبره، وبتصوّب على مركز الطاولة
  {
    const seatO = charObjs.find(o => o.pid === player.id) || null;
    const sx = seatO ? seatO.seat.x : (pos.x / 0.95);
    const sz = seatO ? seatO.seat.z : (pos.z / 0.95);
    const len = Math.hypot(sx, sz) || 1;
    // الكاميرا قدّام الكرسي (ناحية الطاولة) مش وراه — ورا الكرسي كان بيحجب نص الشاشة
    const C = FP.camCfg || {};
    const back = C.back != null ? C.back : -0.20;    // سالب = لورا شوية عشان نشوف الطاولة من فوق
    const camY = C.y != null ? C.y : 1.70;
    const camFov = C.fov != null ? C.fov : 80;
    const inX = sx - (sx / len) * back;
    const inZ = sz - (sz / len) * back;
    camera.position.set(inX, camY, inZ);
    FP.aimTarget = new THREE.Vector3(0, (typeof TABLE !== 'undefined' && TABLE.h) ? TABLE.h : 0.72, 0);
    FP.lookMode = true;
    camera.fov = camFov; camera.updateProjectionMatrix();
    camera.lookAt(FP.aimTarget);
    camera.updateMatrixWorld();
    FP.yaw = camera.rotation.y; FP.pitch = camera.rotation.x;
  }
  if (FP.anim) FP.anim.point();
  try { fpPickBtn(true); } catch (e) {}
  hint(mode === 'avenger' ? 'بص على اللي هتاخده معاك ودوس' : 'بص على ضحيتك ودوس عليه');
}
// الحكم في مواجهة اللاعب اللي بيصوّب (كان بيقعد وراه فيختفي)
function placeJudgeFacing(player) {
  if (!JUDGE || !JUDGE.obj) return;
  const seat = charObjs.find(o => o.pid === player.id) || null;
  const sx = seat ? seat.model.position.x : 0;
  const sz = seat ? seat.model.position.z : 0;
  const len = Math.hypot(sx, sz) || 1;
  const R = (typeof TABLE !== 'undefined' && TABLE.R) ? TABLE.R : 3.2;
  JUDGE.x = -(sx / len) * (R + 1.9);   // بين الكراسي والحيطة
  JUDGE.z = -(sz / len) * (R + 1.9);
  JUDGE.obj.position.x = JUDGE.x;
  JUDGE.obj.position.z = JUDGE.z;
  JUDGE.obj.position.y = (JUDGE.baseY || JUDGE.obj.position.y) + 0.30;   // يقوم شوية عشان يبان فوق صف الكراسي
  if (JUDGE.bench) { JUDGE.bench.position.set(JUDGE.x, 0, JUDGE.z); JUDGE.bench.rotation.y = Math.atan2(JUDGE.x, JUDGE.z); }
  JUDGE.obj.rotation.y = Math.atan2(JUDGE.x, JUDGE.z);   // يبص على الطاولة
  if (JUDGE.tag) JUDGE.tag.position.set(JUDGE.x, (JUDGE.topY || 1.82) + 0.18, JUDGE.z);
  if (JUDGE.glow) JUDGE.glow.position.set(JUDGE.x, (JUDGE.topY || 1.82) + 0.5, JUDGE.z + 0.3);
}

function aimAtTableCentre(self) {
  const list = fpSelectable();
  if (!list.length) return;
  const c = new THREE.Vector3();
  list.forEach(o => c.add(new THREE.Vector3(o.model.position.x, 0.95, o.model.position.z)));   // مستوى الوشوش
  c.multiplyScalar(1 / list.length);
  // نصوّب على الطاولة والوشوش، ونرفع النظرة شوية ناحية الحكم — بس من غير ما نبص للسقف
  const aim = c.clone();
  if (JUDGE && JUDGE.obj) {
    const jp = new THREE.Vector3(JUDGE.x, 1.25, JUDGE.z);
    aim.lerp(jp, 0.18);
  }
  const d = aim.clone().sub(camera.position);
  FP.yaw = Math.atan2(-d.x, -d.z);
  FP.pitch = Math.max(-0.60, Math.min(-0.10, Math.atan2(d.y, Math.hypot(d.x, d.z)) - 0.10));
  camera.rotation.set(FP.pitch, FP.yaw, 0);
  camera.updateMatrixWorld();
  // لو نص اللاعبين مش في الكادر، نوسّع الزاوية
  const v = new THREE.Vector3();
  for (let fov = 92; fov <= 108; fov += 4) {
    camera.fov = fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    let inside = 0;
    list.forEach(o => {
      v.set(o.model.position.x, o.headY, o.model.position.z).project(camera);
      if (v.z < 1 && Math.abs(v.x) < 0.9 && Math.abs(v.y) < 0.9) inside++;
    });
    if (inside >= Math.max(4, Math.ceil(list.length * 0.35))) break;
  }
}

// فريق اللي بيصوّب دلوقتي (المافيا مش بتصوّب على نفسها، والقناص مش بيصوّب على الصالحين)
function shooterTeam() {
  try {
    const p = FP.shooter;
    if (p && ROLES[p.role]) return ROLES[p.role].team;
    return FP.mode === 'kill' ? 'mafia' : 'good';
  } catch (e) { return null; }
}

function fpAimTarget() {
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  let best = null, bestDot = 0.55;
  const team = shooterTeam();
  charObjs.forEach(o => {
    const p = S.players[o.pid];
    if (!p || !p.alive) return;
    if (FP.mode === 'kill' && team && ROLES[p.role].team === team) return;
    if (p.id === S.myId && FP.mode !== 'avenger') return;
    const head = new THREE.Vector3(o.model.position.x, o.model.position.y + 1.5, o.model.position.z);
    const dir = head.clone().sub(camera.position).normalize();
    const dot = dir.dot(fwd);
    if (dot > bestDot) { bestDot = dot; best = { p, head }; }
  });
  return best;
}

function fpClearHitBoxes() { if (FP.hits) { FP.hits.remove(); FP.hits = null; } fpFallbackListHide(); }

// لو مفيش هدف في الكادر: نلف الكاميرا لأقرب لاعب متاح
function fpAimNearest() {
  const list = fpSelectable();
  if (!list.length) return false;
  let best = null, bestD = Infinity;
  list.forEach(o => {
    const d = camera.position.distanceTo(o.model.position);
    if (d < bestD) { bestD = d; best = o; }
  });
  if (!best) return false;
  const hy = Number.isFinite(best.headY) ? best.headY : best.model.position.y + 1.5;
  const target = new THREE.Vector3(best.model.position.x, hy, best.model.position.z);
  const d = target.clone().sub(camera.position);
  FP.yaw = Math.atan2(-d.x, -d.z);
  FP.pitch = Math.max(-0.7, Math.min(0.2, Math.atan2(d.y, Math.hypot(d.x, d.z))));
  camera.rotation.order = 'YXZ';
  camera.rotation.set(FP.pitch, FP.yaw, 0);
  camera.updateMatrixWorld();
  return true;
}

// خطة إنقاذ أخيرة: قائمة أسماء — اللاعب عمره ما يتزنق من غير طريقة يقتل
// مين ينفع يتصوّب عليه دلوقتي: حي، مش أنا، ومش من فريق الرامي
function fpSelectable() {
  const team = shooterTeam();
  return charObjs.filter(o => {
    const p = S.players[o.pid];
    if (!p || !p.alive || !o.model) return false;
    if (p.id === S.myId && FP.mode !== 'avenger') return false;
    if (FP.mode === 'kill' && team && ROLES[p.role] && ROLES[p.role].team === team) return false;
    return true;
  });
}

function fpHitLayer() {
  if (!FP.hits) {
    const el = document.createElement('div');
    el.id = 'fpHits';
    el.style.cssText = 'position:fixed;inset:0;z-index:60;pointer-events:none';
    document.body.appendChild(el);
    FP.hits = el;
  }
  return FP.hits;
}

// شيبس الأسماء فوق روس اللاعبين في وضع التصويب (كانت اتشالت بالغلط)
function fpHitBoxes() {
  if (FP.noChips) { const l = FP.hits; if (l) { for (const c of l.children) c.style.display = 'none'; } return; }
  const layer = fpHitLayer();
  const list = fpSelectable();
  const v = new THREE.Vector3();
  list.forEach((o, k) => {
    let b = layer.children[k];
    if (!b) {
      b = document.createElement('div');
      b.className = 'fp-hit';
      b.style.cssText = 'position:fixed;transform:translate(-50%,-50%);pointer-events:auto;touch-action:manipulation;' +
        'border:1px solid rgba(200,162,74,.5);border-radius:12px;background:rgba(10,9,8,.82);' +
        'display:flex;align-items:center;justify-content:center;padding:0 12px;' +
        'font-family:Cairo,sans-serif;font-size:12.5px;font-weight:800;color:#f2e6c6;text-align:center;white-space:nowrap;' +
        'height:44px;min-width:44px;box-sizing:border-box;z-index:61;cursor:pointer';
      const sp = document.createElement('span');
      sp.style.cssText = 'white-space:nowrap';
      const tri = document.createElement('i');
      tri.style.cssText = 'position:absolute;left:50%;bottom:-6px;transform:translateX(-50%);' +
        'width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:6px solid rgba(200,162,74,.75)';
      b.appendChild(sp); b.appendChild(tri);
      b._name = sp;
      layer.appendChild(b);
    }
    const W = innerWidth, H = innerHeight;
    const hy0 = Number.isFinite(o.headY) ? o.headY : (o.model.position.y + 1.55);
    const head = new THREE.Vector3(o.model.position.x, hy0, o.model.position.z).project(camera);
    const on = Number.isFinite(head.x) && Number.isFinite(head.y) && head.z < 1 &&
      Math.abs(head.x) < 1.7 && Math.abs(head.y) < 1.7;
    if (!on) { b.style.display = 'none'; return; }
    const hy = (-head.y * 0.5 + 0.5) * H;
    const p = S.players[o.pid];
    const nm = p ? p.name : '';
    const ww = Math.max(72, nm.length * 7.6 + 26);
    const hh = 44;
    const cx = (head.x * 0.5 + 0.5) * W;
    const clampX = v2 => Math.max(v2 / 2 + 2, Math.min(W - v2 / 2 - 2, cx));
    const sel = !!(FP.target && p && FP.target.p && FP.target.p.id === p.id);
    b.style.display = 'flex';
    b.style.width = ww.toFixed(0) + 'px';
    b.style.height = hh + 'px';
    b.style.left = clampX(ww).toFixed(0) + 'px';
    b.style.top = Math.max(74, Math.min(H - 152, hy - 6 - hh / 2)).toFixed(0) + 'px';
    b.style.borderColor = sel ? 'rgba(232,205,140,.95)' : 'rgba(200,162,74,.45)';
    b.style.background = sel ? 'rgba(70,24,24,.94)' : 'rgba(10,9,8,.82)';
    if (b._name) b._name.textContent = nm;
    b.onclick = (ev) => { try { ev.stopPropagation(); } catch (e) {} if (p) fpPickPlayer(o); };
  });
  for (let k = list.length; k < layer.children.length; k++) layer.children[k].style.display = 'none';
}

function fpPickBtn(show) {
  let el = document.getElementById('fpPickBtn');
  if (!show) { if (el) el.remove(); return; }
  if (!el) {
    el = document.createElement('button');
    el.id = 'fpPickBtn';
    el.type = 'button';
    el.textContent = 'اختيار من الأسماء';
    el.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:92px;z-index:42;' +
      'background:rgba(16,14,12,.94);border:1px solid rgba(200,162,74,.6);border-radius:12px;color:#f2e6c6;' +
      'font-family:Cairo,sans-serif;font-weight:800;font-size:13px;padding:11px 16px;min-height:44px;cursor:pointer';
    el.onclick = (ev) => { if (ev && ev.stopPropagation) ev.stopPropagation(); fpFallbackList(); };
    document.body.appendChild(el);
  }
  el.style.display = 'block';
}

function fpFallbackList() {
  if (!FP.active || FP.confirmT) return;
  let el = document.getElementById('fpFallback');
  if (!el) {
    el = document.createElement('div');
    el.id = 'fpFallback';
    el.style.cssText = 'position:fixed;left:8px;right:8px;bottom:96px;z-index:10090;background:rgba(10,9,8,.97);' +
      'border:1px solid rgba(200,162,74,.45);border-radius:14px;padding:10px;max-height:60vh;overflow-y:auto;overflow-x:hidden;' +
      'font-family:Cairo,sans-serif;color:#f2e6c6;pointer-events:auto';
    document.body.appendChild(el);
  }
  // اللستة فوق كل حاجة: كارت الحكم يتخفي وهي مفتوحة
  try { const hud = document.getElementById('judgeHud'); if (hud) hud.style.display = 'none'; } catch (e) {}
  const list = fpSelectable();
  el.innerHTML = '';
  const tip = document.createElement('div');
  tip.style.cssText = 'font-size:12px;opacity:.85;margin-bottom:8px';
  tip.textContent = 'اختار ضحيتك من الأسماء (مفيش حد في الكادر)';
  el.appendChild(tip);
  const wrap = document.createElement('div');
  wrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px';
  el.appendChild(wrap);
  list.forEach(o => {
    const p = S.players[o.pid];
    const btn = document.createElement('button');
    btn.textContent = p ? p.name : '';
    btn.dataset.pid = String(o.pid);
    btn.style.cssText = 'background:rgba(20,19,16,.9);border:1px solid rgba(200,162,74,.5);border-radius:10px;' +
      'color:#f2e6c6;font-family:inherit;font-size:13px;font-weight:700;padding:9px 12px';
    btn.onclick = (ev) => {
      if (ev && ev.stopPropagation) ev.stopPropagation();
      const o2 = charObjs.find(x => x.pid === +btn.dataset.pid);
      if (o2) fpPickPlayer(o2);
    };
    wrap.appendChild(btn);
  });
  el.style.display = 'block';
}
function fpFallbackListHide() {
  try { const hud = document.getElementById('judgeHud'); if (hud && !S.over) hud.style.display = 'flex'; } catch (e) {}
  const el = document.getElementById('fpFallback');
  if (el) el.style.display = 'none';
}
/* كليك حقيقي بالماوس/اللمس على لاعب في وضع الـ3D — raycast من الكاميرا نفسها */
const FP_RAY = new THREE.Raycaster();
const FP_NDC = new THREE.Vector2();
function fpCanvasPick(ev) {
  try {
    FP.pt = { x: ev.clientX, y: ev.clientY, t: performance.now() }; FP.ptDown = true;
    setTimeout(() => { FP.ptDown = false; }, 700);
    window.__fpClicks = (window.__fpClicks || 0) + 1;
    window.__fpLast = { stage: 'start', active: !!FP.active, hasPick: !!FP.onPick, confirmT: FP.confirmT };
    if (!FP.active || !FP.onPick) { window.__fpLast.stage = 'guard'; return; }
    const cv = renderer.domElement;
    const r = cv.getBoundingClientRect();
    FP_NDC.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
    FP_NDC.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
    FP_RAY.setFromCamera(FP_NDC, camera);
    const list = [];
    charObjs.forEach(o => { if (o && o.model && o.model.visible) list.push(o.model); });
    const hits = FP_RAY.intersectObjects(list, true);
    let o = null;
    if (hits.length) {
      let root = hits[0].object;
      while (root && list.indexOf(root) < 0) root = root.parent;
      if (root) o = charObjs.find(c => c.model === root) || null;
    }
    if (!o) {   // مساحة سماح: أقرب لاعب على الشاشة في نطاق ٧٠ بكسل
      let best = 70 * 70;
      charObjs.forEach(c => {
        if (!c || !c.model || !c.model.visible) return;
        const v = new THREE.Vector3(); c.model.getWorldPosition(v); v.y += 0.5; v.project(camera);
        if (v.z > 1) return;
        const sx = r.left + (v.x * 0.5 + 0.5) * r.width, sy = r.top + (-v.y * 0.5 + 0.5) * r.height;
        const d = (sx - ev.clientX) * (sx - ev.clientX) + (sy - ev.clientY) * (sy - ev.clientY);
        if (d < best) { best = d; o = c; }
      });
      window.__fpLast.near = Math.round(Math.sqrt(best));
      window.__fpLast.nChars = charObjs.length;
    }
    if (!o) { window.__fpLast.stage = 'nomatch'; return; }
    window.__fpLast.stage = 'hit'; window.__fpLast.pid = o.pid;
    const pl = S.players[o.pid];
    if (!pl || !pl.alive) { window.__fpLast.stage = 'dead'; return; }
    if (FP.mode === 'kill') {
      const shooter = S.players[S.myId];
      const team = shooter ? ROLES[shooter.role].team : 'good';
      if (ROLES[pl.role].team === team) { window.__fpLast.stage = 'teammate'; return; }
    }
    window.__fpLast.stage = 'pick';
    try { SFX.confirmClick(); } catch (e) {}
    fpPickPlayer(o);
  } catch (e) { try { console.error('fpCanvasPick', e && e.message); } catch (_) {} }
}
try { renderer.domElement.addEventListener('pointerdown', fpCanvasPick); } catch (e) {}

function fpPickPlayer(o) {
  if (!FP.active || FP.confirmT) return;
  fpFallbackListHide(); try { fpPickBtn(false); } catch (e) {}
  const p = S.players[o.pid];
  if (!p) return;
  FP.target = { p, head: new THREE.Vector3(o.model.position.x, o.model.position.y + 1.5, o.model.position.z) };
  FP.confirmT = performance.now();
  fpClearHitBoxes();
  if (FP.anim) FP.anim.fist();
  setTimeout(() => { if (FP.anim) FP.anim.lower(); }, 550);
  setTimeout(() => {
    FP.show = false;
    FP.active = false;
    try { charObjs.forEach(c => { if (c.model) c.model.visible = true; if (c.label) c.label.visible = LABELS_ON; }); } catch (e) {}
    camera.fov = 42; camera.updateProjectionMatrix();
    controls.enabled = true;
    camera.rotation.order = 'XYZ';
    const cb = FP.onPick; FP.onPick = null;
    cameraTo([0, 3.9, 8.4], [0, 1.05, 0], 900);
    if (cb) cb(p);
  }, 900);
}

/* ============================== LOADING ============================== */
const loadBar = document.getElementById('loadBar');
const loadTxt = document.getElementById('loadTxt');
const ASSETS = [];
// على الموبايل الدراع بيطلع مقطوع على حرف الشاشة ومش بيضيف حاجة — بنشيله ونسيب التصويب والشيبس
const HIDE_HAND = (typeof innerWidth === 'number' && typeof innerHeight === 'number') && Math.min(innerWidth, innerHeight) < 700;
function addAsset(path) { ASSETS.push(path); }

addAsset('./assets/decor-glb/dining_table.glb');
addAsset('./assets/decor-glb/dining_chair_02.glb');
addAsset('./assets/decor-glb/Chandelier_01.glb');
// الشخصيات بتتحمّل متأخرة (أول رسم أسرع)، وكل موديل بيتبدّل في كرسيه أول ما يوصل
const CHAR_DEFERRED = ROSTER.slice(1).map(r => './assets/chars-opt/' + r.slug + '.glb');
const DEFERRED = [
  ...(HIDE_HAND ? [] : ['./assets/hand/scene.gltf']),
  './assets/decor-glb/wine_bottles_01.glb',
  './assets/decor-glb/wooden_bookshelf_worn.glb',
  './assets/decor-glb/vintage_grandfather_clock_01.glb',
  './assets/decor-glb/wine_barrel_01.glb',
  './assets/decor-glb/wooden_crate_01.glb',
  './assets/decor-glb/hanging_picture_frame_01.glb',
  './assets/decor-glb/hanging_picture_frame_02.glb',
];
addAsset('./assets/chars-opt/' + ROSTER[0].slug + '.glb');
// الدراع بيتحمّل بعد أول رسم (بيحتاج بس وقت القتل) — بيوفر ~٢ ميجا من البداية
addAsset('./assets/judge/judge.glb');

const loaded = {};
let done = 0;
function tick() {
  done++; (window.__boot = window.__boot || []).push('tick ' + done + '/' + ASSETS.length);
  const p = Math.round((done / ASSETS.length) * 100);
  loadBar.style.width = p + '%';
  loadTxt.textContent = p + '٪';
}

// موديل شخصية وصل متأخر؟ بنركّبه في كرسيه بدل الموديل المؤقت
// تحميل موديل شخصية عند الحاجة بس (الكرسي اللي محتاجه)
const charLoading = new Set();
function ensureCharLoaded(slug, idx) {
  // قبل بدء الجولة بنحمّل أول ٦ بس (اللي بيبانوا في الكادر) — الباقي وقت اللعب
  // بنحمّل كل مجسمات الكاست قبل بداية الجولة — مفيش موديل افتراضي بيبان على الطاولة
  const path = './assets/chars-opt/' + slug + '.glb';
  if (loaded[path]) { try { swapSeatModel(path); } catch (e) {} return; }   // محمّل قبل كده: نركّبه في كرسيه على طول
  if (charLoading.has(path)) return;
  charLoading.add(path);
  loader.load(path, (g) => { loaded[path] = g.scene; charLoading.delete(path); try { swapSeatModel(path); } catch (e) {} },
    undefined, () => charLoading.delete(path));
}

// بعد أي تحميل: نعيد محاولة تبديل الموديلات في كراسيها (كان بيحصل قبل بناء الكراسي فيضيع)
function scheduleSwaps() {
  [300, 1200, 3000, 6000, 10000].forEach(ms => setTimeout(() => {
    if (!S.cast) return;
    S.cast.forEach((c) => { const p = './assets/chars-opt/' + c.slug + '.glb'; if (loaded[p]) { try { swapSeatModel(p); } catch (e) {} } });
  }, ms));
}

function swapSeatModel(path) {
  const slug = String(path).split('/').pop().replace(/\.glb$/i, '');
  if (!S.cast || !S.cast.length || !charObjs.length) return;
  S.cast.forEach((c, i) => {
    if (!c || c.slug !== slug) return;
    const o = charObjs[i];
    if (!o || !o.model || o.swapped) return;
    const m = cloneModel(path);
    if (!m) return;
    fitHeight(m, 1.74);
    m.position.copy(o.model.position);
    m.rotation.copy(o.model.rotation);
    m.scale.copy(o.model.scale);
    m.visible = o.model.visible;
    m.traverse(x => {
      if (!x.isMesh) return;
      x.castShadow = false;
      if (x.material) { x.material.clippingPlanes = [SEAT_PLANE]; x.material.clipShadows = false; x.material.needsUpdate = true; }
    });
    m.userData.pid = (o.pid != null ? o.pid : i);
    charGroup.add(m);
    charGroup.remove(o.model);
    o.model = m; o.swapped = true;
    try { refreshVisuals(); } catch (e) {}
    const bb = new THREE.Box3().setFromObject(m);
    o.headY = bb.max.y; o.footY = bb.min.y;
  });
}

function loadDeferred() {
  return Promise.all(DEFERRED.map(p => new Promise(res => {
    if (loaded[p]) return res();
    loader.load(p, (g) => { loaded[p] = g.scene; try { swapSeatModel(p); } catch (e) {} res(); }, undefined, () => res());
  })));
}

function loadAll() {
  return new Promise((resolve) => {
    let left = ASSETS.length;
    ASSETS.forEach((p) => {
      loader.load(p, (gltf) => {
        loaded[p] = gltf.scene;
        tick();
        if (--left === 0) resolve();
      }, undefined, (e) => {
        console.warn('load fail', p, e);
        tick();
        if (--left === 0) resolve();
      });
    });
  });
}

function prepModel(obj, { shadows = true } = {}) {
  obj.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = shadows; o.receiveShadow = shadows;
      if (o.material) {
        o.material.side = THREE.DoubleSide;
        if (o.material.map) o.material.map.anisotropy = 4;
        o.material.envMapIntensity = 0.5;
      }
    }
  });
  return obj;
}

function withMeshopt(loader) {
  try { loader.setMeshoptDecoder(MeshoptDecoder); } catch (e) { console.warn('meshopt:', e && e.message); }
  return loader;
}
function cloneModel(path) {
  const src = loaded[path];
  if (!src) return null;
  const c = src.clone(true);
  c.traverse(o => { if (o.isMesh && o.material) { o.material = o.material.clone(); o.material.__cloned = true; } });
  return prepModel(c);
}

function fitHeight(obj, h) {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj, true);
  const size = new THREE.Vector3(); box.getSize(size);
  const cur = Math.max(0.0001, size.y);
  if (Math.abs(cur - h) > 0.01) obj.scale.multiplyScalar(h / cur);
  obj.updateMatrixWorld(true);
  const box2 = new THREE.Box3().setFromObject(obj, true);
  const size2 = box2.getSize(new THREE.Vector3());
  return { bottom: box2.min.y, top: box2.max.y, size: size2, height: size2.y };
}

/* ============================== BUILD SCENE ============================== */
let chandelierObj = null;

let builtN = 0;
// لبس الحكم على الريج: عباية سودا + وشاح أحمر + تطريز دهبي (جيومتري بسيط مربوط بالجسم)
function dressJudge(rig) {
  try {
  const black = new THREE.MeshBasicMaterial({ color: 0x0d0d0f, side: THREE.DoubleSide });
  const gold = new THREE.MeshBasicMaterial({ color: 0xC9A227, side: THREE.DoubleSide });
  const red = new THREE.MeshBasicMaterial({ color: 0x9b1526, side: THREE.DoubleSide });
  // الموديل متسكّل بـ0.01 غالبًا (سم)، فبنلف اللبس في جروب بمقياس معاكس عشان يطلع بمقاسه الحقيقي
  const wrap = new THREE.Group();
  const rs = rig.scale.y || 1;
  wrap.scale.setScalar(1 / rs);
  rig.add(wrap);
  let __i = 0;
  const add = (geo, mat, y, z, nm) => { const m = new THREE.Mesh(geo, mat); m.name = nm || ('judgePart' + (++__i)); m.position.set(0, y, z || 0); m.castShadow = false; m.receiveShadow = false; wrap.add(m); return m; };
  // عباية
  const robe = add(new THREE.CylinderGeometry(0.26, 0.52, 1.18, 24, 1, true), black, 0.62, 0, 'robe');
  // ياقة + تطريز دهبي على الأطراف
  add(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 24, 1, true), gold, 1.19);
  add(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 24, 1, true), gold, 0.05);
  // وشاح أحمر على الصدر
  add(new THREE.CylinderGeometry(0.35, 0.37, 0.12, 24, 1, true), red, 1.00);
  // كتفين وأكمام
  const sh = new THREE.MeshBasicMaterial({ color: 0x16130f, side: THREE.DoubleSide });
  add(new THREE.SphereGeometry(0.17, 16, 12), sh, 1.36);
  add(new THREE.CylinderGeometry(0.10, 0.13, 0.62, 14, 1, true), sh, 1.10, 0.30);
  add(new THREE.CylinderGeometry(0.10, 0.13, 0.62, 14, 1, true), sh, 1.10, -0.30);
  // غطا راس (طاقية الحكم)
  add(new THREE.CylinderGeometry(0.15, 0.19, 0.16, 18), black, 1.70);
  add(new THREE.CylinderGeometry(0.20, 0.20, 0.03, 18), gold, 1.62);
  console.log('JUDGE dressed scale=' + rs.toFixed(3) + ' robe=' + black.color.getHexString() + ' gold=' + gold.color.getHexString() + ' sash=' + red.color.getHexString());
  console.log('JUDGE parts=' + wrap.children.length + ' robeMesh=' + robe.name + ' mat=' + robe.material.type + ' color=' + robe.material.color.getHexString() + ' parent=' + (robe.parent && robe.parent.parent ? 'rig' : '?'));
  let __n = 0; rig.parent && rig.parent.traverse(o => { if (o.name && o.name.indexOf('judgePart') === 0) __n++; });
  console.log('JUDGE judgePartsInScene=' + __n + ' statics=' + ((JUDGE.statics || []).length));
  } catch (e) { console.warn('dressJudge:', e && e.message); }
}

function judgeMaterial() {
  if (new URLSearchParams(location.search).get('judgetest') === '1') {
    return new THREE.MeshStandardMaterial({ color: 0xaaaaaa, roughness: 0.6, vertexColors: false });
  }
  // اللون صريح وبيتضاعف مع التكستشر (مش يلغيها)
  // الحكم النهائي: الستاتيك بتكستشره الأصلي + إضاءة مخصصة (اللي كان مظبوط في 0136)
  if (JUDGE.texture) {
    return new THREE.MeshStandardMaterial({
      map: JUDGE.texture, roughness: 0.72, metalness: 0.1,
      side: THREE.DoubleSide, vertexColors: false
    });
  }
  return new THREE.MeshStandardMaterial({ color: 0x0d0d0f, roughness: 0.78, side: THREE.DoubleSide, vertexColors: false });
}

function fallbackCharModel(startIdx = 0) {
  for (let k = 0; k < ROSTER.length; k++) {
    const r = ROSTER[(startIdx + k) % ROSTER.length];
    const m = cloneModel('./assets/chars-opt/' + r.slug + '.glb');
    if (m) return m;
  }
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.85, 6, 12),
    new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 0.8 }));
  body.position.y = 0.9; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0x9c7a5f, roughness: 0.7 }));
  head.position.y = 1.55; g.add(head);
  return g;
}

function ensureSeats() {
  if (!S.cast || !S.cast.length) return;
  const missing = S.cast.some((c, i) => !charObjs[i] || !charObjs[i].model);
  if (!missing) return;
  if (S.players.length) return;          // اللعبة بدأت خلاص، مانلمسش الكراسي
  builtN = 0;
  buildTableAndSeats();
}

function buildTableAndSeats() {
  if (builtN === S.N && charObjs.length) return;
  // بعد ما الكراسي والأثاث يتبنوا: تخفيف المثلثات (الميشات الثقيلة بس)
  setTimeout(() => { try { const r = lightenScene({ farChars: true, farRatio: 0.8 }); if (r && r.total) console.log('lighten', JSON.stringify(r.byLabel)); } catch (e) {} }, 500);
  // clear (materials are per-mesh clones; geometry is shared with the loaded source, so only materials are disposed)
  tableGroup.traverse(o => { if (o.isMesh && o.material && o.material.__cloned) o.material.dispose(); });
  charGroup.traverse(o => { if (o.isMesh && o.material && o.material.__cloned) o.material.dispose(); if (o.isSprite && o.material) { o.material.map && o.material.map.dispose(); o.material.dispose(); } });
  while (tableGroup.children.length) tableGroup.remove(tableGroup.children[0]);
  charGroup.children.slice().forEach(c => charGroup.remove(c));

// خامة خشب حقيقية بعروق — اللون السادة كان بيخلي الطاولة تبان حيطة
function makeWoodTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#6b4326'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 300; i++) {
    const y = Math.random() * 1024;
    const amp = 5 + Math.random() * 24;
    const ph = Math.random() * Math.PI * 2;
    const dark = Math.random() < 0.5;
    g.strokeStyle = dark
      ? 'rgba(' + (34 + Math.random() * 26) + ',' + (20 + Math.random() * 16) + ',10,' + (0.14 + Math.random() * 0.4) + ')'
      : 'rgba(' + (190 + Math.random() * 50) + ',' + (140 + Math.random() * 40) + ',95,' + (0.05 + Math.random() * 0.12) + ')';
    g.lineWidth = 0.8 + Math.random() * 3.2;
    g.beginPath(); g.moveTo(0, y);
    for (let x = 0; x <= 1024; x += 48) g.lineTo(x, y + Math.sin(ph + (x / 1024) * Math.PI * 2.4) * amp);
    g.stroke();
  }
  const grd = g.createLinearGradient(0, 0, 1024, 1024);
  grd.addColorStop(0, 'rgba(255,225,180,0.10)');
  grd.addColorStop(0.45, 'rgba(0,0,0,0.16)');
  grd.addColorStop(1, 'rgba(255,225,180,0.07)');
  g.fillStyle = grd; g.fillRect(0, 0, 1024, 1024);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2);
  return t;
}

  charObjs.length = 0;
  builtN = S.N;

  const n = S.N;
  const R = Math.min(1.85, Math.max(1.35, 1.0 + n * 0.045)) * 0.76;   // قطر أصغر ~٢٤٪ — الطاولة كانت بتاكل الفرام
  const len = R * 2, wid = R * 2;
  TABLE = { len, wid, h: 0.72, R };

  // table
  // round table: pedestal + felt top + thin gold rim
  const topY = 0.72;   // سطح الطاولة فوق مستوى قص الكوع بـ٠٫١٣م — بيخفي خط القص ورا الحرف
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x14121a, roughness: 0.62, metalness: 0.25 });
  // سطح الطاولة: قماش أسود مطفي — انعكاس الإضاءة عليه هو اللي كان بيخليه يقرأ بني
  const woodTex = makeWoodTexture();
  const feltMat = new THREE.MeshPhysicalMaterial({
    map: woodTex, color: 0x6a4830, roughness: 0.42, metalness: 0.0,
    clearcoat: 0.35, clearcoatRoughness: 0.55, envMapIntensity: 0.22,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.32, metalness: 0.9 });
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.62, topY - 0.06, 28), baseMat);
  pedestal.position.y = (topY - 0.06) / 2;
  pedestal.castShadow = true; pedestal.receiveShadow = true;
  tableGroup.add(pedestal);
  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.08, 64), feltMat);
  tableTop.position.y = topY - 0.04;
  tableTop.name = '__tableTop';
  tableTop.castShadow = true; tableTop.receiveShadow = true;
  tableGroup.add(tableTop);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R - 0.01, 0.035, 12, 72), goldMat);
  rim.rotation.x = Math.PI / 2; rim.position.y = topY;
  tableGroup.add(rim);

  // كروت وكبايات على السطح — بتكسر الفراغ وبتخلي الطاولة تقرا كطاولة
  const cardMat = new THREE.MeshStandardMaterial({ color: 0xbfb6a2, roughness: 0.85 });
  const cardGeo = new THREE.BoxGeometry(0.15, 0.006, 0.10);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.4;
    const rr = R * (0.26 + 0.30 * ((i % 3) / 2));
    const card = new THREE.Mesh(cardGeo, cardMat);
    card.position.set(Math.cos(a) * rr, topY + 0.005, Math.sin(a) * rr);
    card.rotation.y = a + 0.5;
    tableGroup.add(card);
  }
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xdfe8ef, roughness: 0.12, metalness: 0.0, transparent: true, opacity: 0.32 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 1.1;
    const rr = R * 0.60;
    const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.095, 14), glassMat);
    gl.position.set(Math.cos(a) * rr, topY + 0.048, Math.sin(a) * rr);
    tableGroup.add(gl);
  }
  TABLE.h = topY;

  // الحكم: مجسم متحرك (هيكل بعظام) بلبس الحكم على راس الطاولة
  const jStatic = loaded['./assets/judge/judge.glb'];
  if (jStatic) jStatic.traverse(o => { if (o.isMesh && o.material && o.material.map && !JUDGE.texture) JUDGE.texture = o.material.map; });
  const judgeRig = null;
  const judgeModel = cloneModel('./assets/judge/judge.glb');
  if (judgeModel) {
    const ji = fitHeight(judgeModel, 1.82);
    console.log('JUDGE size', ji.size.x.toFixed(2), ji.size.y.toFixed(2), ji.size.z.toFixed(2), 'bottom', ji.bottom.toFixed(2));
    JUDGE.x = -0.78; JUDGE.z = -(R + 2.0);
    const JSEAT = 0.22;                                   // الحكم قاعد زي باقي اللاعبين: ننزّله بمقدار قعدة الكرسي
    JUDGE.baseY = -ji.bottom - JSEAT;
    judgeModel.position.set(JUDGE.x, JUDGE.baseY, JUDGE.z);
    judgeModel.rotation.y = -0.32;
    judgeModel.rotation.y = 0;
    JUDGE.topY = ji.size.y;
    judgeModel.traverse(o => {
      if (!o.isMesh && !o.isSkinnedMesh) return;
      o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false;
      if (o.geometry && !o.geometry.attributes.normal) { try { o.geometry.computeVertexNormals(); } catch (e) {} }
      o.material = judgeMaterial();
    });
    charGroup.add(judgeModel);
    JUDGE.obj = judgeModel;
    (function judgeBench() {
      try { scene.children.filter(o => o && o.name === '__judgeBench').forEach(o => scene.remove(o)); } catch (e) {}
      const bg = new THREE.Group(); bg.name = '__judgeBench';
      const wood = new THREE.MeshStandardMaterial({ color: 0x3f2718, roughness: 0.62, metalness: 0.18 });
      const woodD = new THREE.MeshStandardMaterial({ color: 0x281809, roughness: 0.82, metalness: 0.10 });
      const gold = new THREE.MeshStandardMaterial({ color: 0xb08d42, roughness: 0.42, metalness: 0.55, emissive: 0x2a1c05, emissiveIntensity: 0.7 });
      const dais = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.18, 1.5), woodD);
      dais.position.set(0, 0.09, 0); bg.add(dais);
      const desk = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.78, 0.5), wood);
      desk.position.set(0, 0.52, 0.70); bg.add(desk);
      const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.10, 0.62), gold);
      deskTop.position.set(0, 0.95, 0.70); bg.add(deskTop);
      const bck = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.3, 0.14), wood);
      bck.position.set(0, 0.80, -0.34); bg.add(bck);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 0.2), gold);
      cap.position.set(0, 1.5, -0.34); bg.add(cap);
      bg.position.set(JUDGE.x, 0, JUDGE.z);
      charGroup.add(bg);
      JUDGE.bench = bg;
    })();
    // ضوء خفيف على الحكم عشان يبان في المشهد الليلي
    const jGlow = new THREE.PointLight(0xffe6c0, 14, 6, 1.8);
    jGlow.position.set(JUDGE.x + 0.3, (ji.size.y || 1.8) + 0.5, JUDGE.z + 0.7);
    charGroup.add(jGlow);
    JUDGE.glow = jGlow;
    JUDGE.base = { x: JUDGE.x, y: JUDGE.baseY, z: JUDGE.z, ry: 0 };
    (JUDGE.statics = JUDGE.statics || []).push(judgeModel);
    if (JUDGE.rigReady) judgeModel.visible = false;   // فيه ريج شغال: الستاتيك يتخفي خالص
    (function judgeDiag() {
      let n = 0, info = [];
      judgeModel.traverse(o => {
        if (!o.isMesh && !o.isSkinnedMesh) return;
        n++;
        const m = o.material;
        if (n <= 2) info.push((o.isSkinnedMesh ? 'skinned' : 'mesh') + ' mat=' + (m && m.type) + ' color=' + (m && m.color && m.color.getHexString()) + ' map=' + !!(m && m.map) + ' uv=' + !!o.geometry.attributes.uv + ' vcol=' + !!o.geometry.attributes.color + ' normal=' + !!o.geometry.attributes.normal + ' vc=' + (m && m.vertexColors));
      });
      console.log('JUDGE diag meshes=' + n + ' tex=' + !!JUDGE.texture + ' | ' + info.join(' | '));
    })();
    // إضاءة مخصصة للحكم: سبوت من فوق/قدام + rim من ورا عشان مايبقاش سيلويت
    const jSpot = new THREE.SpotLight(0xffe9c8, 65, 9, 0.6, 0.55, 1.0);
    jSpot.position.set(0.4, 3.6, -(R + 0.9));
    jSpot.target.position.set(0, 1.1, -(R + 2.05));
    scene.add(jSpot); scene.add(jSpot.target);
    const jRim = new THREE.PointLight(0xc8a24a, 30, 7, 1.6);
    jRim.position.set(-0.5, 1.9, -(R + 3.1));
    scene.add(jRim);
    const jFill = new THREE.PointLight(0xbfd4ff, 12, 6, 1.6);
    jFill.position.set(0.9, 1.4, -(R + 1.2));
    scene.add(jFill);
    const tag = makeLabel('الحكم');
    tag.position.set(JUDGE.x, (JUDGE.topY || 1.82) - 0.30 + 0.18, JUDGE.z);
    tag.scale.multiplyScalar(0.55);
    tag.visible = false;   // لافتة «الحكم» كانت بتظهر شارد في أقصى الشمال — الحكم معرّف في الهيدر والبانر
    charGroup.add(tag);
    JUDGE.tag = tag;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 32),
      new THREE.MeshBasicMaterial({ color: 0xc8a24a, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(JUDGE.x, 0.02, JUDGE.z);
    charGroup.add(ring);
    JUDGE.seatPos = new THREE.Vector3(0, -ji.bottom, -(R + 2.05));
  }

  // chairs + characters
  const seatR = R + 0.66 + n * 0.022;
  const seats = seatPositions(n, seatR);
  S.cast.forEach((c, i) => {
    const seat = seats[i] || seats[0];
    const chair = cloneModel('./assets/decor-glb/dining_chair_02.glb');
    if (chair) {
      fitHeight(chair, 1.0);
      const b = new THREE.Box3().setFromObject(chair);
      chair.position.set(seat.x, -b.min.y, seat.z);
      chair.rotation.y = seat.rot + Math.PI;   // الكرسي يبقى ضهره بره والقعدة قصاد الطاولة
      // المسند ممنوع يعلّى فوق كتف القاعد — بيغطي الوش لما الكاميرا تلف وراه
      try {
        chair.traverse(o => {
          if (!o.isMesh || !o.material) return;
          (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
            m.clippingPlanes = [CHAIR_PLANE]; m.clipShadows = true; m.needsUpdate = true;
          });
        });
      } catch (e) {}
      tableGroup.add(chair);
      var __chairRef = chair;
    }
    ensureCharLoaded(c.slug, i);   // بينزل في الخلفية وبيتبدّل في الكرسي أول ما يوصل
    const __real = cloneModel('./assets/chars-opt/' + c.slug + '.glb');
    const model = __real || new THREE.Object3D();   // مؤقت خفي — ممنوع يبان موديل افتراضي
    if (model) {
      // المؤقت الخفي مالوش هندسة — لو حسبنا له fitHeight هنقسم على صفر وتطلع NaN
      const info = __real ? fitHeight(model, 1.74) : { top: 1.74, bottom: 0.87 };
      if (__real) {
        // تنويع بسيط لكل كرسي: طول وعرض وميل — اللي قاعد جنب التاني يبان مختلف
        const hv = 0.94 + ((i * 7) % 5) * 0.028;         // ٠.٩٤ – ١.٠٥ طول
        const wv = 0.96 + ((i * 3) % 4) * 0.03;          // عرض
        model.scale.set(model.scale.x * wv, model.scale.y * hv, model.scale.z * wv);
      }
      const outX = seat.x, outZ = seat.z;   // نفس مكان الكرسي بالظبط
      // بيبدأوا واقفين ورا الكرسي وبعدين يقعدوا (انيميشن الجلوس)
      const rOut = Math.hypot(outX, outZ) || 1;
      const standX = outX + (outX / rOut) * 0.85, standZ = outZ + (outZ / rOut) * 0.85;
      model.position.set(standX, -info.bottom, standZ);
      model.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = false;
        if (o.material) {
          o.material.clippingPlanes = [SEAT_PLANE];
          o.material.clipShadows = false;
          o.material.needsUpdate = true;
        }
      });
      model.rotation.y = Math.atan2(-outX, -outZ);
      // الميل اتشال: rotateX على الموديلات دي بيلفهم أكتر من ٨٠ درجة (محاور الموديل مش محاور العالم)
      try {
        model.traverse(mm => {
          if (!mm.isMesh || !mm.material) return;
          const mt = mm.material;
          mt.transparent = false; mt.opacity = 1; mt.depthWrite = true;
          if (!(mt.alphaTest > 0)) mt.alphaTest = 0.5;
          mt.side = THREE.FrontSide;
          mt.needsUpdate = true;
        });
      } catch (e) {}
      model.userData.pid = i;
      charGroup.add(model);
      const label = makeLabel(c.name);
      label.position.set(outX, 2.02, outZ);
      label.userData.home = new THREE.Vector3(outX, 0, outZ);
      charGroup.add(label);
      const bb = new THREE.Box3().setFromObject(model);
      const footY = __real ? -info.bottom : 0.87;
      charObjs.push({ model, label, seat, pid: i, headY: __real ? bb.max.y : 1.9, footY, standY: footY, swapped: !!__real, chair: __chairRef,
        baseRot: model.rotation.y, basePos: new THREE.Vector3(outX, footY, outZ) });
    }
  });

  try { scheduleSwaps(); } catch (e) {}

  // chandelier
  if (chandelierObj) scene.remove(chandelierObj);
  chandelierObj = new THREE.Group();
  const ch = cloneModel('./assets/decor-glb/Chandelier_01.glb');
  if (ch) {
    fitHeight(ch, 1.05);
    const b = new THREE.Box3().setFromObject(ch);
    ch.position.y = -b.min.y;
    chandelierObj.add(ch);
  }
  const cord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 1.1, 6),
    new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.9 })
  );
  cord.position.y = 0.55; chandelierObj.add(cord);
  chandelierObj.position.set(0, ROOM.h - 1.55, 0);
  scene.add(chandelierObj);
  chandelierLight.position.set(0, ROOM.h - 1.9, 0);

  // rug
  const oldRug = scene.getObjectByName('rug');
  if (oldRug) scene.remove(oldRug);
  const rug = new THREE.Mesh(
    new THREE.CircleGeometry(R + 2.1, 64),
    new THREE.MeshStandardMaterial({
      map: tex('rug_Diffuse.jpg', 3), roughnessMap: texData('rug_Rough.jpg', 3),
      roughness: 0.95, color: 0x2a1418, side: THREE.DoubleSide,
    })
  );
  rug.name = 'rug';
  rug.rotation.x = -Math.PI / 2; rug.position.y = 0.012; rug.receiveShadow = true;
  scene.add(rug);

  // props on the table
  const bottles = cloneModel('./assets/decor-glb/wine_bottles_01.glb');
  if (bottles) {
    fitHeight(bottles, 0.34);
    const b = new THREE.Box3().setFromObject(bottles);
    bottles.position.set(len * 0.18, TABLE.h + 0.012 - b.min.y, 0.18);
    tableGroup.add(bottles);
  }
  const candles = cloneModel('./assets/decor-glb/brass_candleholders.glb');
  if (candles) {
    fitHeight(candles, 0.42);
    const b = new THREE.Box3().setFromObject(candles);
    candles.position.set(-len * 0.2, TABLE.h + 0.012 - b.min.y, -0.1);
    tableGroup.add(candles);
    const cLight = new THREE.PointLight(0xffa94d, 4.5, 5.5, 2.2);
    cLight.position.set(-len * 0.2, TABLE.h + 0.45, -0.1);
    tableGroup.add(cLight);
  }
}

function buildProps() {
  const place = (path, x, z, ry, h, ry2 = 0) => {
    const o = cloneModel(path);
    if (!o) return null;
    const info = fitHeight(o, h);
    o.position.set(x, -info.bottom, z);
    o.rotation.y = ry;
    room.add(o);
    return o;
  };
  place('./assets/decor-glb/wooden_bookshelf_worn.glb', -ROOM.w / 2 + 0.5, -2.4, Math.PI / 2, 2.3);
  place('./assets/decor-glb/vintage_cabinet_01.glb', ROOM.w / 2 - 0.55, -2.0, -Math.PI / 2, 1.35);
  place('./assets/decor-glb/vintage_grandfather_clock_01.glb', -ROOM.w / 2 + 0.45, 2.6, Math.PI / 2, 2.35);
  place('./assets/decor-glb/wine_barrel_01.glb', ROOM.w / 2 - 0.8, 2.9, -Math.PI / 2, 1.0);
  place('./assets/decor-glb/wooden_crate_01.glb', ROOM.w / 2 - 0.9, 4.2, -0.4, 0.8);
  // البراويز الفاضية اتشالت — كانت بتتقري كألواح رمادية عايمة على الحيطة

  // wall sconces
  [[-ROOM.w / 2 + 0.25, -0.6], [-ROOM.w / 2 + 0.25, 1.9]].forEach(([x, z]) => {
    const o = cloneModel('./assets/decor-glb/brass_candleholders.glb');
    if (!o) return;
    const info = fitHeight(o, 0.5);
    o.position.set(x, 1.9 - info.bottom, z);
    room.add(o);
    const l = new THREE.PointLight(0xffb060, 6, 7, 2.2);
    l.position.set(x + 0.3, 2.2, z);
    room.add(l);
  });
}

/* ============================== CAMERA CINEMATIC ============================== */
function cameraTo(pos, target, ms = 1200) {
  const p0 = camera.position.clone(), t0 = controls.target.clone();
  const p1 = new THREE.Vector3(...pos), t1 = new THREE.Vector3(...target);
  const start = performance.now();
  function step() {
    const k = Math.min(1, (performance.now() - start) / ms);
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    camera.position.lerpVectors(p0, p1, e);
    controls.target.lerpVectors(t0, t1, e);
    controls.update();
    if (k < 1) requestAnimationFrame(step);
  }
  step();
}

/* ============================== AUDIO ============================== */
const AUDIO = { muted: false, ctx: null };
function actx() {
  if (!AUDIO.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (C) AUDIO.ctx = new C(); }
  return AUDIO.ctx;
}
function thunder(dur = 2.4) {
  const ctx = actx(); if (!ctx || AUDIO.muted) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) { const t = i / len; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.2) * (1 + 0.4 * Math.sin(t * 40)); }
  const src = ctx.createBufferSource(); src.buffer = buf;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
  const g = ctx.createGain(); g.gain.value = 0.5;
  src.connect(lp); lp.connect(g); g.connect(ctx.destination); src.start();
}
function phaseBannerQueued(text, hold, opts) {
  bannerQueue(() => phaseBanner(text, hold), (hold || 1800) + 100, opts && opts.night ? 'night' : null);
}
function phaseBanner(text, hold = 1800) {
  let el = document.getElementById('trialBanner');
  if (!el) {
    el = document.createElement('div'); el.id = 'trialBanner';
    el.className = 'trial-banner';
    document.body.appendChild(el);
  }
  el.style.display = 'block';
  el.textContent = text;
  el.classList.add('on');
  judgeSpeak(text);            // «النهار — اليوم ٣» بتتقال بصوت الحكم كمان
  clearTimeout(el._t);
  el._t = setTimeout(() => {
    el.classList.remove('on');
    // بعد ما يختفي: يتشال من الشاشة ويتفضّى — عشان محدش يقراه كأنه معروض
    el.style.display = 'none';
    el.textContent = '';
  }, hold);
}
function trialBanner(hold = 2600) { phaseBannerQueued('بدأت المحاكمة', hold); }
/* ---------- كت سين «بدأت المحاكمة»: صوت مرعب (WebAudio) + كاميرا واسعة بتتحرك ---------- */
let trialSceneDone = false;
/* توحيد ارتفاع القعدة: أي موديل راسه أعلى من الباقي بيتصغّر عشان الكل يبان قاعد بنفس المستوى */
function normalizeSeatedHeights() {
  try {
    const target = 1.36;   // أقصى ارتفاع مسموح للراس وهو قاعد
    // تعديل الرجلين اتوقف: برم الفيرتكس كسّر الشبكة (شظايا سوده حوالين الكراسي) — رجعناه
    if (window.__SEATED_LEGS === true) charObjs.forEach(o => { try { bendLegsSeated(o && o.model); } catch (e) {} });
    charObjs.forEach(o => {
      if (!o || !o.model) return;
      const bb = new THREE.Box3().setFromObject(o.model);
      const top = bb.max.y, base = o.model.position.y;
      if (top - base > target - base + 0.04) {
        const k = Math.max(0.55, (target - base) / (top - base));
        o.model.scale.multiplyScalar(k);
      }
    });
  } catch (e) { try { console.error('normalizeSeated', e && e.message); } catch (_) {} }
}

function trialCutscene() {
  if (trialSceneDone) return;
  trialSceneDone = true;
  try { SFX.startHit(); } catch (e) {}
  try { SFX.scare(); } catch (e) {}
  try {
    if (!document.getElementById('cineFix')) {          // تنسيق الكت سين (طبقة الربط بس)
      const st = document.createElement('style'); st.id = 'cineFix';
      st.textContent = 'body.cine #log{display:none!important}' +
                       'body.cine .trial-banner{top:9%!important;left:50%!important;right:auto!important;' +
                       'transform:translateX(-50%)!important;width:86%!important;text-align:center!important;z-index:10060!important}';
      document.head.appendChild(st);
    }
    document.body.classList.add('cine');
    setTimeout(() => document.body.classList.remove('cine'), 5400);
  } catch (e) {}
  try { phaseBanner('بدأت المحاكمة', 3200); } catch (e) {}   // مباشرة مش من الطابور — عشان تظهر في لحظتها
  try { cameraTo([-2.4, 5.0, 8.2], [0, 0.9, 0], 2600); } catch (e) {}
  // حركة واحدة بس: تخلص قبل بداية الليل بفترة كافية عشان ما تتعاركش مع كاميرا اللعب
  setTimeout(() => { try { speakTrial(); } catch (e) {} }, 900);
}

/* مرحلة التقديم: كل لاعب يعرّف نفسه — ١٥ ثانية (دليل التشغيل) */
let introDone = false;
function introPhase() {
  if (introDone) return;
  introDone = true;
  const meP = me();
  try { judgeSay(jline('intro'), 2000); } catch (e) {}
  setActions([
    { label: 'خلّصت التقديم', cls: 'ghost', onClick: () => { setActions([]); turnClockEnd(); startNight(); } },
  ]);
  turnClock('عرّف نفسك' + (meP ? ' — ' + meP.name : ''), Math.max(2, pt('intro')) * 1000, () => {
    setActions([]); startNight();
  });
}

/* متدخلش الطاولة غير لما كل المجسمات الحقيقية تكون جاهزة */
/* نحمّل مجسمات الكاست في الخلفية أثناء السبلاش/الإعدادات — عشان البوابة تبقى قصيرة */
let preloadStarted = false;
function preloadRoster() {
  if (preloadStarted) return;
  preloadStarted = true;
  const slugs = (typeof ROSTER !== 'undefined' ? ROSTER : []).map(r => r.slug).filter(Boolean);
  let i = 0;
  const one = () => {
    if (i >= slugs.length) return;
    const path = './assets/chars-opt/' + slugs[i++] + '.glb';
    if (loaded[path] || charLoading.has(path)) { one(); return; }
    charLoading.add(path);
    loader.load(path, (g) => {
      loaded[path] = g.scene; charLoading.delete(path);
      try { swapSeatModel(path); } catch (e) {}
      setTimeout(one, 40);
    }, undefined, () => { charLoading.delete(path); setTimeout(one, 40); });
  };
  one(); one(); one();   // ٣ تحميلات بالتوازي
}
setTimeout(() => { try { preloadRoster(); } catch (e) {} }, 800);

function waitForCast(done) {
  const t0 = performance.now();
  let box = document.getElementById('castWait');
  if (!box) {
    box = document.createElement('div');
    box.id = 'castWait';
    box.style.cssText = 'position:fixed;inset:0;z-index:10070;display:flex;align-items:center;justify-content:center;' +
      'background:rgba(8,7,6,.95);color:#f2e7cf;font-family:Cairo,sans-serif;font-size:16px;flex-direction:column;gap:12px';
    box.innerHTML = '<div>بيتجهّز المجلس…</div>' +
      '<div style="width:190px;height:4px;background:rgba(200,162,74,.25);border-radius:99px;overflow:hidden">' +
      '<i id="castWaitFill" style="display:block;height:100%;width:0%;background:linear-gradient(90deg,#c9a24a,#f0d79a)"></i></div>';
    document.body.appendChild(box);
  }
  const tick = () => {
    const total = charObjs.length || 1;
    const ready = charObjs.filter(o => o && o.swapped).length;
    const fill = document.getElementById('castWaitFill');
    if (fill) fill.style.width = Math.round((ready / total) * 100) + '%';
    if (ready >= total || performance.now() - t0 > 45000) { try { box.remove(); } catch (e) {} done(); return; }
    setTimeout(tick, 200);
  };
  tick();
}

function speakTrial() {
  let spoken = false;
  try {
    const synth = window.speechSynthesis;
    if (synth && !AUDIO.muted) {
      const voices = synth.getVoices() || [];
      const ar = voices.find(v => /^ar/i.test(v.lang)) || voices.find(v => /arab/i.test(v.name));
      if (ar) {
        const u = new SpeechSynthesisUtterance('بدأت المحاكمة');
        const isMale = /male|majed|naayf|hamza|mohamed|ahmed/i.test(ar.name || '');
        u.voice = ar; u.lang = ar.lang; u.rate = 0.52; u.pitch = 0.05; u.volume = 1;
        if (!isMale) u.pitch = 0.02;   // مفيش صوت رجالي عربي → نوطّيه أكتر
        setTimeout(() => { if (!AUDIO.muted) synth.speak(u); }, 650);   // وقفة قبل الجملة
        const w = new SpeechSynthesisUtterance('بدأت المحاكمة');
        w.voice = ar; w.lang = ar.lang; w.rate = 0.5; w.pitch = 1.7; w.volume = 0.32;
        setTimeout(() => { if (!AUDIO.muted) synth.speak(w); }, 900);
        spoken = true;
      }
    }
  } catch (e) { spoken = false; }
  thunder();
  try { SFX.cardShuffle(); } catch (e) {}
  try { judgeDealCards(8); } catch (e) {}      // الحكم بيوزّع الكروت
  setTimeout(() => { try { SFX.cardFlip(); } catch (e) {} }, 900);
  if (!trialSceneDone) trialBanner(spoken ? 2200 : 3200);   // الكت سين بيعرضها بنفسه
  return spoken;
}

/* ============================== UI HELPERS ============================== */
const $ = (id) => document.getElementById(id);
const logEl = $('log');
/* هيدر السجل: عنوان واضح + زرار طي — البانل مايغطّيش الترابيزة */
let logHeadEl = null;
function logHead() {
  if (logHeadEl) return logHeadEl;
  logHeadEl = document.createElement('div');
  logHeadEl.id = 'logHead';
  logHeadEl.className = 'log-head';
  logHeadEl.innerHTML = '<span class="t">سجل الحكم</span><button class="tg" type="button">طي</button>';
  logHeadEl.querySelector('.tg').onclick = () => logToggle();
  document.body.appendChild(logHeadEl);
  return logHeadEl;
}
function logToggle(force) {
  const el = $('log');
  const open = force === undefined ? !el.classList.contains('on') : !!force;
  el.classList.toggle('on', open);
  logHead();
  logHeadEl.classList.toggle('open', open);
  logHeadEl.querySelector('.tg').textContent = open ? 'طي' : 'فتح';
  layoutLog();
}
function layoutLogHead() {
  logHead();
  try {
    const tb = document.querySelector('.topbar');
    const top = tb ? Math.round(tb.getBoundingClientRect().bottom + 6) : 62;
    logHeadEl.style.top = top + 'px';
    logEl.style.top = (top + 34) + 'px';
  } catch (e) {}
}
function log(html, kind = '') {
  html = AR(html);                                  // أرقام عربية في السجل دايمًا
  const plain = String(html).replace(/<[^>]+>/g, '');
  const kids = logEl.children;
  const last = kids && kids.length ? kids[kids.length - 1] : null;
  // نفس الرسالة ورا بعض؟ عدّاد بدل تكرار
  if (last && last._plain === plain && last._kind === kind) {
    last._n = (last._n || 1) + 1;
    last.innerHTML = (kind ? `<span class="k">${kind}</span> ` : '') + html +
      ` <span class="rep">×${last._n}</span>`;
    logEl.scrollTop = logEl.scrollHeight;
    return;
  }
  const d = document.createElement('div');
  d._plain = plain; d._kind = kind; d._n = 1;
  d.innerHTML = kind ? `<span class="k">${kind}</span> ${html}` : html;
  logEl.appendChild(d);
  let guard = 0;
  while (logEl.children.length > 40 && guard++ < 200) logEl.removeChild(logEl.children[0]);   // آخر ٤٠ سطر بس
  logEl.scrollTop = logEl.scrollHeight;
}
function toast(t) {
  const el = $('toast');
  el.textContent = t;
  el.classList.add('on');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('on'), 2200);
}
function setActions(btns) {
  const a = $('actions');
  a.innerHTML = '';
  btns.forEach(b => {
    const el = document.createElement('button');
    el.textContent = b.label;
    el.className = b.cls || '';
    if (b.disabled) el.disabled = true;
    el.onclick = b.onClick;
    a.appendChild(el);
  });
}
function hint(t) { $('hint').textContent = t; }
function showScreen(id, on = true) {
  const el = $(id);
  if (!el) return;
  el.classList.toggle('on', on);
  if (id === 'modal') {
    if (!on) window.__keepTurnClock = false;
    // أي مودال مفتوح يقفل اللي وراه: بنشيل أزرار الشاشة كلها + بنمنع اللمس على الخلفية
    try { document.body.classList.toggle('modal-open', on); } catch (e) {}
    if (on && !window.__keepTurnClock) { setActions([]); try { turnClockEnd(); } catch (e) {} }   // مؤقت الدور مايفضلش شغال تحت المودال
  }
}
// اللوج لازم يتحرك تحت الشيبس — الشيبس بتلتف على الموبايل فطولها بيتغير
function layoutLog() {
  try { layoutLogHead(); } catch (e) {}
}
function phaseChip() {
  const el = $('phaseChip');
  const night = S.phase === 'night';
  // أرضية صلبة: الليلة واليوم مابيبدأوش من صفر أبدًا مهما حصل
  const nightNo = Math.max(1, Math.round(S.night || 1));
  const dayNo = Math.max(1, Math.round(S.day || 1));
  S.night = nightNo; S.day = dayNo;
  el.innerHTML = night ? `${ic('moon')} <b>الليل</b> — الليلة ${AR(nightNo)}` : `${ic('sun')} <b>النهار</b> — اليوم ${AR(dayNo)}`;
  el.className = 'chip ' + (night ? 'phase-night' : 'phase-day');
}
function aliveChip() {
  setTimeout(layoutLog, 0);
  const alive = S.players.filter(p => p.alive).length;
  $('aliveChip').innerHTML = `${ic('people')} <b>${AR(alive)}</b> حي`;
}

/* ============================== GAME SETUP ============================== */
// ورقة الاتفاق — القيم الافتراضية زي دليل القوانين
const AGREEMENT_DEFAULTS = {
  revealOnExit: true,        // الحكم بيعلن دور اللي خرج
  silencerBlocksVote: false, // المسكّت يمنع الكلام بس (مش التصويت)
  doctorSelf: true,          // الطبيب يقدر يحمي نفسه (مش ليلتين ورا بعض)
  mayorTiebreak: true,       // العمدة يكسر التعادل
};
const SETTINGS = { n: 16, mafia: 3, mafiaPick: 3, ai: 'medium', ...AGREEMENT_DEFAULTS };
try { const __ai = localStorage.getItem('el6_ai'); if (__ai && ['easy','medium','hard'].includes(__ai)) SETTINGS.ai = __ai; } catch (e) {}
try {
  const saved = JSON.parse(localStorage.getItem('el6mafia.agreement') || '{}');
  Object.keys(AGREEMENT_DEFAULTS).forEach(k => { if (typeof saved[k] === 'boolean') SETTINGS[k] = saved[k]; });
} catch (e) {}
function saveAgreement() {
  try {
    const o = {}; Object.keys(AGREEMENT_DEFAULTS).forEach(k => { o[k] = !!SETTINGS[k]; });
    localStorage.setItem('el6mafia.agreement', JSON.stringify(o));
  } catch (e) {}
}
function maxMafia(n) { return Math.max(2, Math.floor(n * 0.25)); }   // ٢٥٪ بالكتير
function rolePlan(n, mafiaWant) {
  const forcedN = (typeof window !== 'undefined' && window.__mafiaN) ? window.__mafiaN : 0;
  // الفرق بين المستويات = عدد المافيا بس (سلوك البوتات واحد)
  const lvl = (typeof SETTINGS !== 'undefined' && SETTINGS.ai) || 'medium';
  let baseN = Math.round(n * 0.19);
  if (lvl === 'easy') baseN = (n >= 10) ? 2 : 1;
  const mafiaCount = Math.max(1, Math.min(maxMafia(n), forcedN || mafiaWant || baseN));
  const roles = [];
  roles.push('leader');
  if (mafiaCount >= 3) roles.push('silencer');
  for (let i = roles.length; i < mafiaCount; i++) roles.push('mafia');
  roles.push('doctor', 'detective');
  if (n >= 9) roles.push('sniper');
  if (n >= 10) roles.push('mayor');
  if (n >= 12) roles.push('avenger');
  while (roles.length < n) roles.push('citizen');
  return roles.slice(0, n);
}

function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }


/* ============================ الحفظ والاستكمال ============================ */
// الجولة بتتحفظ في localStorage: اللاعبين وأدوارهم، اليوم، مين حي ومين ميت، وسجل الحكم
const SAVE_KEY = 'el6.mafia.save.v1';
function saveGame() {
  try {
    if (!S || !S.players || !S.players.length || !(S.cast && S.cast.length)) return;
    if (S.over) { clearSave(); return; }
    const data = {
      v: 1, ts: Date.now(), N: S.N, myId: S.myId, day: S.day, night: S.night,
      phase: S.phase === 'day' ? 'day' : 'night',
      kill: S.kill, protect: S.protect, protectPrev: S.protectPrev, mute: S.mute, shot: S.shot,
      mutedToday: S.mutedToday, sniperUsed: !!S.sniperUsed,
      cast: (S.cast || []).map(c => ({ name: c.name, slug: c.slug })),
      players: S.players.map(p => ({ name: p.name, role: p.role, alive: !!p.alive, isHuman: !!p.isHuman,
        said: p.said || 0, revealed: !!p.revealed, checks: p.checks || null })),
      log: (typeof logEl !== 'undefined' && logEl) ? logEl.innerHTML : '',
      camFrame: (function () {
        try {
          const c = camera.position.toArray().map(n => +n.toFixed(4));
          const t = (controls.target || new THREE.Vector3(0, 1.1, 0)).toArray().map(n => +n.toFixed(4));
          const f = { cam: c, tgt: t };
          return camFrameOk(f) ? f : null;      // بنحفظ بس كاميرا مقعد صالحة — مش كاميرا سينمائية عابرة
        } catch (e) { return null; }
      })(),
      cam: (function () { try { return camera.position.toArray().map(n => +n.toFixed(4)); } catch (e) { return null; } })(),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch (e) { try { console.warn('save', e && e.message); } catch (_) {} }
}
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }
function readSave() {
  try { const r = localStorage.getItem(SAVE_KEY); return r ? JSON.parse(r) : null; } catch (e) { return null; }
}
function syncResumeBtn() {
  try {
    const b = $('btnResume'); if (!b) return;
    const sv = readSave();
    const has = !!(sv && sv.players && sv.players.length && !sv.over);
    b.style.display = has ? '' : 'none';
    b.onclick = has ? () => { try { $('startScreen').classList.remove('on'); showResumePrompt(sv); } catch (e) {} } : null;
  } catch (e) {}
}
function showResumePrompt(sv) {
  try {
    if (sv.over) { clearSave(); return false; }
    if (sv.camFrame && !camFrameOk(sv.camFrame)) {   // حفظ من نسخة قديمة بكاميرا بايظة
      try { console.log('[cam] rejected-saved (out of range) on load — clearing save'); } catch (e) {}
      clearSave();
      sv.camFrame = null;
    }
    const card = $('modalCard');
    card.classList.add('compact');
    const meP = (sv.players || []).find(p => p.isHuman);
    const aliveN = (sv.players || []).filter(p => p.alive).length;
    card.innerHTML = `<h2>فيه جولة مكملة</h2>
      <p class="muted">${meP ? meP.name : ''} — اليوم ${AR(sv.day || 1)}، ${AR(aliveN)} لاعب لسه حي.</p>
      <div class="row" style="justify-content:flex-end">
        <button class="primary" id="rsGo">كمّل الجولة</button>
        <button class="ghost" id="rsNew">جولة جديدة</button>
      </div>`;
    showScreen('modal');
    card.querySelector('#rsGo').onclick = () => { showScreen('modal', false); resumeGame(sv); };
    card.querySelector('#rsNew').onclick = () => { clearSave(); showScreen('modal', false); $('startScreen').classList.add('on'); };
    return true;
  } catch (e) { try { console.warn('resumePrompt', e && e.message); } catch (_) {} return false; }
}
function resumeGame(sv) {
  try {
    const mine = (sv.cast && sv.cast[sv.myId]) || null;
    const slug = (mine && mine.slug) || ROSTER[0].slug;
    let idx = ROSTER.findIndex(r => r.slug === slug); if (idx < 0) idx = 0;
    TAKEN.push(slug);
    buildCast(idx);
    newGame(sv.myId || 0);
    S.day = Math.max(1, sv.day || 1); S.night = Math.max(1, sv.night || 1);
    S.kill = sv.kill == null ? null : sv.kill;
    S.protect = sv.protect == null ? null : sv.protect;
    S.protectPrev = sv.protectPrev == null ? null : sv.protectPrev;
    S.mute = sv.mute == null ? null : sv.mute;
    S.mutedToday = sv.mutedToday == null ? null : sv.mutedToday;
    S.shot = sv.shot == null ? null : sv.shot;
    S.sniperUsed = !!sv.sniperUsed;
    (sv.players || []).forEach((sp, i) => {
      const p = S.players[i]; if (!p) return;
      p.name = sp.name || p.name; p.role = (sp.role && ROLES[sp.role]) ? sp.role : p.role;
      p.alive = !!sp.alive; p.said = sp.said || 0; p.revealed = !!sp.revealed; p.checks = sp.checks || null;
    });
    S.phase = sv.phase === 'day' ? 'day' : 'night';
    S.started = true;
    try { applyRoleFlag(); } catch (e) {}
    try { refreshVisuals(); aliveChip(); phaseChip(); } catch (e) {}
    try { if (sv.log) logEl.innerHTML = sv.log; } catch (e) {}
    try { $('myChip').style.display = 'flex'; $('myChip').innerHTML = `${ic('mask')} <b>${me().name}</b>`; } catch (e) {}
    try { logEl.classList.add('on'); } catch (e) {}
    showScreen('roleScreen', false);
    waitForCast(() => {
      sitAll(() => {
        try { normalizeSeatedHeights(); } catch (e) {}
        try { frameRoundCamera(); } catch (e) {}          // نفس مسار الجولة الجديدة بالظبط
        // أي شخصية أقرب من ٢م من الكاميرا متترسمش (بتمتشّرح وتتقص) — واللاعب المحلي كمان في المنظور الأول
    try {
      charObjs.forEach(o => {
        if (!o || !o.model) return;
        const isMe = !!(S.players[o.pid] && S.players[o.pid].isHuman);
        const d = o.model.position.distanceTo(camera.position);
        o.model.visible = d > 2.0 && !(isMe && (FP.active || EYE.on));
      });
    } catch (e) {}
        // بنرجع لبداية المرحلة الحالية (مش في نصها) — أضمن حاجة ومفيش مؤقتات معلّقة
        if (S.phase === 'day') startDay(); else startNight();
        applySavedCam(sv);
        setTimeout(() => { try { normalizeSeatedHeights(); } catch (e) {} try { applySavedCam(sv); } catch (e) {} }, 1400);
        saveGame();
      });
    });
    log('الحكم: كمّلنا الجولة من اليوم ' + AR(S.day) + '.', 'الحكم:');
  } catch (e) { try { console.error('resumeGame', e && e.message); } catch (_) {} }
}

function newGame(myId) {
  S.N = S.cast.length;
  S.myId = myId;
  S.day = 1; S.night = 1; S.phase = 'night';
  S.kill = null; S.protect = null; S.protectPrev = null; S.mute = null; S.check = null; S.shot = null;
  S.votes = {}; S.over = false; S.mutedToday = null; S.repliedToday = false; S.checkLog = []; S.usedLines = new Set(); S.lastSpeaker = null; S.lastAccusedName = null;
  // غرفة أونلاين: الأدوار جاية من الغرفة نفسها (مش من rolePlan المحلي)
  const roles = (NET_SEATS && NET_SEATS.length === S.N)
    ? NET_SEATS.map(s => (s.role && ROLES[s.role]) ? s.role : 'citizen')
    : shuffle(rolePlan(S.N, SETTINGS.mafia));
  // أمان: لو أدوار الغرفة جت من غير ولا مافيا (غرفة ناقصة/رسالة ضايعة) اللعبة كانت بتخلص في ثانية
  if (NET_SEATS && !roles.some(r => ROLES[r] && ROLES[r].team === 'mafia')) {
    const fix = shuffle(rolePlan(S.N, SETTINGS.mafia));
    for (let i = 0; i < roles.length; i++) if (!roles[i] || !ROLES[roles[i]] || roles[i] === 'citizen') roles[i] = fix[i];
    if (!roles.some(r => ROLES[r] && ROLES[r].team === 'mafia')) roles[0] = 'leader';
    try { console.warn('room roles had no mafia — fixed locally'); } catch (e) {}
  }
  if (JUDGE.on && !NET_SEATS) {
    // الحكم بياخد كرسي اللاعب البشري، وماينقصش عدد المافيا (كان بياكل دور مافيا ويسيبها ١)
    const wantMafia = roles.filter(r => ROLES[r].team === 'mafia').length;
    roles[myId] = 'judge';
    let have = roles.filter(r => ROLES[r].team === 'mafia').length;
    for (let i = 0; i < roles.length && have < wantMafia; i++) {
      if (i !== myId && ROLES[roles[i]].team === 'good' && !['doctor', 'detective', 'mayor'].includes(roles[i])) { roles[i] = 'mafia'; have++; }
    }
  }
  S.players = S.cast.map((c, i) => ({
    id: i, name: c.name, slug: c.slug, role: roles[i], alive: true, isHuman: i === myId,
    said: 0, suspicion: {},
  }));
  S.players.forEach(p => S.players.forEach(q => { if (p.id !== q.id) p.suspicion[q.id] = 0.2 + Math.random() * 0.35; }));
  applyRoleFlag();
  // mafia know each other
  const mafia = S.players.filter(p => ROLES[p.role].team === 'mafia');
  mafia.forEach(m => mafia.forEach(o => { if (m.id !== o.id) m.suspicion[o.id] = 0; }));
  // build scene
  buildTableAndSeats();
  refreshVisuals();
  aliveChip(); phaseChip();
  $('myChip').style.display = 'flex';
  const me = S.players[myId];
  $('myChip').innerHTML = `${ic('mask')} <b>${me.name}</b>`;
  logEl.innerHTML = '';
  try {
    const tb = document.querySelector('.topbar');
    if (tb) logEl.style.top = Math.round(tb.getBoundingClientRect().bottom + 4) + 'px';
  } catch (e) {}
  logEl.classList.add('on');
  try { layoutLogHead(); logToggle(true); } catch (e) {}
  log(`الحكم: المجلس اتقفل. ${AR(S.N)} كرسي، ${AR(S.N)} دور، ومحدش عارف مين مين.`, 'الحكم:');
}

function applyRoleFlag() {
  // ?role=mafia للتست: يديك قيادة المافيا، وبياخد الدور من صاحبه عشان مايبقاش فيه زعيمين
  let forced = new URLSearchParams(location.search).get('role');
  if (!forced) return;
  if (forced === 'mafia') forced = 'leader';
  const mine = S.players[S.myId];
  if (!ROLES[forced] || !mine || mine.role === forced) return;
  const holder = S.players.find(q => q !== mine && q.role === forced);
  const old = mine.role;
  if (holder) holder.role = old;
  mine.role = forced;
}

function me() { return S.players[S.myId]; }
function alivePlayers() { return S.players.filter(p => p.alive && ROLES[p.role] && ROLES[p.role].team !== 'judge'); }
function byId(id) { return S.players[id]; }
function mafiaAlive() { return alivePlayers().filter(p => ROLES[p.role].team === 'mafia'); }
function goodAlive() { return alivePlayers().filter(p => ROLES[p.role].team === 'good'); }

/* ---------- everyone takes their chair when the session starts ---------- */
let seated = false;
const SIT_DROP = 0.45;      // نزول الجسم لمستوى القعدة الحقيقي: الكتف والراس على ارتفاع القاعد
function sitAll(done) {
  if (seated) return done && done();
  seated = true;
  const DUR = 1700, t0 = performance.now();
  charObjs.forEach((o, i) => { o.sitStart = t0 + i * 55; });
  const from = charObjs.map(o => o.model.position.clone());
  const to = charObjs.map(o => {
    const dx = o.seat.x, dz = o.seat.z, L = Math.hypot(dx, dz) || 1;
    const sy = (o.standY != null ? o.standY : o.model.position.y);
    // قاعد: متقدّم شوية ناحية الطاولة (ضهره على الضهر) ونازل لمستوى القعدة
    return new THREE.Vector3(dx - (dx / L) * 0.10, sy - SIT_DROP, dz - (dz / L) * 0.10);
  });
  function step() {
    const now = performance.now();
    let finished = true;
    charObjs.forEach((o, i) => {
      if (!o || !o.model) return;
      const k = Math.max(0, Math.min(1, (now - o.sitStart) / DUR));
      if (k < 1) finished = false;
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      o.model.position.lerpVectors(from[i], to[i], e);
      o.baseY = o.model.position.y;
      o.label.position.set(o.model.position.x, 2.2 - 0.49 * e, o.model.position.z);   // تنزل مع القعدة لحد ١.٧١
      if (o.label.userData.home) o.label.userData.home.set(o.model.position.x, 0, o.model.position.z);
    });
    if (!finished) requestAnimationFrame(step);
    else if (done) done();
  }
  step();
}

// الرمادي بيترسم على نفس مادة الميش اللي في المشهد — ومش بنعتمد على o.model لوحده
// نسخة رمادية من تكستشر الميت (desaturate حقيقي، مش مجرد تعتيم)
function greyTexture(tex) {
  try {
    if (!tex || !tex.image || !tex.image.width) return null;
    if (tex.userData && tex.userData._grey) return tex.userData._grey;
    const img = tex.image;
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height);
    const p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      const v = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
      p[i] = p[i + 1] = p[i + 2] = v;
    }
    g.putImageData(d, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.flipY = tex.flipY; t.wrapS = tex.wrapS; t.wrapT = tex.wrapT;
    t.colorSpace = tex.colorSpace;
    if (!tex.userData) tex.userData = {};
    tex.userData._grey = t;
    return t;
  } catch (e) { return null; }
}
function paintDead(mt, alive) {
  try {
    if (!mt || !mt.color) return;
    if (!mt.userData._c0) mt.userData._c0 = mt.color.clone();
    if (mt.userData._m0 === undefined) mt.userData._m0 = mt.map || null;
    if (alive) {
      if (!mt.color.equals(mt.userData._c0)) mt.color.copy(mt.userData._c0);
      if (mt.map !== mt.userData._m0) { mt.map = mt.userData._m0; mt.needsUpdate = true; }
    } else {
      mt.color.copy(mt.userData._c0).multiplyScalar(0.55);
      const g = mt.userData._m0 ? greyTexture(mt.userData._m0) : null;
      if (g && mt.map !== g) { mt.map = g; mt.needsUpdate = true; }
    }
  } catch (e) {}
}
function refreshVisuals() {
  charObjs.forEach((o, i) => {
    try {
      const p = (o && o.pid != null) ? S.players.find(q => q && q.id === o.pid) : null || S.players[i];
      if (!p || !o.model) return;
      const alive = p.alive;
      o.model.traverse(m => {
        if (m.isMesh && m.material) {
          const mt = m.material;
          // ممنوع أي شفافية: الجسم معتم ١٠٠٪ — الشعر/الشنب بيتقصّوا بـalphaTest
          if (mt.transparent !== false) mt.transparent = false;
          if (mt.opacity !== 1) mt.opacity = 1;
          if (mt.depthWrite !== true) mt.depthWrite = true;
          if (!(mt.alphaTest > 0)) mt.alphaTest = 0.5;
          if (mt.side !== THREE.FrontSide) mt.side = THREE.FrontSide;
          paintDead(mt, alive);
          if (mt.clippingPlanes !== SEAT_CLIP) { mt.clippingPlanes = SEAT_CLIP; mt.needsUpdate = true; }
        }
      });
      o.model.rotation.z = 0;   // الميت مايتحركش هندسيًا خالص — حالته بتتغير بلونه ولافتته بس
      if (o.label) { o.label.visible = (S.phase === 'day'); if (o.label.material) o.label.material.opacity = alive ? 1 : 0.4; }
    } catch (e) {
      // ما نبلعش الخطأ في صمت: نسجّله ونكمّل باقي اللاعبين
      try { console.error('refreshVisuals[' + i + ']', e && e.message); } catch (_) {}
    }
  });
}

/* ============================== NIGHT ============================== */
// --- مشهد غمض/فتح العيون (حزمة Muse، مستخدمة زي ما هي) ---
let EYES = null;
function eyes() {
  if (!EYES) {
    EYES = createEyesScene();
    // إصلاحات في طبقة الربط بس (ملفات Muse متلمستش):
    // 1) الكارت ياخد عرض الشاشة كامل — قاعدة .card العامة في index.html كانت بتحشره في حرف.
    // 2) خلفية سودة كاملة وقت الغمض/الصحيان عشان مفيش شريط من الغرفة يبان على الأطراف.
    if (!document.getElementById('eyes-fix')) {
      const st = document.createElement('style');
      st.id = 'eyes-fix';
      st.textContent =
        '.eyes-scene .card{width:100%;left:0;right:0;margin:0 auto;inset:0}' +
        '.eyes-scene.closed,.eyes-scene.waking{background:#05050a}' +
        '.eyes-scene .veil{background-image:radial-gradient(ellipse at 50% 45%,rgba(6,6,12,.35),rgba(2,2,6,.9) 78%)}';
      document.head.appendChild(st);
    }
  }
  return EYES;
}
function eyesClose() {
  if (NOEYES) return;
  try { eyes().close({ mode: 'other', night: S.night || 1, holdMs: 0 }); }
  catch (e) { console.warn('eyes close:', e.message); }
}
// بيتنادى بس لما الدور اللي بيصحى فيه اللاعب البشري نفسه
function eyesWakeFor(human) {
  if (NOEYES) return Promise.resolve();
  try {
    const h = S.players[S.myId];
    if (!h || !h.alive || !human || !human.isHuman) return Promise.resolve();
    const p = eyes().wake({ role: h.role, mode: 'self', playerName: h.name, night: S.night || 1 })
      .then(() => eyes().release())
      .catch(() => {});
    // مشهد العيون لو ما ردّش، الليل مايقفش عليه: سقف ٧ ثواني وبعدها نكمّل
    return Promise.race([p, new Promise(r => setTimeout(r, 7000))]);
  } catch (e) { console.warn('eyes wake:', e.message); return Promise.resolve(); }
}
function eyesDay() {
  if (JUDGE.on || NOEYES) return;                      // الحكم بيدير الليل والنهار ومش بيغمض عينه
  try { eyes().openDay(); } catch (e) { console.warn('eyes day:', e.message); }
}

function startNight() {
  try { judgeHud(); } catch (e) {}
  try { saveGame(); } catch (e) {}
  S.started = true;   // الجولة بدأت: نحمّل كل موديلات الكراسي
  try { S.cast.forEach((c, i) => ensureCharLoaded(c.slug, i)); } catch (e) {}
  try { scheduleSwaps(); } catch (e) {}
  try { applyRoleFlag(); } catch (e) { try { console.error('applyRoleFlag', e && e.message); } catch (_) {} }
  try { SFX.startNight(); } catch (e) {}
  S.phase = 'night';
  phaseChip();
  if (!JUDGE.on) phaseBannerQueued('الليل بدأ — الليلة ' + (S.night || 1), 1800, { night: true });   // تأكيد بصري مع صوت الحكم
  try { logToggle(true); } catch (e) {}
  S.kill = null; S.protect = null; S.mute = null; S.check = null; S.shot = null;
  S.mutedToday = null;
  // كل خطوة معزولة: أي رمي هنا كان بيسيب الليل واقف من غير أي خطوة تشتغل
  try { setNightMood(true); } catch (e) { try { console.error('setNightMood', e && e.message); } catch (_) {} }
  try { setLabelsVisible(false); } catch (e) {}
  try { log('الحكم: الليل بدأ. كل واحد يغمض عينه، والمافيا تصحى.', 'ليل'); } catch (e) {}
  try { judgeSay(jline('nightStart'), 2600); } catch (e) {}
  try { if (!JUDGE.on) eyesClose(); } catch (e) { try { console.error('eyesClose', e && e.message); } catch (_) {} }
  const steps = [];
  try {
    if (mafiaAlive().length) steps.push(mafiaStep);
    if (alivePlayers().some(p => p.role === 'doctor')) steps.push(doctorStep);
    if (alivePlayers().some(p => p.role === 'silencer')) steps.push(silencerStep);
    if (alivePlayers().some(p => p.role === 'detective')) steps.push(detectiveStep);
    if (alivePlayers().some(p => p.role === 'sniper' && !S.sniperUsed)) steps.push(sniperStep);
  } catch (e) { try { console.error('night steps', e && e.message); } catch (_) {} }
  try { runSteps(steps, () => resolveNight()); }
  catch (e) {
    try { console.error('runSteps', e && e.message); } catch (_) {}
    setTimeout(() => { try { resolveNight(); } catch (e2) {} }, 400);
  }
}

function runSteps(steps, done) {
  if (!steps.length) return done();
  const step = steps.shift();
  const nm = step.name || '';
  try { (window.__steps = window.__steps || []).push('>' + nm + '@d' + S.day + S.phase); if (window.__steps.length > 80) window.__steps.shift(); } catch (e) {}
  let moved = false;
  const next = () => {
    if (moved) return; moved = true;
    try { (window.__steps = window.__steps || []).push('<' + nm); } catch (e) {}
    clearTimeout(hardT);
    try { turnClockEnd(); } catch (e) {}
    const gap = Math.max(1, pt('nightGap')) * 1000;
    try { judgeSay(jline('thanks'), Math.min(1800, gap)); } catch (e) {}
    setTimeout(() => runSteps(steps, done), gap + 250);
  };
  // لو اللاعب ما اختارش قبل الوقت: تخطي (مش اختيار عشوائي)
  const dur = Math.max(2, pt(STEP_TIME[nm] || 'mafia')) * 1000;
  const hardT = setTimeout(() => {
    try { log('الحكم: انتهى الوقت — تخطي الاختيار.', 'تنبيه'); } catch (e) {}
    try { fpClearHitBoxes(); } catch (e) {}
    next();
  }, dur);
  try {
    step(next);
  } catch (e) {
    try { window.__stepErr = (nm || '?') + ': ' + (e && e.message); } catch (_) {}
    next();
  }
}

// حرس الجولة: لو مفيش أي تقدّم (مفيش مودال، مفيش مؤقت، مش في وضع التصويب) نكمل المسار
const STALL = { n: 0 };
function flowWatchdog() {
  try {
    if (!S.started || S.over) { STALL.n = 0; return; }
    const modal = document.getElementById('modal');
    const modalOpen = !!(modal && getComputedStyle(modal).display !== 'none' && modal.getBoundingClientRect().height > 4);
    const turnEl = document.getElementById('turn');
    const turnOn = !!(turnEl && turnEl.classList.contains('on'));
    // مؤقت الدور ممكن يفضل متوقف للأبد: الصفحة بتاخد blur (كيبورد/إعلان/تبديل تطبيق) من غير focus
    // وبعدها الجولة كلها تقف. بنرجّعه أول ما الصفحة تبان، أو بعد دقيقتين لو لسه مش باين.
    if (turnOn && TURN.paused && window.__autoPaused) {
      const pms = Date.now() - (TURN.pausedAt || 0);
      if (!document.hidden && (document.hasFocus() || pms > 20000)) {
        window.__autoPaused = false;
        try { turnResume(); } catch (e) {}
      }
    }
    // مؤقت واقف مش بيتحرك ومفيش مودال مفتوح = عطل، مش انتظار (مش بنستنى المستخدم يقرا قوانين)
    const frozen = turnOn && !modalOpen && !document.hidden && TURN.lastPaint && (Date.now() - TURN.lastPaint > 45000);
    // «منظور العين» مفتوح ومحدش لمسه ٢٠ ثانية ومفيش مؤقت ولا مودال = عالق، نقفله ونكمّل
    if (EYE.on && !modalOpen && !turnOn && (Date.now() - (EYE.lastMove || EYE.enteredAt || 0) > 20000)) {
      try { log('الحكم: وضع النظر اتعلّق — رجعنا للمشهد.', 'تنبيه'); } catch (e) {}
      try { eyeExit(); } catch (e) {}
      STALL.n = 0; return;
    }
    // موديل اللاعب المحلي مخفي دايمًا (مش بس في المنظور الأول) — عشان مفيش جسم/دراع يبان في الكادر
    try { charObjs.forEach(o => { if (o && o.model && S.players[o.pid] && S.players[o.pid].isHuman) o.model.visible = false; }); } catch (e) {}
    if ((modalOpen || turnOn || FP.active || FP.show || EYE.on || JUDGE.on) && !frozen) { STALL.n = 0; return; }
    STALL.n++;
    if (STALL.n < (S.phase === 'night' ? 8 : 14)) return;   // الليل أسرع: ٨ ثواني سكون = عالق
    STALL.n = 0;
    if (S.phase === 'night') {
      log('الحكم: خطوة الليل اتعلّقت — بنكمل.', 'تنبيه');
      resolveNight();
    } else if (S.phase === 'day') {
      log('الحكم: النهار اتعلّق — بنروح للتصويت.', 'تنبيه');
      S.discussing = false;
      S.votingNow = false;
      voting();
    }
  } catch (e) {
    try { window.__wdErr = e && e.message; } catch (_) {}
  }
}
setInterval(flowWatchdog, 1000);
setInterval(() => { try { saveGame(); } catch (e) {} }, 5000);

function askTarget(title, desc, filter, onPick, opts = {}) {
  const list = alivePlayers().filter(filter);
  if (!list.length) return onPick(null);
  const card = $('modalCard');
  card.classList.add('compact');
  card.innerHTML = `<h2>${title}</h2><p class="muted">${desc}</p>
    <div class="grid" id="tgtGrid"></div>
    <div class="row" style="justify-content:flex-end"><button class="ghost" id="tgtSkip">${opts.skipLabel || 'من غير اختيار'}</button></div>`;
  const grid = card.querySelector('#tgtGrid');
  // قفل بعد أول اختيار: دوسة مزدوجة سريعة ماتنفّذش الاختيار مرتين
  let decided = false;
  const decide = (v) => {
    if (decided) return;
    decided = true;
    try { grid.style.pointerEvents = 'none'; } catch (e) {}
    showScreen('modal', false);
    onPick(v);
  };
  list.forEach(p => {
    const d = document.createElement('div');
    d.className = 'pick';
    d.setAttribute('role', 'button');
    d.setAttribute('tabindex', '0');
    d.innerHTML = `<span class="n">${AR(p.id + 1)}</span><span class="nm">${p.name}</span>`;
    d.onclick = () => decide(p);
    d.onkeydown = (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); decide(p); } };
    grid.appendChild(d);
  });
  card.querySelector('#tgtSkip').onclick = () => decide(null);
  showScreen('modal');
}

function mafiaStep(next) {
  const mafia = mafiaAlive();
  const human = mafia.find(p => p.isHuman);
  const remoteLeader = mafia.find(p => p.role === 'leader' && isRemoteSeat(p));
  if (remoteLeader) {
    const good = goodAlive();
    askRemoteSeat(remoteLeader, 'kill', 'المافيا تصحى', 'اختار ضحية الليلة.', good).then((id) => {
      const t = id != null ? byId(id) : null;
      S.kill = t ? t.id : (good.length ? good[Math.floor(Math.random() * good.length)].id : null);
      try { SFX.kill(); } catch (e) {}
      log('الحكم: المافيا اختارت ضحيتها في السر.', 'ليل');
      next();
    });
    return;
  }
  if (human && human.role === 'leader') {
    Promise.resolve(eyesWakeFor(human)).then(() => {
      setTimeout(() => enterFP(human, (t) => {
        S.kill = t ? t.id : null;
        try { SFX.kill(); } catch (e) {}
        log('الحكم: المافيا اختارت ضحيتها.', 'ليل');
        next();
      }, 'kill'), 260);
    });
    return;
  }
  // AI mafia decide — المافيا بتنسّق بالليل: بيختاروا أخطر صالح عليهم مش أي حد
  const good = goodAlive();
  const leader = mafia.find(p => p.role === 'leader') || mafia[0];
  const target = aiMafiaPick(leader, good, mafia);
  S.kill = target ? target.id : null;
  log('الحكم: المافيا صحيت واختارت ضحيتها في السر.', 'ليل');
  setTimeout(next, 500);
}

// قرار المافيا المشترك: مين أخطر واحد على الفريق
function aiMafiaPick(leader, good, mafia) {
  const lv = aiLv();
  if (!good.length) return null;
  const team = (mafia && mafia.length) ? mafia : [leader];
  let best = null, bestS = -1e9;
  good.forEach(c => {
    let s = 0;
    team.forEach(m => { s += aiCount(m.id, c.id, 'acc') * 1.1; });   // بيحاصر الفريق؟
    s += aiCount(c.id, leader.id, 'acc') * 0.8;                       // بيهاجم القائد؟
    if (c.role === 'detective' && c.revealed) s += 3.2;               // المحقق اتكشف = لازم يخرج
    if (c.role === 'detective') s += 0.5 * lv.mem;
    if (S.publicAccused === c.id) s -= 1.1 * lv.mem;                  // البلد هتخرجه، مش إحنا
    s += (c.heat || 0) * -0.12;                                       // المضغوط عليه مفيد لينا حيّ
    if (Math.random() > lv.coord) s = Math.random() * 2.2;            // المستوى الضعيف = عشوائي
    s += Math.random() * 0.25;
    if (s > bestS) { bestS = s; best = c; }
  });
  return best || good[0];
}

function pickAITarget(actor, candidates, teammates = []) {
  let best = null, bestScore = -1;
  candidates.forEach(c => {
    let s = Math.random() * 0.4;
    // prefer threats: those who talk a lot / who are known roles
    s += (c.said || 0) * 0.12;
    if (c.role === 'detective' || c.role === 'doctor' || c.role === 'mayor') s += 0.1;   // تهديد بسيط مش مطاردة
    if (teammates.some(t => t.id === c.id)) s -= 5;
    if (s > bestScore) { bestScore = s; best = c; }
  });
  return best;
}

function doctorStep(next) {
  judgeSay(jline('doctorWake'), 2400, { night: true });
  const doc = alivePlayers().find(p => p.role === 'doctor');
  if (!doc) return next();
  if (doc.isHuman) {
    hint('انت الطبيب — اختار مين تحميه الليلة');
    askTarget('الحماية', SETTINGS.doctorSelf
      ? 'اختار لاعب تحميه من الاغتيال. مش تقدر تحمي نفسك ليلتين ورا بعض.'
      : 'اختار لاعب تحميه من الاغتيال. ورقة الاتفاق: ممنوع تحمي نفسك.',
      p => (SETTINGS.doctorSelf || p.id !== doc.id) && !(S.protectPrev === p.id), (t) => {
      S.protect = t ? t.id : null;
      log('الحكم: الطبيب فتح عينه واختار.', 'ليل');
      next();
    });
    return;
  }
  const cands = alivePlayers().filter(p => p.id !== S.protectPrev && (SETTINGS.doctorSelf || p.id !== doc.id));
  if (isRemoteSeat(doc)) {
    askRemoteSeat(doc, 'protect', 'دورك — الطبيب', 'اختار لاعب تحميه الليلة.', cands).then((id) => {
      const t = id != null ? byId(id) : null;
      S.protect = t ? t.id : (cands.length ? cands[Math.floor(Math.random() * cands.length)].id : null);
      log('الحكم: الطبيب فتح عينه واختار.', 'ليل');
      next();
    });
    return;
  }
  const t = pickAITarget(doc, cands);
  S.protect = t ? t.id : null;
  setTimeout(next, 350);
}

function silencerStep(next) {
  judgeSay(jline('silencerWake'), 2600, { night: true });
  const s = alivePlayers().find(p => p.role === 'silencer');
  if (!s) return next();
  if (s.isHuman) {
    hint('انت مسكّت المافيا — اختار مين يمنع من الكلام بكرة');
    askTarget('المسكّت', 'اللاعب ده مش هيتكلم ولا يدافع في نهار بكرة.', p => p.id !== s.id, (t) => {
      S.mute = t ? t.id : null;
      try { SFX.silence(); } catch (e) {}
      log('الحكم: المسكّت اختار ضحيته.', 'ليل');
      next();
    });
    return;
  }
  const silCands = alivePlayers().filter(p => p.id !== s.id && ROLES[p.role].team === 'good');
  if (isRemoteSeat(s)) {
    askRemoteSeat(s, 'mute', 'دورك — مسكّت المافيا', 'اختار مين يتسكّت بكرة.', silCands).then((id) => {
      const t2 = id != null ? byId(id) : null;
      S.mute = t2 ? t2.id : (silCands.length ? silCands[0].id : null);
      log('الحكم: المسكّت اختار ضحيته.', 'ليل');
      next();
    });
    return;
  }
  const t = pickAITarget(s, alivePlayers().filter(p => p.id !== s.id && ROLES[p.role].team === 'good'));
  S.mute = t ? t.id : null;
  setTimeout(next, 300);
}

function detectiveStep(next) {
  judgeSay(jline('detectiveWake'), 2400, { night: true });
  const d = alivePlayers().find(p => p.role === 'detective');
  if (!d) return next();
  if (d.isHuman) {
    hint('انت المحقق — اختار لاعب تفحصه');
    askTarget('التحقيق', 'هتعرف سرًا هل اللاعب ده من المافيا ولا صالح.', p => p.id !== d.id, (t) => {
      if (!t) return next();
      const isM = ROLES[t.role].team === 'mafia';
      S.checkLog.push({ id: t.id, isMafia: isM });
      log(`الحكم (سرًا ليك): <b>${t.name}</b> ${isM ? 'من المافيا' : 'صالح'}.`, 'كشف');
      toast(`${t.name}: ${isM ? 'مافيا' : 'صالح'}`);
      next();
    });
    return;
  }
  if (isRemoteSeat(d)) {
    const cands0 = alivePlayers().filter(p => p.id !== d.id && !(S.checkLog || []).some(c => c.id === p.id));
    askRemoteSeat(d, 'check', 'دورك — المحقق', 'اختار لاعب تفحصه وتعرف سره.', cands0).then((id) => {
      const t2 = id != null ? byId(id) : null;
      if (t2) {
        const isM = ROLES[t2.role].team === 'mafia';
        S.checkLog.push({ id: t2.id, isMafia: isM });
        d.checks = d.checks || {}; d.checks[t2.id] = isM;
        if (window.__netTell && d.peerId) window.__netTell(d.peerId, `${t2.name}: ${isM ? 'من المافيا' : 'صالح'}`);
        log('الحكم: المحقق فحص لاعب وخلّص.', 'ليل');
      }
      next();
    });
    return;
  }
  const checked = new Set(S.checkLog.map(c => c.id));
  const cands = alivePlayers().filter(p => p.id !== d.id && !checked.has(p.id));
  const t = cands[Math.floor(Math.random() * cands.length)];
  S.check = t ? t.id : null;
  if (t) {                                   // كان بيفحص ورمي النتيجة — دلوقتي بيسجّلها
    const isM = ROLES[t.role].team === 'mafia';
    S.checkLog.push({ id: t.id, isMafia: isM, by: d.id });
    d.checks = d.checks || {};
    d.checks[t.id] = isM;
    try {
      log(`الحكم: <b>${d.name}</b> فحص <b>${t.name}</b> — <b>${isM ? 'من المافيا' : 'صالح'}</b>.`, 'كشف');
      if (isM) {
        d.revealed = true;
        claimPush(d, t.id, true);
        S.players.forEach(q => { if (q.id !== d.id && q.id !== t.id) q.suspicion[t.id] = Math.max(q.suspicion[t.id] || 0.3, 0.9); });
        t.heat = (t.heat || 0) + 3;
        S.publicAccused = t.id;
      } else {
        S.players.forEach(q => { if (q.id !== t.id) q.suspicion[t.id] = Math.min(q.suspicion[t.id] ?? 0.3, 0.06); });
      }
    } catch (e) {}
  }
  setTimeout(next, 300);
}

function sniperStep(next) {
  const s = alivePlayers().find(p => p.role === 'sniper');
  if (!s) return next();
  if (s.isHuman) {
    Promise.resolve(eyesWakeFor(s)).then(() => setTimeout(() => enterFP(s, (t) => {
      if (!t) { log('الحكم: القناص ما اختارش — الطلقة ما اتخصمتش.', 'طلقة'); return next(); }   // التخطي مش بيخصم
      try { judgeSay(jline('sniperConfirm'), 1400, { night: true }); } catch (e) {}
      setActions([
        { label: 'أكد الطلقة على ' + t.name, cls: 'primary', onClick: () => {
          setActions([]); turnClockEnd();
          S.shot = t.id; S.sniperUsed = true;
          log('الحكم: طلقة واحدة كسرت سكون الليل.', 'طلقة');
          next();
        } },
        { label: 'إلغاء', cls: 'ghost', onClick: () => { setActions([]); turnClockEnd(); log('الحكم: القناص ألغى الطلقة.', 'طلقة'); next(); } },
      ]);
      turnClock('تأكيد الطلقة', Math.max(2, pt('sniperConfirm')) * 1000, (how) => {
        if (how !== 'timeout') return;
        setActions([]);
        log('الحكم: مافيش تأكيد — الطلقة ما اتخصمتش.', 'طلقة');
        next();
      });
    }, 'kill'), 260));
    return;
  }
  if (isRemoteSeat(s)) {
    const cands = alivePlayers().filter(p => p.id !== s.id);
    askRemoteSeat(s, 'shot', 'دورك — القناص', 'طلقة واحدة. اختار مين تصيبه.', cands).then((id) => {
      const t2 = id != null ? byId(id) : null;
      if (t2) { S.shot = t2.id; S.sniperUsed = true; log('الحكم: طلقة واحدة كسرت سكون الليل.', 'طلقة'); }
      next();
    });
    return;
  }
  setTimeout(next, 250);
}

function resolveNight() {
  try { if (EYE.on) eyeExit(); } catch (e) {}
  judgeSay(jline('morning'), 2400);
  const deaths = [];
  if (S.kill != null && S.kill !== S.protect) deaths.push({ id: S.kill, cause: 'مافيا' });
  if (S.shot != null && S.shot !== S.protect && !deaths.some(d => d.id === S.shot)) deaths.push({ id: S.shot, cause: 'قناص' });
  S.protectPrev = S.protect;
  S.mutedToday = S.mute;
  S.phase = 'day';
  // الانتقال لليوم محجوز من دلوقتي — أي حاجة تحت ترمي، اليوم يبدأ برضه
  setTimeout(() => {
    let won = false;
    try { won = checkWin(); } catch (e) { try { console.error('checkWin(night)', e && e.message); } catch (_) {} }
    if (won) return;
    try {
      if (deaths.length) pendingAvenger(deaths.map(d => d.id), startDay);
      else startDay();
    } catch (e) {
      try { console.error('startDay', e && e.message); } catch (_) {}
      try { startDay(); } catch (e2) { try { console.error('startDay retry', e2 && e2.message); } catch (_) {} }
    }
  }, 900);
  setNightMood(false);
  phaseChip();
  const alive = alivePlayers().length;
  if (!deaths.length) {
    log('الحكم: صباح جديد… ومحدش خرج الليلة. الحماية نجحت.', 'نهار');
    if (S.kill != null && S.kill === S.protect && byId(S.kill)) {
      const saved = byId(S.kill);
      log(`الحكم: المافيا حاولت تضرب <b>${saved.name}</b> والطبيب أنقذه — يعني مش مافيا.`, 'حماية');
      try { if (S.protect != null && byId(S.protect) && byId(S.protect).isHuman) bumpStat('doctorSaves'); } catch (e) {}
      S.players.forEach(q => { if (q.id !== saved.id) q.suspicion[saved.id] = 0.02; });   // بريء مؤكد
    }
  } else {
    deaths.forEach(d => {
      const dp = byId(d.id);
      const drole = dp && ROLES[dp.role] ? ROLES[dp.role].name : '؟';
      log(SETTINGS.revealOnExit
        ? `الحكم: <b>${dp ? dp.name : 'حد'}</b> خرج من اللعبة — كان (${drole}).`
        : `الحكم: <b>${dp ? dp.name : 'حد'}</b> خرج من اللعبة.`, 'نهار');
      judgeSay(`${dp ? dp.name : 'حد'} خرج من اللعبة.`);
      killPlayer(d.id, () => {});
    });
  }
  if (S.mutedToday != null && byId(S.mutedToday)?.alive) {
    log(`الحكم: <b>${byId(S.mutedToday).name}</b> مسكّت — مش هيتكلم النهاردة.`, 'مسكّت');
  }
  try { refreshVisuals(); aliveChip(); } catch (e) { try { console.error('resolveNight visuals', e && e.message); } catch (_) {} }
  // (الانتقال لليوم اتحجز فوق خلاص)
}


/* ============================== HAPTICS + SPATIAL VOICE ============================== */
// اهتزاز: خفيف للتصويت، متوسط للاتهام، تقيل للخروج من اللعبة
function haptic(kind) {
  try {
    if (!navigator.vibrate) return;
    const P = { tap: [12], vote: [18, 40, 18], accuse: [26, 50, 26], out: [40, 70, 40, 70, 90], win: [30, 60, 30, 60, 120] };
    navigator.vibrate(P[kind] || P.tap);
  } catch (e) {}
}
// مكان اللاعب بالنسبة للكاميرا: -١ شمال، ٠ قصادك، ١ يمين — للصوت المكاني
function seatPan(pid) {
  try {
    const o = charObjs.find(c => c && c.pid === pid);
    if (!o || !o.model) return 0;
    const w = new THREE.Vector3(); o.model.getWorldPosition(w);
    const local = w.clone().sub(camera.position);
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);   // يمين الكاميرا
    const len = local.length() || 1;
    return Math.max(-1, Math.min(1, (local.dot(right) / len) * 1.8));   // يمين = +١
  } catch (e) { return 0; }
}
// الصوت بيقرب ويبعد حسب المسافة الحقيقية من الكاميرا، منسوبة لأقرب وأبعد لاعب في المشهد

/* ============================== CAMERA GUARDS ==============================
   الكاميرا مش بتدخل جوه الكراسي ولا جوه اللاعبين، ولو حد قرب منها بيتشال. */
const CAM_MIN_Y = 1.9;        // الكاميرا فوق مستوى روس القاعدين
const CAM_CLEAR = 1.2;        // أقرب من كده = الموديل بيتشال
function tableRadius() {
  try { const tm = tableGroup.getObjectByName('__tableTop'); return (tm && tm.geometry.parameters.radiusTop) || 1.35; } catch (e) { return 1.35; }
}
const SEATCAM = { until: 0, pos: null, tgt: null };
const CAM_MAX_R = 6.5;        // أقصى بعد للكاميرا — مفيش كاميرا بعيدة مهما حصل
/* مسار واحد لتهيئة كاميرا الجولة — بيتنادى من الجولة الجديدة ومن «كمّل الجولة» */
function camFrameOk(f) {
  try {
    if (!f || !f.cam || !f.tgt) return false;
    const R = tableRadius();
    const rr = Math.hypot(f.cam[0], f.cam[2]);
    const y = f.cam[1];
    if (!(rr >= R + 0.8 - 0.02 && rr <= R + 2.5 + 0.02)) return false;
    if (!(y >= 1.6 && y <= 2.8)) return false;
    return true;
  } catch (e) { return false; }
}
function applySavedCam(sv) {
  try {
    const f = sv && sv.camFrame;
    if (!camFrameOk(f)) {                       // حفظ قديم/بايت → نرفضه ونعيد بناء الكاميرا الصح
      try { console.log('[cam] rejected-saved (out of range) ' + JSON.stringify(f || null)); } catch (e) {}
      frameRoundCamera();
      return false;
    }
    camera.position.set(f.cam[0], f.cam[1], f.cam[2]);
    if (controls && controls.target) controls.target.set(f.tgt[0], f.tgt[1], f.tgt[2]);
    camera.lookAt(f.tgt[0], f.tgt[1], f.tgt[2]);
    SEATCAM.until = performance.now() + 5000;
    SEATCAM.pos = new THREE.Vector3(f.cam[0], f.cam[1], f.cam[2]);
    SEATCAM.tgt = new THREE.Vector3(f.tgt[0], f.tgt[1], f.tgt[2]);
    try { controls.update(); } catch (e) {}
    camera.updateMatrixWorld();
    try {
      const now = { cam: camera.position.toArray().map(n => +n.toFixed(2)), tgt: controls.target.toArray().map(n => +n.toFixed(2)), r: +Math.hypot(camera.position.x, camera.position.z).toFixed(2) };
      const was = { cam: f.cam.map(n => +n.toFixed(2)), tgt: f.tgt.map(n => +n.toFixed(2)), r: +Math.hypot(f.cam[0], f.cam[2]).toFixed(2) };
      console.log('[cam] resume ' + JSON.stringify(now) + ' saved ' + JSON.stringify(was) + ' diff ' + JSON.stringify({ dcam: now.cam.map((v, i) => +(v - was.cam[i]).toFixed(2)), dr: +(now.r - was.r).toFixed(2) }));
    } catch (e) {}
    return true;
  } catch (e) { try { console.error('applySavedCam', e && e.message); } catch (_) {} return false; }
}
const CAM_OUT = 2.6;    // خروج الكاميرا بره حلقة اللاعبين (متر)
const CAM_Y = 2.6;      // ارتفاع الكاميرا
const CAM_FOV = 58;     // زاوية الرؤية — بتتظبط عشان أطول راس يبقى ١٢–١٦٪ من الشاشة
function frameRoundCamera() {
  try {
    // ممنوع كاميرا تقريبية: لازم مقعد اللاعب المحلي الحقيقي، وإلا منعملش حاجة ونسيب المستدعي يعيد المحاولة بعد sitAll
    const meO = charObjs.find(o => o && S.players[o.pid] && S.players[o.pid].isHuman);
    if (!meO) { try { console.warn('[cam] no local seat yet — retry after sitAll'); } catch (e) {} return false; }
    let sx = null, sz = null;
    if (meO.seat) { sx = meO.seat.x; sz = meO.seat.z; }
    else if (meO.model) { sx = meO.model.position.x; sz = meO.model.position.z; }
    if (sx == null || (Math.abs(sx) < 1e-6 && Math.abs(sz) < 1e-6)) { try { console.warn('[cam] seat at origin — retry'); } catch (e) {} return false; }
    // نصف قطر حلقة اللاعبين الفعلي (مش رقم ثابت)
    let ring = 0;
    try { charObjs.forEach(o => { if (o && o.model) ring = Math.max(ring, Math.hypot(o.model.position.x, o.model.position.z)); }); } catch (e) {}
    if (!(ring > 0.5)) ring = Math.hypot(sx, sz) || 1;
    const L = Math.hypot(sx, sz) || 1;
    const d = L + 1.8;   // زي الأصل: خروج متناسب مع نصف قطر الطاولة
    const px = (sx / L) * d, pz = (sz / L) * d;
    camera.position.set(px, 2.2, pz);
    SEATCAM.until = performance.now() + 5000;      // قفل ٥ ثواني: مفيش مسار تاني يحرك الكاميرا بعدنا
    SEATCAM.pos = new THREE.Vector3(px, 2.2, pz);
    SEATCAM.tgt = new THREE.Vector3(0, 1.1, 0);
    if (controls && controls.target) controls.target.set(0, 1.1, 0);
    camera.lookAt(0, 1.1, 0);
    try { controls.update(); } catch (e) {}
    camera.updateMatrixWorld();
    try { camGuards(); } catch (e) {}
    try { window.__camLast = { cam: camera.position.toArray().map(n => +n.toFixed(2)), tgt: controls.target.toArray().map(n => +n.toFixed(2)), r: +Math.hypot(camera.position.x, camera.position.z).toFixed(2) }; } catch (e) {}
    try { console.log('[cam] frameRoundCamera ' + JSON.stringify(window.__camLast)); } catch (e) {}
    return true;
  } catch (e) { try { console.error('frameRoundCamera', e && e.message); } catch (_) {} return false; }
}
function camGuards() {
  if (FP.active) return;                 // وضع التصويب ليه كاميرته
  if (camera.position.y < CAM_MIN_Y) camera.position.y = CAM_MIN_Y;
  const minR = tableRadius() + 0.8;
  const rr = Math.hypot(camera.position.x, camera.position.z);
  if (rr < minR) {
    const k = minR / (rr || 0.001);
    camera.position.x *= k; camera.position.z *= k;
    camera.lookAt(controls.target || new THREE.Vector3(0, 1.1, 0));
  }
  if (rr > CAM_MAX_R) {                  // كاميرا بعيدة (استئناف/تحميل) بترجع لمكانها الصح
    const k2 = CAM_MAX_R / (rr || 0.001);
    camera.position.x *= k2; camera.position.z *= k2;
    camera.lookAt(controls.target || new THREE.Vector3(0, 1.1, 0));
  }
  // أي لاعب قريب من الكاميرا بيختفي، ولما يبعد بيرجع (الميت مش بنلمسه)
  charObjs.forEach(o => {
    if (!o) return;
    if (o.chair) {                       // كرسي اللاعب المحلي + أي كرسي قريب بيتشال من الكادر
      const mine = S.players[o.pid] && S.players[o.pid].isHuman;
      const cw = new THREE.Vector3(); o.chair.getWorldPosition(cw);
      o.chair.visible = !mine && cw.distanceTo(camera.position) > 1.6;
    }
    if (!o.model) return;
    const pl = S.players[o.pid];
    if (!pl) return;
    const w = new THREE.Vector3(); o.model.getWorldPosition(w);
    const d = w.distanceTo(camera.position);
    if (pl.isHuman) { o.model.visible = false; return; }   // جسمي مابانش في كاميرتي
    o.model.visible = d >= CAM_CLEAR;
  });
}

function seatDist(pid) {
  try {
    const o = charObjs.find(c => c && c.pid === pid);
    if (!o || !o.model) return null;
    const w = new THREE.Vector3(); o.model.getWorldPosition(w);
    return w.distanceTo(camera.position);
  } catch (e) { return null; }
}
function seatGain(pid, dmin, dmax) {
  const d = seatDist(pid);
  if (d == null) return 1;
  if (dmin == null || dmax == null || dmax - dmin < 0.01) return 0.8;
  const k = 1 - (d - dmin) / (dmax - dmin);      // ١ = أقرب واحد
  return 0.45 + 0.55 * Math.max(0, Math.min(1, k));
}
function spatialTick() {
  try {
    if (!window.NET || !window.NET.setSpatial) return;
    const ds = charObjs.filter(o => o && o.model && o.pid != null).map(o => seatDist(o.pid)).filter(v => v != null);
    const dmin = ds.length ? Math.min(...ds) : null, dmax = ds.length ? Math.max(...ds) : null;
    charObjs.forEach(o => {
      if (!o || o.pid == null) return;
      window.NET.setSpatial(o.pid, seatPan(o.pid), seatGain(o.pid, dmin, dmax));
    });
  } catch (e) {}
}

function killPlayer(id, cb) {
  try { setTimeout(saveGame, 50); } catch (e) {}
  try { SFX.eliminate(); } catch (e) {}
  const p = byId(id);
  if (!p || !p.alive) return cb && cb();
  try { haptic(p.isHuman ? 'out' : 'tap'); } catch (e) {}
  p.alive = false;
  try { aiApplyReveal(p.id, !!(ROLES[p.role] && ROLES[p.role].team === 'mafia')); } catch (e) {}
  try { refreshVisuals(); aliveChip(); } catch (e) { try { console.error('killPlayer visuals', e && e.message); } catch (_) {} }
  if (p.role === 'leader') {
    const next = mafiaAlive()[0];
    if (next) {
      p.role = 'mafia';
      next.role = 'leader';
      log(`الحكم: قيادة المافيا انتقلت لـ<b>${next.name}</b>.`, 'انتقام');
    }
  }
  if (p.role === 'avenger') {
    if (p.isHuman) {
      let avDone = false;
      const avEnd = (t) => {
        if (avDone) return; avDone = true;
        turnClockEnd();
        if (t) { log(`الحكم: <b>${p.name}</b> خرج ومعه <b>${t.name}</b>.`, 'انتقام'); killPlayer(t.id, () => { checkWin(); cb && cb(); }); }
        else { checkWin(); cb && cb(); }
      };
      turnClock('الانتقام — اختار', Math.max(2, pt('avenger')) * 1000, () => {
        log('الحكم: المنتقم ما اختارش — مفيش انتقام.', 'انتقام');
        try { showScreen('modal', false); } catch (e) {}
        avEnd(null);
      });
      askTarget('الانتقام', 'انت الولد الصالح المنتقم — اختار لاعب يخرج معاك.', q => q.alive, avEnd);
      return;                       // ممنوع نكمّل: كان cb بيتنادى مرتين (الجولة كانت بتتقدم مرتين)
    } else {
      const t = pickAITarget(p, alivePlayers().filter(q => q.id !== p.id));
      if (t) { log(`الحكم: <b>${p.name}</b> كان المنتقم — خرج ومعه <b>${t.name}</b>.`, 'انتقام'); killPlayer(t.id, () => {}); }
    }
  }
  cb && cb();
}

function pendingAvenger(ids, done) {
  done();
}

/* ============================== DAY ============================== */
function startDay() {
  try { startDayInner(); } catch (e) {
    try { console.error('startDay', e && e.message); } catch (_) {}
  }
  // مهما حصل، النهار بيبدأ بأزراره ونقاشه
  try { setActions([{ label: 'كمّل النقاش', cls: 'primary', onClick: () => discussion() }]); } catch (e) {}
  try { discussion(); } catch (e) { try { console.error('discussion', e && e.message); } catch (_) {} }
}

function startDayInner() {
  try { saveGame(); } catch (e) {}
  try { setLabelsVisible(true); } catch (e) {}
  try { SFX.morning(); } catch (e) {}
  try { SFX.startDay(); } catch (e) {}
  eyesDay();
  S.phase = 'day';
  phaseChip();
  S.discussing = false; S.votingNow = false; S.publicAccused = null; S.revoted = false;
  bannerFlush();                       // مفيش بانر ليل بيتسرّب للنهار
  try { judgeHud(); } catch (e) {}
  judgeSay(jline('nightEnd'), 2400);
  if (!JUDGE.on) phaseBannerQueued('النهار — اليوم ' + S.day, 1800);
  try { logToggle(false); } catch (e) {}      // النهار: السجل مطوي افتراضيًا
  S.players.forEach(p => { p.heat = (p.heat || 0) * 0.7; });   // الاتهامات القديمة بتبرد
  const alive = alivePlayers();
  const humanMuted = S.mutedToday === S.myId && me().alive;
  hint(humanMuted ? 'انت مسكّت النهاردة — تقدر تسمع بس' : 'اسمع الكلام، وراقب مين بيتلخبط');
  if (humanMuted) setActions([{ label: 'اسمع بس (مسكّت)', cls: 'ghost', disabled: true }]);
}

const LINES = {
  accuse: [
    'أنا شاكك في {b}. كلامه اتلخبط لما جينا على الليل.',
    '{b} سكت فجأة أول ما اتكلمنا عن الاغتيال.',
    'أنا مع ترشيح {b}. مش مطمن له من أول يوم.',
    '{b} بيدافع عن نفسه زيادة عن اللزوم.',
    'لو أنا مكانكم كنت رشحت {b} على طول.',
    '{b} كان أول واحد يغيّر الموضوع.',
    'أنا حاسس إن {b} بيمشي مع اللي صوته عالي مش مع الحق.',
    '{b} مابيصوّتش زي الناس، دايمًا في النص.',
    'خلّينا نسمع {b} الأول، أنا مش مرتاح له.',
    '{b} بيتكلم كتير وبيقول مفيش. ده أسلوب مافيا.',
  ],
  defend: [
    'أنا صالح. لو خرّجتوني هتندموا بكرة.',
    'أنا مش مافيا، وأي حد بيقول غير كده بيلعب على خوفكم.',
    'شوفوا تصويتي امبارح، أنا مع الصالحين.',
    'أنا معاكم، بس بترشيح {b} مش أنا.',
    'أنا اللي طلبت نسمع {a} الأول، مافيا مابيعملش كده.',
    'بدل ما تضربوا فيّا، بصّوا مين ساكت ومين بيوافق على كل حاجة.',
  ],
  agree: [
    'أنا مع {b} في اللي قاله.',
    'كلام {b} منطقي، مش عارف ليه بتشكوا فيه.',
    'أنا مش هصوّت على {b} النهاردة.',
    'مع {b} — نسمع الباقي قبل ما نحكم.',
    '{b} قال اللي أنا كنت هقوله.',
  ],
  extra: [
    'أنا مش هصوّت قبل ما أسمع {b} نفسه.',
    'خلّينا نحسبها: لو غلطنا النهاردة، بكرة الصبح ممكن نخسر اتنين.',
    '{b} بيتكلم بثقة زيادة. الثقة الزيادة في المجلس مش علامة براءة.',
    'أنا مش مقتنع بالاتهام ده. اللي بيتهم بسرعة بيكون عنده مصلحة.',
    'نص المجلس ساكت. ده اللي بيخلي المافيا تكسب.',
    'أنا هحكي اللي شفته: اللي صوّت مع الخروج امبارح كان متسرع.',
    'لو {b} مافيا، كان أول واحد يحاول يقلب الكلام عليّا.',
    'أنا مع التصويت بس مش على {b}. أنا عندي شك في حد تاني.',
  ],
  doubt: [
    'أنا مش متأكد من حد. اللي بيستعجل على التصويت هو اللي يقلقني.',
    'خلّينا نهدى. مافيا بتحب تصويت سريع.',
    'كلام كتير ومفيش دليل. أنا هسمع لآخر اليوم.',
    'لو صوّتنا غلط النهاردة، بكرة الصبح هنخسر واحد مننا.',
    'اللي بيغيّر رأيه كل شوية هو اللي عنده حاجة يخبيها.',
  ],
  // كلام بيرجع للي حصل فعلاً في المجلس — البوت بيفتكر مين اتهم مين
  grudge: [
    '{a} اتهمني من غير دليل، ولسه مقدمش حاجة. أنا مش هسيب الكلام ده يعدّي.',
    'امبارح {a} كان بيحاصرني، والنهاردة ساكت. ليه؟',
    'أنا فاكر كويس إن {a} رشّحني. لو أنا مافيا كان زمانكم خسرتوا.',
    '{a} بيوزّع اتهامات على الكل — ده أسلوب مافيا عشان تفرّق المجلس.',
  ],
  record: [
    '{b} دافع عن اللي طلع مافيا. ده مش صدفة.',
    'اللي دافع عن {b} قبل كده، يسأل نفسه ليه.',
    'أنا كنت شاكك في {b} من الأول، ودلوقتي الدليل معايا.',
    '{b} اتهم بريء. المحترم بيعتذر، مش بيكمّل.',
  ],
  quiet: [
    '{b} مابيتكلمش خالص. السكوت مش براءة.',
    'لاحظت إن {b} ساكت من الصبح. عايزين نسمعه.',
    '{b} بيرد بجملة ويمشي. ده مش طبيعي.',
  ],
  more: [
    'أنا مش مرتاح لسكوت {b}، وباقي المجلس كأنه مش شايف.',
    'خلّينا نمسك اللي إحنا متأكدين منه: تصويت امبارح.',
    'اللي بيقول «مش عارف» كل شوية هو اللي عنده حاجة يخبيها.',
    'أنا هسمع {b} للآخر، وبعدها أقول رأيي.',
    'لو {b} بريء، يبقى اللي بيتهمه هو اللي يستاهل الشك.',
    'المجلس محتاج دليل، مش إحساس. بس إحساسي بيقول {b}.',
    'أنا مش هستعجل. بكرة ممكن نبقى أقل عدد.',
    'كل واحد فينا بيخبي حاجة. السؤال مين بيخبي الأهم.',
  ],
  press: [
    '{b} صوّت مع اللي خرج امبارح. إما غلط في التقدير أو معاهم.',
    '{b} كان أول واحد يبرر للمافيا. أنا مش ناسي.',
    'اللي حصل امبارح بيقولي إن {b} عارف أكتر من اللي بيقوله.',
  ],
};

// بوتات بتتكلم على حسب اللي حصل: شك، دفاع، اتفاق، ضغط
function lineOnce(pool, vars) {
  S.usedLines = S.usedLines || new Set();
  const fresh = pool.filter(l => !S.usedLines.has(l));
  if (!fresh.length) return null;            // القوالب خلصت — نجرب نوع تاني بدل التكرار
  const pick = fresh[Math.floor(Math.random() * fresh.length)];
  S.usedLines.add(pick);
  return pick.replace(/\{b\}/g, vars.b || 'حد').replace(/\{a\}/g, vars.a || 'حد');
}

function botLine(p) {
  const alive = alivePlayers();
  const others = alive.filter(q => q.id !== p.id);
  if (!others.length) return null;
  const mafiaSide = ROLES[p.role] && ROLES[p.role].team === 'mafia';
  // اللي اتهموه في نفس اليوم بيرد على الاتهام
  const accuser = others.find(q => q.accusedWho === p.id);
  const heat = accuser ? 2 : 0;
  const lvB = aiLv();
  // ذاكرة البوت: مين اتهمني قبل كده (مش النهاردة بس)، ومين دافع عن واحد طلع مافيا
  const grudged = others.filter(q => aiCount(q.id, p.id, 'acc') > 0).sort((x, y) => aiCount(y.id, p.id, 'acc') - aiCount(x.id, p.id, 'acc'))[0];
  const exposed = S.players.filter(q => !q.alive && ROLES[q.role] && ROLES[q.role].team === 'mafia');
  const softOnMafia = exposed.length ? others.filter(q => aiCount(q.id, exposed[0].id, 'def') > 0)[0] : null;
  const silent = others.filter(q => !(q.said > 0)).sort((a, b) => (b.heat || 0) - (a.heat || 0))[0];
  const target = pickAITarget(p, others);
  const vars = { b: (target || others[0]).name, a: accuser ? accuser.name : 'حد' };
  let pool, kind;
  if (softOnMafia && Math.random() < 0.55 * lvB.mem + 0.1) { pool = LINES.record; kind = 'accuse'; vars.b = softOnMafia.name; }
  else if (grudged && Math.random() < 0.45 * lvB.mem + 0.1) { pool = LINES.grudge; kind = 'accuse'; vars.a = grudged.name; vars.b = grudged.name; }
  else if (accuser && Math.random() < 0.75) { pool = LINES.defend; kind = 'defend'; }
  else if (silent && silent.said === 0 && Math.random() < 0.35) { pool = LINES.quiet; kind = 'quiet'; vars.b = silent.name; }
  else if (mafiaSide && Math.random() < 0.5) { pool = LINES.accuse; kind = 'accuse'; }
  else if (S.lastAccusedName && Math.random() < 0.25) { pool = LINES.press; kind = 'press'; vars.b = S.lastAccusedName; }
  else if (Math.random() < 0.6) { pool = LINES.accuse; kind = 'accuse'; }
  else if (Math.random() < 0.5) { pool = LINES.agree; kind = 'agree'; vars.b = (S.lastSpeaker || vars.b); }
  else { pool = LINES.doubt; kind = 'doubt'; }
  const named = alive.find(q => q.name === vars.b) || target || null;
  const off = (kind === 'accuse' || kind === 'press' || kind === 'quiet');
  // لو النوع اللي اخترناه قوالبه خلصت، نلف على باقي الأنواع — مفيش تكرار حرفي
  const order = [pool, LINES.grudge, LINES.record, LINES.accuse, LINES.doubt, LINES.extra, LINES.more, LINES.press, LINES.agree, LINES.defend, LINES.quiet];
  let text = null, usedKind = kind;
  for (const pl of order) {
    text = lineOnce(pl, vars);
    if (text) break;
  }
  if (!text) {   // كل القوالب اتقالت في اللعبة دي — جملة فريدة بدل التكرار
    const uniq = `${p.name} هنا: مش هحسم في ${vars.b} قبل ما أسمع كلامه مرة تانية.`;
    text = uniq; S.usedLines.add(uniq);
  }
  return { text, kind: usedKind, targetId: off && named ? named.id : null, name: vars.b };
}

function say(p, text) {
  p.said = (p.said || 0) + 1;
  log(`<b>${p.name}</b>: ${text}`);
}

// مؤقت الدور — النقاش والدفاع
const FAST_TIMERS = typeof globalThis !== 'undefined' && !!globalThis.__MAFIA_FAST;
const TURN_MS_AI = FAST_TIMERS ? 2 : 2200;
const TURN_MS_HUMAN = FAST_TIMERS ? 2 : 60000;
const TURN_MS_DEF = FAST_TIMERS ? 2 : 45000;
/* مدة كل مرحلة (ثانية) — من دليل التشغيل الرسمي. SETTINGS.times بيعدّلها */
const PHASE_TIMES = { intro: 15, discussion: 150, accuse: 30, reply: 15, nominate: 10, defend: 20,
  vote: 10, tieDefend: 15, tieVote: 10, mafia: 15, doctor: 10, detective: 10, sniper: 12,
  sniperConfirm: 5, silencer: 10, avenger: 10, nightGap: 2, dawn: 3 };
function pt(name) {
  const o = (typeof SETTINGS !== 'undefined' && SETTINGS && SETTINGS.times) || {};
  const v = o[name];
  return (typeof v === 'number' && v > 0) ? v : (PHASE_TIMES[name] || 10);
}
/* نصوص الحكم — قابلة للتعديل من الإعدادات وتتحفظ في الجهاز */
const JLINES = {
  nightStart: 'على الجميع إغماض أعينهم… بدأ الليل.',
  mafiaWake: 'لتستيقظ المافيا وشيخ المافيا.',
  mafiaPick: 'اختاروا ضحية الليلة.',
  thanks: 'شكراً… أغمضوا أعينكم.',
  doctorWake: 'ليستيقظ الطبيب… اختر الشخص الذي تريد حمايته.',
  silencerWake: 'لتستيقظ مافيا التسكيت… اختاروا اللاعب الذي لن يستطيع الكلام غداً.',
  detectiveWake: 'ليستيقظ المحقق… اختر الشخص الذي تريد فحصه.',
  sniperWake: 'ليستيقظ القناص… هل تريد استخدام طلقة؟ اختر هدفك الآن.',
  sniperConfirm: 'أكد اختيارك.',
  nightEnd: 'انتهى الليل… على الجميع فتح أعينهم.',
  morning: 'صباح الخير… لكن يبدو أن الليل لم يمر بسلام.',
  vote: 'حان وقت التصويت… اختاروا الآن.',
  tie: 'هناك تعادل. سيحصل كل مرشح على فرصة أخيرة للدفاع.',
  winMafia: 'انتصرت المافيا.',
  winGood: 'انتصر الصالحون.',
  intro: 'استعدوا… كل واحد يعرّف نفسه.',
};
function jline(k) {
  try {
    const o = JSON.parse(localStorage.getItem('el6jl') || '{}');
    if (o && o[k]) return o[k];
  } catch (e) {}
  return JLINES[k] || '';
}
function setJline(k, v) {
  let o = {};
  try { o = JSON.parse(localStorage.getItem('el6jl') || '{}') || {}; } catch (e) { o = {}; }
  if (v && v.trim()) o[k] = v.trim(); else delete o[k];
  try { localStorage.setItem('el6jl', JSON.stringify(o)); } catch (e) {}
}

const STEP_TIME = { mafiaStep: 'mafia', doctorStep: 'doctor', detectiveStep: 'detective',
  sniperStep: 'sniper', silencerStep: 'silencer', avengerStep: 'avenger' };
let turnId = null, turnTickId = null;
function turnClockEnd() {
  if (turnId) { clearTimeout(turnId); turnId = null; }
  if (turnTickId) { clearTimeout(turnTickId); turnTickId = null; }
  const el = $('turn');
  if (el) { el.classList.remove('on'); el.style.display = 'none'; el.classList.remove('warn'); }
}
const TURN = { paused: false, deadline: 0, total: 0, onDone: null, label: '' };
function turnClock(label, ms, onDone, opts) {
  turnClockEnd();
  const el = $('turn'), who = $('turnWho'), tt = $('turnT'), bar = $('turnBar');
  if (!el) { if (onDone) setTimeout(onDone, ms); return; }
  el.style.display = 'flex'; el.classList.add('on');
  if (who) who.textContent = label;
  const total = Math.max(1, Math.round(ms));
  const stepMs = FAST_TIMERS ? 1 : 200;
  TURN.total = total; TURN.deadline = Date.now() + total; TURN.onDone = onDone || null;
  TURN.paused = false; TURN.label = label || '';
  const paint = () => {
    TURN.lastPaint = Date.now();
    const left = Math.max(0, TURN.deadline - Date.now());
    if (tt) tt.textContent = AR(Math.ceil(left / 1000)) + ' ث';
    if (bar) bar.style.width = Math.max(0, Math.min(100, (left / TURN.total) * 100)).toFixed(1) + '%';
    if (el) {
      el.classList.toggle('warn', left <= 10000 && left > 5000);   // تنبيه ١٠ ث
      el.classList.toggle('warn2', left <= 5000);                  // تنبيه ٥ ث
    }
    return left;
  };
  paint();
  const tickFn = () => {
    if (TURN.paused) { turnTickId = setTimeout(tickFn, stepMs); return; }
    // القوانين مفتوحة؟ الوقت ما يمشيش (المؤقت بيتجمّد بدل ما يتلغي)
    try {
      if (window.__keepTurnClock && document.getElementById('modal') && document.getElementById('modal').classList.contains('on')) {
        TURN.deadline += stepMs;
      }
    } catch (e) {}
    const left = paint();
    if (left <= 0) { const cb = TURN.onDone; turnClockEnd(); if (cb) cb('timeout'); return; }
    turnTickId = setTimeout(tickFn, stepMs);
  };
  turnTickId = setTimeout(tickFn, stepMs);
}
function turnPause() {
  if (TURN.paused || !turnTickId) return false;
  TURN.paused = true; TURN.pausedAt = Date.now(); TURN.leftAtPause = Math.max(0, TURN.deadline - Date.now());
  try { hint('الجولة متوقفة مؤقتًا'); } catch (e) {}
  return true;
}
function turnResume() {
  if (!TURN.paused) return false;
  TURN.paused = false; TURN.deadline = Date.now() + (TURN.leftAtPause || 0);
  try { hint('كمّلنا'); } catch (e) {}
  return true;
}
/* الحكم يقول الجملة الأول، والمؤقت يبدأ بعد ما تخلص */
function judgeThenClock(line, label, durSec, onDone, opts) {
  const ms = (opts && opts.sayMs) || Math.min(4200, 1100 + String(line || '').length * 55);
  try { judgeSay(line, ms, opts); } catch (e) {}
  setTimeout(() => { try { turnClock(label, Math.max(2, durSec) * 1000, onDone); } catch (e) {} }, ms + 180);
}

function discussion() {
  if (S.discussing) return;          // ممنوع النقاش يتشغّل مرتين — كان بيضاعف التصويت واليوم
  S.discussing = true;
  const alive = alivePlayers().filter(p => !p.isHuman);
  const muted = S.mutedToday;
  const speakers = shuffle(alive.slice()).slice(0, Math.min(12, alive.length));   // البوتات بتتكلم كلها تقريبًا
  // المحقق اللي عنده مافيا مكشوفة لازم يتكلم — كان ممكن مايتختارش خالص
  const det = alive.find(p => p.role === 'detective' && !p.revealed &&
    Object.entries(p.checks || {}).some(([id, isM]) => isM && byId(+id) && byId(+id).alive));
  if (det && !speakers.includes(det)) speakers.unshift(det);
  const queue = speakers.slice();
  const step = () => {
    try { stepInner(); } catch (e) {
      try { console.error('discussion step', e && e.message); } catch (_) {}
      try { humanTurn(); } catch (e2) { try { console.error('humanTurn', e2 && e2.message); } catch (_) {} }
    }
  };
  const stepInner = () => {
    if (!S.discussing) return;                 // اليوم اتقفل (فوز/خروج)
    if (!queue.length) return humanTurn();
    const p = queue.shift();
    if (!p.alive) return step();
    turnClock(`دور ${p.name}`, TURN_MS_AI, step);
    setTimeout(() => speakOne(p, muted), Math.min(350, TURN_MS_AI * 0.2));
  };
  step();
  // حارس: ممنوع مرحلة الكلام تعلّق اللعبة — بعد المدة القصوى الحكم بيقفلها ويمشي للتصويت
  const budget = (queue.length + 3) * TURN_MS_AI + 9000;
  setTimeout(() => {
    try {
      if (!S.discussing) return;
      console.warn('[flow] discussion watchdog fired');
      turnClockEnd();
      voting();
    } catch (e) {}
  }, budget);
}

// كلام المتكلم الواحد — كان جوه النقاش، اتفصل عشان مؤقت الدور يلف عليه
function claimPush(p, tid, real) {
  S.claims = S.claims || [];
  S.claims.push({ by: p.id, target: tid, real: !!real, day: S.day });
  const lv = aiLv();
  S.players.forEach(q => {
    if (q.id === p.id || q.id === tid) return;
    const cur = q.suspicion[tid] == null ? 0.3 : q.suspicion[tid];
    const boost = real ? 0.80 : 0.24;                 // الادعاء الكدب بيأثر بس أضعف بكتير
    q.suspicion[tid] = Math.max(cur, Math.min(0.95, 0.3 + boost * (0.6 + 0.4 * lv.mem)));
  });
  // ادعاءين متعارضين = واحد فيهم كدّاب: الشك بيرجع على المدّعيين
  const detClaims = (S.claims || []).filter(c => c.day === S.day);
  if (detClaims.length >= 2) {
    const ids = [...new Set(detClaims.map(c => c.by))];
    if (ids.length >= 2) {
      ids.forEach(id => {
        S.players.forEach(q => {
          if (q.id === id || !q.alive) return;
          const cur = q.suspicion[id] == null ? 0.3 : q.suspicion[id];
          q.suspicion[id] = Math.min(1.6, cur + 0.30 * lv.mem);   // مدّعي متعارض = مشكوك
        });
      });
      try { log('الحكم: فيه أكتر من واحد بيقول إنه المحقق — المجلس لازم يحكم بنفسه.', 'ادعاء'); } catch (e) {}
    }
  }
}
function speakOne(p, muted) {
  if (!p || !p.alive) return;
  if (p.id === muted) return;   // سطر المسكّت بيتكتب مرة واحدة الصبح (resolveNight)
  // مافيا بتدّعي إنها المحقق (كدبة) عشان توجّه التصويت
  try {
    if (ROLES[p.role] && ROLES[p.role].team === 'mafia' && !p.claimedDet) {
      const lv = aiLv();
      const goods = alivePlayers().filter(q => q.id !== p.id && ROLES[q.role] && ROLES[q.role].team === 'good');
      if (goods.length && Math.random() < 0.05 + 0.12 * lv.coord) {
        const t = goods[Math.floor(Math.random() * goods.length)];
        p.claimedDet = true;
        say(p, `أنا المحقق، وكشفت <b>${t.name}</b> — من المافيا.`);
        t.heat = (t.heat || 0) + 2;
        claimPush(p, t.id, false);
        return;
      }
    }
  } catch (e) {}
  // المحقق البوت بيفضح اللي كشفه — ده اللي بيوازن اللعبة
  if (p.role === 'detective' && !p.revealed) {
    const known = Object.entries(p.checks || {}).filter(([id, isM]) => isM && byId(+id) && byId(+id).alive);
    if (known.length) {
      const tid = +known[0][0], tt = byId(tid);
      p.revealed = true;
      if (p.isHuman) { try { bumpStat('detectiveHits'); } catch (e) {} }
      say(p, `أنا المحقق، وكشفت <b>${tt.name}</b> — من المافيا.`);
      try { claimPush(p, tid, true); } catch (e) {}
      S.players.forEach(q => {
        if (q.id !== p.id && q.id !== tid) q.suspicion[tid] = Math.max(q.suspicion[tid] || 0.3, 0.9);
      });
      tt.heat = (tt.heat || 0) + 3;
      bumpSuspicion(p, tid, 0.4);
      S.publicAccused = tid;                 // البلد بتمشي ورا الدليل
      return;
    }
  }
  const res = botLine(p);
  if (!res) return;
  let html = res.text;
  if (res.name) html = html.split(res.name).join('<b>' + res.name + '</b>');
  say(p, html);
  const t = res.targetId != null ? byId(res.targetId) : null;
  if (t && t.id !== p.id) {
    if (res.kind === 'accuse' || res.kind === 'press' || res.kind === 'quiet') {
      bumpSuspicion(p, t.id, 0.12); t.heat = (t.heat || 0) + 1; p.accusedWho = t.id;
      aiNote(p.id, t.id, 'acc');
      S.lastAccusedName = t.name;
    } else if (res.kind === 'defend') {
      bumpSuspicion(p, t.id, -0.06); p.defends = t.id;
      aiNote(p.id, t.id, 'def');
    } else if (res.kind === 'agree') {
      bumpSuspicion(p, t.id, -0.08); p.defends = t.id;
      aiNote(p.id, t.id, 'def');
    }
  }
  // اعتراض صريح على اللي قبله — إشارة مسجّلة قبل التصويت
  try {
    if (S.lastSpeakerId != null && S.lastSpeakerId !== p.id && Math.random() < 0.45) {
      const prev = byId(S.lastSpeakerId);
      if (prev && prev.alive) {
        const lv = aiLv();
        const doubt = Math.random() < 0.55;
        if (doubt) {
          say(p, `${prev.name}، كلامك مش مقنع.`);
          aiNote(p.id, prev.id, 'acc');
          S.players.forEach(q => { if (q.id !== p.id && q.id !== prev.id) q.suspicion[prev.id] = Math.min(1.6, (q.suspicion[prev.id] ?? 0.3) + 0.06 * lv.mem); });
        } else {
          say(p, `أنا مع كلام ${prev.name}.`);
          aiNote(p.id, prev.id, 'def');
        }
      }
    }
  } catch (e) {}
  S.lastSpeakerId = p.id;
  S.lastSpeaker = p.name;
}

function humanTurn() {
  if (!S.discussing) return;
  if (!me().alive) { turnClockEnd(); return voting(); }
  if (S.mutedToday === S.myId) {
    turnClock('مسكّت — مش هتتكلم', TURN_MS_HUMAN, () => voting());
    setActions([{ label: 'للتصويت', cls: 'ghost', onClick: () => { turnClockEnd(); voting(); } }]);
    hint('انت مسكّت النهاردة — تقدر تسمع بس');
    return;
  }
  turnClock('دورك — ' + Math.round(pt('discussion')) + ' ث', pt('discussion') * 1000, () => { hint('خلص وقتك، للتصويت'); voting(); });
  setActions([
    { label: 'اتهم حد', cls: 'primary', onClick: () => { turnClockEnd(); accusePick(); } },
    { label: 'اسكت واسمع', cls: 'ghost', onClick: () => { turnClockEnd(); voting(); } },
  ]);
  hint('دورك: تقدر تتهم حد أو تسكت');
}


/* ============================== BOT BRAIN ==============================
   ذاكرة البوتات: مين اتهم مين، مين دافع عن مين، ومين كلامه طلع صح.
   المستوى بيحدد قد إيه البوت بيعتمد على الذاكرة، وقد إيه بيرمي عشوائي. */
const AI_LEVELS = {
  easy:   { noise: 0.42, mem: 0.18, follow: 0.22, coord: 0.05 },
  medium: { noise: 0.22, mem: 0.38, follow: 0.55, coord: 0.65 },
  hard:   { noise: 0.09, mem: 0.62, follow: 0.30, coord: 0.95 },
};
const AI_LABEL = { easy: 'سهل', medium: 'متوسط', hard: 'صعب' };
function aiLv() { return AI_LEVELS[SETTINGS.ai] || AI_LEVELS.medium; }
// سجلّ الذاكرة: S.aiMem[اللي اتكلم][acc/def][اللي اتكلم عليه] = عدد المرات
function aiMemOf(pid) {
  S.aiMem = S.aiMem || {};
  const m = S.aiMem[pid] = S.aiMem[pid] || { acc: {}, def: {} };
  m.acc = m.acc || {}; m.def = m.def || {};
  return m;
}
function aiNote(pid, targetId, kind) {
  if (pid == null || targetId == null || pid === targetId) return;
  const m = aiMemOf(pid);
  const bucket = kind === 'def' ? m.def : m.acc;
  bucket[targetId] = (bucket[targetId] || 0) + 1;
}
// كم مرة ده اتهم ده / دافع عنه
function aiCount(pid, targetId, kind) {
  const m = S.aiMem && S.aiMem[pid];
  if (!m) return 0;
  return ((kind === 'def' ? m.def : m.acc) || {})[targetId] || 0;
}
// اللي خرج وطلع مافيا: اللي دافع عنه بيتشك فيه، واللي اتهمه بيكسب ثقة
function aiApplyReveal(deadId, isMafia) {
  const lv = aiLv();
  if (!S.aiMem) return;
  const alive = S.players.filter(p => p.alive && p.id !== deadId);
  S.players.forEach(p => {
    if (p.id === deadId) return;
    const defs = aiCount(p.id, deadId, 'def'), accs = aiCount(p.id, deadId, 'acc');
    if (!defs && !accs) return;
    alive.forEach(q => {
      if (q.id === p.id || !q.suspicion) return;
      const cur = q.suspicion[p.id] == null ? 0.3 : q.suspicion[p.id];
      let d = 0;
      if (isMafia && defs) d += 0.16 * defs * lv.mem;        // دافع عن مافيا = مشكوك
      if (isMafia && accs) d -= 0.14 * accs * lv.mem;        // كان بيحاصرها = ثقة
      if (!isMafia && accs) d += 0.10 * accs * lv.mem;       // اتهم بريء = بيسوء ظنّه
      q.suspicion[p.id] = Math.max(0, Math.min(1.6, cur + d));
    });
  });
}
// درجة الاهتمام لهدف: ذاكرة + خوف من اللي بيهاجمك + كلامه النهاردة
function aiSig(id) {
  S.sig = S.sig || {};
  return (S.sig[id] = S.sig[id] || { vM: 0, vG: 0, defM: 0 });
}
function aiScoreFor(p, c) {
  const lv = aiLv();
  let s = (p.suspicion[c.id] == null ? 0.3 : p.suspicion[c.id]);
  s += (c.heat || 0) * 0.12;
  s += aiCount(c.id, p.id, 'acc') * 0.22 * lv.mem;   // ده بيهاجمني = خطر عليّا
  s -= aiCount(c.id, p.id, 'def') * 0.10 * lv.mem;   // ده دافع عني
  if (S.publicAccused === c.id) s += 0.35 * lv.mem;  // البلد بتمشي ورا الدليل
  const g = S.sig && S.sig[c.id];
  if (g) {
    s += g.defM * 0.45 * lv.mem;                     // دافع عن مافيا اتكشفت
    if (lv.mem >= 0.38) s += g.vG * 0.22 * lv.mem;   // صوّت على صالح اتعدم
    if (lv.mem >= 0.60) {                            // hard بس: سجل تصويت كامل
      s += g.vM * -0.34 * lv.mem;
      s += g.vG * 0.26 * lv.mem;
    }
  }
  if (lv.mem > 0.5 && c.said === 0) s += 0.06;       // الصعب بيلاحظ الساكت
  return s;
}

function bumpSuspicion(from, targetId, amount) {
  S.players.forEach(p => {
    if (p.id === from.id || p.id === targetId) return;
    if (p.suspicion[targetId] != null) p.suspicion[targetId] += amount * (0.5 + Math.random());
  });
}

/* مرحلة تبرير المرشح (٣٠ ث) ومرحلة التعقيب (١٥ ث مرة واحدة في اليوم) */
function justifyPhase(target, done) {
  const t = target || null;
  try { judgeSay('تبرير المرشح… ' + (t ? t.name : ''), 1900); } catch (e) {}
  if (t && !t.isHuman) { setTimeout(() => { try { speakOne(t); } catch (e) {} }, 500); }
  else {
    setActions([{ label: 'خلّصت التبرير', cls: 'ghost', onClick: () => { setActions([]); turnClockEnd(); done(); } }]);
  }
  turnClock('تبرير: ' + (t ? t.name : '—'), Math.max(2, pt('accuse')) * 1000, () => { setActions([]); done(); });
}
function replyPhase(target, done) {
  const t = target || null;
  if (S.repliedToday) return done();          // مرة واحدة بس في اليوم
  S.repliedToday = true;
  try { judgeSay('تعقيب… ' + (t ? t.name : ''), 1500); } catch (e) {}
  if (t && !t.isHuman) { setTimeout(() => { try { speakOne(t); } catch (e) {} }, 450); }
  else {
    setActions([{ label: 'خلّصت التعقيب', cls: 'ghost', onClick: () => { setActions([]); turnClockEnd(); done(); } }]);
  }
  turnClock('تعقيب: ' + (t ? t.name : '—'), Math.max(2, pt('reply')) * 1000, () => { setActions([]); done(); });
}

function accusePick() {
  try { SFX.accuse(); } catch (e) {}
  if (me() && ROLES[me().role] && ROLES[me().role].team === 'judge') { voting(); return; }   // الحكم مايتهمش
  askTarget('اتهام', 'اختار مين تشك فيه قدام المجلس.', p => p.id !== S.myId && p.alive, (t) => {
    if (t) {
      say(me(), `أنا شاكك في <b>${t.name}</b>. عايز أسمع دفاعه.`);
      bumpSuspicion(me(), t.id, 0.25); aiNote(me().id, t.id, 'acc'); try { haptic('accuse'); } catch (e) {}
      justifyPhase(t, () => replyPhase(t, () => voting()));
      return;
    }
    voting();
  }, { skipLabel: 'مش هتهم حد' });
}

function voting(onlyIds) {
  if (S.votingNow) return;           // تصويت واحد بس في اليوم
  S.votingNow = true;
  turnClockEnd();
  const allowed = onlyIds && onlyIds.length ? new Set(onlyIds) : null;   // إعادة تصويت: المتعادلين بس
  judgeSay(jline('vote'), 2000);
  try { $('log').classList.remove('on'); } catch (e) {}   // اللوج يتطوى وقت التصويت
  const alive = alivePlayers();
  const tally = {};
  S.voteMap = {};
  const avgHeat = (q) => {
    const o = alive.filter(x => x.id !== q.id);
    if (!o.length) return 0;
    return o.reduce((a, x) => a + (x.suspicion[q.id] ?? 0.3), 0) / o.length;
  };
  const muteBlocksVote = SETTINGS.silencerBlocksVote && S.mutedToday != null && byId(S.mutedToday) && byId(S.mutedToday).alive;
  if (muteBlocksVote) log(`الحكم: <b>${byId(S.mutedToday).name}</b> مسكّت — مش هيصوّت النهاردة كمان.`, 'مسكّت');
  const mafiaSide = alive.filter(p => ROLES[p.role].team === 'mafia' && !p.isHuman);
  const mafiaIds = new Set(mafiaSide.map(p => p.id));
  // المافيا بتنسّق: هدف واحد للفريق كله = الصالح اللي عليه أعلى قلق عام
  let bloc = null;
  if (mafiaSide.length) {
    const goods = alive.filter(p => ROLES[p.role].team === 'good' && (!allowed || allowed.has(p.id)));
    goods.sort((a, b) => (avgHeat(b) + (b.heat || 0) * 0.05) - (avgHeat(a) + (a.heat || 0) * 0.05));
    bloc = goods[0] || null;
  }
  S.abstains = 0;
  const order = alive.slice();
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const tt = order[i]; order[i] = order[j]; order[j] = tt; }
  order.forEach(p => {
    let target = null;
    if (p.isHuman) return;
    if (muteBlocksVote && p.id === S.mutedToday) return;
    if (mafiaIds.has(p.id)) {
      // مع الفريق، وأحياناً صوت عشوائي على صالح عشان مايبانوش منظمين أوي
      if (bloc && Math.random() > 0.3) target = bloc;      // ٣٠٪ تذبذب — مش كتلة ماسكة كل مرة
      else {
        const safe = alive.filter(q => q.id !== p.id && !mafiaIds.has(q.id) && (!allowed || allowed.has(q.id)));
        target = safe.length ? safe[Math.floor(Math.random() * safe.length)] : null;
      }
    } else {
      // المحقق بيصوّت على اللي كشفه
      if (p.role === 'detective') {
        const known = Object.entries(p.checks || {}).filter(([id, isM]) => isM && byId(+id) && byId(+id).alive);
        if (known.length) {
          const tt = byId(+known[0][0]);
          tally[tt.id] = (tally[tt.id] || 0) + 1;
          log(`<b>${p.name}</b> صوّت لـ<b>${tt.name}</b>.`);
          return;
        }
      }
      // فيه دليل معلن؟ البلد بتمشي معاه
      if (S.publicAccused != null && S.publicAccused !== p.id && byId(S.publicAccused)?.alive &&
          (!allowed || allowed.has(S.publicAccused)) && Math.random() < 0.8) {
        target = byId(S.publicAccused);
        tally[target.id] = (tally[target.id] || 0) + 1;
        log(`<b>${p.name}</b> صوّت لـ<b>${target.name}</b>.`);
        return;
      }
      const cands = alive.filter(q => q.id !== p.id && (!allowed || allowed.has(q.id)));
      if (!cands.length) return;                      // مفيش حد يتصوّت عليه
      // «القطيع»: الصالحين بيميلوا يمشوا مع اللي صوته بيكسب، زي اللعب الحقيقي
      const lead = Object.entries(tally).sort((a, b) => b[1] - a[1])[0];
      const leadId = lead && lead[1] >= 1 ? +lead[0] : -1;
      const _lv = aiLv();
      const scored = cands.map(c => ({ c, s: aiScoreFor(p, c) + (c.id === leadId ? 0.62 * _lv.follow : 0) + Math.random() * _lv.noise }));
      scored.sort((a, b) => b.s - a.s);
      if (scored.length > 1) {
        const gap = scored[0].s - scored[1].s;
        const noInfo = (S.day === 1) && S.publicAccused == null && !(S.claims && S.claims.length);
        if (noInfo && Math.random() < 0.55 + 0.35 * _lv.mem) { S.abstains = (S.abstains || 0) + 1; return; }   // اليوم الأول من غير دليل: امتناع
        const sureTop = (S.publicAccused != null && scored[0].c.id === S.publicAccused) || scored[0].s > 0.62;
        const gapT = 0.05 + 0.04 * _lv.mem, sT = 0.50 - 0.15 * _lv.mem, pA = 0.45 + 0.30 * _lv.mem;
        if (!sureTop && gap < gapT && scored[0].s < sT && Math.random() < pA) { S.abstains = (S.abstains || 0) + 1; return; }
      }
      target = scored[0].c;
    }
    if (!target) return;
    tally[target.id] = (tally[target.id] || 0) + 1;
    S.voteMap[p.id] = target.id;
    log(`<b>${p.name}</b> صوّت لـ<b>${target.name}</b>.`);
  });
  // أصوات اللاعبين الأونلاين — المضيف بيحسبها مع باقي الأصوات
  Object.entries(NETVOTES).forEach(([from, v]) => {
    // القاعدة: اللي خرج من اللعبة مايصوّتش — ولا المسكّت لو الورقة بتمنعه
    const voter = S.players.find(q => q.peerId === from);
    if (!voter || !voter.alive) return;
    if (muteBlocksVote && voter.id === S.mutedToday) return;
    const t = byId(v.id);
    if (!t || !t.alive) return;
    if (allowed && !allowed.has(t.id)) return;
    tally[t.id] = (tally[t.id] || 0) + 1;
    S.voteMap[from] = t.id;
    log(`<b>${v.name || 'لاعب أونلاين'}</b> صوّت لـ<b>${t.name}</b>.`);
  });
  if (me().alive && ROLES[me().role].team !== 'judge' && !(muteBlocksVote && S.mutedToday === S.myId)) {
    askTarget('تصويتك', 'اختار مين تخرجه من المجلس.', p => p.id !== S.myId && p.alive && (!allowed || allowed.has(p.id)), (t) => {
      if (t) { tally[t.id] = (tally[t.id] || 0) + 1; try { haptic('vote'); } catch (e) {} log(`<b>${me().name}</b> صوّت لـ<b>${t.name}</b>.`); }
      finishVote(tally);
    }, { skipLabel: 'ممتنع' });
    return;
  }
  finishVote(tally);
}

function finishVote(tally) {
  try { SFX.vote(); } catch (e) {}
  try {
    const votersN = Math.max(1, alivePlayers().length - 1);
    if ((S.abstains || 0) * 2 > votersN) {
      log('الحكم: أغلبية المجلس امتنعت — مفيش إعدام النهاردة.', 'تصويت');
      endDayNoExecution('أغلبية امتنعت.');
      return;
    }
  } catch (e) {}
  try {
    S.voteHist = S.voteHist || { t: 0, m: 0 };
    Object.entries(S.voteMap || {}).forEach(([v, tid]) => {
      const tt = byId(+tid); if (!tt || !ROLES[tt.role]) return;
      S.voteHist.t++; if (ROLES[tt.role].team === 'mafia') S.voteHist.m++;
    });
  } catch (e) {}
  const entries = Object.entries(tally).map(([id, v]) => ({ id: +id, v })).sort((a, b) => b.v - a.v);
  if (!entries.length) { endDayNoExecution('محدش صوّت.'); return; }
  const top = entries[0];
  const tied = entries.filter(e => e.v === top.v);
  let target = byId(top.id);
  if (tied.length > 1) {
    const mayor = SETTINGS.mayorTiebreak ? alivePlayers().find(p => p.role === 'mayor') : null;
    if (mayor && mayor.isHuman) {
      log(`الحكم: تعادل — والعمدة <b>${mayor.name}</b> بيختار مين يدخل الدفاع.`, 'تصويت');
      askTarget('العمدة يكسر التعادل', 'اختار مين يدخل الدفاع.', p2 => tied.some(e => e.id === p2.id), (t2) => {
        const chosen = t2 || byId(tied[0].id);
        if (chosen) showDefense(chosen, pt('tieDefend'));
        else endDayNoExecution('محدش دخل الدفاع.');
      }, { skipLabel: 'الأول في التعادل' });
      return;
    }
    if (mayor) {
      target = byId(tied[Math.floor(Math.random() * tied.length)].id);
      log(`الحكم: تعادل — والعمدة <b>${mayor.name}</b> كسر التعادل.`, 'تصويت');
    } else if (!S.revoted) {
      // القاعدة: تعادل → إعادة تصويت بين المتعادلين بس، ولو فضل التعادل محدش يخرج
      S.revoted = true;
      const ids = tied.map(e => e.id);
      const names = ids.map(i => (byId(i) ? byId(i).name : '؟')).join(' و ');
      log(`الحكم: تعادل بين ${names} — إعادة تصويت بينهم بس.`, 'تصويت');
      judgeSay(`تعادل. إعادة تصويت بين ${names} بس.`);
      S.votingNow = false;                 // نسمح بتصويت تاني في نفس اليوم
      setTimeout(() => voting(ids), 1000);
      return;
    } else {
      log('الحكم: التعادل اتكرر — محدش هيخرج النهاردة.', 'تصويت');
      judgeSay('التعادل اتكرر. محدش هيخرج النهاردة.');
      endDayNoExecution(null);
      return;
    }
  }
  showDefense(target);
}

function showDefense(target, secs) {
  try { SFX.accuse(); } catch (e) {}
  clearDefTimer();
  const card = $('modalCard');
  card.innerHTML = `<h2>دفاع أخير: ${target.name}</h2>
    <p id="defLine" class="muted">…</p>
    <div class="defbar"><span id="defBar"></span></div>
    <p id="defClock" class="muted defclock">متبقي ${secs || pt('defend')} ثانية للدفاع</p>
    <div class="row" style="justify-content:flex-end">
      <button class="ghost" id="defKeep">خلّص الدفاع — للتصويت النهائي</button>
    </div>`;
  showScreen('modal');
  startDefTimer(card, secs);
  const others = alivePlayers().filter(q => q.id !== target.id);
  const b = others[Math.floor(Math.random() * others.length)];
  // المسكّت مش بيدافع عن نفسه (زي الدليل: يمنع من الكلام والدفاع)
  const line = (S.mutedToday === target.id)
    ? 'مسكّت — الحكم منعه من الكلام، فمش هيدافع النهاردة.'
    : LINES.defend[Math.floor(Math.random() * LINES.defend.length)].replace('{b}', b ? b.name : 'حد تاني');
  setTimeout(() => {
    const dl = card.querySelector('#defLine');
    if (dl) dl.textContent = `${target.name}: ${line}`;
  }, 350);
  let defDecided = false;
  card.querySelector('#defKeep').onclick = () => {
    if (defDecided) return; defDecided = true;
    clearDefTimer(); showScreen('modal', false); finalVote(target);
  };
}

// التصويت النهائي بعد الدفاع: إعدام / إبقاء — الحي بس بيصوّت، والميت والمسكّت ممنوعين
function finalVote(target) {
  const muteBlocksVote = SETTINGS.silencerBlocksVote && S.mutedToday != null;
  const voters = alivePlayers().filter(q => q.id !== target.id && !(muteBlocksVote && q.id === S.mutedToday));
  const others = alivePlayers().filter(x => x.id !== target.id);
  const base = others.length ? others.reduce((a, x) => a + (x.suspicion[target.id] ?? 0.3), 0) / others.length : 0.3;
  const heat = base + (target.heat || 0) * 0.08;
  const isM = !!(ROLES[target.role] && ROLES[target.role].team === 'mafia');
  let out = 0, keep = 0;
  voters.filter(q => !q.isHuman).forEach(q => {
    let sc = heat + Math.random() * 0.2;
    if (ROLES[q.role] && ROLES[q.role].team === 'mafia') sc = isM ? sc - 0.45 : sc + 0.25;   // المافيا بتدافع عن نفسها
    if (q.role === 'detective' && q.checks && q.checks[target.id] === true) sc += 0.6;
    if (sc >= 0.5) out++; else keep++;
  });
  const humanVoter = voters.find(q => q.isHuman);
  const finish = (hv) => {
    if (hv === true) out++; else if (hv === false) keep++;
    log(`الحكم: التصويت النهائي على <b>${target.name}</b> — <b>${AR(out)}</b> إعدام و<b>${AR(keep)}</b> إبقاء.`, 'تصويت');
    if (out > keep) executeDecision(target);
    else endDayNoExecution(`المجلس صوّت على إبقاء <b>${target.name}</b>.`);
  };
  if (humanVoter) {
    const card = $('modalCard');
    card.innerHTML = `<h2>التصويت النهائي: ${target.name}</h2>
      <p class="muted">دفع عن نفسه. المجلس يصوّت دلوقتي: إعدام ولا إبقاء؟</p>
      <div class="row" style="justify-content:flex-end">
        <button class="ghost" id="finKeep">إبقاء</button>
        <button class="danger" id="finOut">إعدام</button>
      </div>`;
    showScreen('modal');
    let d = false;
    card.querySelector('#finKeep').onclick = () => { if (d) return; d = true; showScreen('modal', false); finish(false); };
    card.querySelector('#finOut').onclick = () => { if (d) return; d = true; showScreen('modal', false); finish(true); };
    return;
  }
  finish(null);
}

function executeDecision(target) {
  log(`الحكم: المجلس صوّت لإخراج <b>${target.name}</b>.`, 'تصويت');
  judgeSay(`المجلس قرر يخرّج ${target.name}.`);
  try {
    const wasM = !!(ROLES[target.role] && ROLES[target.role].team === 'mafia');
    Object.entries(S.voteMap || {}).forEach(([voter, tgt]) => {
      const v = byId(+voter); if (!v) return;
      if (+tgt === target.id) { if (wasM) aiSig(v.id).vM++; else aiSig(v.id).vG++; }
    });
    if (wasM) {
      Object.keys(S.aiMem || {}).forEach(pid => {
        const m = S.aiMem[pid]; if (!m || !m.def) return;
        if ((m.def[target.id] || 0) > 0) aiSig(+pid).defM += m.def[target.id];
      });
    }
  } catch (e) {}
  // ادعاء كدب اتكشف: اللي وقف ورا إعدام صالح بيتفضح
  try {
    const wasM2 = !!(ROLES[target.role] && ROLES[target.role].team === 'mafia');
    if (!wasM2 && S.claims && S.claims.length) {
      S.claims.filter(c => c.target === target.id && !c.real).forEach(c => {
        const cl = byId(c.by);
        if (!cl || !cl.alive) return;
        S.players.forEach(q => {
          if (q.id === cl.id) return;
          q.suspicion[cl.id] = Math.max(q.suspicion[cl.id] || 0.3, 0.95);
        });
        cl.heat = (cl.heat || 0) + 3;
        try { log(`الحكم: <b>${cl.name}</b> كان بيقول إنه كشف <b>${target.name}</b> — وطلع صالح.`, 'ادعاء'); } catch (e) {}
      });
    }
  } catch (e) {}
  // طلع مافيا؟ اللي ما صوّتش عليه بقت مشكوك فيها
  if (ROLES[target.role] && ROLES[target.role].team === 'mafia') {
    Object.entries(S.voteMap || {}).forEach(([voter, tgt]) => {
      const v = byId(+voter);
      if (v && v.alive && +tgt !== target.id) bumpSuspicion(v, v.id, 0.14);
    });
  }
  killPlayer(target.id, () => {
    try { refreshVisuals(); aliveChip(); } catch (e) { try { console.error('post-exec visuals', e && e.message); } catch (_) {} }
    let won = false;
    try { won = checkWin(); } catch (e) { try { console.error('checkWin(vote)', e && e.message); } catch (_) {} }
    if (!won) nextNight();
  });
}

let NET_SEATS = null;   // كراسي الغرفة الأونلاين: [{id, name, role}]
const NETVOTES = {};   // أصوات اللاعبين الأونلاين (بتوصل من المضيف)
// كرسي أونلاين ليه جهاز؟ بنسأله هو بدل ما البوت يلعب بداله
function isRemoteSeat(p) { return !!(p && p.peerId && !p.isHuman); }
function askRemoteSeat(p, kind, label, desc, list) {
  return new Promise((resolve) => {
    try {
      if (!p || !p.peerId || !window.__netAsk) return resolve(null);
      const options = (list || []).map(q => ({ id: q.id, name: q.name }));
      window.__netAsk(p.peerId, { kind, label, desc, options }).then(v => resolve(v == null ? null : +v)).catch(() => resolve(null));
    } catch (e) { resolve(null); }
  });
}
let defTimerId = null;
function clearDefTimer() {
  if (defTimerId) { clearTimeout(defTimerId); defTimerId = null; }
}
function startDefTimer(card, secs) {
  clearDefTimer();
  const bar = card.querySelector('#defBar');
  const clock = card.querySelector('#defClock');
  const keep = card.querySelector('#defKeep');
  const total = Math.max(1, secs || pt('defend')) * 1000;   // ms — كان بيعد بالملي ثانية فكان بيخلص فورًا
  const stepMs = FAST_TIMERS ? 1 : 200;
  const deadline = Date.now() + total;
  let left = total, done = false;
  const paint = () => {
    left = Math.max(0, deadline - Date.now());
    if (bar) bar.style.width = Math.max(0, Math.min(100, (left / total) * 100)).toFixed(1) + '%';
    if (clock) {
      clock.textContent = left > 0 ? `متبقي ${Math.ceil(left / 1000)} ثانية للدفاع` : 'خلص وقت الدفاع';
      clock.classList.toggle('warn', left <= 10000);
    }
  };
  paint();
  const tickFn = () => {
    if (done) return;
    if (Date.now() >= deadline) {
      done = true; clearDefTimer(); paint();
      if (keep && keep.onclick) keep.onclick();
      return;
    }
    paint();
    defTimerId = setTimeout(tickFn, stepMs);
  };
  defTimerId = setTimeout(tickFn, stepMs);
}

function endDayNoExecution(msg) {
  try { if (msg) { log('الحكم: ' + msg, 'تصويت'); judgeSay(msg.replace(/<[^>]+>/g, '')); } } catch (e) { try { console.error('endDay msg', e && e.message); } catch (_) {} }
  let won = false;
  try { won = checkWin(); } catch (e) { try { console.error('checkWin(noExec)', e && e.message); } catch (_) {} }
  if (!won) nextNight();
}

function nextNight() {
  S.discussing = false; S.votingNow = false;   // يوم جديد: نفتح النقاش والتصويت من جديد
  Object.keys(NETVOTES).forEach(k => delete NETVOTES[k]);
  S.day++; S.night++;
  setActions([]);
  hint('الليل رجع تاني…');
  setTimeout(() => startNight(), 700);
}

/* ============================== WIN ============================== */

/* ============================== PLAYER STATS + ACHIEVEMENTS ============================== */
const STATS_KEY = 'el6_stats';
const ACH = [
  { id: 'first',      t: 'أول جولة',      d: 'لعبت أول جولة كاملة',        f: st => st.games >= 1 },
  { id: 'firstwin',   t: 'أول فوز',       d: 'كسبت جولة',                  f: st => st.wins >= 1 },
  { id: 'citizen',    t: 'مواطن صالح',    d: 'كسبت جولة كمواطن',           f: st => (st.roles.citizen || {}).w >= 1 },
  { id: 'doctor',     t: 'إيد الطبيب',    d: 'نجّيت حد كطبيب',             f: st => st.doctorSaves >= 1 },
  { id: 'detective',  t: 'عين المحقق',    d: 'كشفت مافيا كمحقق',           f: st => st.detectiveHits >= 1 },
  { id: 'mafia',      t: 'وش المافيا',    d: 'كسبت جولة كمافيا',           f: st => st.mafiaWins >= 1 },
  { id: 'five',       t: 'خمس جولات',     d: 'لعبت ٥ جولات',               f: st => st.games >= 5 },
  { id: 'ten',        t: 'عشر جولات',     d: 'لعبت ١٠ جولات',              f: st => st.games >= 10 },
  { id: 'streak',     t: 'ثلاثة ورا بعض', d: '٣ انتصارات متتالية',          f: st => (st.bestStreak || 0) >= 3 },
];
function statsDefault() {
  return { games: 0, wins: 0, streak: 0, bestStreak: 0, roles: {}, ach: [], doctorSaves: 0, detectiveHits: 0, mafiaWins: 0 };
}
function loadStats() {
  try {
    const raw = JSON.parse(localStorage.getItem(STATS_KEY) || '{}');
    const st = Object.assign(statsDefault(), raw || {});
    st.roles = st.roles || {}; st.ach = st.ach || [];
    return st;
  } catch (e) { return statsDefault(); }
}
function saveStats(st) { try { localStorage.setItem(STATS_KEY, JSON.stringify(st)); } catch (e) {} }
function bumpStat(key, n) {
  const st = loadStats(); st[key] = (st[key] || 0) + (n == null ? 1 : n); saveStats(st); checkAch(st); drawStatsPanel();
}
// بتتحسب مرة واحدة في آخر الجولة
function recordGame(team, meP) {
  if (S.__statDone) return;
  S.__statDone = true;
  const st = loadStats();
  const role = meP ? meP.role : null;
  const myTeam = role && ROLES[role] ? ROLES[role].team : null;
  const win = myTeam === team;
  st.games++;
  if (win) { st.wins++; st.streak = (st.streak || 0) + 1; st.bestStreak = Math.max(st.bestStreak || 0, st.streak); }
  else st.streak = 0;
  if (role) {
    st.roles[role] = st.roles[role] || { g: 0, w: 0 };
    st.roles[role].g++; if (win) st.roles[role].w++;
    if (win && myTeam === 'mafia') st.mafiaWins = (st.mafiaWins || 0) + 1;
  }
  saveStats(st);
  checkAch(st);
  drawStatsPanel();
}
function checkAch(st) {
  const fresh = [];
  ACH.forEach(a => { if (!st.ach.includes(a.id) && a.f(st)) { st.ach.push(a.id); fresh.push(a); } });
  if (fresh.length) {
    saveStats(st);
    fresh.forEach((a, i) => setTimeout(() => { try { toastAch(a); } catch (e) {} }, 400 + i * 1400));
    try { SFX.confirmClick(); } catch (e) {}
  }
  return fresh;
}
function toastAch(a) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = 'إنجاز جديد: ' + a.t;
  el.classList.add('on');
  clearTimeout(el._at);
  el._at = setTimeout(() => el.classList.remove('on'), 2600);
}
function drawStatsPanel() {
  const host = document.getElementById('startScreen');
  if (!host) return;
  let box = document.getElementById('statsPanel');
  if (!box) {
    box = document.createElement('div');
    box.id = 'statsPanel'; box.className = 'card'; box.style.marginTop = '10px'; box.style.padding = '10px 12px';
    host.appendChild(box);
  }
  const st = loadStats();
  const pct = st.games ? Math.round((st.wins / st.games) * 100) : 0;
  const roleName = r => (ROLES[r] && ROLES[r].name) || r;
  const roleRows = Object.keys(st.roles).filter(r => st.roles[r] && st.roles[r].g)
    .sort((a, b) => st.roles[b].g - st.roles[a].g)
    .map(r => `<div class="li"><span>${roleName(r)}</span><span class="tag">${AR(st.roles[r].w)} / ${AR(st.roles[r].g)}</span></div>`).join('');
  const achChips = ACH.map(a => {
    const got = st.ach.includes(a.id);
    return `<span class="tag ${got ? 'good' : ''}" style="opacity:${got ? 1 : 0.38};margin:3px 2px" title="${a.d}">${got ? '★ ' : '☆ '}${a.t}</span>`;
  }).join('');
  box.innerHTML = `<div class="muted" style="margin-bottom:6px">سجلّك</div>
    <div class="row" style="justify-content:space-between;font-size:13px;margin-bottom:6px">
      <span>جولات: <b>${AR(st.games)}</b></span>
      <span>انتصارات: <b>${AR(st.wins)}</b></span>
      <span>نسبة الفوز: <b>${AR(pct)}٪</b></span>
    </div>
    ${roleRows ? `<div class="list" style="margin-bottom:6px">${roleRows}</div>` : ''}
    <div class="muted" style="margin:6px 0 4px">إنجازات (${AR(st.ach.length)}/${AR(ACH.length)})</div>
    <div class="row" style="flex-wrap:wrap;justify-content:flex-start">${achChips}</div>`;
}

function checkWin() {
  const m = mafiaAlive().length, g = goodAlive().length;
  if (m === 0) { endGame('good'); return true; }
  if (m >= g) { endGame('mafia'); return true; }
  return false;
}

function endGame(team) {
  try { clearSave(); } catch (e) {}
  try { $('modalCard').classList.add('compact'); } catch (e) {}
  S.winner = team;
  // شاشة النتيجة: مفيش حكم ولا شريط حكم
  try { const hud = document.getElementById('judgeHud'); if (hud) hud.style.display = 'none'; } catch (e) {}
  try { const jb = document.getElementById('judgeBanner'); if (jb) { jb.style.display = 'none'; jb.style.opacity = '0'; } } catch (e) {}
  try { SFX.reveal(); } catch (e) {}
  judgeSay(team === 'mafia' ? jline('winMafia') : jline('winGood'), 2200);
  try { team === 'mafia' ? SFX.winMafia() : SFX.winGood(); } catch (e) {}
  S.over = true;
  setActions([]);
  // شاشة النتيجة لازم تبان فوق مشهد العين — ننضّف الـoverlay الأول
  try {
    document.querySelectorAll('.eyes-scene').forEach(el => {
      el.classList.remove('on', 'closed', 'waking');
      el.style.display = 'none';
      el.style.zIndex = '0';
    });
  } catch (e) {}
  const card = $('modalCard');
  const meP = me();
  const iWin = !!(meP && ROLES[meP.role] && ROLES[meP.role].team === team);
  try { recordGame(team, meP); } catch (e) { try { console.error('stats', e && e.message); } catch (_) {} }
  try { SFX.stopMusic(); (iWin ? SFX.win : SFX.lose)(); } catch (e) {}
  // كشف كامل: كل لاعب ودوره، والكسبان متلوّن
  const rows = S.players.map(p => {
    const r = ROLES[p.role] || { name: '؟', team: 'good' };
    const cls = 'res-tag ' + (r.team === 'mafia' ? 'tag mafia' : (r.team === 'judge' ? 'tag' : 'tag good'));
    const star = r.team === team ? ' ★' : '';
    const label = `${AR(p.id + 1)}. ${p.name}${p.isHuman ? ' (انت)' : ''}`;
    // الشطب بخط CSS جوّه خلية الاسم بس (مش <s> عشان مايعديش على الشارة)
    return `<div class="li res"><span class="res-name${p.alive ? '' : ' dead'}"><i class="nm-t">${label}</i></span><span class="${cls}">${r.name}${star}</span></div>`;
  }).join('');
  const mafiaCount = S.players.filter(p => ROLES[p.role].team === 'mafia').length;
  card.innerHTML = `<h2>${team === 'mafia' ? 'المافيا كسبت' : 'الصالحون كسبوا'}</h2>
    <p>${iWin ? 'ومبروك عليك، انت في الفريق الكسبان.' : 'الفريق التاني خد الجولة دي.'}</p>
    <p class="muted">اليوم ${AR(S.day)} — المافيا ${AR(mafiaCount)} من ${AR(S.players.length)} — ★ الفريق الكسبان</p>
    <div class="list res-list">${rows}</div>
    <div class="row" style="justify-content:flex-end">
      <button class="ghost" id="endRules">القوانين</button>
      <button class="primary" id="endAgain">جولة جديدة</button>
    </div>`;
  showScreen('modal');
  card.querySelector('#endAgain').onclick = () => { showScreen('modal', false); location.reload(); };
  card.querySelector('#endRules').onclick = showRules;
}

// ورقة الاتفاق: القواعد القابلة للتغيير قبل اللعب
const AGREE_ROWS = [
  ['revealOnExit', 'الحكم يعلن دور اللي خرج', 'مفتوحة: «خرج — كان (الطبيب)» · مقفولة: الاسم بس'],
  ['silencerBlocksVote', 'المسكّت يمنع التصويت كمان', 'مفتوحة: يمنع الكلام والتصويت · مقفولة: يمنع الكلام بس'],
  ['doctorSelf', 'الطبيب يحمي نفسه', 'مش ليلتين ورا بعض في الحالتين'],
  ['mayorTiebreak', 'العمدة يكسر التعادل', 'مقفولة: التعادل يروح لإعادة تصويت بين المتعادلين'],
];
function renderAgreement() {
  const box = $('agreeBody');
  if (!box) return;
  box.innerHTML = AGREE_ROWS.map(([key, label, sub]) => `
    <div class="agree-row">
      <div class="txt">${label}<span class="sub">${sub}</span></div>
      <button class="sw ${SETTINGS[key] ? 'on' : ''}" data-k="${key}" aria-label="${label}"><i></i></button>
    </div>`).join('');
  box.querySelectorAll('.sw').forEach(sw => {
    sw.onclick = () => {
      const k = sw.dataset.k;
      SETTINGS[k] = !SETTINGS[k];
      sw.classList.toggle('on', !!SETTINGS[k]);
      saveAgreement();
    };
  });
}
function openAgreement() {
  renderAgreement();
  showScreen('agreeScreen');
}
function wireAgreement() {
  if ($('btnAgreeDone')) $('btnAgreeDone').onclick = () => { saveAgreement(); showScreen('agreeScreen', false); showScreen('startScreen'); };
  if ($('btnAgreeReset')) $('btnAgreeReset').onclick = () => { Object.assign(SETTINGS, AGREEMENT_DEFAULTS); saveAgreement(); renderAgreement(); };
}


/* ============================== TUTORIAL (٦ خطوات) ============================== */
const TUT_KEY = 'el6_tut_done';
const TUT_STEPS = [
  { t: 'المجلس', art: 'table',
    x: 'ده المجلس: طاولة واحدة وكراسي بعدد اللاعبين. كل واحد بياخد شخصية وورقة سرية — محدش يشوف دور التاني. اقعد على كرسي فاضي وابدأ.' },
  { t: 'الليل', art: 'moon',
    x: 'بالليل الكل بيغمض عينيه. المافيا بس اللي بتصحى وتختار ضحية. الطبيب بيحمي واحد، والمحقق بيسأل عن واحد، والقناص بيسدد. اللي بيتضرب بيخرج الصبح.' },
  { t: 'النهار', art: 'sun',
    x: 'الصبح الكل بيفتح عينيه. الحكم بيعلن مين خرج، والمجلس بيبدأ يتكلم. دورك: اسمع كلام الناس — مين بيدافع عن مين، ومين بيسكت.' },
  { t: 'الاتهام والدفاع', art: 'speech',
    x: 'لما يحين دورك تقدر تتهم حد قدام الكل. المتهم بيسمع ويرد. من اللحظة دي الشك في المجلس بيتحرك — والمافيا بتحاول توجّه الاتهام على الصالحين.' },
  { t: 'التصويت', art: 'vote',
    x: 'بعد الكلام، الكل بيصوّت. اللي بياخد أكبر عدد أصوات بيخرج من اللعبة. لو الأصوات تعادلت، العمدة بيكسر التعادل وإلا محدش بيخرج.' },
  { t: 'الفوز', art: 'trophy',
    x: 'الصالحين بيكسبوا لما كل المافيا تخرج. المافيا بتكسب لما عددها يساوي الباقي. كل جولة بتتسجل في سجلّك، والإنجازات بتتفتح لوحدها.' },
];
const TUT_ART = {
  table: '<svg viewBox="0 0 120 90" width="150" height="112"><ellipse cx="60" cy="60" rx="46" ry="18" fill="#3a1414" stroke="#c8a24a" stroke-width="2"/><ellipse cx="60" cy="55" rx="46" ry="17" fill="#5a1f1f" stroke="#c8a24a" stroke-width="2"/><circle cx="22" cy="34" r="8" fill="#2b2320" stroke="#c8a24a"/><circle cx="60" cy="24" r="8" fill="#2b2320" stroke="#c8a24a"/><circle cx="98" cy="34" r="8" fill="#2b2320" stroke="#c8a24a"/><circle cx="22" cy="76" r="8" fill="#2b2320" stroke="#c8a24a"/><circle cx="60" cy="82" r="8" fill="#2b2320" stroke="#c8a24a"/><circle cx="98" cy="76" r="8" fill="#2b2320" stroke="#c8a24a"/></svg>',
  moon: '<svg viewBox="0 0 120 90" width="150" height="112"><path d="M74 16a30 30 0 1 0 0 58 34 34 0 0 1 0-58z" fill="#e8dcc0" opacity=".92"/><circle cx="30" cy="26" r="2.4" fill="#c8a24a"/><circle cx="44" cy="14" r="1.6" fill="#c8a24a"/><circle cx="26" cy="46" r="1.6" fill="#c8a24a"/><circle cx="96" cy="34" r="1.8" fill="#c8a24a"/></svg>',
  sun: '<svg viewBox="0 0 120 90" width="150" height="112"><circle cx="60" cy="45" r="20" fill="#e9c46a"/><g stroke="#e9c46a" stroke-width="3" stroke-linecap="round"><path d="M60 12v9M60 69v9M27 45h9M84 45h9M37 22l6 6M77 62l6 6M83 22l-6 6M43 62l-6 6"/></g></svg>',
  speech: '<svg viewBox="0 0 120 90" width="150" height="112"><path d="M16 18h58a8 8 0 0 1 8 8v26a8 8 0 0 1-8 8H44l-14 12V60h-14a8 8 0 0 1-8-8V26a8 8 0 0 1 8-8z" fill="#2b2320" stroke="#c8a24a" stroke-width="2"/><path d="M30 34h34M30 44h22" stroke="#e8dcc0" stroke-width="3" stroke-linecap="round"/><path d="M92 46h14a6 6 0 0 1 6 6v18a6 6 0 0 1-6 6h-4v8l-9-8h-1" fill="#3a1414" stroke="#be4646" stroke-width="2"/></svg>',
  vote: '<svg viewBox="0 0 120 90" width="150" height="112"><rect x="26" y="22" width="68" height="14" rx="4" fill="#2b2320" stroke="#c8a24a" stroke-width="2"/><rect x="26" y="42" width="68" height="14" rx="4" fill="#2b2320" stroke="#c8a24a" stroke-width="2"/><rect x="26" y="62" width="68" height="14" rx="4" fill="#2b2320" stroke="#c8a24a" stroke-width="2"/><path d="M34 29l4 4 6-7" stroke="#9ec27a" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M34 69l4 4 6-7" stroke="#9ec27a" stroke-width="3" fill="none" stroke-linecap="round"/></svg>',
  trophy: '<svg viewBox="0 0 120 90" width="150" height="112"><path d="M42 16h36v16a18 18 0 0 1-36 0z" fill="#e9c46a" stroke="#c8a24a" stroke-width="2"/><path d="M42 22H30v6a12 12 0 0 0 12 12M78 22h12v6a12 12 0 0 1-12 12" fill="none" stroke="#c8a24a" stroke-width="2"/><rect x="54" y="50" width="12" height="14" fill="#c8a24a"/><rect x="40" y="64" width="40" height="8" rx="3" fill="#c8a24a"/></svg>',
};
let TUT_I = 0;
function tutDone() { try { return localStorage.getItem(TUT_KEY) === '1'; } catch (e) { return true; } }
function tutRender() {
  const st = TUT_STEPS[TUT_I] || TUT_STEPS[0];
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.innerHTML = v; };
  const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setT('tutStepNo', 'الخطوة ' + AR(TUT_I + 1) + ' من ' + AR(TUT_STEPS.length));
  setT('tutTitle', st.t);
  setT('tutText', st.x);
  set('tutArt', TUT_ART[st.art] || '');
  const dots = document.getElementById('tutDots');
  if (dots) dots.innerHTML = TUT_STEPS.map((_, i) => `<i style="width:7px;height:7px;border-radius:50%;display:inline-block;background:${i === TUT_I ? '#c8a24a' : 'rgba(200,162,74,.28)'}"></i>`).join('');
  const nx = document.getElementById('tutNext');
  if (nx) nx.textContent = TUT_I === TUT_STEPS.length - 1 ? 'يلا نلعب' : 'التالي';
}
function tutOpen(i) {
  TUT_I = Math.max(0, Math.min(TUT_STEPS.length - 1, i || 0));
  tutRender();
  try { setActions([]); } catch (e) {}
  showScreen('tutScreen');
}
function tutClose() {
  try { localStorage.setItem(TUT_KEY, '1'); } catch (e) {}
  showScreen('tutScreen', false);
  try { if (!S.started) showScreen('startScreen'); } catch (e) {}
}
function wireTutorial() {
  const nx = document.getElementById('tutNext'), sk = document.getElementById('tutSkip'), bt = document.getElementById('btnTut');
  if (nx) nx.onclick = () => { if (TUT_I >= TUT_STEPS.length - 1) { tutClose(); } else { TUT_I++; tutRender(); } };
  if (sk) sk.onclick = () => tutClose();
  if (bt) bt.onclick = () => tutOpen(0);
}

function showRules() {
  try { $('modalCard').classList.remove('compact'); } catch (e) {}
  // القوانين بتفتح في أي وقت — المؤقت يتوقف ومايتلغيش
  let __wasRunning = false;
  try { __wasRunning = turnPause(); } catch (e) {}
  window.__keepTurnClock = true;
  const card = $('modalCard');
  card.innerHTML = `<h2>قوانين المجلس</h2>
  <div class="list">
    <div class="li"><span>فريق المافيا</span><span class="tag mafia">زعيم · فرد · مسكّت</span></div>
    <div class="li"><span>فريق الصالحين</span><span class="tag good">مواطن · طبيب · محقق · قناص · عمدة · منتقم</span></div>
    <div class="li"><span>فوز الصالحين</span><span>خروج كل المافيا</span></div>
    <div class="li"><span>فوز المافيا</span><span>عددها يساوي أو يزيد على الباقي</span></div>
    <div class="li"><span>ترتيب الليل</span><span>مافيا → طبيب → مسكّت → محقق → قناص</span></div>
    <div class="li"><span>التعادل</span><span>العمدة يكسر التعادل، وإلا محدش يخرج</span></div>
    <div class="li"><span>الخارج</span><span>مش بيتكلم ولا بيصوّت ولا بيلمّح</span></div>
  </div>
  <div class="row" style="justify-content:flex-end"><button class="primary" id="rulesOk">تمام</button></div>`;
  showScreen('modal');
  card.querySelector('#rulesOk').onclick = () => {
    showScreen('modal', false);
    window.__keepTurnClock = false;
    if (__wasRunning) { try { turnResume(); } catch (e) {} }
  };
}

/* ============================== MOOD ============================== */
function setNightMood(night) {
  // فرق واضح بين الليل والنهار: لون + شدة + ضباب + تعرية
  const to = night
    ? { chand: 2.4, fill: 7.5, hemi: 0.05, exp: 0.64, fd: 0.070, spot: 34, key: 0.14, rim: 14, rim2: 9, fog: 0x03030a, chandCol: 0xff8a3c }
    : { chand: 17, fill: 1.6, hemi: 0.58, exp: 1.02, fd: 0.014, spot: 74, key: 0.6, rim: 3, rim2: 2, fog: 0x241a12, chandCol: 0xffe9c8 };
  const start = performance.now();
  const from = {
    chand: chandelierLight.intensity, fill: fill.intensity, hemi: hemi.intensity,
    exp: renderer.toneMappingExposure, fd: scene.fog.density,
    spot: tableSpot.intensity, key: key.intensity, rim: redRim.intensity, rim2: redRim2.intensity,
  };
  const fogFrom = scene.fog.color.clone();
  const fogTo = new THREE.Color(to.fog);
  const chandColFrom = chandelierLight.color.clone();
  const chandColTo = new THREE.Color(to.chandCol);
  function step() {
    const k = Math.min(1, (performance.now() - start) / 1400);
    const e = k * k * (3 - 2 * k);
    chandelierLight.intensity = from.chand + (to.chand - from.chand) * e;
    fill.intensity = from.fill + (to.fill - from.fill) * e;
    hemi.intensity = from.hemi + (to.hemi - from.hemi) * e;
    renderer.toneMappingExposure = from.exp + (to.exp - from.exp) * e;
    scene.fog.density = from.fd + (to.fd - from.fd) * e;
    tableSpot.intensity = from.spot + (to.spot - from.spot) * e;
    key.intensity = from.key + (to.key - from.key) * e;
    redRim.intensity = from.rim + (to.rim - from.rim) * e;
    redRim2.intensity = from.rim2 + (to.rim2 - from.rim2) * e;
    chandelierLight.color.copy(chandColFrom).lerp(chandColTo, e);
    scene.fog.color.copy(fogFrom).lerp(fogTo, e);
    scene.background.copy(fogFrom).lerp(fogTo, e);
    if (k < 1) requestAnimationFrame(step);
  }
  step();
}

/* ============================== حركة الشخصيات (إجرائية) ============================== */
// تنفّس + تمايل + ميل لما يتكلم + سقوط لما يخرج. مفيش ريج — transform على المجسم.

/* لافتة اللاعب تختفي لو في حد/حاجة قبله على خط النظر */
const LBL_RAY = new THREE.Raycaster();
// مستطيل الطاولة على الشاشة (من حرف الطاولة نفسه) — عشان نخفي أي اسم بيقع على السطح
let __tbCache = { at: 0, box: null };
function __tableScreenBox() {
  const now = performance.now();
  if (__tbCache.box && now - __tbCache.at < 200) return __tbCache.box;
  const tm = tableGroup.getObjectByName('__tableTop');
  if (!tm) return null;
  const R = (tm.geometry && tm.geometry.parameters && tm.geometry.parameters.radiusTop) || 1;
  const c = new THREE.Vector3(); tm.getWorldPosition(c);
  const p = new THREE.Vector3();
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, ok = 0;
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    p.set(c.x + Math.cos(a) * R, c.y + 0.02, c.z + Math.sin(a) * R).project(camera);
    if (p.z > 1) continue;
    const sx = (p.x * 0.5 + 0.5) * innerWidth, sy = (0.5 - p.y * 0.5) * innerHeight;
    x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); ok++;
  }
  if (!ok) return null;
  __tbCache = { at: now, box: { x0: x0 + 6, x1: x1 - 6, y0: y0 + 4, y1: y1 - 4 } };
  return __tbCache.box;
}
function labelOcclusionPass() {
  try {
    const cp = camera.position;
    charObjs.forEach(o => {
      if (!o || !o.label || !o.model) return;
      o.label.userData.occluded = false;          // نعيد الحساب من الأول كل مرة — كان بيقفل مخفي للأبد
      const head = new THREE.Vector3(); o.model.getWorldPosition(head); head.y += 1.0;
      const dir = head.clone().sub(cp);
      const dist = dir.length(); dir.normalize();
      LBL_RAY.set(cp, dir); LBL_RAY.far = dist * 0.3;   // بس اللي بيعترضه قريب جدًا من الكاميرا
      const list = [];
      charObjs.forEach(c => { if (c && c.model && c.model !== o.model && c.model.visible) list.push(c.model); });
      if (list.length && LBL_RAY.intersectObjects(list, true).length) o.label.userData.occluded = true;
    });
    // تفريق اللافتات المتقاربة على الشاشة: اللي فوق بعض يتزحزح لفوق ويتصغّر
    const boxes = [];
    charObjs.forEach(o => {
      if (!o || !o.label || !o.label.visible) return;
      const v = o.label.position.clone().project(camera);
      boxes.push({ o, sx: (v.x * 0.5 + 0.5) * innerWidth, sy: (0.5 - v.y * 0.5) * innerHeight });
    });
    // مفيش إزاحة رأسية خالص: الأقرب للكاميرا بياخد renderOrder أعلى، فبيغطي اللي وراه
    charObjs.forEach(o => {
      if (!o || !o.label) return;
      const d = o.label.position.distanceTo(camera.position);
      o.label.renderOrder = 3000 - Math.round(d * 100);
    });
    charObjs.forEach(o => {
      if (!o || !o.label) return;
      o.label.visible = (S.phase === 'day') && !!(S.players[o.pid] && S.players[o.pid].alive);   // فوق صاحبها، وفي النهار بس
      // فوق الراس بالحرف: بنقيس أعلى نقطة في موديل اللاعب نفسه (مش أوفست من مركز الطاولة)
      const __now = performance.now();
      if (o.topY == null || !o.__topAt || __now - o.__topAt > 600) {
        try {
          const bb = new THREE.Box3().setFromObject(o.model);
          if (isFinite(bb.max.y)) { o.topY = bb.max.y; o.__topAt = __now; }
        } catch (e) {}
      }
      const __hy = (o.topY != null) ? o.topY : (o.model.position.y + 1.55);
      o.label.position.set(o.model.position.x, __hy + 0.18, o.model.position.z);
      const __v = o.label.position.clone().project(camera);
      const __sy = (0.5 - __v.y * 0.5) * innerHeight;
      // أي لافتة بتقع على سطح الطاولة على الشاشة بنخفيها — الاسم يبقى فوق الراس بس، مش جوه الطاولة
      const __tb = __tableScreenBox();
      const __sx2 = (__v.x * 0.5 + 0.5) * innerWidth;
      const __onTable = __tb && __sx2 > __tb.x0 && __sx2 < __tb.x1 && __sy > __tb.y0 && __sy < __tb.y1;
      o.label.visible = o.label.visible && !__onTable && __sy > 70 && __v.x > -1 && __v.x < 1;
      // حجم ثابت على الشاشة: بنحسب ارتفاع العالم اللي بيساوي ٣٤ بكسل على مسافة اللافتة
      const __d = camera.position.distanceTo(o.label.position) || 1;
      const __perPx = 2 * __d * Math.tan((camera.fov * Math.PI / 180) / 2) / Math.max(1, innerHeight);
      const __hpx = 34;                                    // ارتفاع اللافتة بالبكسل — ثابت مهما قرب اللاعب
      const __h = __hpx * __perPx, __w = __h * 4;           // الكانفس ٤:١
      o.label.scale.set(__w, __h, 1);
    });
  } catch (e) { try { console.error('labelOcclusion', e && e.message); } catch (_) {} }
}
/* ضمان إن كل كرسي فيه موديل حقيقي — مش مربوط بالكاميرا ولا بالمسافة */
let __fillLast = 0;
function fillSeats() {
  if (!S.cast || !S.cast.length || !charObjs.length) return;
  const now = performance.now();
  if (now - __fillLast < 350) return;
  __fillLast = now;
  S.cast.forEach((c, i) => {
    const o = charObjs[i];
    if (!o || o.swapped || !c || !c.slug) return;
    const path = './assets/chars-opt/' + c.slug + '.glb';
    if (loaded[path]) { try { swapSeatModel(path); } catch (e) {} }
    else { try { ensureCharLoaded(c.slug, i); } catch (e) {} }
  });
}
window.__seatsFilled = () => {
  const tot = charObjs.length;
  const real = charObjs.filter(o => o && o.swapped).length;
  const missing = charObjs.map((o, i) => ({ i, name: (S.players && S.players[i]) ? S.players[i].name : '', swapped: !!(o && o.swapped),
    meshes: (() => { let n = 0; try { o.model.traverse(x => { if (x.isMesh) n++; }); } catch (e) {} return n; })(),
    inScene: !!(o && o.model && o.model.parent) })).filter(x => !x.swapped || x.meshes === 0);
  return { total: tot, real, missing };
};

// أي شخصية أقرب من ٢م من الكاميرا متترسمش (بتمتشّرح)، والمحلي بمسافة موضعه
const CULL_CLEAR = 2.0;
function cullNearCam() {
  try {
    if (!camera || !S.started) return;
    if (document.body.classList.contains('cine')) return;       // الكت-سين مش منظر جلسة
    if (camera.position.y < 1.9 || camera.position.y > 2.7) return;  // مش كاميرا الجلسة الافتراضية
    const cp = camera.position, now = performance.now();
    charObjs.forEach(o => {
      if (!o) return;
      const pl = o.pid != null ? S.players[o.pid] : null;
      const isMe = !!(pl && pl.isHuman);
      if (o.model) {
        let vis;
        if (isMe) {
          vis = false;                     // جسمي مابانش في كاميرتي خالص (دراع/هد/كتف) — بيبان لباقي اللاعبين عندهم
        } else {
          if (!o._sph || now - (o._sphT || 0) > 400) {
            const bb = new THREE.Box3().setFromObject(o.model);
            const sp = bb.isEmpty() ? null : bb.getBoundingSphere(new THREE.Sphere());
            o._sph = (sp && isFinite(sp.radius)) ? { c: sp.center.clone(), r: sp.radius } : null;
            o._sphT = now;
          }
          vis = o._sph ? (o._sph.c.distanceTo(cp) - o._sph.r) >= CULL_CLEAR : true;
        }
        if (o.model.visible !== vis) o.model.visible = vis;
        if (o.label && !vis) o.label.visible = false;
        if (o.chair) {
          if (isMe) { if (o.chair.visible) o.chair.visible = false; }
          else {
            const cw = new THREE.Vector3(); o.chair.getWorldPosition(cw);
            const cv = cw.distanceTo(cp) > 1.9;
            if (o.chair.visible !== cv) o.chair.visible = cv;
          }
        }
      }
    });
  } catch (e) {}
}

function charTick() {
  try { fillSeats(); } catch (e) {}
  try { cullNearCam(); } catch (e) {}
  const now = performance.now();
  const t = now / 1000;
  if (!charTick._occ || now - charTick._occ > 180) { charTick._occ = now; labelOcclusionPass(); }
  charObjs.forEach((o, i) => {
    const m = o.model;
    if (!m) return;
    if (!o._base) {
      o._base = { sx: m.scale.x, sy: m.scale.y, sz: m.scale.z, rx: m.rotation.x, ry: m.rotation.y, y: m.position.y };
    }
    const p = S.players[o.pid];
    const ph = (o.pid != null ? o.pid : i) * 1.73;
    const rate = 0.5 + ((o.pid != null ? o.pid : i) % 6) * 0.07;   // كل شخصية بمعدل تنفّس مختلف
    // تنفّس: صدر/كتف بترتفع شوية
    const br = Math.sin(t * rate * 2.1 + ph) * 0.0065;
    m.scale.y = o._base.sy * (1 + br);
    m.scale.x = o._base.sx * (1 - br * 0.3);
    // تمايل خفيف
    let rx = Math.sin(t * 0.47 + ph) * 0.008;
    const rz = Math.sin(t * 0.39 + ph * 1.4) * 0.010;
    // ميل لما يتكلم
    if (p && p.said !== o._said) { o._said = p.said; o._talkUntil = now + 1800; }
    if (o._talkUntil && now < o._talkUntil) {
      const k = (o._talkUntil - now) / 1800;
      rx += 0.055 * k;
    }
    // خارج من اللعبة: يميل وينزل
    const dead = !!(p && !p.alive);
    o._deadK = Math.max(0, Math.min(1, (o._deadK || 0) + (dead ? 0.02 : -0.04)));
    const by = (o.baseY != null) ? o.baseY : o._base.y;   // مستوى القاعدة — بيتغيّر لما الشخصية تقعد
    if (o.label) {   // فوق أعلى نقطة في الراس بالظبط + ٠.١٨م (مش رقم ثابت في العالم)
      const _ty = (o.topY != null) ? o.topY : (by + 1.55);
      o.label.position.set(m.position.x, _ty + 0.18, m.position.z);
    }
    // الميت بيقعد في كرسيه بالظبط زي الأحياء — مفيش ميل ولا نزول (كان ٠٫٨٥ راديان ≈ ٤٩° تكويم)
    m.position.y = by;
    m.rotation.x = o._base.rx + rx;
    m.rotation.z = rz;
  });
}

/* ============================== حركة الحكم (إجرائية، مش ريج) ============================== */
const JA = { mode: 'idle', t0: 0, until: 0, cards: [], cardGroup: null };

function judgeAnim(mode, ms) {
  JA.mode = mode;
  JA.t0 = performance.now();
  JA.until = performance.now() + (ms || 1500);
}

function judgeCardMesh() {
  const geo = new THREE.PlaneGeometry(0.15, 0.21);
  const mat = new THREE.MeshBasicMaterial({ color: 0xf3e6c8, side: THREE.DoubleSide, transparent: true, opacity: 0.96 });
  const m = new THREE.Mesh(geo, mat);
  const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.23),
    new THREE.MeshBasicMaterial({ color: 0xc8a24a, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }));
  edge.position.z = -0.002;
  m.add(edge);
  m.userData.edge = edge;
  return m;
}

// توزيع الكروت: كروت صغيرة تطير من إيد الحكم على الكراسي
function judgeDealCards(count = 6) {
  if (!JUDGE.obj || !JUDGE.base) return;
  judgeAnim('deal', 1400);
  if (!JA.cardGroup) { JA.cardGroup = new THREE.Group(); charGroup.add(JA.cardGroup); }
  const from = new THREE.Vector3(JUDGE.base.x + 0.22, 1.15, JUDGE.base.z + 0.28);
  const seats = (typeof seatPositions === 'function' && S.players.length)
    ? seatPositions(S.players.length, (typeof TABLE !== 'undefined' && TABLE.R) ? TABLE.R : 1.9)
    : [];
  const n = Math.max(3, Math.min(count, seats.length || count));
  for (let i = 0; i < n; i++) {
    const m = judgeCardMesh();
    const s = seats[i] || { x: 0, z: 0 };
    m.position.copy(from);
    m.scale.setScalar(0.01);
    JA.cardGroup.add(m);
    JA.cards.push({
      m, t0: performance.now() + i * 90, dur: 780,
      from: from.clone(),
      to: new THREE.Vector3(s.x, 0.95, s.z),
    });
  }
}

// إعلان الحكم: يرفع إيده ويتكلم
function judgeAnnounceAnim(ms) { judgeAnim('announce', ms || 2200); }

function judgeTick() {
  const o = JUDGE.obj;
  if (!o || !JUDGE.base || JUDGE.rigReady) return;   // الريج عنده حركته الخاصة
  const now = performance.now();
  const t = now / 1000;
  const b = JUDGE.base;
  // تنفّس/تمايل خفيف دايمًا
  let y = b.y + Math.sin(t * 0.9) * 0.012;
  let x = b.x + Math.sin(t * 0.6) * 0.008;
  let z = b.z;
  let ry = b.ry + Math.sin(t * 0.45) * 0.03;
  let rz = Math.sin(t * 0.8) * 0.012;
  let rx = 0;
  if (JA.mode === 'deal') {
    const k = Math.min(1, (now - JA.t0) / 900);
    const lean = Math.sin(k * Math.PI);              // يميل ويرجع
    z += lean * 0.16;
    rx = -lean * 0.10;
    ry += lean * 0.12;
  } else if (JA.mode === 'announce') {
    const k = Math.min(1, (now - JA.t0) / 700);
    const up = Math.sin(k * Math.PI * 0.9);
    y += up * 0.05;
    rx = -up * 0.04;
    rz += up * 0.03;
  }
  if (now > JA.until && JA.mode !== 'idle') JA.mode = 'idle';
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  // الكروت
  for (let i = JA.cards.length - 1; i >= 0; i--) {
    const c = JA.cards[i];
    const k = (now - c.t0) / c.dur;
    if (k < 0) { c.m.visible = false; continue; }
    c.m.visible = true;
    if (k >= 1) { JA.cardGroup.remove(c.m); JA.cards.splice(i, 1); continue; }
    const e = k * k * (3 - 2 * k);
    const pos = c.from.clone().lerp(c.to, e);
    pos.y += Math.sin(e * Math.PI) * 0.45;           // قوس في الهوا
    c.m.position.copy(pos);
    c.m.rotation.set(e * 2.2, e * 1.6, e * 0.8);
    c.m.scale.setScalar(0.35 + e * 0.65);
    const op = k < 0.8 ? 1 : (1 - (k - 0.8) / 0.2);
    if (c.m.material) c.m.material.opacity = op;
    if (c.m.userData.edge && c.m.userData.edge.material) c.m.userData.edge.material.opacity = op * 0.9;
  }
}

/* ============================== الحكم ============================== */
function loadJudgeRig() {
  const L2 = withMeshopt(new GLTFLoader());
  L2.load('./assets/rig/character.glb', (g) => {
    const rig = g.scene;
    L2.load('./assets/rig/ual1.glb', (ua) => {
      try {
        const clips = ua.animations || [];
        (JUDGE.statics || []).forEach(m => { try { m.visible = false; if (m.parent) m.parent.remove(m); } catch (e) {} });
        JUDGE.statics = [];
        if (JUDGE.obj && JUDGE.obj.parent) JUDGE.obj.parent.remove(JUDGE.obj);
        JUDGE.rigReady = true;
        const ri = fitHeight(rig, 1.82);
        dressJudge(rig);
        console.log('JUDGE rig size', ri.size.x.toFixed(2), ri.size.y.toFixed(2), ri.size.z.toFixed(2));
        const sp = JUDGE.seatPos || new THREE.Vector3(0, 0, -4);
        rig.position.set(0, -ri.bottom, sp.z);
        if (JUDGE.tag) JUDGE.tag.position.y = ri.size.y + 0.55;
        rig.rotation.y = 0;
        rig.traverse(o => {
          if (!o.isMesh && !o.isSkinnedMesh) return;
          o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false;
          if (o.geometry && !o.geometry.attributes.normal) { try { o.geometry.computeVertexNormals(); } catch (e) {} }
          o.material = new THREE.MeshStandardMaterial({ color: 0xb98a6b, roughness: 0.78, metalness: 0.02 });
        });
        charGroup.add(rig);
        JUDGE.obj = rig;
        JUDGE.mixer = new THREE.AnimationMixer(rig);
        const byName = n => clips.find(c => c.name === n);
        const idleClip = byName('Idle_Talking_Loop') || byName('Idle_Loop');
        const actClip = byName('Interact') || byName('PickUp_Table');
        if (idleClip) { JUDGE.idleAct = JUDGE.mixer.clipAction(idleClip); JUDGE.idleAct.play(); }
        if (actClip) JUDGE.actClip = actClip;
        console.log('JUDGE rig ok clips=' + clips.length);
      } catch (e) { console.warn('judge rig apply:', e && e.message); }
    }, undefined, (e) => console.warn('judge clips fail', e && e.message));
  }, undefined, (e) => console.warn('judge rig fail', e && e.message));
}
const JUDGE = { on: false, voice: true };

/* طابور البانرات: بانر واحد بس في أي لحظة */
const BQ = [];
let BQbusy = false;
function bannerQueue(fn, ms, needPhase) { BQ.push({ fn, ms: ms || 2200, needPhase: needPhase || null }); bannerPump(); }
function bannerFlush() {                 // بنفضّي طابور الليل قبل النهار
  BQ.length = 0;
  BQbusy = false;
  try { document.body.classList.remove('banner-on'); } catch (e) {}
  try {
    const el = document.getElementById('judgeBanner');
    if (el) { el.style.opacity = '0'; el.textContent = ''; el.style.display = 'none'; }
    clearTimeout(JUDGE._bt);            // نلغي مؤقت الإخفاء بتاع البانر اللي كان شغال
  } catch (e) {}
  try {
    const t = document.getElementById('trialBanner');
    if (t) { t.classList.remove('on'); t.style.display = 'none'; t.textContent = ''; clearTimeout(t._t); }
  } catch (e) {}
}
function bannerPump() {
  if (BQbusy || !BQ.length) return;
  BQbusy = true;
  const job = BQ.shift();
  if (job.needPhase && S.phase !== job.needPhase) {   // بانر ليل مايتعرضش في النهار
    BQbusy = false;
    return bannerPump();
  }
  try { job.fn(); } catch (e) {}
  try { document.body.classList.add('banner-on'); } catch (e) {}
  setTimeout(() => {
    try { document.body.classList.remove('banner-on'); } catch (e) {}
    BQbusy = false;
    setTimeout(bannerPump, 120);
  }, job.ms);
}

// شريط الحكم: صورته واسمه وآخر سطر قاله — ثابت في كل الأوضاع
function judgeHud() {
  let el = document.getElementById('judgeHud');
  if (!el) {
    el = document.createElement('div');
    el.id = 'judgeHud';
    el.style.cssText = 'position:fixed;left:10px;bottom:178px;z-index:10060;display:flex;gap:8px;align-items:center;' +
      'background:rgba(14,13,11,.9);border:1px solid rgba(200,162,74,.35);border-radius:14px;padding:6px 10px;' +
      'max-width:min(60vw,250px);backdrop-filter:blur(6px);pointer-events:none';
    el.innerHTML = '<img src="./assets/art/roles/leader.jpg" alt="" ' +
      'style="width:34px;height:34px;border-radius:9px;object-fit:cover;border:1px solid rgba(200,162,74,.55);flex:0 0 auto">' +
      '<div style="min-width:0"><div id="judgeHudName" style="font-family:Cairo,sans-serif;font-size:11.5px;font-weight:800;color:#e3c47b">الحكم</div>' +
      '<div id="judgeHudLine" style="font-family:Cairo,sans-serif;font-size:10.5px;color:#cbbfa6;line-height:1.35;' +
      'display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">—</div></div>';
    document.body.appendChild(el);
  }
  return el;
}
function judgeHudSay(text) {
  try {
    if (S && S.over) return;                 // بعد النتيجة مفيش شريط حكم
    const el = judgeHud();
    const nm = document.getElementById('judgeHudName');
    const ln = document.getElementById('judgeHudLine');
    const who = (S && S.players && S.players.find && S.players.find(p => p.role === 'judge')) ? S.players.find(p => p.role === 'judge').name : 'الحكم';
    if (nm) nm.textContent = who;
    if (ln) ln.textContent = String(text || '').replace(/<[^>]+>/g, ' ').trim();
    el.style.display = 'flex';
  } catch (e) {}
}

function judgeBannerEl() {
  let el = document.getElementById('judgeBanner');
  if (!el) {
    el = document.createElement('div');
    el.id = 'judgeBanner';
    el.style.cssText = 'position:fixed;top:34%;left:50%;transform:translate(-50%,-50%);z-index:39;' +
      'max-width:calc(100vw - 32px);min-width:min(320px,calc(100vw - 32px));box-sizing:border-box;height:auto;' +
      'background:linear-gradient(180deg,rgba(20,16,12,.97),rgba(10,9,8,.98));border:1px solid rgba(200,162,74,.6);' +
      'border-radius:16px;padding:12px 16px;color:#f6ecd4;font-family:Cairo,sans-serif;font-weight:800;' +
      'font-size:18px;line-height:1.45;text-align:center;white-space:normal;overflow-wrap:anywhere;word-break:break-word;' +
      'opacity:0;transition:opacity .3s;pointer-events:none;' +
      'box-shadow:0 16px 44px rgba(0,0,0,.6),0 0 0 1px rgba(0,0,0,.4) inset';
    document.body.appendChild(el);
  }
  return el;
}
function pickArVoice() {
  try {
    const vs = speechSynthesis.getVoices() || [];
    return vs.find(v => /ar[-_]EG/i.test(v.lang)) || vs.find(v => /^ar/i.test(v.lang)) || null;
  } catch (e) { return null; }
}
function judgeSay(text, ms, opts) {
  if (FAST_TIMERS) ms = Math.min(ms || 0, 60);   // وضع الاختبار السريع بس
  try { SFX.duck && SFX.duck(true); setTimeout(() => { try { SFX.duck && SFX.duck(false); } catch (e) {} }, (ms || 2000) + 300); } catch (e) {}
  bannerQueue(() => {
    // بانر خاص بالليل لو اتأخر للنهار يتلغى — مفيش «يصحى» في النهار
    if (opts && opts.night && S.phase !== 'night') return;
    judgeSayNow(text);
  }, ms || 2600);
}
function judgeSayNow(text) {
  try { SFX.banner(); } catch (e) {}
  judgeHudSay(text);
  judgeAnnounceAnim(2400);
  const el = judgeBannerEl();
  el.textContent = text;
  // خط أصغر تلقائيًا لو النص طويل عشان مايطلعش بره الصندوق
  const len = String(text || '').length;
  el.style.fontSize = len > 110 ? '15px' : len > 70 ? '16.5px' : '18px';
  el.style.display = 'block';
  el.style.opacity = '1';
  clearTimeout(JUDGE._bt);
  JUDGE._bt = setTimeout(() => { el.style.opacity = '0'; }, 2400);
  if (JUDGE.mixer && JUDGE.actClip) {
    try {
      const a = JUDGE.mixer.clipAction(JUDGE.actClip);
      a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.play();
      clearTimeout(JUDGE._at);
      JUDGE._at = setTimeout(() => { try { a.fadeOut(0.4); if (JUDGE.idleAct) JUDGE.idleAct.fadeIn(0.4).play(); } catch (e) {} }, 1800);
    } catch (e) {}
  }
  judgeSpeak(text);
}
// الحكم بيتكلم: أي نص بيعلنه بصوت عربي، وبيتوقف لو الكتم شغال
function judgeSpeak(text) {
  if (!JUDGE.voice) return;
  const clean = String(text || '').replace(/<[^>]+>/g, ' ').trim();
  if (!clean) return;
  try {
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = 'ar-EG';
    const v = pickArVoice(); if (v) u.voice = v;
    u.rate = 0.95; u.pitch = 0.92;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
    JUDGE.spoken = (JUDGE.spoken || 0) + 1;
    JUDGE.lastSpoken = clean;
  } catch (e) {}
}
if (typeof speechSynthesis !== 'undefined') speechSynthesis.onvoiceschanged = () => { JUDGE._v = pickArVoice(); };
function judgePanel() {
  let el = document.getElementById('judgePanel');
  if (!el) {
    el = document.createElement('div');
    el.id = 'judgePanel';
    el.style.cssText = 'position:fixed;right:6px;width:min(158px,40vw);z-index:38;background:rgba(14,13,11,.92);' +
      'border:1px solid rgba(200,162,74,.45);border-radius:12px;padding:6px 8px;font-family:Cairo,sans-serif;font-size:10.5px;' +
      'color:#e8dfcc;display:none;max-height:34vh;overflow:auto';
    el.innerHTML = '<div style="color:#e3c47b;font-weight:800;margin-bottom:6px">الحكم — كل الكروت</div>' +
      '<div id="jpList"></div>' +
      '<button id="jpNext" class="primary" style="width:100%;margin-top:8px;min-height:42px">التالي</button>';
    document.body.appendChild(el);
    el.querySelector('#jpNext').onclick = () => judgeAdvance();
    const tg = document.createElement('button');
    tg.id = 'jpToggle';
    tg.innerHTML = ic('list', 16);
    tg.style.cssText = 'position:fixed;right:6px;z-index:39;width:44px;height:44px;border-radius:12px;' +
      'border:1px solid rgba(200,162,74,.55);background:rgba(14,13,11,.94);color:#f0e6d2;font-size:18px';
    tg.onclick = () => { JUDGE.panelOpen = !JUDGE.panelOpen; judgeRender(); };
    document.body.appendChild(tg);
    JUDGE.toggle = tg;
  }
  return el;
}
function judgeRender() {
  const el = judgePanel();
  if (!JUDGE.on) { el.style.display = 'none'; if (JUDGE.toggle) JUDGE.toggle.style.display = 'none'; return; }
  if (JUDGE.toggle) {
    JUDGE.toggle.style.display = 'block';
    try { JUDGE.toggle.style.top = Math.round(document.querySelector('.topbar').getBoundingClientRect().bottom + 4) + 'px'; } catch (e) {}
  }
  el.style.display = JUDGE.panelOpen ? 'block' : 'none';
  // اللوج يبقى سطر واحد في وضع الحكم
  try {
    const lg = $('log');
    if (lg && JUDGE.on) { lg.style.maxHeight = '12vh'; lg.style.fontSize = '9.5px'; lg.style.width = 'min(132px,34vw)'; }
  } catch (e) {}
  if (!JUDGE.panelOpen) return;
  try {
    const tb = document.querySelector('.topbar');
    if (tb) el.style.top = Math.round(tb.getBoundingClientRect().bottom + 4) + 'px';
  } catch (e) {}
  const list = document.getElementById('jpList');
  if (!list) return;
  list.innerHTML = S.players.map(p => {
    const r = ROLES[p.role] || { name: p.role, team: 'good' };
    const col = r.team === 'mafia' ? '#e79a9a' : (r.team === 'judge' ? '#e3c47b' : '#b6d29a');
    return '<div style="display:flex;justify-content:space-between;gap:6px;padding:2px 0;border-bottom:1px dashed rgba(200,162,74,.14)' + (p.alive ? '' : ';opacity:.45') + '">' +
      '<span>' + p.name + '</span><span style="color:' + col + ';font-weight:700">' + r.name + '</span></div>';
  }).join('');
  const b = document.getElementById('jpNext');
  if (b) b.textContent = S.phase === 'night' ? 'اقفل الليل واعلن النهار' : 'اقفل النهار وابدأ الليل';
}
function judgeAdvance() {
  if (!JUDGE.on || S.over) return;
  if (S.phase === 'night') resolveNight(); else nextNight();
  setTimeout(judgeRender, 300);
}
function judgeCamera() {
  const R = (typeof TABLE !== 'undefined' && TABLE.R) ? TABLE.R : 1.9;
  cameraTo([0.9, 2.35, R + 1.4], [0, 1.25, -(R + 1.9)], 1200);
}

/* أرقام عربية في كل الواجهة — مفيش رقم لاتيني يبان في اللعبة */
const AR = (v) => String(v == null ? '' : v).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);
const ARTXT = (el, txt) => { if (el) el.textContent = AR(txt); };

/* ============================== BOOT ============================== */
const TAKEN = [];   // الشخصيات اللي اتاخدت
function drawMafiaRow() {
  const row = $('mafiaRow');
  if (!row) return;
  row.innerHTML = '';
  const top = maxMafia(SETTINGS.n);
  SETTINGS.mafia = Math.min(SETTINGS.mafiaPick, top);
  for (let m = 2; m <= top; m++) {
    const b = document.createElement('button');
    b.textContent = AR(m) + ' مافيا';
    b.style.minWidth = '44px';
    b.className = m === SETTINGS.mafia ? 'primary' : 'ghost';
    b.onclick = () => {
      SETTINGS.mafiaPick = m;
      SETTINGS.mafia = Math.min(m, maxMafia(SETTINGS.n));
      row.querySelectorAll('button').forEach((x, k) => x.className = (2 + k === m) ? 'primary' : 'ghost');
      deckSummary();
    };
    row.appendChild(b);
  }
}
function drawAiRow() {
  const row = $('aiRow');
  if (!row) return;
  row.innerHTML = '';
  ['easy', 'medium', 'hard'].forEach(k => {
    const b = document.createElement('button');
    b.textContent = AI_LABEL[k];
    b.style.minWidth = '64px';
    b.className = (SETTINGS.ai || 'medium') === k ? 'primary' : 'ghost';
    b.onclick = () => {
      SETTINGS.ai = k;
      try { localStorage.setItem('el6_ai', k); } catch (e) {}
      row.querySelectorAll('button').forEach((x, i) => x.className = (['easy', 'medium', 'hard'][i] === k) ? 'primary' : 'ghost');
    };
    row.appendChild(b);
  });
}
function deckSummary() {
  const el = $('deckSummary');
  if (!el) return;
  const n = SETTINGS.n, m = SETTINGS.mafia;
  const deck = rolePlan(n, m);
  const count = r => deck.filter(x => x === r).length;
  const maf = count('leader') + count('mafia') + count('silencer');
  el.innerHTML = `التوزيع: <b>${AR(maf)}</b> مافيا (زعيم ${AR(count('leader'))} · فرد ${AR(count('mafia'))} · مسكّت ${AR(count('silencer'))}) — ` +
    `<b>${AR(n - maf)}</b> صالحين (طبيب ${AR(count('doctor'))} · محقق ${AR(count('detective'))} · قناص ${AR(count('sniper'))} · عمدة ${AR(count('mayor'))} · منتقم ${AR(count('avenger'))} · مواطن ${AR(count('citizen'))})`;
}

function buildPickGrid() {
  const grid = $('pickGrid');
  grid.innerHTML = '';
  ROSTER.forEach((c, i) => {
    const d = document.createElement('div');
    d.className = 'pick';
    d.dataset.slug = c.slug;
    d.innerHTML = `<span class="n">${AR(i + 1)}</span><span class="nm">${c.name}</span>`;
    d.onclick = () => {
      grid.querySelectorAll('.pick').forEach(x => x.classList.remove('sel'));
      d.classList.add('sel');
      grid.dataset.sel = i;
      grid.dataset.slug = c.slug;
    };
    grid.appendChild(d);
  });
  grid.dataset.sel = '';
  grid.dataset.slug = '';
  refreshPickAvail();
}

function takenSlugs() { return new Set(TAKEN); }
function refreshPickAvail() {
  const grid = $('pickGrid');
  if (!grid) return;
  const taken = takenSlugs();
  grid.querySelectorAll('.pick').forEach(d => { if (taken.has(d.dataset.slug)) d.remove(); });
}

// تصنيف الشكل عشان الكراسي المتجاورة تبقى مختلفة (بدل ما يطلع ٦ رجالة بنفس البدلة)
function lookGroup(slug) {
  if (/priest|judge|pharaoh|anime/.test(slug)) return 'robe';
  if (/sheikh|galabeya|afghan/.test(slug)) return 'traditional';
  if (/businesswoman/.test(slug)) return 'woman';
  if (/detective|barber|butcher|punk|blonde|young|old|sitting/.test(slug)) return 'char';
  return 'suit';
}
function buildCast(chosenIdx) {
  const chosen = ROSTER[chosenIdx] || ROSTER[0];
  const rest = ROSTER.filter((_, k) => k !== chosenIdx);
  // توزيع بالتبادل بين المجموعات: suit → robe → traditional → char → woman → suit …
  const buckets = {};
  rest.forEach(r => { (buckets[lookGroup(r.slug)] = buckets[lookGroup(r.slug)] || []).push(r); });
  const order = ['suit', 'robe', 'traditional', 'char', 'woman'];
  const mixed = [];
  let guard = 0;
  while (mixed.length < rest.length && guard++ < 200) {
    let added = false;
    order.forEach(g => { const b = buckets[g]; if (b && b.length) { mixed.push(b.shift()); added = true; } });
    if (!added) break;
  }
  S.cast = [chosen, ...mixed].slice(0, S.N).map(r => ({ ...r }));   // نفس الشخصية مرة واحدة بس
}

function wireUI() {
  $('splashLogo').innerHTML = logoMarkup();
  const mute = document.createElement('div');
  mute.className = 'chip mute-chip'; mute.id = 'muteChip'; mute.innerHTML = ic('sound', 16) + ' <span class="cl">الصوت</span>'; mute.title = 'كتم الصوت';
  mute.onclick = () => {
    AUDIO.muted = !AUDIO.muted;
    mute.innerHTML = ic(AUDIO.muted ? 'mute' : 'sound', 16);
    if (AUDIO.muted && window.speechSynthesis) window.speechSynthesis.cancel();
  };
  document.querySelector('.topbar').appendChild(mute);
  const jm = document.createElement('div');
  jm.className = 'chip mute-chip'; jm.id = 'judgeVoiceChip'; jm.innerHTML = ic('voice', 16) + ' <span class="cl">الحكم</span>'; jm.title = 'صوت الحكم';
  jm.onclick = () => {
    JUDGE.voice = !JUDGE.voice;
    jm.innerHTML = ic(JUDGE.voice ? 'voice' : 'mute', 16);
    try { if (!JUDGE.voice && window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
  };
  document.querySelector('.topbar').appendChild(jm);
  $('splashTag').textContent = THEME.tagline;
  $('btnSplash').onclick = () => {
    // لو اللعبة شغالة أو وضع التصويب مفتوح: ممنوع نفتح اللوبي أو نحرّك الكاميرا
    if (FP.active || (S.players && S.players.length > 1 && !S.over)) {
      try { hint('الجولة شغالة — استنى لما تخلص'); } catch (e) {}
      return;
    }
    $('splashScreen').classList.remove('on');
    if (!FP.active) cameraTo([0, 4.6, 10.2], [0, 1.2, 0], 1800);
    // فيه جولة مكملة؟ نسأله الأول: يكمل ولا يبدأ جديد
    const sv = readSave();
    syncResumeBtn();
    if (sv && sv.players && sv.players.length && !sv.over && showResumePrompt(sv)) return;
    clearSave();
    $('startScreen').classList.add('on');
  };
  const row = $('countRow');
  row.innerHTML = '';
  for (let n = 8; n <= 20; n++) {
    const b = document.createElement('button');
    b.textContent = AR(n);
    b.style.minWidth = '44px';
    b.className = n === SETTINGS.n ? 'primary' : 'ghost';
    b.onclick = () => {
      SETTINGS.n = n;
      SETTINGS.mafia = Math.min(SETTINGS.mafiaPick, maxMafia(n));
      if (SETTINGS.titleHook) SETTINGS.titleHook();
      row.querySelectorAll('button').forEach((x, k) => x.className = (8 + k === n) ? 'primary' : 'ghost');
      drawMafiaRow(); drawAiRow(); deckSummary();
    };
    row.appendChild(b);
  }
  drawMafiaRow(); drawAiRow(); deckSummary();
  // أول مرة: الجولة التدريبية بتفتح لوحدها بعد شاشة البداية
  try {
    const sp = $('btnSplash');
    if (sp && !sp.__tutWired) {
      sp.__tutWired = true;
      const prev = sp.onclick;
      sp.onclick = (ev) => {
        if (prev) prev.call(sp, ev);
        if (!tutDone()) setTimeout(() => { try { tutOpen(0); } catch (e) {} }, 420);
      };
    }
  } catch (e) {}
  const startOnce = (ev) => {
    if (ev && ev.preventDefault) ev.preventDefault();
    if (startOnce._done) return;
    startOnce._done = true;
    try { closeOnlineEntry(); } catch (e) {}
    S.N = SETTINGS.n;
    showScreen('startScreen', false);
    buildPickGrid();
    showScreen('pickScreen');
  };
  const bs = $('btnStart');
  if (bs) {
    bs.style.touchAction = 'manipulation';
    bs.onclick = startOnce;
    bs.addEventListener('pointerdown', startOnce, { passive: false });   // أول لمسة بتروح للهاندلر نفسه، مش للأنيميشن
    bs.addEventListener('touchstart', startOnce, { passive: false });
  }
  const titleEl = document.querySelector('#startScreen h1');
  const subEl = document.querySelector('#startScreen .muted');
  const setTitle = () => {
    if (titleEl) titleEl.textContent = 'مافيا المجلس';
    if (subEl) subEl.textContent = `غرفة المجلس — ${AR(SETTINGS.n)} لاعب — ليل ونهار — حلفان وتصويت`;
  };
  SETTINGS.titleHook = setTitle;
  setTitle();
  const jb = $('btnJudge');
  if (jb) {
    jb.className = JUDGE.on ? 'primary' : 'ghost';
    jb.onclick = () => {
      JUDGE.on = !JUDGE.on;
      jb.className = JUDGE.on ? 'primary' : 'ghost';
      jb.textContent = JUDGE.on ? 'أنا الحكم ✓' : 'أنا الحكم';
    };
  }
  $('btnRules').onclick = showRules;
  const hc = $('helpChip');
  if (hc) hc.onclick = () => { try { showRules(); } catch (e) {} };
  if ($('btnAgree')) $('btnAgree').onclick = openAgreement;
  if ($('btnOnline')) $('btnOnline').onclick = () => { try { setRoomSize(SETTINGS.n); } catch (e) {} openOnlineEntry(); };
  wireAgreement();
  $('btnPickRandom').onclick = () => {
    const grid = $('pickGrid');
    const avail = Array.from(grid.querySelectorAll('.pick'));
    if (!avail.length) return;
    const d = avail[Math.floor(Math.random() * avail.length)];
    d.click();                                        // الضغط بيحدّد slug فعلاً (كان بينضرب class بس والزرار ماكانش بيشتغل)
    try { d.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
  };
  $('btnPickGo').onclick = () => {
    const grid = $('pickGrid');
    let slug = grid.dataset.slug;
    if (!slug) {                                      // مفيش اختيار؟ نختار عشوائي بدل ما الزرار يعلّق
      const avail = Array.from(grid.querySelectorAll('.pick'));
      if (!avail.length) { hint('مفيش شخصيات فاضية'); return; }
      const d = avail[Math.floor(Math.random() * avail.length)];
      d.click();
      slug = grid.dataset.slug;
      if (!slug) { hint('اختار شخصية الأول'); return; }
    }
    let i = ROSTER.findIndex(r => r.slug === slug);
    if (i < 0) i = +(grid.dataset.sel || 0);
    TAKEN.push(slug);
    refreshPickAvail();
    showScreen('pickScreen', false);
    buildCast(i);
    newGame(0);
    const p = me();
    const r = ROLES[p.role];
    $('roleFor').textContent = `${p.name} — دورك`;
    $('roleName').textContent = r.name;
    try { SFX.roleTone(r.team); } catch (e) {}
    $('roleTeam').textContent = r.team === 'mafia' ? 'فريق المافيا' : (r.team === 'judge' ? 'الحكم — مش بيلعب ومش بيتصوّت عليه' : 'فريق الصالحين');
    $('roleTeam').className = 'team ' + (r.team === 'mafia' ? 'tag mafia' : 'tag good');
    $('roleDesc').textContent = r.desc;
    showScreen('roleScreen');
    cameraTo([0, 3.5, 7.4], [0, 1.15, 0], 1600);
  };
  // لوحة توقيتات الجولة — قابلة للتعديل قبل البدء (دليل التشغيل، قسم ٤)
  try {
    const host = document.getElementById('startScreen');
    if (host && !document.getElementById('timesPanel')) {
      const box = document.createElement('div');
      box.id = 'timesPanel'; box.className = 'card'; box.style.marginTop = '10px'; box.style.padding = '10px 12px';
      const ttl = document.createElement('div');
      ttl.className = 'muted'; ttl.style.marginBottom = '6px'; ttl.textContent = 'توقيتات الجولة (ثانية)';
      box.appendChild(ttl);
      const grid = document.createElement('div');
      grid.className = 'row'; grid.style.flexWrap = 'wrap'; grid.style.gap = '8px';
      const F = [['discussion', 'النقاش'], ['accuse', 'التبرير'], ['reply', 'التعقيب'], ['nominate', 'الترشيح'],
                 ['defend', 'الدفاع'], ['vote', 'التصويت'], ['mafia', 'المافيا'], ['doctor', 'الطبيب'],
                 ['detective', 'المحقق'], ['sniper', 'القناص'], ['silencer', 'التسكيت']];
      SETTINGS.times = SETTINGS.times || {};
      F.forEach(([k, label]) => {
        const w = document.createElement('label');
        w.className = 'muted'; w.style.fontSize = '12px'; w.style.display = 'inline-flex'; w.style.alignItems = 'center'; w.style.gap = '4px';
        w.textContent = label;
        // خانة نص مش number: الأرقام العربية مش مدعومة في input type=number
        const inp = document.createElement('input');
        inp.type = 'text'; inp.inputMode = 'numeric'; inp.dir = 'ltr'; inp.value = AR(pt(k));
        inp.style.width = '58px'; inp.style.padding = '5px 4px'; inp.style.textAlign = 'center';
        inp.style.background = 'rgba(0,0,0,.45)'; inp.style.color = '#f6ecd4'; inp.style.fontFamily = 'Cairo,sans-serif';
        inp.style.fontSize = '14px'; inp.style.fontWeight = '700'; inp.style.border = '1px solid rgba(200,162,74,.45)';
        inp.style.borderRadius = '9px'; inp.style.outline = 'none';
        inp.onchange = () => {
          const raw = String(inp.value || '').replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[^0-9]/g, '');
          const v = Math.max(2, Math.min(300, +raw || pt(k)));
          SETTINGS.times[k] = v; inp.value = AR(v);
        };
        w.appendChild(inp); grid.appendChild(w);
      });
      box.appendChild(grid); host.appendChild(box);
    }
  } catch (e) { try { console.error('timesPanel', e && e.message); } catch (_) {} }

  try { drawStatsPanel(); } catch (e) { try { console.error('statsPanel', e && e.message); } catch (_) {} }
  try { wireTutorial(); } catch (e) { try { console.error('tutorial', e && e.message); } catch (_) {} }
  try { addRoomShell(); } catch (e) {}

  // لوحة الصوت: مستويات مستقلة للحكم/المؤثرات/الموسيقى + اختبار
  try {
    const host = document.getElementById('startScreen');
    if (host && !document.getElementById('volPanel')) {
      const box = document.createElement('div');
      box.id = 'volPanel'; box.className = 'card'; box.style.marginTop = '10px'; box.style.padding = '10px 12px';
      const t = document.createElement('div');
      t.className = 'muted'; t.style.marginBottom = '6px'; t.textContent = 'الصوت';
      box.appendChild(t);
      const mk = (kind, label) => {
        const w = document.createElement('label');
        w.className = 'muted'; w.style.fontSize = '12px'; w.style.display = 'inline-flex';
        w.style.alignItems = 'center'; w.style.gap = '6px'; w.style.marginRight = '10px';
        w.textContent = label;
        const r = document.createElement('input');
        r.type = 'range'; r.min = '0'; r.max = '1'; r.step = '0.05';
        let saved = 0.8;
        try { const v = localStorage.getItem('el6vol_' + kind); if (v != null) saved = +v; } catch (e) {}
        r.value = saved;
        r.oninput = () => { try { SFX.setVolume(kind, +r.value); } catch (e) {} };
        w.appendChild(r); return w;
      };
      const row = document.createElement('div');
      row.className = 'row'; row.style.flexWrap = 'wrap'; row.style.alignItems = 'center';
      row.appendChild(mk('judge', 'الحكم'));
      row.appendChild(mk('sfx', 'المؤثرات'));
      row.appendChild(mk('music', 'الموسيقى'));
      const test = document.createElement('button');
      test.className = 'ghost'; test.textContent = 'اختبر الصوت';
      test.onclick = () => { try { SFX.banner(); setTimeout(() => SFX.confirmClick(), 220); } catch (e) {} };
      row.appendChild(test);
      box.appendChild(row); host.appendChild(box);
    }
  } catch (e) { try { console.error('volPanel', e && e.message); } catch (_) {} }

  // لوحة نصوص الحكم — كل جملة في خانة، وتتحفظ في الجهاز
  try {
    const host = document.getElementById('startScreen');
    if (host && !document.getElementById('judgeLinesPanel')) {
      const box = document.createElement('div');
      box.id = 'judgeLinesPanel'; box.className = 'card';
      box.style.marginTop = '10px'; box.style.padding = '10px 12px';
      const ttl = document.createElement('div');
      ttl.className = 'muted'; ttl.style.marginBottom = '6px'; ttl.textContent = 'نصوص الحكم (تعدّلها وتتحفظ)';
      box.appendChild(ttl);
      const names = { nightStart: 'بداية الليل', mafiaWake: 'نداء المافيا', mafiaPick: 'اختيار الضحية',
        thanks: 'بعد كل نداء', doctorWake: 'الطبيب', silencerWake: 'التسكيت', detectiveWake: 'المحقق',
        sniperWake: 'القناص', sniperConfirm: 'تأكيد الطلقة', nightEnd: 'نهاية الليل', morning: 'الصباح',
        vote: 'التصويت', tie: 'التعادل', winMafia: 'فوز المافيا', winGood: 'فوز الصالحين', intro: 'التقديم' };
      Object.keys(JLINES).forEach((k) => {
        const row = document.createElement('label');
        row.style.display = 'flex'; row.style.alignItems = 'center'; row.style.gap = '8px';
        row.style.margin = '4px 0'; row.style.fontSize = '12px';
        const nm = document.createElement('span');
        nm.className = 'muted'; nm.style.minWidth = '92px'; nm.textContent = names[k] || k;
        const inp = document.createElement('input');
        inp.type = 'text'; inp.value = jline(k);
        inp.style.flex = '1'; inp.style.padding = '5px 8px'; inp.style.fontSize = '12px';
        inp.style.background = 'rgba(10,9,7,.85)'; inp.style.border = '1px solid rgba(200,162,74,.45)';
        inp.style.borderRadius = '8px'; inp.style.color = '#f2e7cf';
        inp.onchange = () => setJline(k, inp.value);
        row.appendChild(nm); row.appendChild(inp); box.appendChild(row);
      });
      host.appendChild(box);
    }
  } catch (e) { try { console.error('judgeLinesPanel', e && e.message); } catch (_) {} }

  console.log('wireUI done splash=' + !!($('btnSplash') && $('btnSplash').onclick) + ' start=' + !!($('btnStart') && $('btnStart').onclick) + ' judge=' + !!($('btnJudge') && $('btnJudge').onclick));
  $('btnRoleOk').onclick = () => {
    showScreen('roleScreen', false);
    waitForCast(() => { sitAll(() => { try { normalizeSeatedHeights(); } catch (e) {} try { frameRoundCamera(); } catch (e) {} }); setTimeout(() => trialCutscene(), 2900); });   // بعد ما الكل يقعد (١.٧ث + تدرّج)

    if (JUDGE.on) {
      setTimeout(() => { judgeCamera(); judgeRender(); }, 6300);
      setTimeout(() => introPhase(), 6900);
      setInterval(() => { if (JUDGE.on) judgeRender(); }, 2500);
      return;
    }
    setTimeout(() => { if (!NOEYES && !eyeEnter()) console.warn('eye: no seat'); }, 7000);
    setTimeout(() => introPhase(), 7600);
  };
}

function syncSize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(QUALITY);
  renderer.setSize(innerWidth, innerHeight, true);
  try { if (ENG) ENG.setSize(innerWidth, innerHeight); } catch (e) {}
}
addEventListener('resize', () => { syncSize(); layoutLog(); });
addEventListener('orientationchange', () => setTimeout(syncSize, 300));
if (window.visualViewport) visualViewport.addEventListener('resize', () => { syncSize(); layoutLog(); });

window.__fastPhases = (div) => { try { SETTINGS.times = SETTINGS.times || {}; Object.keys(PHASE_TIMES).forEach(k => { SETTINGS.times[k] = Math.max(1, Math.round(PHASE_TIMES[k] / (div || 5))); }); return SETTINGS.times; } catch (e) { return 'ERR ' + e.message; } };
window.__endGame = (t) => endGame(t || 'mafia');
window.__mood = (night) => { try { setNightMood(!!night); return true; } catch (e) { return false; } };
window.__setPhase = (night) => {
  try {
    S.phase = night ? 'night' : 'day';
    if (night) { S.night = Math.max(1, S.night || 1); } else { S.day = Math.max(1, S.day || 1); }
    phaseChip();
    setNightMood(!!night);
    return document.getElementById('phaseChip').innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  } catch (e) { return 'ERR ' + e.message; }
};
window.__charTick = () => { try { charTick(); return true; } catch (e) { return false; } };
window.__startDay = () => { try { startDay(); return true; } catch (e) { return 'ERR ' + e.message; } };
// وقفة أمانة: لو اللاعب خرج من التطبيق أو الشاشة قفلت، مؤقته ما يمشيش عليه
try {
  document.addEventListener('visibilitychange', () => {
    try {
      if (document.hidden) { if (turnPause()) window.__autoPaused = true; }
      else if (window.__autoPaused) { window.__autoPaused = false; turnResume(); }
    } catch (e) {}
  });
  window.addEventListener('blur', () => { try { if (turnPause()) window.__autoPaused = true; } catch (e) {} });
  window.addEventListener('focus', () => { try { if (window.__autoPaused) { window.__autoPaused = false; turnResume(); } } catch (e) {} });
} catch (e) {}

window.__endGame = (team) => { try { endGame(team === 'mafia' ? 'mafia' : 'good'); return true; } catch (e) { return 'ERR ' + e.message; } };
window.__turnState = () => ({ on: !!turnTickId, paused: !!TURN.paused, label: TURN.label, left: Math.max(0, (TURN.deadline||0) - Date.now()) });
window.__pauseRound = () => turnPause();
window.__resumeRound = () => turnResume();
window.__saveNow = () => { try { saveGame(); return !!readSave(); } catch (e) { return 'ERR:' + e.message; } };
window.__seatDiag = () => {
  const o = charObjs[1] || charObjs[0]; if (!o) return null;
  const out = [];
  o.model.traverse(m => {
    if (!m.isMesh || !m.geometry) return;
    const g = m.geometry; g.computeBoundingBox();
    out.push({ n: (m.name || '?').slice(0, 12), bent: !!(g.userData && g.userData.__bent),
      minY: +g.boundingBox.min.y.toFixed(2), maxY: +g.boundingBox.max.y.toFixed(2),
      minZ: +g.boundingBox.min.z.toFixed(2), maxZ: +g.boundingBox.max.z.toFixed(2) });
  });
  return { meshes: out.length, sample: out.slice(0, 6) };
};
window.__probe = (sx, sy) => {
  try {
    const rc = new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2((sx / innerWidth) * 2 - 1, -(sy / innerHeight) * 2 + 1), camera);
    const hits = rc.intersectObjects(scene.children, true).filter(h => h.object.visible && (!h.object.material || h.object.material.visible !== false));
    return hits.slice(0, 3).map(h => ({
      n: h.object.name || '(no name)', t: h.object.type, d: +h.distance.toFixed(2),
      col: h.object.material && h.object.material.color ? '#' + h.object.material.color.getHexString() : null,
      par: (h.object.parent && (h.object.parent.name || h.object.parent.type)) || null,
      gp: (() => { let p = h.object, out = []; for (let i = 0; i < 4 && p; i++) { out.push(p.name || p.type); p = p.parent; } return out.join('<'); })(),
      pos: h.point.toArray().map(n => +n.toFixed(2))
    }));
  } catch (e) { return 'ERR ' + e.message; }
};
window.__frameHeads =
window.__sceneRef = scene;
window.__benchInfo = () => {
  const out = [];
  scene.traverse(o => { if (o.name === '__judgeBench') out.push({ vis: o.visible, pos: o.position.toArray().map(n => +n.toFixed(2)), d: +o.position.distanceTo(camera.position).toFixed(2), kids: o.children.length }); });
  return { n: out.length, out, cam: camera.position.toArray().map(n=>+n.toFixed(2)) };
};
window.__frameHeads =
window.__labelDiag = () => charObjs.filter(o => o && o.label).slice(0,4).map(o => {
  const v = o.label.position.clone().project(camera);
  const sy = (0.5 - v.y * 0.5) * innerHeight, sx = (v.x * 0.5 + 0.5) * innerWidth;
  const tb = (typeof __tableScreenBox === 'function') ? __tableScreenBox() : null;
  return { pid: o.pid, vis: o.label.visible, phase: S.phase, alive: !!(S.players[o.pid] && S.players[o.pid].alive), sy: Math.round(sy), sx: Math.round(sx), tb: tb ? {x0:Math.round(tb.x0),x1:Math.round(tb.x1),y0:Math.round(tb.y0),y1:Math.round(tb.y1)} : null };
});
window.__labelInfo =
window.__labelInfo = () => charObjs.filter(o => o && o.label).map(o => ({ pid: o.pid, vis: o.label.visible, y: +o.label.position.y.toFixed(2), top: o.topY != null ? +o.topY.toFixed(2) : null, txt: (o.label.userData.txt || '') }));
window.__frameHeads =
window.__geoInfo = () => {
  const out = { tableY: null, chars: [], chairs: [] };
  try { const t = scene.getObjectByName('__tableTop'); if (t) { const b = new THREE.Box3().setFromObject(t); out.tableY = +b.max.y.toFixed(3); } } catch (e) {}
  charObjs.slice(0, 3).forEach(o => {
    if (!o || !o.model) return;
    const b = new THREE.Box3().setFromObject(o.model);
    out.chars.push({ pid: o.pid, minY: +b.min.y.toFixed(3), maxY: +b.max.y.toFixed(3), H: +(b.max.y - b.min.y).toFixed(3), posY: +o.model.position.y.toFixed(3) });
  });
  scene.traverse(ob => { if (ob.name && /dining_chair/.test(ob.name) && out.chairs.length < 2) { const b = new THREE.Box3().setFromObject(ob); out.chairs.push({ minY: +b.min.y.toFixed(3), maxY: +b.max.y.toFixed(3) }); } });
  return out;
};
window.__frameHeads =
window.__frameFit = () => {
  let cut = 0, maxFrac = 0, tableIn = false;
  const W = innerWidth, H = innerHeight;
  charObjs.forEach(o => {
    if (!o || !o.model) return;
    const p = o.model.position.clone(); p.y += 1.45;
    const v = p.project(camera);
    const sx = (v.x * 0.5 + 0.5) * W, sy = (0.5 - v.y * 0.5) * H;
    if (sx < 40 || sx > W - 40 || sy < 30 || sy > H - 30) cut++;
  });
  try { const t = scene.getObjectByName('__tableTop'); if (t) { const b = new THREE.Box3().setFromObject(t); const c = b.getCenter(new THREE.Vector3()); const v = c.project(camera); const sx=(v.x*0.5+0.5)*W; tableIn = sx > 0 && sx < W; } } catch (e) {}
  try { const h = window.__frameHeads(); maxFrac = h ? h.max : 0; } catch (e) {}
  return { cut, maxFrac: +(maxFrac * 100).toFixed(1), tableIn, fov: camera.fov, cam: camera.position.toArray().map(n => +n.toFixed(2)) };
};
window.__frameHeads = () => {
  const rows = [];
  charObjs.forEach(o => {
    if (!o || !o.model || !o.model.visible) return;
    const bb = new THREE.Box3().setFromObject(o.model);
    const top = bb.max.clone(), chin = bb.max.clone(); chin.y -= 0.30;   // الراس ~٣٠ سم من فوق
    const a = top.project(camera), b = chin.project(camera);
    if (a.z > 1 || b.z > 1) return;
    if (Math.abs(a.x) > 0.98 || Math.abs(a.y) > 0.98) return;             // بره الكادر
    const hpx = Math.abs((b.y - a.y)) * 0.5 * innerHeight;
    rows.push({ pid: o.pid, frac: +(hpx / innerHeight).toFixed(3) });
  });
  rows.sort((x, y) => y.frac - x.frac);
  return { max: rows.length ? rows[0].frac : null, top3: rows.slice(0, 3) };
};
window.__camState = () => ({ cam: camera.position.toArray().map(n => +n.toFixed(2)), tgt: controls.target.toArray().map(n => +n.toFixed(2)), r: +Math.hypot(camera.position.x, camera.position.z).toFixed(2), localVisible: charObjs.filter(o => o && o.model && S.players[o.pid] && S.players[o.pid].isHuman).map(o => o.model.visible) });
addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !e.target.closest('input,textarea')) { e.preventDefault(); (TURN.paused ? turnResume() : turnPause()); }
});
window.__turnDemo = (label, ms) => { try { turnClock(label || 'دورك — دقيقة', ms || TURN_MS_HUMAN, () => {}); return true; } catch (e) { return 'ERR ' + e.message; } };
window.__defDemo = () => { try { const t = alivePlayers().find(p => p.alive && !p.isHuman) || alivePlayers()[0]; if (!t) return 'no players'; showDefense(t); return t.name; } catch (e) { return 'ERR ' + e.message; } };
window.__agreeOpen = () => { try { openAgreement(); return true; } catch (e) { return 'ERR ' + e.message; } };
window.__agreeState = () => ({ ...SETTINGS });
// مزامنة الأونلاين: لقطة حالة للمضيف + استقبال أصوات اللاعبين
window.__netSnapshot = () => {
  try {
    if (!S.players || !S.players.length) return null;
    const bannerEl = document.getElementById('judgeBanner');
    const logEl = document.getElementById('log');
    const logLines = logEl ? Array.from(logEl.children || []).slice(-3).map(d => (d.textContent || '').trim()) : [];
    return {
      phase: S.phase, day: S.day, night: S.night,
      alive: alivePlayers().map(p => ({ id: p.id, name: p.name })),
      out: S.players.filter(p => !p.alive).map(p => ({ id: p.id, name: p.name, role: SETTINGS.revealOnExit && ROLES[p.role] ? ROLES[p.role].name : '' })),
      banner: bannerEl && bannerEl.style.display !== 'none' ? (bannerEl.textContent || '') : '',
      log: logLines.filter(Boolean),
      voting: !!S.votingNow,
      over: !!S.over, winner: S.winner || '',
    };
  } catch (e) { return null; }
};
// ضيف خرج من الغرفة وسط اللعبة: كرسيه يفضى واختياره يتلغى
window.__netPeerLeft = (peerId) => {
  try {
    const p = S.players.find(q => q.peerId === peerId);
    if (!p) return false;
    p.peerId = null;
    if (p.alive) {
      p.alive = false; p.left = true;
      const o = charObjs.find(c => c.pid === p.id);
      if (o) { try { if (o.model) o.model.visible = false; } catch (e) {} if (o.label) o.label.visible = false; }
      try { aliveChip(); } catch (e) {}
      try { log(`الحكم: <b>${p.name}</b> خرج من الغرفة — كرسيه فضى واختياره اتلغى.`, 'خروج'); } catch (e) {}
      try { checkWin(); } catch (e) {}
    }
    return true;
  } catch (e) { return false; }
};
// بانرات وكارت النتيجة عند الضيف — نفس اللي عند المضيف
window.__guestBanner = (text) => { try { phaseBanner(String(text || ''), 2200); return true; } catch (e) { return false; } };
window.__guestResult = (s) => {
  try {
    const card = $('modalCard');
    const win = s && s.winner === 'mafia' ? 'المافيا كسبت' : 'الصالحون كسبوا';
    const rows = ((s && s.out) || []).map(p => `<div class="li res"><span class="res-name dead"><i class="nm-t">${p.name}</i></span><span class="res-tag tag">${p.role || '—'}</span></div>`).join('');
    card.innerHTML = `<h2>${win}</h2><p class="muted">الجولة خلصت.</p><div class="list res-list">${rows}</div>
      <div class="row" style="justify-content:flex-end"><button class="ghost" id="guestResOk">تمام</button></div>`;
    const ok = card.querySelector('#guestResOk');
    if (ok) ok.onclick = () => showScreen('modal', false);
    showScreen('modal');
    return true;
  } catch (e) { return false; }
};
window.__netVote = (from, id, name) => {
  try { if (id == null || !byId(+id)) return false; NETVOTES[from] = { id: +id, name: name || '' }; return true; } catch (e) { return false; }
};
window.__netVotes = () => ({ ...NETVOTES });
window.__seats = () => (S.players || []).map(p => ({ name: p.name, role: p.role, peer: p.peerId || null, alive: p.alive }));
window.__nightState = () => ({ kill: S.kill, protect: S.protect, mute: S.mute, shot: S.shot });
window.__chars = () => charObjs.map(o => ({ pid: o.pid, swapped: !!o.swapped, slug: S.cast && S.cast[o.pid] ? S.cast[o.pid].slug : null,
  meshes: (() => { let n = 0; o.model.traverse(x => { if (x.isMesh) n++; }); return n; })(),
  tex: (() => { let t = false; o.model.traverse(x => { if (x.isMesh && x.material && x.material.map) t = true; }); return t; })() }));
window.__judgePos = () => (JUDGE && JUDGE.obj) ? { x: +JUDGE.obj.position.x.toFixed(2), y: +JUDGE.obj.position.y.toFixed(2), z: +JUDGE.obj.position.z.toFixed(2), visible: JUDGE.obj.visible, inScene: !!JUDGE.obj.parent } : null;
window.__judgeProj = () => {
  try {
    if (!JUDGE || !JUDGE.obj) return { inScene: false };
    const v = new THREE.Vector3(JUDGE.x, (JUDGE.topY || 1.82) * 0.92, JUDGE.z).project(camera);
    return { inScene: true, x: +v.x.toFixed(2), y: +v.y.toFixed(2), z: +v.z.toFixed(2), visible: JUDGE.obj.visible, fov: camera.fov };
  } catch (e) { return { err: e.message }; }
};
window.__openVoting = () => { try { S.votingNow = false; voting(); return true; } catch (e) { return 'ERR ' + e.message; } };
// المضيف بيبدأ المحرك بعد ما الغرفة تبدأ: نفس عدد اللاعبين، ودور المضيف زي ما الغرفة وزّعته
window.__hostEngineStart = (n, role, seats) => {
  try {
    const k = Math.max(5, Math.min(20, +n || 8));
    SETTINGS.n = k;
    S.N = k; S.nightStarted = false;           // عدد الكراسي = عدد لاعبي الغرفة، مفيش بوتس
    buildCast(Math.floor(Math.random() * 8));
    const list = Array.isArray(seats) && seats.length >= 5 ? seats.slice(0, k) : null;
    NET_SEATS = list;
    const hostIdx = list ? Math.max(0, list.findIndex(x => x.id === 'host')) : 0;
    newGame(hostIdx);
    if (list) {
      S.players.forEach((p, i) => {
        const s = list[i];
        if (!s) return;
        p.name = s.name || p.name;
        p.peerId = s.id;
        if (s.role && ROLES[s.role]) p.role = s.role;
      });
      const hp = S.players[hostIdx];
      if (hp && role && ROLES[role] && hp.role !== role) {
        const swap = S.players.find(q => q.id !== hp.id && q.role === role);
        if (swap) { swap.role = hp.role; hp.role = role; }
      }
      applyRoleFlag(); refreshVisuals(); aliveChip(); phaseChip();
      // الجولة بتبدأ فورًا: مفيش كارت دور محلي في الغرفة الأونلاين
      try { if (S.players.length && S.phase === 'night' && !S.nightStarted) { S.nightStarted = true; startNight(); } } catch (e) { window.__startErr = String(e && e.message); }
    }
    return { n: k, myRole: S.players[hostIdx] && S.players[hostIdx].role, seats: S.players.map(p => ({ name: p.name, role: p.role, peer: p.peerId || null })) };
  } catch (e) { return 'ERR ' + e.message; }
};
window.__judgeSayFull = (t, ms, nightOnly) => { try { judgeSay(t, ms || 2000, nightOnly ? { night: true } : null); return true; } catch (e) { return false; } };
window.__bannerState = () => {
  const el = document.getElementById('judgeBanner');
  const chip = document.getElementById('phaseChip');
  return {
    text: el ? el.textContent : '', display: el ? el.style.display : '', opacity: el ? el.style.opacity : '',
    chip: chip ? chip.textContent.replace(/\s+/g, ' ').trim() : '',
  };
};
window.__judgeSay = (t) => judgeSay(t || 'الليل وقع… والمافيا تصحى.');
window.__judgeCam = () => judgeCamera();
window.__judgeDemo = () => {
  if (!S.players.length) {
    S.myId = 0;
    S.players = S.cast.map((c, i) => ({ id: i, name: c.name, slug: c.slug, role: 'citizen', alive: true, isHuman: i === 0, said: 0, suspicion: {} }));
    S.players[0].role = 'judge';
    [3, 7, 11].forEach(i => { if (S.players[i]) S.players[i].role = 'mafia'; });
    if (S.players[2]) S.players[2].role = 'doctor';
    if (S.players[5]) S.players[5].role = 'detective';
  }
  JUDGE.on = true;
  judgeRender();
};
window.__charBones = () => {
  const o = charObjs[0];
  if (!o || !o.model) return null;
  const bones = [];
  let skinned = 0;
  o.model.traverse(x => {
    if (x.isSkinnedMesh) skinned++;
    if (x.isBone) bones.push(x.name);
  });
  const bb = new THREE.Box3().setFromObject(o.model);
  return { skinned, bones: bones.slice(0, 60), nBones: bones.length,
    y: +o.model.position.y.toFixed(2), top: +bb.max.y.toFixed(2), bottom: +bb.min.y.toFixed(2),
    seat: o.seat ? { x: +o.seat.x.toFixed(2), z: +o.seat.z.toFixed(2) } : null, standY: o.standY };
};

/* ============================== MESH LIGHTENING (LOD) ==============================
   تخفيف المشهد من غير ما نلمس ملفات Muse: بنعيد بناء الهندسة نفسها بعدد مثلثات أقل
   (تجميع الرؤوس المتقاربة) وبنستبدلها في نفس الميش. الأصل محفوظ كاحتياط. */
function triCount(g) { if (!g) return 0; return (g.index ? g.index.count : (g.attributes && g.attributes.position ? g.attributes.position.count : 0)) / 3; }
function clusterDecimate(geom, cell) {
  const pos = geom.attributes.position, uv = geom.attributes.uv, nor = geom.attributes.normal;
  if (!pos) return null;
  const map = new Map(), verts = [], uvs = [], remap = new Int32Array(pos.count);
  const cs = cell || 0.01;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const key = Math.round(x / cs) + '|' + Math.round(y / cs) + '|' + Math.round(z / cs);
    let j = map.get(key);
    if (j === undefined) {
      j = verts.length / 3;
      verts.push(x, y, z);
      if (uv) uvs.push(uv.getX(i), uv.getY(i));
      map.set(key, j);
    }
    remap[i] = j;
  }
  const out = [];
  const push = (a, b, c) => { if (a !== b && b !== c && a !== c) out.push(a, b, c); };
  if (geom.index) { const ix = geom.index; for (let i = 0; i < ix.count; i += 3) push(remap[ix.getX(i)], remap[ix.getX(i + 1)], remap[ix.getX(i + 2)]); }
  else for (let i = 0; i < pos.count; i += 3) push(remap[i], remap[i + 1], remap[i + 2]);
  if (out.length < 3) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  if (uvs.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(out);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}
// بنجرّب مقاسات خلايا لحد ما نوصل لنسبة المثلثات المطلوبة
function decimateTo(geom, ratio) {
  const start = triCount(geom);
  const target = Math.max(8, Math.floor(start * ratio));
  let cell = 0.01, best = null;
  for (let k = 0; k < 8; k++) {
    const g = clusterDecimate(geom, cell);
    if (!g) break;
    best = g;
    if (triCount(g) <= target) break;
    cell *= 1.7;
  }
  return best && triCount(best) < start ? best : null;
}
function lightenScene(opts) {
  opts = opts || {};
  const stats = [];
  const rules = [
    { match: /dining_chair/i, ratio: 0.16, label: 'كراسي' },
    { match: /chandelier/i, ratio: 0.35, label: 'نجفة' },
    { match: /barrel|crate|bookshelf|grandfather_clock/i, ratio: 0.30, label: 'أثاث' },
  ];
  if (opts.farChars) {
    // الصف البعيد بس: اللاعبين اللي في النص التاني من الطاولة (z سالب) — تخفيف خفيف جدًا
    charObjs.forEach(c => {
      if (!c || !c.model || c.model.userData.__litFar) return;
      if (!(c.model.position.z < -0.4)) return;
      let n = 0;
      c.model.traverse(m => {
        if (!m.isMesh || !m.geometry || Array.isArray(m.material)) return;
        const from = Math.round(triCount(m.geometry));
        if (from < 3000) return;
        const g = decimateTo(m.geometry, opts.farRatio || 0.8);
        if (!g) return;
        m.userData.__origGeo = m.geometry;
        m.geometry = g;
        n += from - Math.round(triCount(g));
        stats.push({ name: 'far', label: 'صف بعيد', from, to: Math.round(triCount(g)) });
      });
      c.model.userData.__litFar = true;
    });
  }
  if (opts.chars) {
    // الشخصيات: تخفيف خفيف (بيحافظ على الشكل) — البعيد والقريب بنفس النسبة
    charObjs.forEach(c => {
      if (!c || !c.model || c.model.userData.__litChar) return;
      c.model.traverse(m => {
        if (!m.isMesh || !m.geometry || Array.isArray(m.material)) return;
        const from = Math.round(triCount(m.geometry));
        if (from < 3000) return;
        const g = decimateTo(m.geometry, opts.charRatio || 0.55);
        if (!g) return;
        m.userData.__origGeo = m.geometry;
        m.geometry = g;
        stats.push({ name: 'char', label: 'شخصيات', from, to: Math.round(triCount(g)) });
      });
      c.model.userData.__litChar = true;
    });
  }
  const done = new Map();   // نفس الهندسة بتتخفف مرة واحدة
  scene.traverse(o => {
    if (!o.isMesh || !o.geometry || !o.name) return;
    const rule = rules.find(r => r.match.test(o.name) || (o.material && o.material.name && r.match.test(o.material.name)));
    if (!rule) return;
    if (Array.isArray(o.material)) return;      // ميشات متعددة الخامات مش بنلمسها
    if (o.userData.__lit) return;
    const key = o.geometry.uuid + '|' + rule.ratio;
    let g = done.get(key);
    if (g === undefined) { g = decimateTo(o.geometry, rule.ratio); done.set(key, g); }
    if (!g) return;
    o.userData.__origGeo = o.geometry;
    o.geometry = g;
    o.userData.__lit = true;
    stats.push({ name: o.name, label: rule.label, from: Math.round(triCount(o.userData.__origGeo)), to: Math.round(triCount(g)) });
  });
  const agg = {};
  stats.forEach(s => { agg[s.label] = agg[s.label] || { label: s.label, from: 0, to: 0, n: 0 }; agg[s.label].from += s.from; agg[s.label].to += s.to; agg[s.label].n++; });
  return { total: stats.length, byLabel: Object.values(agg) };
}

window.__lighten = (o) => { try { return lightenScene(o); } catch (e) { return 'ERR:' + e.message; } };
window.__decimateTo = (g, r) => { try { return decimateTo(g, r); } catch (e) { return 'ERR:' + e.message; } };
window.__heavy = (n) => {
  const rows = [];
  const tri = (g) => { if (!g) return 0; return (g.index ? g.index.count : (g.attributes && g.attributes.position ? g.attributes.position.count : 0)) / 3; };
  scene.traverse(o => { if (o.isMesh && o.geometry) rows.push({ name: o.name || (o.parent && o.parent.name) || o.type, t: Math.round(tri(o.geometry)), mat: (o.material && o.material.name) || '' }); });
  const byName = {};
  rows.forEach(r => { const k = r.name + '|' + r.mat; byName[k] = byName[k] || { name: r.name, mat: r.mat, t: 0, n: 0 }; byName[k].t += r.t; byName[k].n++; });
  return Object.values(byName).sort((a, b) => b.t - a.t).slice(0, n || 12);
};
window.__perfBreak = () => {
  const tri = (o) => { let t = 0; o.traverse(x => { if (x.isMesh && x.geometry) { const g = x.geometry; const n = g.index ? g.index.count : (g.attributes && g.attributes.position ? g.attributes.position.count : 0); t += n / 3; } }); return Math.round(t); };
  const chars = charObjs.reduce((a, o) => a + (o && o.model ? tri(o.model) : 0), 0);
  const total = tri(scene);
  return { chars, scene: total, other: total - chars, charCount: charObjs.length };
};
window.__frameStats = (ms) => new Promise(res => {
  const t = []; let last = performance.now(); const t0 = last;
  const step = () => { const now = performance.now(); t.push(now - last); last = now; if (now - t0 < (ms || 5000)) requestAnimationFrame(step); else { const s = t.slice(2).sort((a, b) => a - b); res({ n: s.length, mean: +(s.reduce((a, b) => a + b, 0) / Math.max(1, s.length)).toFixed(1), p50: +s[Math.floor(s.length * 0.5)].toFixed(1), p95: +s[Math.floor(s.length * 0.95)].toFixed(1), max: +s[s.length - 1].toFixed(1) }); } };
  requestAnimationFrame(step);
});
window.__perf = () => ({ frame: renderer.info.render.frame, calls: renderer.info.render.calls, tris: renderer.info.render.triangles,
  geoms: renderer.info.memory.geometries, tex: renderer.info.memory.textures,
  shadows: renderer.shadowMap.enabled, dpr: renderer.getPixelRatio(), size: renderer.getSize(new THREE.Vector2()).toArray() });
window.__arTest = (v) => ({ raw: v, ar: AR(v), type: typeof AR });
window.__aimTest = (pid) => { try { const p = S.players[pid == null ? S.myId : pid]; enterFP(p, () => {}, 'kill'); return { cam: camera.position.toArray().map(n=>+n.toFixed(2)), rot: [+camera.rotation.x.toFixed(2), +camera.rotation.y.toFixed(2)], fov: camera.fov, pid: p && p.id }; } catch (e) { return 'ERR ' + e.message; } };
window.__fpTest = () => { FP.active = true; FP.show = true; FP.confirmT = 0; FP.mode = 'kill';
  window.__picked = null; FP.onPick = (t) => { window.__picked = t ? t.name : null; }; return { active: FP.active, mode: FP.mode }; };
window.__fpDbg = () => ({ active: !!FP.active, hasPick: !!FP.onPick, mode: FP.mode, myId: S.myId, kill: S.kill, phase: S.phase });
window.__names = () => { const set = new Set(); scene.traverse(o => { if (o.isMesh && o.name && o.name !== '?') set.add(o.name); }); return [...set].slice(0, 80); };
window.__mid = () => {
  const out = [];
  scene.traverse(o => {
    if (!o.isMesh && !o.isSprite) return;
    const p = new THREE.Vector3(); o.getWorldPosition(p);
    if (p.y < 1.2 || p.y > 3.0 || Math.abs(p.z) > 3.2) return;
    const bb = new THREE.Box3().setFromObject(o); const sz = bb.getSize(new THREE.Vector3());
    if (sz.x < 0.35 || sz.y < 0.35) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    out.push({ t: o.type, name: o.name || '?', pos: p.toArray().map(n => +n.toFixed(2)), size: sz.toArray().map(n => +n.toFixed(2)),
      col: m && m.color ? m.color.getHexString() : '', map: !!(m && m.map), geo: o.geometry ? o.geometry.type : '' });
  });
  return out.slice(0, 20);
};
window.__pickAt = (nx, ny) => {
  const rc = new THREE.Raycaster();
  rc.setFromCamera(new THREE.Vector2(nx, ny), camera);
  const hits = rc.intersectObjects(scene.children, true);
  return hits.slice(0, 4).map(h => ({ name: h.object.name || '?', geo: h.object.geometry && h.object.geometry.type,
    dist: +h.distance.toFixed(2), point: h.point.toArray().map(n => +n.toFixed(2)),
    col: (h.object.material && h.object.material.color) ? h.object.material.color.getHexString() : '' }));
};
window.__wallStuff = () => {
  const out = [];
  scene.traverse(o => {
    if (!o.isMesh) return;
    const p = new THREE.Vector3(); o.getWorldPosition(p);
    if (p.y < 1.0 || p.y > 3.2 || Math.abs(p.z) < 3.0) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    out.push({ name: o.name || '?', pos: p.toArray().map(n => +n.toFixed(2)),
      col: m && m.color ? m.color.getHexString() : '', map: !!(m && m.map), geo: o.geometry ? o.geometry.type : '' });
  });
  return out.slice(0, 30);
};
window.__grey = () => {
  const out = [];
  scene.traverse(o => {
    if (!o.isMesh || !o.material) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    const c = m && m.color ? m.color.getHexString() : '';
    if (m && !m.map && /^[89a-f]/.test(c) === false) return;   // مش رمادي
    const bb = new THREE.Box3().setFromObject(o); const sz = bb.getSize(new THREE.Vector3());
    const p = new THREE.Vector3(); o.getWorldPosition(p);
    out.push({ name: o.name || '?', col: c, map: !!(m && m.map), pos: p.toArray().map(n => +n.toFixed(2)),
      size: sz.toArray().map(n => +n.toFixed(2)), geo: o.geometry ? o.geometry.type : '' });
  });
  return out.slice(0, 24);
};
window.__lbl2 = () => ({ group: charGroup.position.toArray().map(n=>+n.toFixed(2)),
  list: charObjs.slice(0,3).map(o => ({ pid: o.pid, baseY: o.baseY, _baseY: o._base ? o._base.y : null,
    modelLocalY: +o.model.position.y.toFixed(2), labelLocalY: +o.label.position.y.toFixed(2), vis: o.label.visible,
    alive: !!(S.players[o.pid] && S.players[o.pid].alive) })) });
window.__lblDbg = () => charObjs.slice(0,5).map(o => {
  const mp = new THREE.Vector3(); if (o.model) o.model.getWorldPosition(mp);
  const lp = new THREE.Vector3(); if (o.label) o.label.getWorldPosition(lp);
  return { pid: o.pid, model: mp.toArray().map(n => +n.toFixed(2)), label: lp.toArray().map(n => +n.toFixed(2)),
    labelScale: o.label ? o.label.scale.toArray().map(n => +n.toFixed(2)) : null, vis: o.label ? o.label.visible : null };
});
window.__projChars = () => {
  const cv = renderer.domElement, r = cv.getBoundingClientRect(), out = [];
  charObjs.forEach(o => {
    if (!o || !o.model || !o.model.visible) return;
    const v = new THREE.Vector3(); o.model.getWorldPosition(v); v.y += 0.6; v.project(camera);
    if (v.z > 1) return;
    const pl = S.players[o.pid];
    out.push({ pid: o.pid, alive: !!(pl && pl.alive), team: pl ? ROLES[pl.role].team : null,
      x: Math.round(r.left + (v.x * 0.5 + 0.5) * r.width), y: Math.round(r.top + (-v.y * 0.5 + 0.5) * r.height) });
  });
  return out;
};
window.__clipInfo = (idx) => {
  const o = charObjs[idx || 0];
  if (!o) return null;
  const mats = {}; let meshes = 0, clipOn = 0;
  o.model.traverse(m => {
    if (!m.isMesh) return; meshes++;
    const arr = Array.isArray(m.material) ? m.material : [m.material];
    arr.forEach(x => {
      if (!x) return;
      mats[x.type] = (mats[x.type] || 0) + 1;
      if (x.clippingPlanes && x.clippingPlanes.length) clipOn++;
    });
  });
  const bb = new THREE.Box3().setFromObject(o.model);
  return { rendererClip: renderer.localClippingEnabled, meshes, clipOn, mats,
    bboxY: [+bb.min.y.toFixed(2), +bb.max.y.toFixed(2)],
    pos: o.model.position.toArray().map(n => +n.toFixed(2)), seatTop: SEAT_TOP };
};

window.__sitState = () => ({ seated, list: charObjs.slice(0, 4).map(o => ({
  y: +o.model.position.y.toFixed(2), x: +o.model.position.x.toFixed(2), z: +o.model.position.z.toFixed(2),
  seat: [+o.seat.x.toFixed(2), +o.seat.z.toFixed(2)], standY: o.standY != null ? +o.standY.toFixed(2) : null,
  chair: o.chair ? { x: +o.chair.position.x.toFixed(2), y: +o.chair.position.y.toFixed(2), z: +o.chair.position.z.toFixed(2), gy: +o.chair.parent.position.y.toFixed(2) } : null })) });
window.__camSeat = (idx, side) => {
  const o = charObjs[idx || 0];
  if (!o) return null;
  const c = o.seat;
  const L = Math.hypot(c.x, c.z) || 1;
  const tx = c.x / L, tz = c.z / L;         // اتجاه من المركز للكرسي
  const px = -tz, pz = tx;                   // عمودي عليه
  const y = 1.15;
  if (side) camera.position.set(c.x + px * 3.2 - tx * 0.6, 1.5, c.z + pz * 3.2 - tz * 0.6);
  else camera.position.set(c.x - tx * 3.8, 1.6, c.z - tz * 3.8);
  camera.lookAt(c.x, 0.8, c.z);
  camera.updateMatrixWorld();
  return { pos: camera.position.toArray().map(n => +n.toFixed(2)), seat: [+c.x.toFixed(2), +c.z.toFixed(2)] };
};
window.__camWide = (x, y, z, ly) => { try {
  camera.position.set(x, y, z); camera.lookAt(0, ly == null ? 0.7 : ly, 0); camera.updateMatrixWorld();
  if (window.__orbit && window.__orbit.enabled === false) {}
  return { pos: camera.position.toArray().map(n=>+n.toFixed(2)) };
} catch (e) { return { err: e.message }; } };
window.__freeCamAt = (x, y, z, ly) => { try {
  window.__freezeCam = true;
  try { if (EYE.on) eyeExit(); } catch (e) {}
  try { FP.active = false; } catch (e) {}
  try { controls.enabled = false; } catch (e) {}
  charObjs.forEach(o => { if (o.model) o.model.visible = true; });
  camera.position.set(x, y, z); camera.lookAt(0, ly == null ? 0.7 : ly, 0); camera.updateMatrixWorld();
  return { pos: camera.position.toArray().map(n => +n.toFixed(2)), eye: EYE.on, fp: FP.active };
} catch (e) { return { err: e.message }; } };
window.__tops = () => charObjs.map((o, i) => { const bb = new THREE.Box3().setFromObject(o.model);
  return { i, name: S.players[o.pid] ? S.players[o.pid].name : '', top: +bb.max.y.toFixed(2), bot: +bb.min.y.toFixed(2),
    y: +o.model.position.y.toFixed(2) }; });
window.__judgeOff = () => { try { JUDGE.on = false; judgeRender(); return true; } catch (e) { return 'ERR ' + e.message; } };
window.__labelX = () => charObjs.filter(o => o.label && o.label.visible).map(o => {
  const v = new THREE.Vector3().copy(o.label.position).project(camera);
  return { n: S.players[o.pid] ? S.players[o.pid].name : '', x: +v.x.toFixed(2), y: +v.y.toFixed(2) };
});
window.__forceAim = (v) => {
  EYE.forceAim = !!v;
  try { if (v) FP.anim && FP.anim.point(); else FP.anim && FP.anim.lower(); } catch (e) {}
};
window.__sfxState = () => { try { return { ctx: SFX && SFX.ctx ? SFX.ctx.state : 'none', muted: !!(SFX && SFX.muted), vol: (SFX && SFX.vol) || null, music: !!(SFX && SFX.musicOn) }; } catch (e) { return { err: e.message }; } };
window.__sfxTry = () => { const out = []; ['startNight','startDay','morning','eliminate','banner','win','lose','roleTone','reveal','stopMusic'].forEach(n => { try { if (typeof SFX[n] === 'function') { SFX[n](); out.push(n + ':ok'); } else out.push(n + ':missing'); } catch (e) { out.push(n + ':ERR'); } }); return out; };
window.__forceDay = () => { try { S.phase = 'day'; startDay(); return { phase: S.phase }; } catch (e) { return 'ERR ' + e.message; } };
window.__phaseNow = () => ({ phase: S.phase, day: S.day, labels: (typeof LABELS_ON !== 'undefined' ? LABELS_ON : null) });
window.__saveNow = () => { try { saveGame(); return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } };
window.__saveInfo = () => ({ day: S.day, night: S.night, phase: S.phase, over: !!S.over, started: !!S.started, myId: S.myId, players: S.players.map(p => ({ n: p.name, r: p.role, a: !!p.alive })) });
window.__charGroupRef = charGroup;
window.__bodyPt = (pid) => {
  try {
    const o = charObjs.find(c => c && c.pid === pid);
    if (!o || !o.model) return null;
    const w = new THREE.Vector3(); o.model.getWorldPosition(w);
    const p = new THREE.Vector3(w.x, w.y + 1.15, w.z).project(camera);
    return { x: Math.round((p.x * 0.5 + 0.5) * innerWidth), y: Math.round((-p.y * 0.5 + 0.5) * innerHeight), d: +camera.position.distanceTo(w).toFixed(2) };
  } catch (e) { return 'ERR ' + e.message; }
};
window.__deadTest = (pid) => {
  try {
    const p = S.players.find(q => q && q.id === pid);
    if (!p) return 'NOPLAYER';
    p.alive = false;
    refreshVisuals();
    const o = charObjs.find(c => c && c.pid === pid);
    let u = null, c = null;
    if (o && o.model) o.model.traverse(m => { if (!u && m.isMesh && m.material) { u = m.material.uuid; c = m.material.color && m.material.color.getHexString(); } });
    return { pid, uuid: u, color: c, phase: S.phase };
  } catch (e) { return 'ERR ' + e.message; }
};
window.__matOf = (pid) => {
  try {
    const o = charObjs.find(c => c && c.pid === pid);
    if (!o || !o.model) return null;
    let mesh = null;
    o.model.traverse(m => { if (!mesh && m.isMesh && m.material) mesh = m; });
    if (!mesh) return { pid, uuid: null, color: null, visible: false };
    return { pid, uuid: mesh.material.uuid, color: mesh.material.color ? mesh.material.color.getHexString() : null, visible: !!o.model.visible };
  } catch (e) { return 'ERR ' + e.message; }
};
window.__matAll = () => charObjs.map(c => c && c.pid).filter(v => v != null).map(pid => window.__matOf(pid));
window.__matDup = () => {
  const m = window.__matAll(); const by = {};
  m.forEach(x => { if (!x || !x.uuid) return; (by[x.uuid] = by[x.uuid] || []).push(x.pid); });
  const shared = Object.keys(by).filter(u => by[u].length > 1).map(u => ({ uuid: u.slice(0, 8), pids: by[u] }));
  return { chars: m.length, unique: Object.keys(by).length, shared };
};
window.__sceneAudit = () => {
  const out = [];
  charGroup.children.forEach((ch, idx) => {
    let meshes = 0; const uuids = [];
    ch.traverse(mm => { if (mm.isMesh && mm.material) { meshes++; if (uuids.length < 2) uuids.push(mm.material.uuid.slice(0, 8)); } });
    if (meshes) out.push({ idx, pid: ch.userData && ch.userData.pid != null ? ch.userData.pid : null, meshes, uuids, vis: ch.visible });
  });
  return { objs: charObjs.length, children: charGroup.children.length, models: out };
};
window.__charBox = (pid) => {
  try {
    const o = charObjs.find(c => c && c.pid === pid);
    if (!o || !o.model) return null;
    const bb = new THREE.Box3().setFromObject(o.model);
    const v = new THREE.Vector3(); const xs = [], ys = [];
    [bb.min.x, bb.max.x].forEach(x => [bb.min.y, bb.max.y].forEach(y => [bb.min.z, bb.max.z].forEach(z => {
      v.set(x, y, z).project(camera);
      xs.push((v.x * 0.5 + 0.5) * innerWidth); ys.push((-v.y * 0.5 + 0.5) * innerHeight);
    })));
    return { x0: Math.round(Math.min(...xs)), x1: Math.round(Math.max(...xs)), y0: Math.round(Math.min(...ys)), y1: Math.round(Math.max(...ys)), vis: !!o.model.visible };
  } catch (e) { return 'ERR ' + e.message; }
};
window.__hitInfo = (sx, sy) => {
  try {
    const rc = new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2((sx / innerWidth) * 2 - 1, -(sy / innerHeight) * 2 + 1), camera);
    const hits = rc.intersectObjects(scene.children, true);
    return hits.slice(0, 4).map(h => {
      const mt = h.object.material;
      let o = h.object, out = [];
      for (let i = 0; i < 5 && o; i++) { out.push(o.name || o.type); o = o.parent; }
      return { d: +h.distance.toFixed(2), uuid: mt && mt.uuid, hex: mt && mt.color && mt.color.getHexString(), map: !!(mt && mt.map), anc: out.join('<') };
    });
  } catch (e) { return 'ERR ' + e.message; }
};
window.__matProbe = (pid) => {
  try {
    const o = charObjs.find(c => c && c.pid === pid);
    if (!o || !o.model) return null;
    const out = [];
    o.model.traverse(m => {
      if (!m.isMesh || !m.material) return;
      const mt = m.material;
      out.push({ uuid: mt.uuid, hex: mt.color ? mt.color.getHexString() : null, map: !!mt.map, type: mt.type });
    });
    const p = S.players.find(q => q && q.id === pid);
    return { pid, alive: p ? !!p.alive : null, meshes: out };
  } catch (e) { return 'ERR ' + e.message; }
};
window.__killNow = (id) => { try { killPlayer(id, () => {}); return { alive: S.players.filter(p => p.alive).length }; } catch (e) { return 'ERR ' + e.message; } };
window.__forceNight = () => { try { S.phase = 'day'; startNight(); return { phase: S.phase }; } catch (e) { return 'ERR ' + e.message; } };
window.__nightProbe = () => ({ phase: S.phase, day: S.day, alive: S.players.filter(p => p.alive).length,
  mafia: mafiaAlive().length, over: !!S.over, steps: window.__steps, wd: window.__wdErr || null, step: window.__stepErr || null,
  turn: (document.getElementById('turn') || {}).className || '', hint: (document.getElementById('hint') || {}).textContent || '' });
window.__lblVis = () => charObjs.map((c,i)=>({i, l:c.label?c.label.visible:null, m:c.model?c.model.visible:null}));
window.__screenX = (pid) => { const o = charObjs.find(c => c && c.pid === pid); if (!o || !o.model) return null; const w = new THREE.Vector3(); o.model.getWorldPosition(w); w.project(camera); return Math.round((w.x * 0.5 + 0.5) * innerWidth); };
window.__camOrbit = (deg, radius, y) => {
  try {
    window.__freezeCam = true;
    const R = radius || (tableRadius() + 1.4);
    const a = (deg || 0) * Math.PI / 180;
    camera.position.set(Math.sin(a) * R, y || 2.05, Math.cos(a) * R);
    controls.target.set(0, 1.1, 0);
    camera.lookAt(0, 1.1, 0);
    camera.updateMatrixWorld();
    return { cam: camera.position.toArray().map(n => +n.toFixed(2)), R: +R.toFixed(2) };
  } catch (e) { return 'ERR:' + e.message; }
};
window.__camInfo = () => ({ cam: camera.position.toArray().map(n => +n.toFixed(2)), hidden: charObjs.filter(o => o && o.model && !o.model.visible).map(o => o.pid), shown: charObjs.filter(o => o && o.model && o.model.visible).length });
window.__pan = (pid) => ({ pan: +seatPan(pid).toFixed(2), gain: +seatGain(pid, null, null).toFixed(2) });
window.__panAll = () => { const ds = charObjs.filter(o => o && o.model).map(o => seatDist(o.pid)).filter(v => v != null); const mn = Math.min(...ds), mx = Math.max(...ds); return charObjs.filter(o => o && o.model).map(o => ({ pid: o.pid, pan: +seatPan(o.pid).toFixed(2), gain: +seatGain(o.pid, mn, mx).toFixed(2) })); };
window.__hapticTest = (k) => { const calls = []; const old = navigator.vibrate; navigator.vibrate = (p) => { calls.push(p); return true; }; try { haptic(k || 'out'); } finally { navigator.vibrate = old; } return calls; };
window.__tut = () => ({ open: document.getElementById('tutScreen').classList.contains('on'), i: TUT_I, done: tutDone(), steps: TUT_STEPS.map(s => s.t) });
window.__tutOpen = (i) => { tutOpen(i || 0); return window.__tut(); };
window.__tutReset = () => { try { localStorage.removeItem(TUT_KEY); } catch (e) {} return 'ok'; };
window.__stats = () => loadStats();
window.__statsReset = () => { try { localStorage.removeItem('el6_stats'); } catch (e) {} drawStatsPanel(); return 'ok'; };
window.__statsSim = (team) => { try { S.__statDone = false; recordGame(team || 'good', me() || S.players[0]); return loadStats(); } catch (e) { return 'ERR:' + e.message; } };
window.__ai = () => ({ level: SETTINGS.ai, lv: aiLv(), mem: S.aiMem || null, susp: S.players.map(p => ({ id: p.id, n: p.name, role: p.role, alive: p.alive, s: Object.fromEntries(Object.entries(p.suspicion || {}).map(([k, v]) => [k, +v.toFixed(2)])) })) });
window.__aiSet = (k) => { SETTINGS.ai = k; return SETTINGS.ai; };
window.__winner = () => ({ over: !!S.over, winner: S.winner || null, day: S.day, alive: S.players.filter(p => p.alive).length, phase: S.phase });
window.__aiSeed = (pid) => {   // تجربة: ذاكرة مزروعة عشان نشوف البوت بيرجعلها ولا لأ
  const a = S.players.filter(p => p.alive);
  if (a.length < 4) return 'few';
  const t = (pid == null) ? a[1].id : pid;
  const acc = a.filter(x => x.id !== t).slice(0, 3);
  acc.forEach(x => aiNote(x.id, t, 'acc'));
  aiNote(a.filter(x => x.id !== t)[0].id, a.filter(x => x.id !== t)[2].id, 'def');
  return { target: byId(t).name, id: t, accusers: acc.map(x => x.name) };
};
window.__aiLine = (pid) => { try { const p = byId(pid); return botLine(p); } catch (e) { return 'ERR:' + e.message; } };
window.__aiMafia = () => { try { const g = goodAlive(); const m = mafiaAlive(); const t = aiMafiaPick(m[0], g, m); return { pick: t && t.name, good: g.map(x => x.name) }; } catch (e) { return 'ERR:' + e.message; } };
window.__tbox = () => { try { return __tableScreenBox(); } catch (e) { return 'ERR:' + e.message; } };
window.__tname = () => { try { const t = tableGroup.getObjectByName('__tableTop'); return t ? {r: t.geometry.parameters.radiusTop, y: t.position.y, inGroup: !!t.parent} : 'missing'; } catch (e) { return 'ERR:' + e.message; } };
window.__lblPos = () => charObjs.map((c,i)=>{ if(!c.label) return null; const v=c.label.position.clone().project(camera); return {i, pid:c.pid, vis:c.label.visible, x:Math.round((v.x*0.5+0.5)*innerWidth), y:Math.round((0.5-v.y*0.5)*innerHeight)}; }).filter(Boolean);
window.__aimCam = (o) => { FP.camCfg = Object.assign(FP.camCfg || {}, o || {}); return FP.camCfg; };
window.__fpSet = (o) => { FP.frame = Object.assign(FP.frame || {}, o || {}); return FP.frame; };
window.__dbg = () => ({
  over: !!S.over,
  aim: !!FP.aim,
  fp: { active: FP.active, show: FP.show, mode: FP.mode, cam: camera.position.toArray().map(n => +n.toFixed(2)), rot: [+camera.rotation.x.toFixed(2), +camera.rotation.y.toFixed(2)], fov: camera.fov },
  phase: S.phase, night: S.night, day: S.day, alive: S.players.filter(p => p.alive).length, votes: S.voteHist || { t: 0, m: 0 },
  flow: { discussing: !!S.discussing, votingNow: !!S.votingNow, muted: S.mutedToday, myAlive: !!(S.players[S.myId] && S.players[S.myId].alive),
    turnOn: !!(document.getElementById('turn') && document.getElementById('turn').classList.contains('on')),
    turnWho: (document.getElementById('turnWho') || {}).textContent || '', over: !!S.over, revoted: !!S.revoted, actions: document.querySelectorAll('#actions button').length },
  visModels: charObjs.filter(o => o.model && o.model.visible).length,
  sel: (function(){ try { return fpSelectable().map(o => ({ pid: o.pid, name: (S.players[o.pid]||{}).name, role: (S.players[o.pid]||{}).role })); } catch(e){ return []; } })(),
  boxes: [...document.querySelectorAll('.fp-hit')].filter(b => b.style.display !== 'none').map(b => ({ n: b.textContent.trim(), l: b.style.left, t: b.style.top, w: b.style.width, h: b.style.height })),
  myRole: (S.players[S.myId] || {}).role,
  eyesOn: !!document.querySelector('.eyes-scene.on'),
  eye: { on: EYE.on, pos: camera.position.toArray().map(n => +n.toFixed(2)), rot: [+camera.rotation.x.toFixed(2), +camera.rotation.y.toFixed(2)], myId: S.myId },
  chars: charObjs.length,
  first: charObjs[0] ? {
    pos: charObjs[0].model.position.toArray().map(n => +n.toFixed(2)),
    scale: charObjs[0].model.scale.toArray().map(n => +n.toFixed(3)),
    visible: charObjs[0].model.visible,
    parent: !!charObjs[0].model.parent,
    meshes: (() => { let n = 0; charObjs[0].model.traverse(o => { if (o.isMesh) n++; }); return n; })(),
    opacity: (() => { let o = null; charObjs[0].model.traverse(m => { if (m.isMesh && m.material && o === null) o = m.material.opacity; }); return o; })(),
  } : null,
  cam: camera.position.toArray().map(n => +n.toFixed(2)),
  sceneKids: scene.children.length,
});

let _qT = 0, _qN = 0;
function qualityTick(dt) {
  if (LITE) return;
  _qT += dt; _qN++;
  if (_qT < 2.5) return;
  const fps = _qN / _qT;
  _qT = 0; _qN = 0;
  if (fps < 30 && QUALITY > 1.05) {
    QUALITY = Math.max(1, QUALITY - 0.35);
    renderer.setPixelRatio(QUALITY); renderer.setSize(innerWidth, innerHeight);
    try { if (ENG) ENG.setSize(innerWidth, innerHeight); } catch (e) {}
  } else if (fps > 55 && QUALITY < DPR_MAX) {
    QUALITY = Math.min(DPR_MAX, QUALITY + 0.35);
    renderer.setPixelRatio(QUALITY); renderer.setSize(innerWidth, innerHeight);
  }
}

function animate() {
  try { judgeTick(); } catch (e) {}
  try { charTick(); } catch (e) {}
  requestAnimationFrame(animate);
  qualityTick(1 / 60);
  if (FP.active) {
    charObjs.forEach(o => { if (o.label) o.label.visible = false; });
    if (!window.__freezeCam) {
      if (FP.lookMode && FP.aimTarget) { camera.lookAt(FP.aimTarget); }   // تصويب ثابت على مركز الطاولة
      else camera.rotation.set(FP.pitch, FP.yaw, 0);
    }
    if (FP.handRig) {
      camera.updateMatrixWorld();
      // في وضع التصويب الإيد بتتصغّر وتنزل تحت شوية عشان ماتغطّيش الطاولة
      const aim = !!FP.lookMode;
      if (FP.handRig.userData.aim !== aim) {
        FP.handRig.userData.aim = aim;
        FP.handRig.scale.setScalar(aim ? 0.60 : 1);
      }
      const ox = aim ? 0.40 : 0.22, oy = aim ? -0.56 : -0.28, oz = aim ? -0.62 : -0.55;
      FP.handRig.position.set(ox, oy, oz).applyQuaternion(camera.quaternion).add(camera.position);
      FP.handRig.quaternion.copy(camera.quaternion);
    }
    if (FP.hold) { FP.hold.position.copy(camera.position); FP.hold.quaternion.copy(camera.quaternion); }
    const hit = fpAimTarget();
    FP.target = hit;
    fpHitBoxes();
    if (hit && FP.anim && FP.lastAim !== hit.p.id) { FP.lastAim = hit.p.id; FP.anim.point(); }
    const nameEl = fpNameEl();
    nameEl.style.display = 'none';
    try { fpAimName(hit && hit.p ? hit.p.name : null, FP.pt ? Object.assign({}, FP.pt, { down: !!FP.ptDown }) : null); } catch (e) {}
    if (FP.rig) {
      const d = hit ? hit.head.clone().sub(camera.position) : new THREE.Vector3(0, 0, -1);
      const yaw = Math.atan2(-d.x, -d.z) - FP.yaw;
      const pitch = Math.atan2(d.y - camera.position.y, Math.hypot(d.x, d.z)) - FP.pitch;
      const cy = Math.max(-0.55, Math.min(0.55, yaw));
      const cp = Math.max(-0.30, Math.min(0.30, pitch));
      FP.rig.rotation.y += (cy * 0.9 - FP.rig.rotation.y) * 0.15;
      FP.rig.rotation.x += (-cp * 0.7 - FP.rig.rotation.x) * 0.15;
    }
    if (FP.anim) FP.anim.update(1 / 60);
  } else {
    if (charObjs.length) {
      const v = new THREE.Vector3();
      const ds = charObjs.map(o => {
        if (!o.model) return { o, d: 999, seen: false };
        v.copy(o.model.position); v.y += 1.7;
        const dist = v.distanceTo(camera.position);
        v.project(camera);
        const seen = v.z < 1 && Math.abs(v.x) < 0.78 && v.y < 0.95 && v.y > -0.9;
        return { o, d: dist, seen };
      }).filter(x => x.seen);
      ds.sort((a, b) => a.d - b.d);
      const keepN = Math.max(4, Math.ceil(charObjs.length * 0.5));
      const keep = new Set(ds.slice(0, keepN).map(x => x.o));
      const _pv = new THREE.Vector3(), _rv = new THREE.Vector3();
      charObjs.forEach(o => {
        if (!o.label) return;
        // حجم ثابت على الشاشة: ٣٠ بكسل ارتفاع مهما قرب أو بعد اللاعب (كان بيطلع عملاق لما يقرّب)
        const __ld = camera.position.distanceTo(o.label.position) || 1;
        const __ppx = 2 * __ld * Math.tan((camera.fov * Math.PI / 180) / 2) / Math.max(1, innerHeight);
        const __lh = 30 * __ppx;
        o.label.scale.set(__lh * 4, __lh, 1);
        o.label.visible = (S.phase === 'day') && !JUDGE.on && keep.has(o);   // في وضع الحكم الأسماء في البانل
        // اللافتة تفضل جوه الشاشة أفقيًا (كانت بتتقص على الحواف)
        const hm = o.label.userData.home;
        if (hm) { o.label.position.x = hm.x; o.label.position.z = hm.z; }
        if (o.label.visible && hm) {
          const LIM = 0.66;
          for (let it = 0; it < 4; it++) {
            _pv.copy(o.label.position).project(camera);
            if (!(_pv.z < 1) || Math.abs(_pv.x) <= LIM) break;
            const dist = Math.max(0.6, o.label.position.distanceTo(camera.position));
            const halfW = Math.tan((camera.fov * Math.PI / 180) / 2) * camera.aspect * dist;
            const dx = (_pv.x - Math.sign(_pv.x) * LIM) * halfW;
            _rv.set(1, 0, 0).applyQuaternion(camera.quaternion);
            o.label.position.x -= _rv.x * dx;
            o.label.position.z -= _rv.z * dx;
          }
        }
        // اسم مش فوق راس ظاهر = مانكتبهوش: أي لافتة بتقع على سطح الطاولة على الشاشة بتختفي
        if (o.label.visible) {
          const tb = __tableScreenBox();
          if (tb) {
            _pv.copy(o.label.position).project(camera);
            const sx = (_pv.x * 0.5 + 0.5) * innerWidth, sy = (0.5 - _pv.y * 0.5) * innerHeight;
            if (sx > tb.x0 && sx < tb.x1 && sy > tb.y0 && sy < tb.y1) o.label.visible = false;
            // لافتة ملزوقة في الحرف ومتقروضة = مش مقروءة، بنخفيها
            if (sx < 62 || sx > innerWidth - 62) o.label.visible = false;
            // وصاحب اللافتة نفسه لو خرج من الكادر أو بقى على الطرف، اسمه مايتكتبش
            const __pv2 = new THREE.Vector3(); o.model.getWorldPosition(__pv2); __pv2.project(camera);
            if (Math.abs(__pv2.x) > 0.92 || __pv2.z > 1) o.label.visible = false;
          }
        }
      });
    }
    // اللاعب المحلي بيشوف من عينه — موديله (وراسه) مش بيترسم في الكادر العادي
    try {
      charObjs.forEach(o => {
        if (!o || !o.model) return;
        const pl = S.players[o.pid];
        if (pl && pl.isHuman) o.model.visible = false;
      });
    } catch (e) {}
    const ne = document.getElementById('fpName'); if (ne) ne.style.display = 'none';
    if (EYE.on) eyeUpdate(); else if (!window.__freezeCam) controls.update();
    if ((window.__opq = (window.__opq || 0) + 1) % 6 === 0) {   // مسح دوري: كل شخصية معتمة ومكتوبة بالعمق
      try {
        for (const pid in S.players) {
          const p = S.players[pid]; if (!p || !p.model) continue;
          p.model.renderOrder = 0;
          p.model.traverse(mm => {
            if (!mm.isMesh || !mm.material) return;
            const arr = Array.isArray(mm.material) ? mm.material : [mm.material];
            arr.forEach(mt => {
              if (mt.transparent !== false) mt.transparent = false;
              if (mt.opacity !== 1) mt.opacity = 1;
              if (mt.depthWrite !== true) mt.depthWrite = true;
              if (mt.depthTest !== true) mt.depthTest = true;
              if (!(mt.alphaTest > 0)) mt.alphaTest = 0.5;
              if (mt.side !== THREE.FrontSide) mt.side = THREE.FrontSide;
            });
          });
        }
        renderer.sortObjects = true;
        // أي منصة حكم قديمة/قريبة من الكاميرا بتتشال من الكادر (كانت بتعمل بلوك بيج تحت)
        scene.traverse(ob => {
          if (ob && ob.name === '__judgeBench') {
            const d = ob.position.distanceTo(camera.position);
            ob.visible = d > 3.2;
          }
        });
        if (typeof JUDGE !== 'undefined' && JUDGE && JUDGE.obj) {
          const jd = JUDGE.obj.position.distanceTo(camera.position);
          const show = jd > 3.6;
          if (JUDGE.bench) JUDGE.bench.visible = show;
          if (JUDGE.obj) JUDGE.obj.visible = show;
          if (JUDGE.tag) JUDGE.tag.visible = show;
          if (JUDGE.glow) JUDGE.glow.visible = show;
        }
      } catch (e) {}
    }
    if (SEATCAM.pos && !FP.active && !window.__freezeCam && performance.now() < SEATCAM.until) {
      camera.position.copy(SEATCAM.pos);
      if (SEATCAM.tgt) { controls.target.copy(SEATCAM.tgt); camera.lookAt(SEATCAM.tgt); }
      camera.updateMatrixWorld();
    }
    // ---- كاميرا ما تدخلش جوه حد: ارتفاع أدنى + نصف قطر أدنى + إخفاء أقرب موديل ----
    try { camGuards(); } catch (e) {}
  }
  const t = performance.now() * 0.001;
  if (!window.__spAt || t * 1000 - window.__spAt > 250) { window.__spAt = t * 1000; try { spatialTick(); } catch (e) {} }
  if (JUDGE.mixer) { try { JUDGE.mixer.update(1 / 60); } catch (e) {} }
  else if (JUDGE.obj) {
    JUDGE.obj.rotation.y = Math.sin(t * 0.28) * 0.05;
    JUDGE.obj.rotation.x = Math.sin(t * 0.19 + 1.1) * 0.012;
  }
  if (chandelierObj) chandelierObj.rotation.y = Math.sin(t * 0.12) * 0.05;
  smokeSprites.forEach((sp, i) => {
    sp.position.x += Math.sin(t * 0.13 + sp.userData.phase) * 0.0016;
    sp.position.y = sp.userData.baseY + Math.sin(t * 0.19 + i) * 0.07;
    sp.material.opacity = 0.045 + 0.03 * (0.5 + 0.5 * Math.sin(t * 0.25 + i));
  });
  redRim.intensity = 8 + Math.sin(t * 0.9) * 1.6;
  if (!window.__noRender) { if (ENG) ENG.render(scene, camera); else renderer.render(scene, camera); }
  if (!FP.active) fpClearHitBoxes();
  if (SHOW_FP_HAND && FP.scene && FP.show && FP.active) {   // إيد المنظور الأول ممنوعة تظهر — طلب المالك
    renderer.autoClear = false;
    if (new URLSearchParams(location.search).get('magenta') === '1') {
      const oc = renderer.getClearColor(new THREE.Color()); const oa = renderer.getClearAlpha();
      renderer.setClearColor(0xff00ff, 1); renderer.clear(true, true, true);
      renderer.setClearColor(oc, oa);
    } else { renderer.clearDepth(); }
    FP.cam.aspect = camera.aspect; FP.cam.updateProjectionMatrix();
    // في وضع التصويب نبعد كاميرا الإيد لورا شوية عشان الإيد تتصغّر وماتغطّيش الأزرار
    try {
      if (!FP.camBase) FP.camBase = FP.cam.position.clone();
      const shift = FP.lookMode ? 1.85 : 0;
      if (FP.cam.userData.shift !== shift) {
        FP.cam.userData.shift = shift;
        const fwd = new THREE.Vector3(); FP.cam.getWorldDirection(fwd);
        FP.cam.position.copy(FP.camBase).addScaledVector(fwd, -shift);
        FP.cam.updateMatrixWorld();
      }
    } catch (e) {}
    fpFrame();
    // الأسماء فوق الروس في النهار بس — أي كود تاني بيحاول يظهرها في الليل بيتلغى هنا
    if (S.phase !== 'day' && charObjs.length) {
      for (let i = 0; i < charObjs.length; i++) { const c = charObjs[i]; if (c && c.label && c.label.visible) c.label.visible = false; }
    }
    // أمان: لو خرجنا من التصويب بأي طريق، رجّع موديل اللاعب اللي كنا مخبّيينه
    if (FP.hidMine && !FP.active && !EYE.on) {
      try { charObjs.forEach(c => { if (c.model) c.model.visible = true; if (c.label) c.label.visible = LABELS_ON; }); } catch (e) {}
      FP.hidMine = null;
    }
    renderer.render(FP.scene, FP.cam);
    renderer.autoClear = true;
    if (!FP.logged) { FP.logged = true; console.log('HAND overlay draw calls ' + renderer.info.render.calls); }
  }
}

(async function boot() {
  buildRoom();
  buildProps();
  S.cast = ROSTER.slice(0, 16);
  S.N = 16;
  animate();
  wireUI();
  cameraTo([0, 4.1, 9.2], [0, 1.05, 0], 2600);
  await loadAll();
  // single build, after every model is in memory
  (window.__boot = window.__boot || []).push('loadAll done');
  try { buildTableAndSeats(); } catch (e) { console.warn('buildTableAndSeats:', e && e.message); }
  (window.__boot = window.__boot || []).push('seats ' + charObjs.length);
  try { ENG = await ENG_PROMISE; } catch (e) {}

  /* EL6 engine budget pass: instanced chairs (each one still toggles on its own),
     instanced decor, and small props stop casting shadows. */
  if (ENG) {
    try {
      const B = ENG.budget;
      const chairRes = B.proxyInstances(scene, { match: o => /dining_chair/i.test(o.name || ''), min: 4 });
      const instRes = B.autoInstance(scene, { min: 4, skip: o => /dining_chair|label|hand/i.test(o.name || '') });
      const shadowOff = B.shadowBudget(scene, { minTri: 2000 });
      window.__budget = { chairs: chairRes, decor: instRes, shadowOff, lod: 0 };
      // LOD للموديلات الثقيلة (اللاعبين): الموديلات الحقيقية بتتحمّل متأخر، فبنعيد المحاولة
      const triL = (g) => (g ? (g.index ? g.index.count : (g.attributes && g.attributes.position ? g.attributes.position.count : 0)) / 3 : 0);
      const doneMeshes = new Set();
      const buildLOD = () => {
        try {
          const items = [];
          charObjs.forEach(c => {
            if (!c || !c.model) return;
            c.model.traverse(m => {
              if (!m.isMesh || !m.geometry || doneMeshes.has(m.uuid)) return;
              if (triL(m.geometry) < 4000) return;
              const low = decimateTo(m.geometry, 0.28);
              if (!low || triL(low) >= triL(m.geometry)) return;
              doneMeshes.add(m.uuid);
              items.push({ mesh: m, low });
            });
          });
          if (items.length) {
            B.geometryLOD(items, { far: 7.5, near: 6 });
            window.__budget.lod = doneMeshes.size;
            console.log('EL6 LOD meshes ' + doneMeshes.size);
          }
        } catch (e) {}
      };
      // الموديلات بتوصل على دفعات — بنعيد كل ١٫٥ ثانية لحد ما نخلص (٥ لفّات فاضية ورا بعض)
      buildLOD();
      let idleRounds = 0, rounds = 0;
      const lodTimer = setInterval(() => {
        rounds++;
        const before = doneMeshes.size;
        buildLOD();
        if (doneMeshes.size === before) idleRounds++; else idleRounds = 0;
        if (idleRounds >= 5 || rounds > 40) clearInterval(lodTimer);
      }, 1500);
      console.log('EL6 budget', JSON.stringify(window.__budget));
    } catch (e) { console.warn('EL6 budget failed', e); }
  }
  try { await Promise.race([setupHand(), new Promise(r => setTimeout(r, 12000))]); } catch (e) { console.warn('setupHand:', e && e.message); }
  (window.__boot = window.__boot || []).push('hand done');
  if (new URLSearchParams(location.search).get('eye') === '1') {
    if (S.myId == null) S.myId = 0;
    const ok = eyeEnter();
    document.title = 'EYE ' + ok + ' n=' + charObjs.length;
  }

  if (new URLSearchParams(location.search).get('eyestest')) {
    document.getElementById('splashScreen').classList.remove('on');
    document.getElementById('startScreen').classList.remove('on');
    S.night = 1;
    const st = new URLSearchParams(location.search).get('eyestest');
    if (st === '2') {
      eyes().wake({ role: 'doctor', mode: 'self', playerName: 'أنت', night: 1, holdMs: 6000 });
    } else {
      eyes().close({ mode: 'other', night: 1, holdMs: 2500 });
    }
  }
  if (new URLSearchParams(location.search).get('room') === '1') {
    document.getElementById('splashScreen').classList.remove('on');
    document.getElementById('startScreen').classList.remove('on');
  }
  if (new URLSearchParams(location.search).get('eye') === '1') {
    document.getElementById('splashScreen').classList.remove('on');
    document.getElementById('startScreen').classList.remove('on');
    setTimeout(() => {
      if (S.myId == null) S.myId = 0;
      const iv = setInterval(() => {
        try {
          if (charObjs.length && eyeEnter()) { clearInterval(iv); console.log('EYE debug ok'); }
          else console.log('EYE wait chars=' + charObjs.length + ' myId=' + S.myId);
        } catch (e) { console.log('EYE error ' + e.message); clearInterval(iv); }
      }, 400);
      setTimeout(() => clearInterval(iv), 30000);
    }, 800);
  }
  if (new URLSearchParams(location.search).get('killdemo') === '1') {
    document.getElementById('splashScreen').classList.remove('on');
    document.getElementById('startScreen').classList.remove('on');
    setTimeout(() => {
      if (!S.players.length) {
        S.myId = 0;
        S.players = S.cast.map((c, i) => ({ id: i, name: c.name, slug: c.slug, role: 'citizen', alive: true, isHuman: i === 0, said: 0, suspicion: {} }));
        S.players[0].role = 'leader';
        [3, 7, 11].forEach(i => { if (S.players[i]) S.players[i].role = 'mafia'; });
      }
      const iv = setInterval(() => {
        if (!FP.scene && !HIDE_HAND) return;
        clearInterval(iv);
        enterFP(S.players[S.myId], () => {}, 'kill');
      }, 400);
      setTimeout(() => clearInterval(iv), 25000);
    }, 1500);
  }
  if (new URLSearchParams(location.search).get('fpdemo') === '1') {
    document.getElementById('splashScreen').classList.remove('on');
    document.getElementById('startScreen').classList.remove('on');
    setTimeout(() => {
      const t = (S.players || []).find(p => p && p.role && ROLES[p.role] && ROLES[p.role].team !== 'mafia') || (S.players || [])[1];
      FP.demoName = (t && t.name) || 'المعلم سليم';
      enterFP({ id: 0 }, () => {}, 'kill');
      if (new URLSearchParams(location.search).get('fist') === '1') {
        setTimeout(() => {
          try { FP.anim && FP.anim.fist(); console.log('HAND fist called'); }
          catch (e) { console.log('HAND fist error: ' + e.message); }
        }, 200);
      }
    }, 2600);
  }
  if (new URLSearchParams(location.search).get('fp') === '1') {
    document.getElementById('splashScreen').classList.remove('on');
    document.getElementById('startScreen').classList.remove('on');
    document.querySelector('.hud').style.display = 'none';
    if (FP.scene) {
      FP.show = true;
      if (FP.anim) FP.anim.point();
      camera.position.set(0, 1.62, 3.4);
      camera.rotation.order = 'YXZ';
      camera.rotation.set(-0.12, 0, 0);
      FP.active = true; FP.yaw = 0; FP.pitch = -0.12;
      camera.position.set(0, 1.62, 3.4);
      camera.rotation.order = 'YXZ';
      camera.rotation.set(-0.12, 0, 0);
      FP.active = true;
      FP.yaw = 0; FP.pitch = -0.12;
      if (FP.anim) FP.anim.point();
    }
  }

  setTimeout(() => {
    if (FP.arm) {
      const b = new THREE.Box3().setFromObject(FP.arm);
      const mn = b.min, mx = b.max;
      const cam = new THREE.Vector3();
      camera.getWorldPosition(cam);
      console.log('HAND posed world min ' + [mn.x, mn.y, mn.z].map(n => +n.toFixed(2)).join(',') +
        ' max ' + [mx.x, mx.y, mx.z].map(n => +n.toFixed(2)).join(',') +
        ' cam ' + [cam.x, cam.y, cam.z].map(n => +n.toFixed(2)).join(',') +
        ' camFov ' + camera.fov);
    }
  }, 2500);
  $('loader').style.opacity = '0';
  setTimeout(() => $('loader').style.display = 'none', 600);
  // الديكور والحكم والمجسمات التقيلة بعد أول رسم — اللعبة بقت قابلة للعب
  setTimeout(() => {
    loadDeferred().then(() => {
      try { buildProps(); } catch (e) {}
      // الشخصيات الباقية وصلت: نبني الكراسي من أول وجديد قبل ما اللعبة تبدأ
      try { ensureSeats(); } catch (e) {}
    });
    if (new URLSearchParams(location.search).get('judgerig') === '1') loadJudgeRig();
    // ضمان إن الكراسي مليانة حتى لو التحميل البطيء اتأخر
    setTimeout(() => { try { ensureSeats(); } catch (e) {} }, 6000);
    setTimeout(() => { try { ensureSeats(); } catch (e) {} }, 14000);
  }, 900);
})();

/* ==================== TEST HOOK — للتحقق المحلي فقط (?testhook=1) ==================== */
if (new URLSearchParams(location.search).get('testhook') === '1') {
  window.__mt = {
    state() {
      return {
        phase: S.phase, day: S.day, night: S.night, over: !!S.over,
        alive: S.players.filter(p => p.alive).map(p => ({ id: p.id, name: p.name, role: p.role })),
        myId: S.myId, myRole: S.players[S.myId] && S.players[S.myId].role,
        n: S.players.length, fp: !!FP.active, fpTarget: FP.target ? FP.target.p.id : null,
      };
    },
    setMyRole(r) {
      const p = S.players[S.myId];
      if (!p) return null;
      p.role = r; applyRoleFlag();
      return p.role;
    },
    fpPick(id) {
      const p = S.players[id];
      const o = p && objOf(p);
      if (!o || !FP.active) return false;
      fpPickPlayer(o);
      return true;
    },
    fpPickAny() {
      if (!FP.active) return false;
      const cands = S.players.filter(p => p.alive && p.id !== S.myId);
      for (const p of cands) { const o = objOf(p); if (o) { fpPickPlayer(o); return true; } }
      return false;
    },
    modalOpen() { const e = $('modal'); return !!(e && e.classList.contains('on')); },
    /* ---- اختبار مسار القتل بالمنظور الأول ---- */
    fpKill(id, cb) {
      if (!FP.scene) FP.scene = { fake: true };      // اختبار: من غير موديل الإيد
      enterFP(S.players[id], cb, 'kill');
      return !!FP.active;
    },
    fpTick() { fpHitBoxes(); },
    fpVis() { const l = FP.hits; return l ? [...l.children].filter(b => b.style.display !== 'none').length : 0; },
    fpFallbackOpen() { const el = document.getElementById('fpFallback'); return !!(el && el.style.display !== 'none'); },
    fpFallbackButtons() { const el = document.getElementById('fpFallback'); return el ? el.querySelectorAll('button').length : 0; },
    fpFallbackClick(i) { const el = document.getElementById('fpFallback'); const btns = el ? el.querySelectorAll('button') : []; if (btns[i]) btns[i].click(); },
    fpActive() { return !!FP.active; },
    fpAge(ms) { FP.startedAt = performance.now() - (ms || 1000); },
    fpForceList() { FP.aimTried = true; FP.yaw += Math.PI; camera.rotation.set(0.5, FP.yaw, 0); camera.updateMatrixWorld(); },
    fpLookAway() {                       // اختبار: نلف الكاميرا بعيد عن الترابيزة
      FP.yaw += Math.PI;
      camera.rotation.set(0.5, FP.yaw, 0);
      camera.updateMatrixWorld();
    },
    fpChipClick(i) {
      const l = FP.hits;
      if (!l) return false;
      const vis = [...l.children].filter(b => b.style.display !== 'none');
      const b = vis[i] || vis[0];
      if (!b) return false;
      b.click();
      return true;
    },
  };
}
