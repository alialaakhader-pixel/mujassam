// EL6 Engine — HDRI environment (Poly Haven, CC0) through PMREM.
import * as THREE from 'three';
import { RGBELoader } from './vendor/loaders/RGBELoader.js';

export class Environment {
  constructor(renderer, scene) {
    this.renderer = renderer;
    this.scene = scene;
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.pmrem.compileEquirectangularShader();
    this.texture = null;
  }

  async load(url, { intensity = 1, background = false } = {}) {
    const hdr = await new RGBELoader().loadAsync(url);
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    const rt = this.pmrem.fromEquirectangular(hdr);
    this.texture = rt.texture;
    this.scene.environment = rt.texture;
    if ('environmentIntensity' in this.scene) this.scene.environmentIntensity = intensity;
    if (background) this.scene.background = rt.texture;
    hdr.dispose();
    return rt.texture;
  }

  setIntensity(v) { if ('environmentIntensity' in this.scene) this.scene.environmentIntensity = v; }

  dispose() {
    if (this.texture) this.texture.dispose();
    this.pmrem.dispose();
  }
}
