// EL6 Engine — one engine layer over three.js. Every game imports this instead of wiring three by hand.
//
//   const ENG = createEngine({ renderer, scene, camera, mobile });
//   ENG.render(scene, camera);           // bloom + tone mapping + sRGB in one call
//   ENG.setSize(w, h);
//   ENG.stats();                          // draw calls / triangles / textures
//
// Layers: renderer profile, HDRI environment, post FX, mobile budget, animation FSM,
// Rapier physics, spatial audio. All free/open-source: three.js (MIT), Poly Haven (CC0),
// Rapier (Apache-2.0), Basis/KTX2 (Apache-2.0).
import * as THREE from 'three';
import { tuneRenderer, budgetShadows, tierFor, applyDPR, TIERS } from './renderer.js';
import { Environment } from './hdri.js';
import { PostFX } from './post.js';
import { Budget } from './budget.js';
import { AnimationFSM } from './anim.js';
// physics is wasm-heavy (~2 MB): loaded only when a game asks for it

import { SpatialAudio } from './audio.js';

export { AnimationFSM, SpatialAudio, Budget, Environment, PostFX, TIERS };
export const loadPhysics = () => import('./physics.js');

export const ENGINE_VERSION = '1.0.0';

export function createEngine(opts) {
  const { renderer, scene, camera, mobile = false, lite = false, hdri = null, exposure = null, bloom = true } = opts || {};
  const tier = tierFor({ mobile, lite });
  const profile = tuneRenderer(renderer, tier);

  const engine = {
    version: ENGINE_VERSION,
    tier,
    profile,
    ready: false,
    hdri: null,
    error: null,
  };

  // 1) shadows for the tier (this is what phones never get in hand-written three.js)
  try {
    if (profile.shadows) {
      renderer.shadowMap.enabled = true;
      engine.shadows = budgetShadows(scene, tier);
    }
  } catch (e) { engine.error = 'shadows: ' + e.message; }

  // 2) HDRI environment (CC0) — replaces the flat procedural room env
  try {
    engine.env = new Environment(renderer, scene);
    if (hdri && hdri.url) {
      engine.env.load(hdri.url, { intensity: hdri.intensity === undefined ? 0.45 : hdri.intensity })
        .then(t => { engine.ready = true; engine.hdri = hdri.url; })
        .catch(e => { engine.error = 'hdri: ' + e.message; engine.ready = true; });
    } else engine.ready = true;
  } catch (e) { engine.error = 'env: ' + e.message; engine.ready = true; }

  // 3) post FX: bloom + tone mapping + sRGB output
  try {
    engine.post = new PostFX(renderer, scene, camera, tier);
    if (!bloom) engine.post.enabled = false;
  } catch (e) { engine.error = 'post: ' + e.message; }

  if (exposure) renderer.toneMappingExposure = exposure;

  // 4) mobile budget helpers
  engine.budget = new Budget(renderer, tier);

  // 5) spatial audio (listener rides the camera)
  try { engine.audio = new SpatialAudio(camera); } catch (e) { engine.error = 'audio: ' + e.message; }

  // 6) physics is async (wasm) — a game opts in with ENG.initPhysics()
  engine.initPhysics = async (o) => {
    const { PhysicsWorld } = await import('./physics.js');
    engine.physics = await PhysicsWorld.create(o || {});
    return engine.physics;
  };

  engine.render = (s, c) => {
    try { if (engine.budget) engine.budget.syncInstances(); } catch (e) {}
    try { if (engine.budget) engine.budget.updateLOD(c || camera); } catch (e) {}
    if (engine.post) engine.post.render(s || scene, c || camera);
    else renderer.render(s || scene, c || camera);
  };
  engine.setSize = (w, h) => { if (engine.post) engine.post.setSize(w, h); };
  // عداد FPS/Draw calls — يظهر بـ?fps=1 (أو ENG.showStats(true))
  engine.showStats = (on) => {
    if (on === false) { if (engine._hud) engine._hud.style.display = 'none'; return; }
    if (engine._hud) { engine._hud.style.display = 'block'; return; }
    const d = document.createElement('div');
    d.id = 'eng-hud';
    d.style.cssText = 'position:fixed;top:8px;left:8px;z-index:99999;font:12px/1.4 monospace;color:#e8dcc2;background:rgba(8,8,10,.72);border:1px solid rgba(200,162,74,.45);border-radius:8px;padding:5px 8px;pointer-events:none;direction:ltr;text-align:left';
    d.textContent = 'fps …';
    document.body.appendChild(d);
    engine._hud = d;
    let last = performance.now(), frames = 0, acc = 0;
    const tick = () => {
      const now = performance.now();
      frames++; acc += now - last; last = now;
      if (acc >= 500) {
        const fps = (frames * 1000 / acc).toFixed(0);
        const st = engine.stats();
        d.textContent = 'fps ' + fps + ' · calls ' + st.drawCalls + ' · tris ' + (st.triangles / 1000).toFixed(0) + 'k · ' + st.tier;
        frames = 0; acc = 0;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  try { if (new URLSearchParams(location.search).get('fps') === '1') engine.showStats(true); } catch (e) {}

  engine.stats = () => {
    const r = renderer.info;
    return {
      tier, drawCalls: r.render.calls, triangles: r.render.triangles,
      geometries: r.memory.geometries, textures: r.memory.textures,
      shadows: renderer.shadowMap.enabled, shadowMap: engine.shadows ? engine.shadows.size : 0,
      bloom: !!(engine.post && engine.post.enabled), bloomScale: engine.post ? engine.post.profile.bloomScale : 0,
      dpr: renderer.getPixelRatio(), hdri: engine.hdri, error: engine.error,
    };
  };
  return engine;
}
