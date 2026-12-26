"use client";

import { useState } from "react";
import { loadFiles } from "@/lib/polyhaven";
import { buildCategoryZip, estimateZipSize, type ZipEntry } from "@/lib/zip";
import { saveBlob } from "@/lib/glb";

type Props = { ids: string[]; label: string; limit?: number };

export default function CategoryZipButton({ ids, label, limit = 12 }: Props) {
  const [status, setStatus] = useState<"idle" | "working" | "done" | "error">("idle");
  const [progress, setProgress] = useState(0);
  const [total, setTotal] = useState(0);

  const selected = ids.slice(0, limit);

  const run = async () => {
    setStatus("working");
    setProgress(0);
    setTotal(selected.length);
    try {
      const entries: ZipEntry[] = [];
      for (const id of selected) {
        try {
          const files = await loadFiles(id);
          entries.push({ id, files });
        } catch {
          /* skip */
        }
      }
      const blob = await buildCategoryZip(entries, (done, all) => {
        setProgress(done);
        setTotal(all);
      });
      saveBlob(blob, `mujassam-${label}.zip`);
      setStatus("done");
    } catch {
      setStatus("error");
    }
  };

  return (
    <button
      type="button"
      onClick={run}
      disabled={status === "working" || selected.length === 0}
      className="mj-focus rounded-full border border-line bg-surface px-3.5 py-1.5 text-[13px] text-sand/85 transition-colors hover:border-olive/50 disabled:opacity-60"
      title={`أول ${limit} مجسم في القسم، بصيغة GLB داخل ملف zip`}
    >
      {status === "working"
        ? `بنجهّز الحزمة ${progress}/${total}`
        : status === "done"
        ? "اتنزّلت الحزمة ✓"
        : `نزّل حزمة «${label}» (${selected.length} مجسم)`}
    </button>
  );
}
