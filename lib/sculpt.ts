import * as THREE from "three";

export type BrushMode = "pull" | "push" | "smooth" | "grab" | "inflate" | "pinch" | "flatten";

export type Brush = {
  radius: number;
  strength: number;
  mode: BrushMode;
  // Grab drags the surface with the pointer, so it needs the stroke's movement.
  delta?: THREE.Vector3;
};

export type Hit = { point: THREE.Vector3; normal: THREE.Vector3 };

// Sculpting a vertex that has duplicates (every UV seam splits one point into
// several vertices) leaves a visible crack unless all copies move together, so
// group them by position first and treat each group as one point.
const weldCache = new WeakMap<THREE.BufferGeometry, number[][]>();

function weldGroups(geometry: THREE.BufferGeometry, position: THREE.BufferAttribute) {
  const cached = weldCache.get(geometry);
  if (cached) return cached;
  const groups = new Map<string, number[]>();
  for (let i = 0; i < position.count; i++) {
    const key =
      position.getX(i).toFixed(4) + "," + position.getY(i).toFixed(4) + "," + position.getZ(i).toFixed(4);
    const list = groups.get(key);
    if (list) list.push(i);
    else groups.set(key, [i]);
  }
  const packed = [...groups.values()];
  weldCache.set(geometry, packed);
  return packed;
}

// Neighbour lists are built once per geometry: the smooth brush needs them and
// rebuilding them inside a pointermove would stall the stroke.
const adjacency = new WeakMap<THREE.BufferGeometry, Int32Array[]>();

function buildAdjacency(geometry: THREE.BufferGeometry, count: number) {
  const cached = adjacency.get(geometry);
  if (cached) return cached;

  const lists: number[][] = Array.from({ length: count }, () => []);
  const index = geometry.getIndex();
  const push = (a: number, b: number) => {
    if (!lists[a].includes(b)) lists[a].push(b);
    if (!lists[b].includes(a)) lists[b].push(a);
  };

  if (index) {
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i);
      const b = index.getX(i + 1);
      const c = index.getX(i + 2);
      push(a, b);
      push(b, c);
      push(c, a);
    }
  }

  const packed = lists.map((list) => Int32Array.from(list));
  adjacency.set(geometry, packed);
  return packed;
}

export function snapshot(mesh: THREE.Mesh) {
  const position = mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
  return Float32Array.from(position.array as Float32Array);
}

export function restore(mesh: THREE.Mesh, data: Float32Array) {
  const geometry = mesh.geometry;
  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  (position.array as Float32Array).set(data);
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
}

// Move the vertices inside a world-space sphere around the hit point along their
// own normals. Strength scales with the brush radius so a stroke feels the same
// on a small head and on a big body.
export function applyBrush(mesh: THREE.Mesh, hit: Hit, brush: Brush) {
  const geometry = mesh.geometry as THREE.BufferGeometry;
  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  const normal = geometry.getAttribute("normal") as THREE.BufferAttribute;
  if (!position || !normal) return;

  const local = mesh.worldToLocal(hit.point.clone());
  const radius = brush.radius;
  const amount = brush.strength * radius * 0.035;
  const count = position.count;

  const welded = weldGroups(geometry, position);

  const localDelta = new THREE.Vector3();
  if (brush.mode === "grab" && brush.delta) {
    const from = mesh.worldToLocal(hit.point.clone());
    const to = mesh.worldToLocal(hit.point.clone().add(brush.delta));
    localDelta.copy(to).sub(from);
  }
  let localNormal = new THREE.Vector3(0, 0, 1);
  if (brush.mode === "flatten") {
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld).invert();
    localNormal = hit.normal.clone().applyMatrix3(normalMatrix).normalize();
  }

  if (brush.mode === "smooth") {
    const neighbours = buildAdjacency(geometry, count);
    const next = new Float32Array(position.array as Float32Array);
    for (const group of welded) {
      const i = group[0];
      const dx = position.getX(i) - local.x;
      const dy = position.getY(i) - local.y;
      const dz = position.getZ(i) - local.z;
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (distance > radius) continue;
      const t = 1 - distance / radius;
      const falloff = t * t * (3 - 2 * t);
      const list = neighbours[i];
      if (!list.length) continue;
      let sx = 0;
      let sy = 0;
      let sz = 0;
      for (let k = 0; k < list.length; k++) {
        sx += position.getX(list[k]);
        sy += position.getY(list[k]);
        sz += position.getZ(list[k]);
      }
      const mix = Math.min(1, falloff * brush.strength * 0.6);
      const nx = position.getX(i) + (sx / list.length - position.getX(i)) * mix;
      const ny = position.getY(i) + (sy / list.length - position.getY(i)) * mix;
      const nz = position.getZ(i) + (sz / list.length - position.getZ(i)) * mix;
      for (const j of group) {
        next[j * 3] = nx;
        next[j * 3 + 1] = ny;
        next[j * 3 + 2] = nz;
      }
    }
    (position.array as Float32Array).set(next);
  } else {
    for (const group of welded) {
      const i = group[0];
      const dx = position.getX(i) - local.x;
      const dy = position.getY(i) - local.y;
      const dz = position.getZ(i) - local.z;
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (distance > radius) continue;
      const t = 1 - distance / radius;
      const falloff = t * t * (3 - 2 * t);
      let nx = position.getX(i);
      let ny = position.getY(i);
      let nz = position.getZ(i);

      if (brush.mode === "pull" || brush.mode === "push" || brush.mode === "inflate") {
        const push = brush.mode === "push" ? -1 : 1;
        const scale = brush.mode === "inflate" ? 0.8 : 1;
        const shift = push * amount * falloff * scale;
        nx += normal.getX(i) * shift;
        ny += normal.getY(i) * shift;
        nz += normal.getZ(i) * shift;
      } else if (brush.mode === "grab") {
        const shift = falloff;
        nx += localDelta.x * shift;
        ny += localDelta.y * shift;
        nz += localDelta.z * shift;
      } else if (brush.mode === "pinch") {
        const pull = Math.min(1, brush.strength * 0.45) * falloff;
        nx += (local.x - nx) * pull;
        ny += (local.y - ny) * pull;
        nz += (local.z - nz) * pull;
      } else if (brush.mode === "flatten") {
        const distanceToPlane =
          (nx - local.x) * localNormal.x + (ny - local.y) * localNormal.y + (nz - local.z) * localNormal.z;
        const shift = distanceToPlane * falloff * Math.min(1, brush.strength * 0.7);
        nx -= localNormal.x * shift;
        ny -= localNormal.y * shift;
        nz -= localNormal.z * shift;
      }

      for (const j of group) position.setXYZ(j, nx, ny, nz);
    }
  }

  position.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
}

