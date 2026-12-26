import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

// Poly Haven publishes a .gltf whose texture paths are relative ("textures/x.jpg")
// but the textures themselves live on another CDN folder, so loading the .gltf as-is
// silently drops every map and the model renders as flat grey. We resolve each
// sibling file through the files API map and parse the corrected JSON instead.

const cache = new Map<string, Promise<any>>();

export type IncludeMap = Record<string, string>;

function resolveUri(uri: string, base: string, include: IncludeMap) {
  if (uri.startsWith("data:") || /^https?:\/\//.test(uri)) return uri;
  const tail = uri.split("/").pop() ?? uri;
  return include[uri] ?? include[tail] ?? new URL(uri, base).toString();
}

export function loadModel(url: string, include: IncludeMap = {}): Promise<any> {
  const key = `${url}::${Object.keys(include).length}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const promise = (async () => {
    const loader = new GLTFLoader();
    if (/\.glb($|\?)/i.test(url) || Object.keys(include).length === 0) {
      return await loader.loadAsync(url);
    }
    const response = await fetch(url);
    if (!response.ok) throw new Error("gltf " + response.status);
    const gltf = await response.json();
    for (const buffer of gltf.buffers ?? []) {
      if (buffer.uri) buffer.uri = resolveUri(buffer.uri, url, include);
    }
    for (const image of gltf.images ?? []) {
      if (image.uri) image.uri = resolveUri(image.uri, url, include);
    }
    return await loader.parseAsync(JSON.stringify(gltf), "");
  })();

  cache.set(key, promise);
  promise.catch(() => cache.delete(key));
  return promise;
}

export function includeFromBundle(bundle: any): IncludeMap {
  const map: IncludeMap = {};
  for (const [path, value] of Object.entries<any>(bundle?.include ?? {})) {
    map[path] = value.url;
    map[path.split("/").pop() ?? path] = value.url;
  }
  return map;
}
