"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import Viewer3D from "./Viewer3D";
import ExtraCard from "./ExtraCard";
import { saveBlob } from "@/lib/glb";
import { EXTRA_MODELS, type ExtraModel } from "@/lib/extra";

type Props = { model: ExtraModel };

export default function ExtraModelView({ model }: Props) {
  const clips = model.clips ?? [];
  const [clip, setClip] = useState<string | null>(clips[0]?.name ?? null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [status, setStatus] = useState<"idle" | "working" | "done" | "error">("idle");
  const [progress, setProgress] = useState(0);

  const related = useMemo(
    () => EXTRA_MODELS.filter((item) => item.id !== model.id && item.categoryKey === model.categoryKey).slice(0, 6),
    [model]
  );

  const download = async () => {
    setStatus("working");
    setProgress(0);
    try {
      const response = await fetch(model.glb);
      if (!response.ok) throw new Error("HTTP " + response.status);
      const total = Number(response.headers.get("content-length") ?? 0);
      const reader = response.body?.getReader();
      const chunks: Uint8Array[] = [];
      let received = 0;
      if (reader) {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.byteLength;
            if (total) setProgress(Math.min(0.99, received / total));
          }
        }
      }
      const blob = new Blob(chunks as BlobPart[], { type: "model/gltf-binary" });
      saveBlob(blob, `${model.id}.glb`);
      setProgress(1);
      setStatus("done");
    } catch {
      setStatus("error");
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6">
      <nav className="flex items-center gap-2 text-xs text-muted">
        <Link href="/" className="hover:text-sand">
          المكتبة
        </Link>
        <span>/</span>
        <Link href="/animated" className="hover:text-sand">
          {model.category}
        </Link>
      </nav>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1.55fr_1fr]">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
          <div className="overflow-hidden rounded-3xl border border-line bg-surface">
            <div className="relative aspect-[4/3] w-full sm:aspect-[16/11] mj-studio">
              <Viewer3D url={model.glb} clip={clip} autoRotate={autoRotate} onInteract={() => setAutoRotate(false)} />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 bg-gradient-to-t from-ink/80 to-transparent px-3 py-2.5 text-[11px] text-muted">
                <span>اسحب للدوران · عجلة الماوس للتقريب</span>
                <span className="hidden sm:inline">الدوران التلقائي بيقف لما تلمس</span>
              </div>
            </div>

            {clips.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 border-t border-line/70 px-4 py-3">
                <span className="text-[11px] text-muted">الحركة:</span>
                {clips.map((item) => (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => setClip(item.name)}
                    className={`mj-focus rounded-lg border px-3 py-1.5 text-xs transition-colors ${
                      clip === item.name
                        ? "border-olive/60 bg-olive/15 text-sand"
                        : "border-line bg-surface2 text-muted hover:border-olive/40 hover:text-sand"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setAutoRotate((value) => !value)}
                  className="mj-focus ms-auto rounded-lg border border-line bg-surface2 px-3 py-1.5 text-xs text-muted hover:border-olive/40 hover:text-sand"
                >
                  {autoRotate ? "أوقف الدوران" : "دوّر تاني"}
                </button>
              </div>
            )}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.08 }}
          className="space-y-4"
        >
          <div>
            <h1 className="text-2xl font-semibold leading-snug text-sand sm:text-3xl">{model.arName}</h1>
            <p className="mt-1 text-sm text-muted" dir="ltr">
              {model.name}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="rounded-full border border-line bg-surface px-2.5 py-1 text-sand/80">{model.category}</span>
              <a
                href={model.license === "CC0" ? "https://creativecommons.org/publicdomain/zero/1.0/" : "https://creativecommons.org/licenses/by/4.0/"}
                target="_blank"
                rel="noreferrer noopener"
                className="rounded-full border border-olive/40 bg-olive/10 px-2.5 py-1 text-oliveSoft hover:bg-olive/20"
              >
                {model.license}
              </a>
              <span className="text-muted">بواسطة {model.author}</span>
            </div>
            <p className="mt-4 text-[13px] leading-6 text-muted">{model.description}</p>
            {model.license === "CC-BY 4.0" && (
              <p className="mt-2 text-[11px] leading-5 text-muted/80">
                مجاني للاستخدام التجاري بشرط ذكر المصدر: {model.author} — {model.source}.
              </p>
            )}
          </div>

          <div className="rounded-3xl border border-line bg-surface p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium text-sand">نزّل GLB</h2>
              <span className="rounded-md border border-olive/30 bg-olive/10 px-2 py-0.5 text-[10px] text-oliveSoft">
                {model.license}
              </span>
            </div>
            <p className="mt-2 text-xs leading-6 text-muted">
              ملف GLB جاهز، وفيه الحركات مدمجة جواه لو المجسم متحرك.
            </p>
            <button
              type="button"
              onClick={download}
              disabled={status === "working"}
              className="mj-focus mt-4 w-full rounded-xl bg-olive px-4 py-3 text-sm font-semibold text-ink transition-colors hover:bg-oliveSoft disabled:opacity-60"
            >
              {status === "working"
                ? `بننزّل… ${Math.round(progress * 100)}%`
                : status === "done"
                ? "نزّله تاني"
                : `نزّل GLB · ${model.sizeMB.toFixed(1)} MB`}
            </button>
            {(status === "working" || status === "done") && (
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface2">
                <div className="h-full rounded-full bg-olive transition-[width] duration-300" style={{ width: `${Math.round(progress * 100)}%` }} />
              </div>
            )}
            {status === "error" && (
              <p className="mt-3 text-[11px] text-amber-300/90">التنزيل فشل. جرّب تاني أو افتح صفحة المصدر.</p>
            )}
            <div className="mt-4 flex items-center justify-between border-t border-line/70 pt-3 text-[11px] text-muted">
              <span>المصدر: {model.source}</span>
              <a
                href={model.sourceUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="underline decoration-line underline-offset-4 hover:text-sand"
              >
                صفحة المجسم
              </a>
            </div>
          </div>
        </motion.div>
      </div>

      {related.length > 0 && (
        <section className="mt-12">
          <h2 className="text-lg font-medium text-sand">مشابه</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
            {related.map((item, index) => (
              <ExtraCard key={item.id} model={item} index={index} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
