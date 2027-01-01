// EL6 Engine — renderer profile: one place that decides tone mapping, shadows and DPR.
import * as THREE from 'three';

export const TIERS = {
  high:   { dprMax: 2.0,  shadows: true,  shadowSize: 2048, bloom: true,  bloomScale: 1.0, bloomStrength: 0.28, bloomThreshold: 0.92 },
  mobile: { dprMax: 1.5,  shadows: true,  shadowSize: 1024, bloom: true,  bloomScale: 0.5, bloomStrength: 0.22, bloomThreshold: 0.94 },
  lite:   { dprMax: 1.25, shadows: false, shadowSize: 512,  bloom: false, bloomScale: 0.0, bloomStrength: 0.0,  bloomThreshold: 1.0 },
};

export function tierFor({ mobile, lite }) {
  return lite ? 'lite' : (mobile ? 'mobile' : 'high');
}

export function tuneRenderer(renderer, tier) {
  const p = TIERS[tier] || TIERS.mobile;
  renderer.shadowMap.enabled = p.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  return p;
}

// Shadow budget: cap map size and the number of shadow-casting lights.
export function budgetShadows(scene, tier) {
  const p = TIERS[tier] || TIERS.mobile;
  let casters = 0;
  scene.traverse(o => {
    if (!o.isLight || !o.shadow) return;
    if (!o.castShadow) return;
    casters++;
    if (casters > 2) { o.castShadow = false; return; }
    if (o.shadow.mapSize) {
      o.shadow.mapSize.set(p.shadowSize, p.shadowSize);
      if (o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; }
    }
  });
  return { casters: Math.min(casters, 2), size: p.shadowSize };
}

export function applyDPR(renderer, tier, deviceDPR) {
  const p = TIERS[tier] || TIERS.mobile;
  const dpr = Math.min(deviceDPR || 1, p.dprMax);
  renderer.setPixelRatio(dpr);
  return dpr;
}
