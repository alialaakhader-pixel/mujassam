// hand-anim.js — موديول أنيميشن الإيد للعبة المافيا
// مبني على هيكل: FREE GameReady [FPS Female Arms] by BAMEN — CC-BY-4.0
// https://sketchfab.com/3d-models/free-gameready-fps-female-arms-007f5dd998ad4376943ed6fb3dfa2e15
//
// الاستخدام:
//   import { createHandAnimator } from './hand-anim.js';
//   const hand = createHandAnimator(THREE, gltf.scene, { side: 'R' });
//   hand.point();   // تشاور بالسبابة
//   hand.extend();  // مد الإيد مفتوحة
//   hand.fist();    // قبضة
//   hand.lower();   // تنزيل الإيد (راحة)
//   // في حلقة الرسم: hand.update(deltaSeconds);
//
// كل وقفة بتتحرك بنعومة (slerp) من الوقفة الحالية، فتقدر تنادي أي وقفة
// في أي وقت من غير ما الإيد تقفز. الإيد التانية بتتخبى افتراضيًا
// (hideOtherSide) لأن اللعبة محتاجة إيد واحدة للتشاور.

const FINGER_NAMES = { 1: 'pinky', 2: 'ring', 3: 'middle', 4: 'index', 5: 'thumb' };

// زوايا ثني كل مفصل (راديان) لكل صابع في كل وقفة.
// ترتيب المفاصل: [القاعدة، الأوسط، قبل الطرف، الطرف]
// الثني حوالين محور Z المحلي للعظمة، والإشارة بتتعكس بين الشمال واليمين
// (متعايرة من وقفة Fists Pose الأصلية في الملف).
const CURL = {
  straight: [0, 0, 0, 0],
  relaxed: [0.05, 0.28, 0.22, 0.12],
  curled: [0.35, 1.55, 1.35, 0.9],
  thumbCurled: [0.7, 0.9, 0.7, 0],
  thumbRelaxed: [0.1, 0.25, 0.15, 0],
};

const POSES = {
  // تشاور: السبابة مفرودة والباقي مقبوض، الإيد مرفوعة لقدام
  point: {
    fingers: { index: 'straight', middle: 'curled', ring: 'curled', pinky: 'curled', thumb: 'thumbCurled' },
    arm: { shoulder: -0.55, elbow: -0.35, wrist: 0, lift: 0.16, reach: 0.1 },
  },
  // مد: كف مفتوح مفرود لقدام (تقديم/إشارة "استنى")
  extend: {
    fingers: { index: 'straight', middle: 'straight', ring: 'straight', pinky: 'straight', thumb: 'straight' },
    arm: { shoulder: -0.6, elbow: -0.2, wrist: -0.1, lift: 0.2, reach: 0.16 },
  },
  // قبضة: كل الصوابع مقبوضة، الإيد مرفوعة شوية (تصويت/تأكيد)
  fist: {
    fingers: { index: 'curled', middle: 'curled', ring: 'curled', pinky: 'curled', thumb: 'thumbCurled' },
    arm: { shoulder: -0.45, elbow: -0.7, wrist: 0, lift: 0.12, reach: 0.05 },
  },
  // تنزيل: إيد مرتاحة نازلة لتحت بره التركيز
  lower: {
    fingers: { index: 'relaxed', middle: 'relaxed', ring: 'relaxed', pinky: 'relaxed', thumb: 'thumbRelaxed' },
    arm: { shoulder: 0.35, elbow: 0.1, wrist: -0.1, lift: -0.22, reach: -0.05 },
  },
};

