// EL6 Engine — post FX chain: render -> bloom -> tone map/sRGB output.
import * as THREE from 'three';
import { EffectComposer } from './vendor/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './vendor/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './vendor/postprocessing/OutputPass.js';
import { TIERS } from './renderer.js';

export class PostFX {
  constructor(renderer, scene, camera, tier = 'mobile') {
    const p = TIERS[tier] || TIERS.mobile;
    this.renderer = renderer;
    this.tier = tier;
    this.profile = p;
    this.enabled = !!p.bloom;
    const size = renderer.getSize(new THREE.Vector2());
    const pr = renderer.getPixelRatio();
    const w = Math.max(1, Math.floor(size.x * pr));
    const h = Math.max(1, Math.floor(size.y * pr));

    this.composer = new EffectComposer(renderer);
    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    this.bloom = new UnrealBloomPass(
      new THREE.Vector2(w * p.bloomScale, h * p.bloomScale),
      p.bloomStrength, 0.55, p.bloomThreshold
    );
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.setSize(size.x, size.y);
  }

  setSize(w, h) {
    const pr = this.renderer.getPixelRatio();
    this.composer.setSize(w, h);
    const s = this.profile.bloomScale;
    if (s > 0) this.bloom.setSize(Math.max(1, Math.floor(w * pr * s)), Math.max(1, Math.floor(h * pr * s)));
  }

  setCamera(camera) { this.renderPass.camera = camera; }

  render(scene, camera) {
    // count every pass in renderer.info so stats() reports real GPU work
    this.renderer.info.autoReset = false;
    this.renderer.info.reset();
    if (!this.enabled) { this.renderer.render(scene, camera); return; }
    if (this.renderPass.camera !== camera) this.renderPass.camera = camera;
    if (this.renderPass.scene !== scene) this.renderPass.scene = scene;
    this.composer.render();
  }
}
