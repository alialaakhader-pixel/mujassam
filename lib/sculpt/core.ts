// lib/sculpt/core.ts — رياضيات النحت: مصفوفات بس، من غير Three.js
export type Vec3 = [number, number, number];
export type Brush = "pull" | "push" | "inflate" | "smooth" | "flatten" | "pinch" | "grab";

export interface Topology {
  groupOf: Int32Array;
  members: number[][];
  neighbors: number[][];
}

// كل نقطة متكررة عند حدود الـUV بتتلم في مجموعة واحدة، وإلا النحت بيسيب شقوق.
export function buildTopology(pos: Float32Array, index: ArrayLike<number> | null): Topology {
  const n = pos.length / 3;
  const map = new Map<string, number>();
  const groupOf = new Int32Array(n);
  const members: number[][] = [];
  for (let i = 0; i < n; i++) {
    const k = `${pos[3 * i].toFixed(4)},${pos[3 * i + 1].toFixed(4)},${pos[3 * i + 2].toFixed(4)}`;
    let g = map.get(k);
    if (g === undefined) {
      g = members.length;
      map.set(k, g);
      members.push([]);
    }
    groupOf[i] = g;
    members[g].push(i);
  }
  const sets = members.map(() => new Set<number>());
  const count = index ? index.length : n;
  for (let t = 0; t + 2 < count; t += 3) {
    const a = groupOf[index ? index[t] : t];
    const b = groupOf[index ? index[t + 1] : t + 1];
    const c = groupOf[index ? index[t + 2] : t + 2];
    const pairs: [number, number][] = [
      [a, b],
      [b, c],
      [c, a],
    ];
    for (const [x, y] of pairs) {
      if (x !== y) {
        sets[x].add(y);
        sets[y].add(x);
      }
    }
  }
  return { groupOf, members, neighbors: sets.map((s) => [...s]) };
}

export const falloff = (d: number, r: number) => {
  if (d >= r) return 0;
  const t = 1 - d / r;
  return t * t * (3 - 2 * t);
};

export interface Dab {
  center: Vec3;
  radius: number;
  strength: number;
  brush: Brush;
  drag?: Vec3;
  symmetryX?: boolean;
  centerX?: number;
  mask?: Float32Array;
}

/** ضربة فرشاة واحدة. بتعدّل pos وبترجّع المجموعات اللي اتغيرت */
export function applyDab(pos: Float32Array, normals: Float32Array, topo: Topology, dab: Dab): Set<number> {
  const delta = new Map<number, Vec3>();
  const passes: { c: Vec3; drag: Vec3 }[] = [{ c: dab.center, drag: dab.drag ?? [0, 0, 0] }];
  if (dab.symmetryX) {
    const cx = dab.centerX ?? 0;
    passes.push({
      c: [2 * cx - dab.center[0], dab.center[1], dab.center[2]],
      drag: [-passes[0].drag[0], passes[0].drag[1], passes[0].drag[2]],
    });
  }

  for (const { c, drag } of passes) {
    const hit: { g: number; w: number }[] = [];
    const avgN: Vec3 = [0, 0, 0];
    const avgP: Vec3 = [0, 0, 0];
    let sum = 0;
    for (let g = 0; g < topo.members.length; g++) {
      const i = topo.members[g][0];
      let w = falloff(Math.hypot(pos[3 * i] - c[0], pos[3 * i + 1] - c[1], pos[3 * i + 2] - c[2]), dab.radius);
      if (dab.mask) w *= 1 - dab.mask[i];
      if (w <= 0) continue;
      hit.push({ g, w });
      for (let k = 0; k < 3; k++) {
        avgN[k] += normals[3 * i + k] * w;
        avgP[k] += pos[3 * i + k] * w;
      }
      sum += w;
    }
    if (!sum) continue;
    const len = Math.hypot(avgN[0], avgN[1], avgN[2]) || 1;
    for (let k = 0; k < 3; k++) {
      avgN[k] /= len;
      avgP[k] /= sum;
    }
    const step = dab.strength * dab.radius * 0.035;

    for (const { g, w } of hit) {
      const i = topo.members[g][0];
      const p: Vec3 = [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]];
      let d: Vec3 = [0, 0, 0];
      switch (dab.brush) {
        case "pull":
        case "push": {
          const s = (dab.brush === "pull" ? 1 : -1) * step * w;
          d = [avgN[0] * s, avgN[1] * s, avgN[2] * s];
          break;
        }
        case "inflate": {
          const s = step * w;
          d = [normals[3 * i] * s, normals[3 * i + 1] * s, normals[3 * i + 2] * s];
          break;
        }
        case "smooth": {
          const nb = topo.neighbors[g];
          if (!nb.length) break;
          const a: Vec3 = [0, 0, 0];
          for (const h of nb) {
            const j = topo.members[h][0];
            a[0] += pos[3 * j];
            a[1] += pos[3 * j + 1];
            a[2] += pos[3 * j + 2];
          }
          const t = Math.min(1, w * dab.strength * 0.6);
          d = [(a[0] / nb.length - p[0]) * t, (a[1] / nb.length - p[1]) * t, (a[2] / nb.length - p[2]) * t];
          break;
        }
        case "flatten": {
          const dist = (p[0] - avgP[0]) * avgN[0] + (p[1] - avgP[1]) * avgN[1] + (p[2] - avgP[2]) * avgN[2];
          const s = -dist * Math.min(1, w * dab.strength * 0.5);
          d = [avgN[0] * s, avgN[1] * s, avgN[2] * s];
          break;
        }
        case "pinch": {
          const t = Math.min(0.5, w * dab.strength * 0.08);
          d = [(c[0] - p[0]) * t, (c[1] - p[1]) * t, (c[2] - p[2]) * t];
          break;
        }
        case "grab":
          d = [drag[0] * w, drag[1] * w, drag[2] * w];
          break;
      }
      const prev = delta.get(g);
      delta.set(g, prev ? [prev[0] + d[0], prev[1] + d[1], prev[2] + d[2]] : d);
    }
  }

  for (const [g, d] of delta) {
    for (const i of topo.members[g]) {
      pos[3 * i] += d[0];
      pos[3 * i + 1] += d[1];
      pos[3 * i + 2] += d[2];
    }
  }
  return new Set(delta.keys());
}

