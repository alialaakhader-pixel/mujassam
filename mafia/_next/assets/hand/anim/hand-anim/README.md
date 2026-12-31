# أنيميشن الإيد — لعبة المافيا

موديول Three.js جاهز لأربع وقفات إيد: تشاور، مد، قبضة، تنزيل.
الانتقال بين الوقفات ناعم (slerp)، والإيد التانية بتتخبى افتراضيًا.

## الاستخدام

```js
import { createHandAnimator } from './hand-anim.js';

const hand = createHandAnimator(THREE, gltf.scene, { side: 'R' });
hand.point();   // 👉 تشاور بالسبابة
hand.extend();  // ✋ مد كف مفتوح
hand.fist();    // ✊ قبضة
hand.lower();   // ⬇️ تنزيل مرتاح

// في حلقة الرسم:
hand.update(deltaSeconds);
```

خيارات: `side: 'R' | 'L'`، `speed` (سرعة الانتقال، افتراضي 7)،
`initialPose`، `hideOtherSide: false` لو عايز الإيدين باينين.

## الملفات

- `hand-anim.js` — الموديول نفسه
- `demo.html` — صفحة معاينة بأزرار الوقفات (محتاجة importmap لـthree ومسار الأصل)
- `preview-poses.png` + `shots/` — معاينة الوقفات الأربع

## ملحوظة أصل

ملف `hand/src/scene.gltf` بيشاور على `textures/*.png` مش موجودة في مجلد
`src/` — الخامات موجودة جوه `hand/fps-arms.zip`، لازم تتفك جنب الـgltf
قبل التحميل في اللعبة وإلا الإيد هتظهر من غير خامة.

## الكريديت (إلزامي)

This work is based on "FREE GameReady [FPS Female Arms]" (https://sketchfab.com/3d-models/free-gameready-fps-female-arms-007f5dd998ad4376943ed6fb3dfa2e15) by BAMEN (https://sketchfab.com/bamenwo05) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
