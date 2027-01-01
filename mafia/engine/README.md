# EL6 Engine — طبقة محرك فوق three.js

كل لعبة عندنا بتستخدم الطبقة دي بدل ما تربط three.js بإيديها. مجانية بالكامل:
three.js (MIT)، Poly Haven HDRI (CC0)، Rapier (Apache-2.0)، Basis/KTX2 (Apache-2.0).
مفيش أي CDN — كل الملفات محلية، فاللعبة بتشتغل أوفلاين.

## التركيب في أي لعبة (٣ أسطر)

```js
import { createEngine } from './engine/index.js';

const ENG = createEngine({
  renderer, scene, camera,
  mobile: /phone|android/i.test(navigator.userAgent),
  hdri: { url: './engine/assets/hdri/council_512.hdr', intensity: 0.9 },
});

// بدل renderer.render(scene, camera)
ENG.render(scene, camera);
```

ولو التحميل فشل، اللعبة بتكمل زي ما هي — استخدم استيراد ديناميكي زي ما عملنا في المافيا:

```js
const ENG_PROMISE = import('./engine/index.js')
  .then(m => m.createEngine({ renderer, scene, camera, mobile, hdri: { url: '...' } }))
  .catch(() => null);
```

## اللي بتعمله الطبقة

| الطبقة | الملف | إيه اللي بتضيفه |
|---|---|---|
| ريندرر | `renderer.js` | tone mapping (ACES)، ظلال PCFSoft بميزانية (2048 عالي / 1024 موبايل / مقفول lite)، سقف DPR |
| إضاءة | `hdri.js` | HDRI (CC0) عبر PMREM بدل الإضاءة المسطحة |
| معالجة صورة | `post.js` | bloom بنص الدقة على الموبايل + OutputPass (tone map + sRGB) |
| ميزانية | `budget.js` | instancing تلقائي، proxies للنسخ اللي بتتشال وتظهر، LOD بالمسافة، shadow budget، KTX2 |
| أنيميشن | `anim.js` | `AnimationFSM`: حالات + crossfade + أوزان |
| فيزيكس | `physics.js` | Rapier: أرضيات ستاتيك، أجسام ديناميك، خطوة ثابتة 1/60 |
| صوت | `audio.js` | `SpatialAudio`: listener على الكاميرا، مصادر مكانية، low-pass للتعتيم |

## API سريع

```js
ENG.render(scene, camera);       // بدل renderer.render
ENG.setSize(w, h);               // مع أي resize
ENG.stats();                     // { drawCalls, triangles, textures, tier, shadows, bloom, dpr }
ENG.showStats(true);             // عداد fps/calls/tris على الشاشة (أو ?fps=1)
ENG.budget.autoInstance(scene, { min: 4 });        // دمج المتكرر في InstancedMesh
ENG.budget.proxyInstances(scene, { match: o => /chair/.test(o.name) });  // نسخ بتتشال وتظهر
ENG.budget.geometryLOD(items, { far: 7.5, near: 6 });   // items: [{ mesh, low }]
ENG.budget.shadowBudget(scene, { minTri: 2000 });       // البروبس الصغيرة ماترميش ظل
await ENG.initPhysics();          // Rapier (تحميل مؤجل، 2 ميجا)
ENG.audio.attach(object3D, 'sound.mp3', { loop: true });
new AnimationFSM(mixer).add('idle', clip).play('idle');
```

## الميزانية المقاسة على غرفة المافيا (نفس الكاميرا)

| | قبل | بعد |
|---|---|---|
| draw calls | 120 | 73 |
| triangles | 342,817 | 248,167 |
| وزن المحرك المضاف | — | 0.56 ميجا |

الظلال وbloom شغالين في الرقم ده (مش مقفولين).

## ملاحظات

- `?engine=0` في أي صفحة بتشيل الطبقة كلها للمقارنة.
- الفيزيكس مش بيتحمّل غير لما تنادي `initPhysics()`.
- KTX2 محتاج `vendor/libs/basis/` كاملة (basis_transcoder.js + .wasm + ktx-parse + zstddec + WorkerPool).
- لو ظهرت مشكلة في موديل معين بعد الـinstancing، حط `userData.noInstance = true` عليه.
