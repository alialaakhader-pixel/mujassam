// EL6 Engine — mobile budget: auto-instancing, distance culling, KTX2 textures, draw-call report.
import * as THREE from 'three';

export class Budget {
  constructor(renderer, tier = 'mobile') {
    this.renderer = renderer;
    this.tier = tier;
    this.last = { groups: 0, merged: 0 };
  }

  // Collapse repeated static meshes (same geometry + material) into InstancedMesh.
  autoInstance(root, { min = 3, skip = null, contentKey = true } = {}) {
    root.updateMatrixWorld(true);
    const skipFn = skip || (() => false);
    const buckets = new Map();
    const meshes = [];
    root.traverse(o => {
      if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh) return;
      if (o.userData && o.userData.noInstance) return;
      if (o.geometry && (o.geometry.morphAttributes && Object.keys(o.geometry.morphAttributes).length)) return;
      if (skipFn(o)) return;
      meshes.push(o);
    });
    const sig = (m) => {
      if (!contentKey) return m.geometry.uuid + '|' + (Array.isArray(m.material) ? m.material.map(x => x.uuid).join(',') : m.material.uuid);
      const g = m.geometry, mats = Array.isArray(m.material) ? m.material : [m.material];
      const gk = [g.index ? g.index.count : 0, g.attributes.position ? g.attributes.position.count : 0,
                  g.attributes.uv ? 1 : 0, g.attributes.normal ? 1 : 0].join(':');
      const mk = mats.map(x => [x.type, x.color ? x.color.getHexString() : '', x.map ? x.map.uuid : '', x.transparent ? 1 : 0, x.opacity].join(':')).join(',');
      return gk + '|' + mk;
    };
    for (const m of meshes) {
      const key = sig(m) + '|' + (m.castShadow ? 1 : 0) + (m.receiveShadow ? 1 : 0);
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(m);
    }
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const m4 = new THREE.Matrix4();
    let groups = 0, merged = 0;
    for (const list of buckets.values()) {
      if (list.length < min) continue;
      const first = list[0];
      let inst;
      try { inst = new THREE.InstancedMesh(first.geometry, first.material, list.length); } catch (e) { continue; }
      inst.castShadow = first.castShadow;
      inst.receiveShadow = first.receiveShadow;
      inst.name = 'inst:' + (first.name || 'mesh');
      inst.userData.noInstance = true;
      inst.frustumCulled = false;
      list.forEach((o, i) => {
        m4.multiplyMatrices(inv, o.matrixWorld);
        inst.setMatrixAt(i, m4);
      });
      inst.instanceMatrix.needsUpdate = true;
      list.forEach(o => { if (o.parent) o.parent.remove(o); });
      root.add(inst);
      groups++; merged += list.length;
      (this.details = this.details || []).push({ name: first.name || first.type, n: list.length, tris: Math.round((first.geometry.index ? first.geometry.index.count : first.geometry.attributes.position.count) / 3) });
    }
    this.last = { groups, merged, details: this.details || [] };
    this.details = [];
    return this.last;
  }

  // Instanced proxies for clones that the game toggles one by one (chairs, seats).
  // The original Object3D keeps its transform and .visible flag; the instance follows both.
  proxyInstances(root, { match, min = 3 } = {}) {
    const found = [];
    root.updateMatrixWorld(true);
    root.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && match(o)) found.push(o); });
    if (found.length < min) return { groups: 0, count: 0 };
    const first = found[0];
    const inst = new THREE.InstancedMesh(first.geometry, first.material, found.length);
    inst.castShadow = first.castShadow;
    inst.receiveShadow = first.receiveShadow;
    inst.name = 'proxy:' + (first.name || 'mesh');
    inst.frustumCulled = false;
    inst.userData.noInstance = true;
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    this.proxies = this.proxies || [];
    this.proxies.push({ inst, items: found.map(m => ({ mesh: m, parent: m.parent })), inv, zero: new THREE.Matrix4().makeScale(0, 0, 0) });
    found.forEach(m => { if (m.parent) m.parent.remove(m); });
    root.add(inst);
    return { groups: 1, count: found.length };
  }

  syncInstances() {
    if (!this.proxies) return;
    const m4 = new THREE.Matrix4();
    for (const p of this.proxies) {
      p.items.forEach((it, i) => {
        let vis = true;
        let o = it.parent;
        while (o) { if (o.visible === false) { vis = false; break; } o = o.parent; }
        if (!vis) { p.inst.setMatrixAt(i, p.zero); return; }
        it.parent.updateWorldMatrix(true, false);
        m4.multiplyMatrices(p.inv, it.parent.matrixWorld);
        if (it.mesh.matrixAutoUpdate !== false && !it.mesh.matrix.equals(new THREE.Matrix4())) m4.multiply(it.mesh.matrix);
        p.inst.setMatrixAt(i, m4);
      });
      p.inst.instanceMatrix.needsUpdate = true;
    }
  }

  // Distance geometry LOD: swap to a decimated copy past a distance (keeps object types intact,
  // so game code that toggles .visible keeps working).
  geometryLOD(items, { far = 7, near = 5.5 } = {}) {
    this.lods = (this.lods || []).concat(items.map(it => ({ ...it, orig: it.mesh.geometry, far, near, low: it.low })));
    return this.lods.length;
  }

  updateLOD(camera) {
    if (!this.lods || !this.lods.length) return 0;
    const p = new THREE.Vector3();
    let low = 0;
    for (const it of this.lods) {
      it.mesh.getWorldPosition(p);
      const d = p.distanceTo(camera.position);
      const wantLow = d > it.far ? true : (d < it.near ? false : it.mesh.geometry === it.low);
      if (wantLow && it.mesh.geometry !== it.low) { it.mesh.geometry = it.low; low++; }
      else if (!wantLow && it.mesh.geometry !== it.orig) { it.mesh.geometry = it.orig; low++; }
    }
    return low;
  }

  // Small props stop casting shadows: the shadow pass is the most expensive draw on a phone.
  shadowBudget(scene, { minTri = 600 } = {}) {
    let off = 0;
    scene.traverse(o => {
      if (!o.isMesh || !o.castShadow || o.isInstancedMesh) return;
      const g = o.geometry;
      if (!g) return;
      const tri = (g.index ? g.index.count : (g.attributes.position ? g.attributes.position.count : 0)) / 3;
      if (tri < minTri) { o.castShadow = false; off++; }
    });
    return off;
  }

  // Hide small meshes past a distance — cheap culling for phones.
  distanceCull(camera, root, { maxDist = 22, minSize = 0.35 } = {}) {
    let hidden = 0;
    const p = new THREE.Vector3();
    root.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || o.userData.noCull) return;
      o.getWorldPosition(p);
      const d = p.distanceTo(camera.position);
      const s = o.userData.__size || 1;
      const want = !(d > maxDist && s < minSize);
      if (o.visible !== want && o.userData.__culledBy !== 'game') { o.visible = want; if (!want) hidden++; }
    });
    return hidden;
  }

  // KTX2/Basis texture loader (GPU-compressed, ~4-6x smaller than JPG/PNG in VRAM).
  ktx2Loader(renderer, transcoderPath) {
    const l = this._ktx2;
    if (l) return l;
    // imported lazily so pages that never use KTX2 don't pay for it
    return import('./vendor/loaders/KTX2Loader.js').then(({ KTX2Loader }) => {
      const loader = new KTX2Loader().setTranscoderPath(transcoderPath || './engine/vendor/libs/basis/');
      loader.detectSupport(renderer);
      this._ktx2 = loader;
      return loader;
    });
  }

  report(root) {
    let calls = 0, tris = 0, instanced = 0, meshes = 0;
    root.traverse(o => {
      if (!o.isMesh && !o.isSprite && !o.isLine) return;
      meshes++;
      if (o.isInstancedMesh) instanced++;
      const g = o.geometry;
      const n = g ? (g.index ? g.index.count : (g.attributes && g.attributes.position ? g.attributes.position.count : 0)) / 3 : 0;
      tris += n * (o.isInstancedMesh ? o.count : 1);
    });
    const r = this.renderer.info;
    return { drawCalls: r.render.calls, triangles: r.render.triangles, meshes, instanced, textures: r.memory.textures, geometries: r.memory.geometries };
  }
}
