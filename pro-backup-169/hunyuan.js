// GLB -> the site's mesh format {positions, normals, uvs, indices, tris}.
// No three.js needed: a GLB is a 12-byte header, then chunks (JSON, then BIN).
// Only the first primitive of the first mesh is used, which is what an
// image-to-3D service returns.

function parseGLB(buf) {
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error("not a glb"); // "glTF"
  let off = 12;
  let json = null;
  let bin = null;
  while (off < dv.byteLength) {
    const len = dv.getUint32(off, true);
    const type = dv.getUint32(off + 4, true);
    const start = off + 8;
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, start, len)));
    else if (type === 0x004e4942) bin = new Uint8Array(buf, start, len);
    off = start + len + ((4 - (len % 4)) % 4) * 0;
    off = start + len;
    if (len % 4) off += 4 - (len % 4);
  }
  if (!json) throw new Error("glb has no json chunk");
  return { gltf: json, bin };
}

const COMP = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function readAccessor(gltf, bin, index) {
  const acc = gltf.accessors[index];
  const Ctor = COMP[acc.componentType];
  const n = NCOMP[acc.type];
  const out = new Ctor(acc.count * n);
  if (acc.bufferView === undefined) return out;
  const bv = gltf.bufferViews[acc.bufferView];
  const base = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const stride = bv.byteStride || n * Ctor.BYTES_PER_ELEMENT;
  if (stride === n * Ctor.BYTES_PER_ELEMENT) {
    out.set(new Ctor(bin.buffer, bin.byteOffset + base, acc.count * n));
  } else {
    for (let i = 0; i < acc.count; i++) {
      const src = new Ctor(bin.buffer, bin.byteOffset + base + i * stride, n);
      out.set(src, i * n);
    }
  }
  return out;
}

export function glbToMesh(arrayBuffer) {
  const { gltf, bin } = parseGLB(arrayBuffer);
  if (!bin) throw new Error("glb has no binary chunk");
  const prim = gltf.meshes && gltf.meshes[0] && gltf.meshes[0].primitives[0];
  if (!prim || !prim.attributes || prim.attributes.POSITION === undefined) throw new Error("glb has no position data");

  const positions = new Float32Array(readAccessor(gltf, bin, prim.attributes.POSITION));
  const count = positions.length / 3;
  let normals = prim.attributes.NORMAL !== undefined
    ? new Float32Array(readAccessor(gltf, bin, prim.attributes.NORMAL))
    : null;
  let uvs = prim.attributes.TEXCOORD_0 !== undefined
    ? new Float32Array(readAccessor(gltf, bin, prim.attributes.TEXCOORD_0))
    : null;
  let indices = prim.indices !== undefined
    ? new Uint32Array(readAccessor(gltf, bin, prim.indices))
    : (() => { const a = new Uint32Array(count); for (let i = 0; i < count; i++) a[i] = i; return a; })();

  if (!normals) normals = computeNormals(positions, indices);
  if (!uvs) uvs = new Float32Array(count * 2); // no texture: uv stays at 0,0

  // Centre and normalise to about 2 units tall, +Y up, so the viewer's camera
  // frames it the same way as the on-device meshes.
  let minx = Infinity, miny = Infinity, minz = Infinity, maxx = -Infinity, maxy = -Infinity, maxz = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    if (positions[i] < minx) minx = positions[i];
    if (positions[i] > maxx) maxx = positions[i];
    if (positions[i + 1] < miny) miny = positions[i + 1];
    if (positions[i + 1] > maxy) maxy = positions[i + 1];
    if (positions[i + 2] < minz) minz = positions[i + 2];
    if (positions[i + 2] > maxz) maxz = positions[i + 2];
  }
  const cx = (minx + maxx) / 2, cy = (miny + maxy) / 2, cz = (minz + maxz) / 2;
  const size = Math.max(maxx - minx, maxy - miny, maxz - minz) || 1;
  const k = 2 / size;
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] = (positions[i] - cx) * k;
    positions[i + 1] = (positions[i + 1] - cy) * k;
    positions[i + 2] = (positions[i + 2] - cz) * k;
  }

  return {
    positions, normals, uvs, indices,
    tris: indices.length / 3,
    verts: count,
  };
}

function computeNormals(positions, indices) {
  const n = new Float32Array(positions.length);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
    const ux = positions[b] - positions[a], uy = positions[b + 1] - positions[a + 1], uz = positions[b + 2] - positions[a + 2];
    const vx = positions[c] - positions[a], vy = positions[c + 1] - positions[a + 1], vz = positions[c + 2] - positions[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    n[a] += nx; n[a + 1] += ny; n[a + 2] += nz;
    n[b] += nx; n[b + 1] += ny; n[b + 2] += nz;
    n[c] += nx; n[c + 1] += ny; n[c + 2] += nz;
  }
  for (let i = 0; i < n.length; i += 3) {
    const len = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
    n[i] /= len; n[i + 1] /= len; n[i + 2] /= len;
  }
  return n;
}
