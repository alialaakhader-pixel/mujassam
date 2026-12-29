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
  thumbCurled: [0.45, 0.6, 0.4, 0],
  thumbRelaxed: [0.1, 0.25, 0.15, 0],
};

// اتجاهات محاور عظام الدراع في الأصل (متقاسة من الملف):
//   Y = على طول الدراع لبره، X = لتحت (يمين) / لفوق (شمال)، Z = ناحية المشاهد.
// عشان كده رفع/تنزيل الدراع دوران حوالين Z، ولف الكف (roll) حوالين Y.
// الدوران حوالين X كان بيلف الدراع على جنبها ويقلب الكف — ده كان الغلط.
// pitch موجب = رفع، roll موجب (يمين) = الكف يلف لقدام بعيد عن اللاعب.
const POSES = {
  // تشاور: السبابة مفرودة لقدام والباقي مقبوض، ضهر الإيد لفوق
  point: {
    fingers: { index: 'straight', middle: 'curled', ring: 'curled', pinky: 'curled', thumb: 'thumbCurled' },
    arm: { shoulderPitch: 0.18, elbowPitch: 0.12, wristPitch: 0.05, roll: 0.35, lift: 0.1, reach: 0.08 },
  },
  // مد: كف مفتوح لقدام وصوابع لفوق (إشارة "استنى")
  extend: {
    fingers: { index: 'straight', middle: 'straight', ring: 'straight', pinky: 'straight', thumb: 'straight' },
    arm: { shoulderPitch: 0.22, elbowPitch: 0.08, wristPitch: 0.95, roll: 1.35, lift: 0.14, reach: 0.12 },
  },
  // قبضة: كل الصوابع مقبوضة، ضهر الإيد لفوق (تصويت/تأكيد)
  fist: {
    fingers: { index: 'curled', middle: 'curled', ring: 'curled', pinky: 'curled', thumb: 'thumbCurled' },
    arm: { shoulderPitch: 0.15, elbowPitch: 0.28, wristPitch: 0.1, roll: 0.25, lift: 0.08, reach: 0.04 },
  },
  // تنزيل: إيد مرتاحة نازلة لتحت بره التركيز، كف لتحت زي الراحة
  lower: {
    fingers: { index: 'relaxed', middle: 'relaxed', ring: 'relaxed', pinky: 'relaxed', thumb: 'thumbRelaxed' },
    arm: { shoulderPitch: -0.38, elbowPitch: -0.08, wristPitch: -0.08, roll: 0, lift: -0.2, reach: -0.04 },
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
  const sideSign = side === 'R' ? 1 : -1; // pitch/roll بيتعكسوا بين اليمين والشمال
  const tmpQ = new THREE.Quaternion();
  const rollQ = new THREE.Quaternion();
  const axisZ = new THREE.Vector3(0, 0, 1);
  const axisY = new THREE.Vector3(0, 1, 0);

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
      [bones.shoulder, arm.shoulderPitch, 0],
      [bones.forearm, arm.elbowPitch, arm.roll * 0.55],
      [bones.hand, arm.wristPitch, arm.roll * 0.45],
    ];
    for (const [bone, pitch, roll] of armBones) {
      if (!bone) continue;
      tmpQ.setFromAxisAngle(axisZ, sideSign * pitch);
      rollQ.setFromAxisAngle(axisY, sideSign * roll);
      targets.set(bone, rest.get(bone).q.clone().multiply(tmpQ).multiply(rollQ));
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
    rootBone.position.z -= reach; // reach موجب = لقدام بعيد عن اللاعب (-Z)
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
