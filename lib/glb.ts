// Builds a single self-contained .glb from a Poly Haven .gltf bundle:
// the .bin and every texture are embedded into one binary chunk, so the file
// drops straight into Three.js / Babylon / Unity with no sibling files.

const MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

const pad4 = (value: number) => (4 - (value % 4)) % 4;

function mimeFor(uri: string, type?: string) {
  if (type && type.startsWith("image/")) return type;
  const ext = uri.split(".").pop()?.toLowerCase() ?? "";
  return MIME[ext] ?? "image/jpeg";
}

export type IncludeMap = Record<string, string>;

const basename = (path: string) => path.split("/").pop() ?? path;

export async function buildGlb(
  url: string,
  include: IncludeMap = {},
  onProgress?: (value: number) => void
): Promise<Blob> {
  const gltfResponse = await fetch(url);
  if (!gltfResponse.ok) throw new Error("gltf " + gltfResponse.status);
  const gltf: any = await gltfResponse.json();

  const images: any[] = gltf.images ?? [];
  const steps = 1 + (gltf.buffers?.length ?? 0) + images.length;
  let done = 1;
  const tick = () => {
    done += 1;
    onProgress?.(Math.min(0.99, done / steps));
  };
  onProgress?.(1 / steps);

  // Poly Haven serves the .gltf and its .bin from one folder but the textures
  // from another, so every sibling file is resolved through the files API map.
  const absolute = (uri: string) =>
    include[uri] ?? include[basename(uri)] ?? new URL(uri, url).toString();

  // 1. the geometry buffer
  let bin = new Uint8Array(0);
  if (gltf.buffers?.length) {
    const buffer = gltf.buffers[0];
    if (buffer.uri) {
      if (buffer.uri.startsWith("data:")) {
        const base64 = buffer.uri.split(",")[1] ?? "";
        const raw = atob(base64);
        bin = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) bin[i] = raw.charCodeAt(i);
      } else {
        const response = await fetch(absolute(buffer.uri));
        if (!response.ok) throw new Error("bin " + response.status);
        bin = new Uint8Array(await response.arrayBuffer());
      }
    }
    tick();
  }

  // 2. textures, appended to the same binary chunk
  gltf.bufferViews = gltf.bufferViews ?? [];
  const extra: { bytes: Uint8Array; viewIndex: number }[] = [];
  let cursor = bin.byteLength;
  const padding = pad4(cursor);
  const head = new Uint8Array(cursor + padding);
  head.set(bin, 0);
  cursor += padding;

  for (let i = 0; i < images.length; i++) {
    const image = images[i];
    if (!image.uri) {
      tick();
      continue;
    }
    const response = await fetch(absolute(image.uri));
    if (!response.ok) throw new Error("texture " + response.status);
    const bytes = new Uint8Array(await response.arrayBuffer());
    gltf.bufferViews.push({ buffer: 0, byteOffset: cursor, byteLength: bytes.byteLength });
    const viewIndex = gltf.bufferViews.length - 1;
    image.bufferView = viewIndex;
    image.mimeType = mimeFor(image.uri, response.headers.get("content-type") ?? undefined);
    delete image.uri;
    extra.push({ bytes, viewIndex });
    cursor += bytes.byteLength + pad4(cursor + bytes.byteLength);
    tick();
  }

  const binary = new Uint8Array(cursor);
  binary.set(head, 0);
  let offset = head.byteLength;
  for (const item of extra) {
    binary.set(item.bytes, offset);
    offset += item.bytes.byteLength + pad4(offset + item.bytes.byteLength);
  }

  if (gltf.buffers?.length) {
    gltf.buffers = [{ byteLength: binary.byteLength }];
  }
  gltf.asset = { ...(gltf.asset ?? {}), version: "2.0", generator: "Mujassam" };

  // 3. GLB container: header + JSON chunk + BIN chunk
  const jsonText = JSON.stringify(gltf);
  const encoder = new TextEncoder();
  const jsonBytes = encoder.encode(jsonText);
  const jsonPadding = pad4(jsonBytes.byteLength);
  const jsonLength = jsonBytes.byteLength + jsonPadding;
  const binPadding = pad4(binary.byteLength);
  const binLength = binary.byteLength + binPadding;
  const total = 12 + 8 + jsonLength + 8 + binLength;

  const out = new ArrayBuffer(total);
  const view = new DataView(out);
  const bytes = new Uint8Array(out);
  let pointer = 0;

  view.setUint32(pointer, 0x46546c67, true); // "glTF"
  view.setUint32(pointer + 4, 2, true);
  view.setUint32(pointer + 8, total, true);
  pointer += 12;

  view.setUint32(pointer, jsonLength, true);
  view.setUint32(pointer + 4, 0x4e4f534a, true); // "JSON"
  pointer += 8;
  bytes.set(jsonBytes, pointer);
  pointer += jsonBytes.byteLength;
  for (let i = 0; i < jsonPadding; i++) bytes[pointer + i] = 0x20;
  pointer += jsonPadding;

  view.setUint32(pointer, binLength, true);
  view.setUint32(pointer + 4, 0x004e4942, true); // "BIN"
  pointer += 8;
  bytes.set(binary, pointer);
  pointer += binary.byteLength;

  onProgress?.(1);
  return new Blob([out], { type: "model/gltf-binary" });
}

export function saveBlob(blob: Blob, filename: string) {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 5000);
}

export function downloadDirect(url: string, filename: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.target = "_blank";
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
}
