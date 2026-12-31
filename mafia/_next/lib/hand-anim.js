// hand-anim.js v2 — أنيميشن إيد الاتهام للعبة المافيا
// مبني على هيكل: FREE GameReady [FPS Female Arms] by BAMEN — CC-BY-4.0
// https://sketchfab.com/3d-models/free-gameready-fps-female-arms-007f5dd998ad4376943ed6fb3dfa2e15
//
// الاستخدام:
//   import { createHandAnimator } from './hand-anim.js';
//   const hand = createHandAnimator(THREE, gltf.scene, {
//     side: 'R',
//     aimRoot: handRig,          // Group حاوي الموديل، ملزوق في الكاميرا (منظور أول)
//     mixer,                     // اختياري: AnimationMixer بتاع الكليبات الخمسة
//   });
//   await hand.accuse(playerMesh);   // رفع ← تشاور على اللاعب ← قبضة تأكيد ← تنزيل
//   hand.point(targetVec3);          // تشاور موجّه على هدف (Vector3 أو Object3D)
//   hand.extend(); hand.fist(); hand.lower();
//   // في حلقة الرسم: hand.update(deltaSeconds);
//
// إصلاحات v2 (مراجعة هاجر):
//  1) مطابقة العظام بأسماء GLTFLoader المعقّمة: Three بيشيل النقط والأقواس
//     من أسماء العقد (Hand.R_027 بتبقى HandR_027) فالمطابقة هنا بتطبّع
//     الاسمين قبل المقارنة — بتشتغل سواء الاسم خام أو معقّم.
//  2) point(target): توجيه حقيقي على اللاعب المتهم — yaw/pitch على aimRoot
//     محسوبين من موقع الهدف بالنسبة للكاميرا، فالتشاور بيصيب يمين وشمال.
//  3) تعارض AnimationMixer: الموديول بيستلم التحكم (takeOver) وبيوقف أي
//     أكشن شغال قبل ما يكتب على العظام، وrelease() بترجع التحكم للميكسر.
//     من غير الاستلام الصريح update() ما بتكتبش فوق الميكسر.
//  4) accuse() تايم لاين حركة كامل بـPromise، مش وقفات منفصلة.
//  5) المعايرة على كاميرا FOV ~70 على مستوى العين (شوف index.html الديمو).

const FINGER_NAMES = { 1: 'pinky', 2: 'ring', 3: 'middle', 4: 'index', 5: 'thumb' };

const CURL = {
  straight: [0, 0, 0, 0],
  relaxed: [0.05, 0.28, 0.22, 0.12],
  curled: [0.35, 1.55, 1.35, 0.9],
  thumbCurled: [0.45, 0.6, 0.4, 0],
  thumbRelaxed: [0.1, 0.25, 0.15, 0],
};

// محاور عظام الدراع في الأصل: Y على طول الدراع، Z ناحية المشاهد.
// الرفع/التنزيل دوران حوالين Z، ولف الكف roll حوالين Y (إصلاح قلب الإيد v1).
const POSES = {
  point: {
    fingers: { index: 'straight', middle: 'curled', ring: 'curled', pinky: 'curled', thumb: 'thumbCurled' },
    arm: { shoulderPitch: 0.18, elbowPitch: 0.12, wristPitch: 0.05, roll: 0.35, lift: 0.1, reach: 0.08 },
  },
  extend: {
    fingers: { index: 'straight', middle: 'straight', ring: 'straight', pinky: 'straight', thumb: 'straight' },
    arm: { shoulderPitch: 0.22, elbowPitch: 0.08, wristPitch: 0.95, roll: 1.35, lift: 0.14, reach: 0.12 },
  },
  fist: {
    fingers: { index: 'curled', middle: 'curled', ring: 'curled', pinky: 'curled', thumb: 'thumbCurled' },
    arm: { shoulderPitch: 0.15, elbowPitch: 0.28, wristPitch: 0.1, roll: 0.25, lift: 0.08, reach: 0.04 },
  },
  lower: {
    fingers: { index: 'relaxed', middle: 'relaxed', ring: 'relaxed', pinky: 'relaxed', thumb: 'thumbRelaxed' },
    arm: { shoulderPitch: -0.38, elbowPitch: -0.08, wristPitch: -0.08, roll: 0, lift: -0.2, reach: -0.04 },
  },
};

