"use client";

import { useMemo, useState } from "react";
import { buildGlb, downloadDirect, saveBlob } from "@/lib/glb";
import { bundleSize, gltfBundle, gltfUrl, mb, resolutions } from "@/lib/polyhaven";

type Props = { id: string; files: any };

type Status = "idle" | "working" | "done" | "error";

export default function DownloadPanel({ id, files }: Props) {
  const list = useMemo(() => resolutions(files), [files]);
  const [res, setRes] = useState(() => (list.includes("1k") ? "1k" : list[0] ?? "1k"));
  const [status, setStatus] = useState<Status>("idle");
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState<string | null>(null);

  const url = gltfUrl(files, res);
  const size = bundleSize(files, res);
  const include = useMemo(() => {
    const bundle = gltfBundle(files, res);
    const map: Record<string, string> = {};
    for (const [path, value] of Object.entries<any>(bundle?.include ?? {})) {
      map[path] = value.url;
      map[path.split("/").pop() ?? path] = value.url;
    }
    return map;
  }, [files, res]);

  const download = async () => {
    if (!url) return;
    setStatus("working");
    setProgress(0);
    setMessage(null);
    try {
      const blob = await buildGlb(url, include, setProgress);
      saveBlob(blob, `${id}_${res}.glb`);
      setStatus("done");
      setMessage(`تم التحميل — ${id}_${res}.glb (${(blob.size / (1024 * 1024)).toFixed(1)} MB)`);
    } catch (error) {
      setStatus("error");
      setMessage("مقدرناش نجهّز الـGLB في المتصفح. بننزّلك ملف glTF الأصلي بدلًا منه.");
      try {
        downloadDirect(url, `${id}_${res}.gltf`);
      } catch {
        /* ignore */
      }
    }
  };

  return (
    <div className="rounded-3xl border border-line bg-surface p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium text-sand">نزّل المجسم</h2>
        <span className="rounded-md border border-olive/30 bg-olive/10 px-2 py-0.5 text-[10px] text-oliveSoft">
          مجاني
        </span>
      </div>

      <p className="mt-2 text-xs leading-6 text-muted">
        هنجهّز لك ملف GLB واحد فيه المجسم وكل خرائط المادة، جاهز يتحط في اللعبة على طول.
      </p>

      <div className="mt-4">
        <span className="text-[11px] text-muted">دقة الخرائط</span>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {list.map((option) => {
            const active = option === res;
            return (
              <button
                key={option}
                type="button"
                onClick={() => {
                  setRes(option);
                  setStatus("idle");
                  setMessage(null);
                }}
                className={`mj-focus rounded-xl border px-2 py-2 text-center transition-colors ${
                  active
                    ? "border-olive/60 bg-olive/15 text-sand"
                    : "border-line bg-surface2 text-muted hover:border-olive/40 hover:text-sand"
                }`}
              >
                <div className="text-sm font-medium" dir="ltr">
                  {option}
                </div>
                <div className="mt-0.5 text-[10px] tabular-nums opacity-80" dir="ltr">
                  <span dir="ltr" style={{ unicodeBidi: "isolate" }}>{mb(bundleSize(files, option))}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={download}
        disabled={!url || status === "working"}
        className="mj-focus mt-4 w-full rounded-xl bg-olive px-4 py-3 text-sm font-semibold text-ink transition-colors hover:bg-oliveSoft disabled:opacity-60"
      >
        {status === "working" ? `بنجهّز… ${Math.round(progress * 100)}%` : status === "done" ? "نزّله تاني" : "نزّل GLB"}
      </button>

      {(status === "working" || status === "done") && (
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface2">
          <div
            className="h-full rounded-full bg-olive transition-[width] duration-300"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
      )}

      {message && (
        <p className={`mt-3 text-[11px] leading-5 ${status === "error" ? "text-amber-300/90" : "text-oliveSoft"}`}>
          {message}
        </p>
      )}

      <div className="mt-4 flex items-center justify-between border-t border-line/70 pt-3 text-[11px] text-muted">
        <span>
          الحجم الكلي: <span className="tabular-nums text-sand/80" dir="ltr" style={{ unicodeBidi: "isolate" }}>{mb(size)}</span>
        </span>
        {url && (
          <button
            type="button"
            onClick={() => downloadDirect(url, `${id}_${res}.gltf`)}
            className="mj-focus text-muted underline decoration-line underline-offset-4 hover:text-sand"
          >
            أو حمّل glTF الأصلي
          </button>
        )}
      </div>
    </div>
  );
}
