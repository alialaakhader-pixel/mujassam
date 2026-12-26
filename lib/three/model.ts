// lib/three/model.ts — تجهيز المجسم + محرك النحت فوق core
import * as THREE from "three";
import * as C from "@/lib/sculpt/core";
import * as P from "@/lib/paint/paint";

// نسخة مستقلة: خامات وهندسة منسوخة، وكل الميشات في نفس الفراغ، ومقاس موحّد.
export function prepareModel(source: THREE.Object3D) {
  source.updateMatrixWorld(true);
  const group = new THREE.Group();
  source.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as THREE.SkinnedMesh).isSkinnedMesh) return;
    const src = m.geometry;
    const g = new THREE.BufferGeometry();
    for (const name of ["position", "normal", "uv"]) {
      const a = src.getAttribute(name);
      if (!a) continue;
      const arr = new Float32Array(a.count * a.itemSize);
      for (let i = 0; i < a.count; i++) {
        arr[i * a.itemSize] = a.getX(i);
        arr[i * a.itemSize + 1] = a.getY(i);
        if (a.itemSize > 2) arr[i * a.itemSize + 2] = a.getZ(i);
      }
      g.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
    }
    if (src.index) g.setIndex(src.index.clone());
    for (const gr of src.groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
    g.applyMatrix4(m.matrixWorld);
    const mat = Array.isArray(m.material) ? m.material.map((x) => x.clone()) : m.material.clone();
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = m.name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  });
  const box = new THREE.Box3().setFromObject(group);
  const size = box.getSize(new THREE.Vector3());
  const c = box.getCenter(new THREE.Vector3());
  const k = 1.6 / Math.max(size.x, size.y, size.z);
  group.children.forEach((o) => {
    const g = (o as THREE.Mesh).geometry;
    g.translate(-c.x, -c.y, -c.z);
    g.scale(k, k, k);
    g.computeBoundingSphere();
  });
  return group;
}

export class SculptMesh {
  base: Float32Array;
  scale: Float32Array;
  topo: C.Topology;
  history = new C.History();
  mask: Float32Array;
  private before: Float32Array | null = null;

  constructor(public mesh: THREE.Mesh, public box: { min: C.Vec3; max: C.Vec3 }, public headCut = 0.83) {
    this.base = this.pos.slice();
    this.scale = new Float32Array(this.base.length).fill(1);
    this.topo = C.buildTopology(this.base, (mesh.geometry.index?.array ?? null) as ArrayLike<number> | null);
    this.mask = new Float32Array(this.base.length / 3);
    this.refresh();
  }

  get pos() {
    return this.mesh.geometry.getAttribute("position").array as Float32Array;
  }

  get normals() {
    return this.mesh.geometry.getAttribute("normal").array as Float32Array;
  }

  refresh() {
    const g = this.mesh.geometry;
    if (!g.getAttribute("normal")) g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(this.pos.length), 3));
    C.weldedNormals(this.pos, (g.index?.array ?? null) as ArrayLike<number> | null, this.topo, this.normals);
    g.getAttribute("position").needsUpdate = true;
    g.getAttribute("normal").needsUpdate = true;
    g.computeBoundingSphere();
    g.boundingBox = null;
    const tree = (g as THREE.BufferGeometry & { boundsTree?: { refit: () => void } }).boundsTree;
    if (tree) tree.refit();
  }

  strokeStart() {
    this.history.begin(this.base);
    this.before = this.pos.slice();
  }

  dab(d: C.Dab) {
    C.applyDab(this.pos, this.normals, this.topo, { ...d, mask: this.mask });
    this.refresh();
  }

  strokeEnd() {
    if (!this.before) return;
    C.commitToBase(this.base, this.before, this.pos, this.scale);
    this.history.end(this.base);
    this.before = null;
  }

  proportions(p: C.Proportions) {
    C.applyProportions(this.base, this.box, p, this.pos, this.scale, this.headCut);
    this.refresh();
  }

  undo(p: C.Proportions) {
    if (this.history.undo(this.base)) this.proportions(p);
    return this.history.canUndo;
  }

  redo(p: C.Proportions) {
    if (this.history.redo(this.base)) this.proportions(p);
    return this.history.canRedo;
  }

  reset(p: C.Proportions) {
    this.pos.set(this.base);
    this.history = new C.History();
    this.proportions(p);
  }

  // ---- تلوين ----
  paint(center: THREE.Vector3, radius: number, hex: string, strength: number) {
    P.enableVertexColors(this.mesh);
    P.paintAt(this.mesh.geometry, center, radius, hex, strength);
  }

  fill(hex: string) {
    P.enableVertexColors(this.mesh);
    P.fillColor(this.mesh.geometry, hex);
  }

  gradient(stops: P.Stop[], axis: "x" | "y" | "z") {
    P.enableVertexColors(this.mesh);
    P.paintGradient(this.mesh.geometry, stops, axis);
  }

  materialPreset(key: P.MaterialKey) {
    P.materialFor(this.mesh, key);
  }

  colorsSnapshot(): Float32Array | null {
    const attr = this.mesh.geometry.getAttribute("color") as THREE.BufferAttribute | undefined;
    return attr ? Float32Array.from(attr.array as Float32Array) : null;
  }

  restoreColors(data: Float32Array | null) {
    if (!data) return;
    P.enableVertexColors(this.mesh);
    const attr = P.ensureColors(this.mesh.geometry);
    (attr.array as Float32Array).set(data);
    attr.needsUpdate = true;
  }

  // قناع حماية: النقط المعلّمة بتتخطى أي فرشاة بعد كده.
  paintMask(center: THREE.Vector3, radius: number, value: number) {
    const p = this.pos;
    for (const ids of this.topo.members) {
      const i = ids[0];
      const d = Math.hypot(p[3 * i] - center.x, p[3 * i + 1] - center.y, p[3 * i + 2] - center.z);
      if (d > radius) continue;
      const w = 1 - d / radius;
      this.mask[i] = Math.min(1, Math.max(0, this.mask[i] + value * w * 0.6));
    }
  }

  clearMask() {
    this.mask.fill(0);
  }

  /** ختم بروز: heightAt(u,v) من -1..1 بترجّع 0..1 */
  stamp(center: THREE.Vector3, normal: THREE.Vector3, radius: number, depth: number, heightAt: (u: number, v: number) => number) {
    const n = normal.clone().normalize();
    const up = Math.abs(n.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const t = new THREE.Vector3().crossVectors(up, n).normalize();
    const b = new THREE.Vector3().crossVectors(n, t);
    const p = this.pos;
    const v = new THREE.Vector3();
    for (const ids of this.topo.members) {
      v.fromArray(p, ids[0] * 3).sub(center);
      if (v.length() > radius * 1.5 || Math.abs(v.dot(n)) > radius) continue;
      const u = v.dot(t) / radius;
      const w = v.dot(b) / radius;
      if (Math.abs(u) > 1 || Math.abs(w) > 1) continue;
      const d = heightAt(u, w) * depth * (1 - this.mask[ids[0]]);
      for (const i of ids) {
        p[3 * i] += n.x * d;
        p[3 * i + 1] += n.y * d;
        p[3 * i + 2] += n.z * d;
      }
    }
    this.refresh();
  }
}