export function largestMesh(root: THREE.Object3D): THREE.Mesh | null {
  let found: THREE.Mesh | null = null;
  let best = 0;
  root.traverse((child: any) => {
    if (child.isMesh && child.geometry?.attributes?.position) {
      const count = child.geometry.attributes.position.count;
      if (count > best) {
        best = count;
        found = child as THREE.Mesh;
      }
    }
  });
  return found;
}

export type Proportions = {
  headSize: number;
  neck: number;
  bodyWidth: number;
  height: number;
};

export const DEFAULT_PROPORTIONS: Proportions = { headSize: 1, neck: 0, bodyWidth: 1, height: 1 };

// Proportion sliders are applied as an incremental deformation of the current
// positions (scale by new/old about the head centre, shift by the delta), so
// moving a slider twice composes instead of fighting a stored baseline and a
// stroke in between is never lost.
export function applyProportions(
  mesh: THREE.Mesh,
  box: THREE.Box3,
  previous: Proportions,
  next: Proportions,
  neckRatio = 0.58
) {
  const geometry = mesh.geometry as THREE.BufferGeometry;
  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  const size = box.getSize(new THREE.Vector3());
  const neckY = box.min.y + size.y * neckRatio;
  const blend = Math.max(size.y * 0.06, 0.0001);
  const headCenter = new THREE.Vector3(
    (box.min.x + box.max.x) / 2,
    neckY + (box.max.y - neckY) / 2,
    (box.min.z + box.max.z) / 2
  );

  const headRatio = previous.headSize ? next.headSize / previous.headSize : 1;
  const bodyRatio = previous.bodyWidth ? next.bodyWidth / previous.bodyWidth : 1;
  const heightRatio = previous.height ? next.height / previous.height : 1;
  const neckShift = (next.neck - previous.neck) * size.y * 0.12;

  for (let i = 0; i < position.count; i++) {
    let x = position.getX(i);
    let y = position.getY(i);
    let z = position.getZ(i);

    const t = Math.min(1, Math.max(0, (y - (neckY - blend)) / (2 * blend)));
    const headWeight = t * t * (3 - 2 * t);

    if (headRatio !== 1) {
      x = headCenter.x + (x - headCenter.x) * (1 + (headRatio - 1) * headWeight);
      y = headCenter.y + (y - headCenter.y) * (1 + (headRatio - 1) * headWeight);
      z = headCenter.z + (z - headCenter.z) * (1 + (headRatio - 1) * headWeight);
    }
    if (bodyRatio !== 1) {
      const weight = 1 - headWeight;
      x *= 1 + (bodyRatio - 1) * weight;
    }
    if (neckShift) y += neckShift * headWeight;
    if (heightRatio !== 1) y *= heightRatio;

    position.setXYZ(i, x, y, z);
  }

  position.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
}