// تطبيع اسم العظمة: شيل كل اللي GLTFLoader/PropertyBinding بيشيله
// (نقط، أقواس، شرط مائلة، نقطتين) وحوّل لصغير، عشان Hand.R_027 == HandR_027.
export function normalizeBoneName(name) {
  return String(name || '').replace(/[.\[\]:/\\]/g, '').toLowerCase();
}

export function createHandAnimator(THREE, modelRoot, options = {}) {
  const side = options.side === 'L' ? 'L' : 'R';
  const other = side === 'R' ? 'L' : 'R';
  const speed = options.speed ?? 7;
  const aimRoot = options.aimRoot || null;
  const mixer = options.mixer || null;

  const bones = { fingers: {} };
  const rest = new Map();
  let rootBone = null;

  const fingerRe = new RegExp(`^finger_(\\d)(\\d)${side.toLowerCase()}(_\\d+)?$`);
  modelRoot.traverse((node) => {
    const n = normalizeBoneName(node.name);
    const finger = n.match(fingerRe);
    if (finger) {
      const name = FINGER_NAMES[finger[1]];
      if (name) (bones.fingers[name] ??= [])[Number(finger[2]) - 1] = node;
    } else if (n.startsWith(`hand${side.toLowerCase()}`)) bones.hand = node;
    else if (n.startsWith(`forearm${side.toLowerCase()}`)) bones.forearm = node;
    else if (n.startsWith(`shoulder_2${side.toLowerCase()}`)) bones.shoulder = node;
    else if (n.startsWith(`shoulder${side.toLowerCase()}`)) bones.clavicle = node;
    if (n.startsWith('_rootjoint')) rootBone = node;
    if (node.isBone || finger || n.startsWith('hand') || n.startsWith('forearm') || n.startsWith('shoulder')) {
      rest.set(node, { q: node.quaternion.clone(), p: node.position.clone() });
    }
  });

  if (!bones.hand || !bones.fingers.index) {
    throw new Error('hand-anim: ملقتش عظام الإيد في الموديل — اتأكد إنه أصل BAMEN FPS Arms');
  }

  if (options.hideOtherSide !== false) {
    modelRoot.traverse((node) => {
      if (normalizeBoneName(node.name).startsWith(`shoulder${other.toLowerCase()}`)) {
        node.scale.setScalar(0.0001);
      }
    });
  }

  // --- التحكم والميكسر -------------------------------------------------
  // controlled=true يعني الموديول هو اللي بيكتب على العظام. لو فيه ميكسر
  // ومش مستلمين، update() ما بتلمسش العظام عشان ما تتخانقش مع الكليبات.
  let controlled = !mixer;
  function takeOver() {
    if (mixer) mixer.stopAllAction();
    controlled = true;
  }
  function release() {
    controlled = false;
  }

  const curlSign = side === 'R' ? -1 : 1;
  const sideSign = side === 'R' ? 1 : -1;
  const tmpQ = new THREE.Quaternion();
  const rollQ = new THREE.Quaternion();
  const axisZ = new THREE.Vector3(0, 0, 1);
  const axisY = new THREE.Vector3(0, 1, 0);

  let targets = new Map();
  let targetLift = 0, targetReach = 0, lift = 0, reach = 0;
  let currentPose = null;
  const rootRest = rootBone ? rootBone.position.clone() : new THREE.Vector3();

  // --- التوجيه على الهدف ------------------------------------------------
  let aimYaw = 0, aimPitch = 0, targetYaw = 0, targetPitch = 0;
  const aimRest = aimRoot ? aimRoot.rotation.clone() : null;
  const _v = new THREE.Vector3();

  function aimAt(target) {
    if (!aimRoot || !target) { targetYaw = 0; targetPitch = 0; return; }
    if (target.isObject3D) target.getWorldPosition(_v);
    else _v.copy(target);
    // حوّل الهدف لإحداثيات أبو aimRoot (الكاميرا عادة) واحسب زوايا النظر
    const parent = aimRoot.parent;
    if (parent) parent.worldToLocal(_v);
    const dx = _v.x, dy = _v.y, dz = _v.z;
    const flat = Math.hypot(dx, dz) || 0.0001;
    // -Z هو قدام الكاميرا: yaw موجب = الهدف على الشمال
    targetYaw = Math.atan2(-dx, -dz);
    targetPitch = Math.atan2(dy, flat);
    const maxYaw = options.maxAimYaw ?? 0.85;
    const maxPitch = options.maxAimPitch ?? 0.55;
    targetYaw = THREE.MathUtils.clamp(targetYaw, -maxYaw, maxYaw);
    targetPitch = THREE.MathUtils.clamp(targetPitch, -maxPitch, maxPitch);
  }

  function setPose(name, instant = false) {
    const pose = POSES[name];
    if (!pose) throw new Error(`hand-anim: وقفة مش معروفة "${name}"`);
    takeOver();
    currentPose = name;
    targets = new Map();
    for (const [fingerName, curlName] of Object.entries(pose.fingers)) {
      const joints = bones.fingers[fingerName] || [];
      CURL[curlName].forEach((angle, i) => {
        const bone = joints[i];
        if (!bone || !rest.has(bone)) return;
        tmpQ.setFromAxisAngle(axisZ, curlSign * angle);
        targets.set(bone, rest.get(bone).q.clone().multiply(tmpQ));
      });
    }
    const arm = pose.arm;
    const armBones = [
      [bones.shoulder, arm.shoulderPitch, 0],
      [bones.forearm, arm.elbowPitch, arm.roll * 0.55],
      [bones.hand, arm.wristPitch, arm.roll * 0.45],
    ];
    for (const [bone, pitch, roll] of armBones) {
      if (!bone || !rest.has(bone)) continue;
      tmpQ.setFromAxisAngle(axisZ, sideSign * pitch);
      rollQ.setFromAxisAngle(axisY, sideSign * roll);
      targets.set(bone, rest.get(bone).q.clone().multiply(tmpQ).multiply(rollQ));
    }
    targetLift = arm.lift;
    targetReach = arm.reach;
    if (instant) {
      for (const [bone, q] of targets) bone.quaternion.copy(q);
      lift = targetLift; reach = targetReach;
      aimYaw = targetYaw; aimPitch = targetPitch;
      applyRoot(); applyAim();
    }
  }

  function applyRoot() {
    if (!rootBone) return;
    rootBone.position.copy(rootRest);
    rootBone.position.y += lift;
    rootBone.position.z -= reach;
  }

  function applyAim() {
    if (!aimRoot || !aimRest) return;
    aimRoot.rotation.set(
      aimRest.x + aimPitch,
      aimRest.y + aimYaw,
      aimRest.z,
      aimRest.order,
    );
  }

  function update(dt) {
    if (!controlled) return; // الميكسر هو اللي شغال
    const t = 1 - Math.exp(-speed * Math.min(dt, 0.05));
    for (const [bone, q] of targets) bone.quaternion.slerp(q, t);
    lift += (targetLift - lift) * t;
    reach += (targetReach - reach) * t;
    aimYaw += (targetYaw - aimYaw) * t;
    aimPitch += (targetPitch - aimPitch) * t;
    applyRoot();
    applyAim();
  }

  // --- تايم لاين الاتهام --------------------------------------------------
  let accuseToken = 0;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // رفع ← تشاور على الهدف (ثبات) ← قبضة تأكيد ← تنزيل. بيرجع Promise
  // بيخلص لما الإيد تنزل، وcancelAccuse() بتقطعه وترجع الإيد لتحت.
  async function accuse(target, opts = {}) {
    const token = ++accuseToken;
    const holdMs = opts.holdMs ?? 1400;
    const alive = () => token === accuseToken;
    aimAt(target);
    setPose('extend');            // رفع الإيد مفتوحة
    await wait(opts.raiseMs ?? 450);
    if (!alive()) return false;
    setPose('point');             // تشاور على المتهم
    await wait(holdMs);
    if (!alive()) return false;
    setPose('fist');              // قبضة التأكيد
    await wait(opts.confirmMs ?? 500);
    if (!alive()) return false;
    targetYaw = 0; targetPitch = 0;
    setPose('lower');             // نزول
    await wait(opts.lowerMs ?? 450);
    return alive();
  }

  function cancelAccuse() {
    accuseToken++;
    targetYaw = 0; targetPitch = 0;
    setPose('lower');
  }

  setPose(options.initialPose || 'lower', true);

  return {
    point: (target) => { aimAt(target); setPose('point'); },
    extend: () => setPose('extend'),
    fist: () => setPose('fist'),
    lower: () => { targetYaw = 0; targetPitch = 0; setPose('lower'); },
    accuse,
    cancelAccuse,
    takeOver,
    release,
    setPose,
    update,
    get pose() { return currentPose; },
    get controlled() { return controlled; },
    bones,
    POSES: Object.keys(POSES),
  };
}

export default createHandAnimator;
