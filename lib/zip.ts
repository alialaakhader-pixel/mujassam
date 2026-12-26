import { zip, strToU8 } from "fflate";
import { buildGlb } from "./glb";
import { bundleSize, gltfBundle, gltfUrl, resolutions } from "./polyhaven";
import { includeFromBundle } from "./loadGltf";

export type ZipEntry = { id: string; files: any };

export async function buildCategoryZip(
  entries: ZipEntry[],
  onProgress?: (done: number, total: number, label: string) => void
): Promise<Blob> {
  const files: Record<string, Uint8Array> = {};
  const manifest: any[] = [];

  for (let index = 0; index < entries.length; index++) {
    const entry = entries[index];
    onProgress?.(index, entries.length, entry.id);
    try {
      const list = resolutions(entry.files);
      const res = list.includes("1k") ? "1k" : list[0];
      const url = gltfUrl(entry.files, res);
      if (!url) continue;
      const include = includeFromBundle(gltfBundle(entry.files, res));
      const blob = await buildGlb(url, include);
      files[`${entry.id}/${entry.id}_${res}.glb`] = new Uint8Array(await blob.arrayBuffer());
      manifest.push({ id: entry.id, resolution: res, licence: "CC0", source: "Poly Haven" });
    } catch {
      /* skip a model that fails rather than aborting the whole pack */
    }
  }

  files["README.txt"] = strToU8(
    [
      "حزمة مجسمات من موقع مجسم (Mujassam)",
      "كل الملفات بصيغة GLB وبترخيص CC0 (ملك عام) من Poly Haven.",
      "الترخيص: https://polyhaven.com/license",
      "",
      "المجسمات داخل الحزمة:",
      ...manifest.map((item) => `- ${item.id} (${item.resolution})`),
    ].join("\n")
  );
  files["manifest.json"] = strToU8(JSON.stringify(manifest, null, 2));

  return await new Promise<Blob>((resolve, reject) => {
    zip(files, { level: 0 }, (error, data) => {
      if (error) reject(error);
      else resolve(new Blob([data], { type: "application/zip" }));
    });
  });
}

export function estimateZipSize(entries: ZipEntry[]): number {
  let total = 0;
  for (const entry of entries) {
    const list = resolutions(entry.files);
    const res = list.includes("1k") ? "1k" : list[0];
    if (res) total += bundleSize(entry.files, res);
  }
  return total;
}
