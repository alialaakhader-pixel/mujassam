export type Asset = {
  id: string;
  name: string;
  categories?: string[];
  category?: string;
  tags?: string[];
  description?: string;
  polycount?: number;
  dimensions?: number[];
  authors?: Record<string, string>;
  thumbnail_url?: string;
  download_count?: number;
  max_resolution?: number[];
};

export type AssetMap = Record<string, Asset>;

const TTL = 24 * 60 * 60 * 1000;
const ASSETS_KEY = "mujassam:assets:v3";
const FILES_KEY = (id: string) => `mujassam:files:v3:${id}`;

function readCache<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.ts !== "number") return null;
    if (Date.now() - parsed.ts > TTL) {
      window.localStorage.removeItem(key);
      return null;
    }
    return parsed.data as T;
  } catch {
    return null;
  }
}

function writeCache(key: string, data: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    /* quota full: ignore, the page still works */
  }
}

function purgeOldKeys() {
  try {
    const now = Date.now();
    for (let i = window.localStorage.length - 1; i >= 0; i--) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith("mujassam:")) continue;
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw);
        if (typeof parsed?.ts === "number" && now - parsed.ts > TTL) {
          window.localStorage.removeItem(key);
        }
      } catch {
        window.localStorage.removeItem(key);
      }
    }
  } catch {
    /* ignore */
  }
}

let assetsPromise: Promise<AssetMap> | null = null;

export function loadAssets(): Promise<AssetMap> {
  if (assetsPromise) return assetsPromise;
  if (typeof window !== "undefined") {
    purgeOldKeys();
    const cached = readCache<AssetMap>(ASSETS_KEY);
    if (cached) {
      assetsPromise = Promise.resolve(cached);
      return assetsPromise;
    }
  }
  assetsPromise = fetch("https://api.polyhaven.com/assets?t=models")
    .then((res) => {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json() as Promise<AssetMap>;
    })
    .then((data) => {
      writeCache(ASSETS_KEY, data);
      return data;
    })
    .catch((err) => {
      assetsPromise = null;
      throw err;
    });
  return assetsPromise;
}

const filesPromises = new Map<string, Promise<any>>();

export function loadFiles(id: string): Promise<any> {
  const cached = filesPromises.get(id);
  if (cached) return cached;
  if (typeof window !== "undefined") {
    const fromStorage = readCache<any>(FILES_KEY(id));
    if (fromStorage) {
      const p = Promise.resolve(fromStorage);
      filesPromises.set(id, p);
      return p;
    }
  }
  const p = fetch(`https://api.polyhaven.com/files/${id}`)
    .then((res) => {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then((data) => {
      writeCache(FILES_KEY(id), data);
      return data;
    })
    .catch((err) => {
      filesPromises.delete(id);
      throw err;
    });
  filesPromises.set(id, p);
  return p;
}

export const thumbUrl = (id: string, size = 512) =>
  `https://cdn.polyhaven.com/asset_img/thumbs/${id}.png?width=${size}&height=${size}`;

export function resolutions(files: any): string[] {
  const gltf = files?.gltf;
  if (!gltf) return [];
  return Object.keys(gltf)
    .filter((k) => /^[0-9]+k$/.test(k))
    .sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
}

export function gltfBundle(files: any, res: string): any | null {
  return files?.gltf?.[res]?.gltf ?? null;
}

export function bundleSize(files: any, res: string): number {
  const bundle = gltfBundle(files, res);
  if (!bundle) return 0;
  let total = bundle.size ?? 0;
  const include = bundle.include ?? {};
  for (const key of Object.keys(include)) total += include[key]?.size ?? 0;
  return total;
}

export function gltfUrl(files: any, res: string): string | null {
  return gltfBundle(files, res)?.url ?? null;
}

export type TextureEntry = { channel: string; label: string; url: string; size: number };

const CHANNEL_LABELS: Record<string, string> = {
  diff: "اللون",
  nor_gl: "النورمَال",
  nor_dx: "النورمَال",
  rough: "الخشونة",
  metal: "المعدن",
  arm: "AO/خشونة/معدن",
  ao: "الظل المحيط",
};

export function textures(files: any, res: string): TextureEntry[] {
  const bundle = gltfBundle(files, res);
  if (!bundle?.include) return [];
  const out: TextureEntry[] = [];
  for (const [path, value] of Object.entries<any>(bundle.include)) {
    if (!/\.(jpg|jpeg|png|webp)$/i.test(path)) continue;
    const file = path.split("/").pop() ?? path;
    const channel = Object.keys(CHANNEL_LABELS).find((c) => file.includes(`_${c}_`)) ?? "";
    out.push({
      channel,
      label: CHANNEL_LABELS[channel] ?? "خريطة",
      url: value.url,
      size: value.size ?? 0,
    });
  }
  return out.slice(0, 4);
}

export function mb(bytes: number): string {
  if (!bytes) return "—";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}