/** نورمالز ملحومة: مفيش خط ظاهر عند حدود الـUV */
export function weldedNormals(pos: Float32Array, index: ArrayLike<number> | null, topo: Topology, out: Float32Array) {
  const acc = new Float32Array(topo.members.length * 3);
  const count = index ? index.length : pos.length / 3;
  for (let t = 0; t + 2 < count; t += 3) {
    const a = index ? index[t] : t;
    const b = index ? index[t + 1] : t + 1;
    const c = index ? index[t + 2] : t + 2;
    const ux = pos[3 * b] - pos[3 * a];
    const uy = pos[3 * b + 1] - pos[3 * a + 1];
    const uz = pos[3 * b + 2] - pos[3 * a + 2];
    const vx = pos[3 * c] - pos[3 * a];
    const vy = pos[3 * c + 1] - pos[3 * a + 1];
    const vz = pos[3 * c + 2] - pos[3 * a + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    for (const v of [a, b, c]) {
      const g = topo.groupOf[v] * 3;
      acc[g] += nx;
      acc[g + 1] += ny;
      acc[g + 2] += nz;
    }
  }
  for (let i = 0; i < pos.length / 3; i++) {
    const g = topo.groupOf[i] * 3;
    const l = Math.hypot(acc[g], acc[g + 1], acc[g + 2]) || 1;
    out[3 * i] = acc[g] / l;
    out[3 * i + 1] = acc[g + 1] / l;
    out[3 * i + 2] = acc[g + 2] / l;
  }
}

type Step = { idx: Uint32Array; before: Float32Array; after: Float32Array };

export class History {
  private undoStack: Step[] = [];
  private redoStack: Step[] = [];
  private snap: Float32Array | null = null;
  get canUndo() {
    return this.undoStack.length > 0;
  }
  get canRedo() {
    return this.redoStack.length > 0;
  }
  begin(a: Float32Array) {
    this.snap = a.slice();
  }
  end(a: Float32Array) {
    if (!this.snap) return;
    const ids: number[] = [];
    for (let i = 0; i < a.length; i++) if (a[i] !== this.snap[i]) ids.push(i);
    this.undoStack.push({
      idx: Uint32Array.from(ids),
      before: Float32Array.from(ids, (i) => this.snap![i]),
      after: Float32Array.from(ids, (i) => a[i]),
    });
    if (this.undoStack.length > 50) this.undoStack.shift();
    this.redoStack = [];
    this.snap = null;
  }
  undo(a: Float32Array) {
    const s = this.undoStack.pop();
    if (!s) return false;
    s.idx.forEach((i, k) => (a[i] = s.before[k]));
    this.redoStack.push(s);
    return true;
  }
  redo(a: Float32Array) {
    const s = this.redoStack.pop();
    if (!s) return false;
    s.idx.forEach((i, k) => (a[i] = s.after[k]));
    this.undoStack.push(s);
    return true;
  }
}

export interface Proportions {
  headSize: number;
  neck: number;
  bodyWidth: number;
  height: number;
}

export const DEFAULT_PROPORTIONS: Proportions = { headSize: 1, neck: 0, bodyWidth: 1, height: 1 };

/** النِسب من الأصل كل مرة = مفيش تراكم ولا تشويه */
export function applyProportions(
  base: Float32Array,
  box: { min: Vec3; max: Vec3 },
  p: Proportions,
  out: Float32Array,
  scale: Float32Array,
  headCut = 0.58
) {
  const h = box.max[1] - box.min[1];
  // headCut = ارتفاع الرقبة كنسبة من الطول. 0.58 يناسب تمثال نصفي، والجسم
  // الكامل بيحتاج ~0.83 عشان سلايدر «حجم الراس» يكبّر الراس بس.
  const cut = box.min[1] + headCut * h;
  const blend = Math.max(0.06 * h, 1e-4);
  const cx = (box.min[0] + box.max[0]) / 2;
  const cy = (cut + box.max[1]) / 2;
  const cz = (box.min[2] + box.max[2]) / 2;
  for (let i = 0; i < base.length; i += 3) {
    const t = Math.min(1, Math.max(0, (base[i + 1] - (cut - blend)) / (2 * blend)));
    const w = t * t * (3 - 2 * t);
    const head = 1 + (p.headSize - 1) * w;
    const width = 1 + (p.bodyWidth - 1) * (1 - w);
    const x = (cx + (base[i] - cx) * head) * width;
    const y = (cy + (base[i + 1] - cy) * head + p.neck * h * 0.12 * w) * p.height;
    const z = cz + (base[i + 2] - cz) * head;
    out[i] = x;
    out[i + 1] = y;
    out[i + 2] = z;
    scale[i] = head * width;
    scale[i + 1] = head * p.height;
    scale[i + 2] = head;
  }
}

/** بعد النحت: رجّع التعديل على الأصل */
export function commitToBase(base: Float32Array, before: Float32Array, after: Float32Array, scale: Float32Array) {
  for (let i = 0; i < base.length; i++) if (after[i] !== before[i]) base[i] += (after[i] - before[i]) / scale[i];
}
