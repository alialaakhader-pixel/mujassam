// lib/paint/paint.ts — تلوين بالفرشاة وتدرجات وخامات. الألوان بتتخزن في
// vertex colors فبتتصدّر مع GLB من غير أي خامة خارجية.
import * as THREE from "three";

export const PALETTES: Record<string, { label: string; colors: string[] }> = {
  skin: {
    label: "بشرة",
    colors: ["#f6ddc8", "#efd0b4", "#e8c9a8", "#dbb191", "#c99b74", "#b5855f", "#9a6b4b", "#7f5236", "#6b4630", "#543324", "#3f2619", "#2b1a11"],
  },
  pharaoh: {
    label: "فرعوني",
    colors: ["#d4a017", "#b8860b", "#1f6f6b", "#0e4b4b", "#8c2f1f", "#5a1a12", "#e8dcc8", "#2b2118"],
  },
  neon: {
    label: "نيون",
    colors: ["#39ff14", "#00f0ff", "#ff00a8", "#ffea00", "#7b00ff", "#ff5e00"],
  },
  pastel: {
    label: "باستيل",
    colors: ["#f7c9d3", "#cfe3f7", "#d7f0d1", "#f7ecc9", "#e3d1f7", "#f7d9c9"],
  },
};

export const MATERIALS = {
  skin: { label: "جلد", roughness: 0.62, metalness: 0 },
  cloth: { label: "قماش", roughness: 0.92, metalness: 0 },
  plastic: { label: "بلاستيك", roughness: 0.32, metalness: 0 },
  gold: { label: "دهب", roughness: 0.24, metalness: 1 },
  stone: { label: "حجر", roughness: 0.96, metalness: 0 },
} as const;

export type MaterialKey = keyof typeof MATERIALS;

export function materialFor(mesh: THREE.Mesh, key: MaterialKey) {
  const preset = MATERIALS[key];
  const materials = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.MeshStandardMaterial[];
  for (const material of materials) {
    material.roughness = preset.roughness;
    material.metalness = preset.metalness;
    material.needsUpdate = true;
  }
}

export function ensureColors(geometry: THREE.BufferGeometry) {
  let attr = geometry.getAttribute("color") as THREE.BufferAttribute | undefined;
  if (!attr) {
    const count = geometry.getAttribute("position").count;
    const data = new Float32Array(count * 3).fill(1);
    attr = new THREE.BufferAttribute(data, 3);
    geometry.setAttribute("color", attr);
  }
  return attr;
}

export function enableVertexColors(mesh: THREE.Mesh) {
  const materials = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.MeshStandardMaterial[];
  for (const material of materials) {
    if (!material.vertexColors) {
      material.vertexColors = true;
      material.needsUpdate = true;
    }
  }
}

const target = new THREE.Color();
const current = new THREE.Color();

export function paintAt(
  geometry: THREE.BufferGeometry,
  center: THREE.Vector3,
  radius: number,
  hex: string,
  strength: number
) {
  const position = geometry.getAttribute("position");
  const color = ensureColors(geometry);
  target.set(hex);
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    const distance = point.distanceTo(center);
    if (distance >= radius) continue;
    const t = 1 - THREE.MathUtils.smoothstep(distance, radius * 0.45, radius);
    current.fromBufferAttribute(color, i).lerp(target, Math.min(1, strength * t));
    color.setXYZ(i, current.r, current.g, current.b);
  }
  color.needsUpdate = true;
}

export function fillColor(geometry: THREE.BufferGeometry, hex: string) {
  const color = ensureColors(geometry);
  target.set(hex);
  for (let i = 0; i < color.count; i++) color.setXYZ(i, target.r, target.g, target.b);
  color.needsUpdate = true;
}

export type Stop = { at: number; color: string };

export function paintGradient(geometry: THREE.BufferGeometry, stops: Stop[], axis: "x" | "y" | "z") {
  const position = geometry.getAttribute("position");
  const color = ensureColors(geometry);
  const sorted = [...stops].sort((a, b) => a.at - b.at).map((s) => ({ at: s.at, color: new THREE.Color(s.color) }));
  geometry.computeBoundingBox();
  const box = geometry.boundingBox ?? new THREE.Box3();
  const k = axis === "x" ? 0 : axis === "y" ? 1 : 2;
  const min = box.min.getComponent(k);
  const length = box.max.getComponent(k) - min || 1;
  const out = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const t = (position.getComponent(i, k) - min) / length;
    let index = sorted.findIndex((s) => s.at >= t);
    if (index < 0) index = sorted.length - 1;
    const a = sorted[Math.max(0, index - 1)];
    const b = sorted[index];
    const span = b.at - a.at || 1;
    out.copy(a.color).lerp(b.color, THREE.MathUtils.clamp((t - a.at) / span, 0, 1));
    color.setXYZ(i, out.r, out.g, out.b);
  }
  color.needsUpdate = true;
}