export function createHandAnimator(THREE, modelRoot, options = {}) {
  const side = options.side === 'L' ? 'L' : 'R';
  const other = side === 'R' ? 'L' : 'R';
  const speed = options.speed ?? 7; // سرعة الانتقال بين الوقفات

  const bones = { fingers: {} };
  const rest = new Map(); // bone -> { q: Quaternion, p: Vector3 }
  let rootBone = null;

  modelRoot.traverse((node) => {
    if (!node.isBone && !/Finger_|Hand\.|Forearm\.|Shoulder/.test(node.name)) return;
    const finger = node.name.match(/Finger_(\d)\.(\d)\.(L|R)/);
    if (finger && finger[3] === side) {
      const name = FINGER_NAMES[finger[1]];
      (bones.fingers[name] ??= [])[Number(finger[2]) - 1] = node;
    } else if (new RegExp(`^Hand\\.${side}`).test(node.name)) bones.hand = node;
    else if (new RegExp(`^Forearm\\.${side}`).test(node.name)) bones.forearm = node;
    else if (new RegExp(`^Shoulder_2\\.${side}`).test(node.name)) bones.shoulder = node;
    else if (new RegExp(`^Shoulder\\.${side}`).test(node.name)) bones.clavicle = node;
    if (node.name.startsWith('_rootJoint')) rootBone = node;
    rest.set(node, { q: node.quaternion.clone(), p: node.position.clone() });
  });

  if (!bones.hand || !bones.fingers.index) {
    throw new Error('hand-anim: ملقتش عظام الإيد في الموديل — اتأكد إنه أصل BAMEN FPS Arms');
  }

  // إخفاء الإيد التانية: بنصغّر عظمة كتفها لصفر فتختفي من غير ما نكسر الهيكل
  if (options.hideOtherSide !== false) {
    modelRoot.traverse((node) => {
      if (new RegExp(`^Shoulder\\.${other}`).test(node.name)) node.scale.setScalar(0.0001);
    });
  }

  const curlSign = side === 'R' ? -1 : 1;
  const tmpQ = new THREE.Quaternion();
  const axisZ = new THREE.Vector3(0, 0, 1);
  const axisX = new THREE.Vector3(1, 0, 0);

  // الهدف الحالي لكل عظمة + إزاحة رفع/مد للجذر
  let targets = new Map();
  let targetLift = 0, targetReach = 0, lift = 0, reach = 0;
  let currentPose = null;
  const rootRest = rootBone ? rootBone.position.clone() : new THREE.Vector3();

  function setPose(name, instant = false) {
    const pose = POSES[name];
    if (!pose) throw new Error(`hand-anim: وقفة مش معروفة "${name}" — المتاح: ${Object.keys(POSES).join(', ')}`);
    currentPose = name;
    targets = new Map();

    for (const [fingerName, curlName] of Object.entries(pose.fingers)) {
      const joints = bones.fingers[fingerName] || [];
      CURL[curlName].forEach((angle, i) => {
        const bone = joints[i];
        if (!bone) return;
        tmpQ.setFromAxisAngle(axisZ, curlSign * angle);
        targets.set(bone, rest.get(bone).q.clone().multiply(tmpQ));
      });
    }

    const arm = pose.arm;
    const armBones = [
      [bones.shoulder, arm.shoulder],
      [bones.forearm, arm.elbow],
      [bones.hand, arm.wrist],
    ];
    for (const [bone, angle] of armBones) {
      if (!bone) continue;
      tmpQ.setFromAxisAngle(axisX, angle);
      targets.set(bone, rest.get(bone).q.clone().multiply(tmpQ));
    }
    targetLift = arm.lift;
    targetReach = arm.reach;

    if (instant) {
      for (const [bone, q] of targets) bone.quaternion.copy(q);
      lift = targetLift; reach = targetReach;
      applyRoot();
    }
  }

  function applyRoot() {
    if (!rootBone) return;
    rootBone.position.copy(rootRest);
    rootBone.position.y += lift;
    rootBone.position.z += reach;
  }

  function update(dt) {
    const t = 1 - Math.exp(-speed * Math.min(dt, 0.05));
    for (const [bone, q] of targets) bone.quaternion.slerp(q, t);
    lift += (targetLift - lift) * t;
    reach += (targetReach - reach) * t;
    applyRoot();
  }

  setPose(options.initialPose || 'lower', true);

  return {
    point: () => setPose('point'),
    extend: () => setPose('extend'),
    fist: () => setPose('fist'),
    lower: () => setPose('lower'),
    setPose,
    update,
    get pose() { return currentPose; },
    bones,
    POSES: Object.keys(POSES),
  };
}

export default createHandAnimator;
