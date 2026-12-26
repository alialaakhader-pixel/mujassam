"use client";

import { useEffect, useState } from "react";
import { loadFiles, bundleSize, resolutions } from "@/lib/polyhaven";

const cache = new Map<string, number>();

export function useSizes(ids: string[]) {
  const [sizes, setSizes] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    for (const id of ids) if (cache.has(id)) initial[id] = cache.get(id)!;
    return initial;
  });

  useEffect(() => {
    let cancelled = false;
    const queue = ids.filter((id) => !cache.has(id));
    if (!queue.length) return;

    let index = 0;
    const worker = async () => {
      while (index < queue.length && !cancelled) {
        const id = queue[index++];
        try {
          const files = await loadFiles(id);
          const list = resolutions(files);
          const res = list.includes("1k") ? "1k" : list[0];
          if (!res) continue;
          const size = bundleSize(files, res);
          cache.set(id, size);
          if (!cancelled) setSizes((prev) => ({ ...prev, [id]: size }));
        } catch {
          /* leave the size unknown */
        }
      }
    };

    const workers = [0, 1, 2].map(() => worker());
    void Promise.all(workers);
    return () => {
      cancelled = true;
    };
  }, [ids.join(",")]);

  return sizes;
}
