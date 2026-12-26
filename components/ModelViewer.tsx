"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { thumbUrl } from "@/lib/polyhaven";

const Viewer3D = dynamic(() => import("./Viewer3D"), { ssr: false });

type Props = { id: string; name: string; url: string | null; include?: Record<string, string> };

export default function ModelViewer({ id, name, url, include = {} }: Props) {
  const [open, setOpen] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
      if (event.code === "Space" && open) {
        event.preventDefault();
        setAutoRotate((value) => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="overflow-hidden rounded-3xl border border-line bg-surface">
      <div className="relative aspect-[4/3] w-full sm:aspect-[16/11]">
        <AnimatePresence mode="wait">
          {!open && (
            <motion.div
              key="poster"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
              className="absolute inset-0"
            >
              <Image
                src={thumbUrl(id, 1024)}
                alt={name}
                fill
                sizes="(max-width: 1024px) 100vw, 720px"
                className="object-cover"
                unoptimized
                priority
              />
              <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/25 to-transparent" />
              <div className="absolute inset-0 grid place-items-center">
                <button
                  type="button"
                  onClick={() => url && setOpen(true)}
                  disabled={!url}
                  className="mj-focus group flex items-center gap-2.5 rounded-2xl border border-olive/50 bg-ink/70 px-5 py-3 text-sm font-medium text-sand backdrop-blur transition-all hover:bg-olive/20 disabled:opacity-50"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9BAE78" strokeWidth="1.6">
                    <path d="M12 2.6 21 7.5v9L12 21.4 3 16.5v-9L12 2.6Z" />
                    <path d="M3 7.5 12 12.4l9-4.9M12 12.4v9" />
                  </svg>
                  شوف 3D
                </button>
              </div>
              <span className="absolute bottom-3 start-3 rounded-lg bg-ink/70 px-2 py-1 text-[11px] text-muted backdrop-blur">
                اضغط للدوران حول المجسم
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {open && url && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.45 }}
            className="absolute inset-0 mj-studio"
          >
            <Viewer3D url={url} include={include} autoRotate={autoRotate} onInteract={() => setAutoRotate(false)} />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 bg-gradient-to-t from-ink/80 to-transparent px-3 py-2.5 text-[11px] text-muted">
              <span>اسحب للدوران · عجلة الماوس للتقريب</span>
              <span className="hidden sm:inline">مسافة = إيقاف الدوران · Esc = إغلاق</span>
            </div>
            <div className="absolute end-3 top-3 flex gap-2">
              <button
                type="button"
                onClick={() => setAutoRotate((value) => !value)}
                className="mj-focus rounded-lg border border-line bg-ink/70 px-2.5 py-1.5 text-[11px] text-sand backdrop-blur hover:border-olive/50"
              >
                {autoRotate ? "أوقف الدوران" : "دوّر تاني"}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="mj-focus rounded-lg border border-line bg-ink/70 px-2.5 py-1.5 text-[11px] text-sand backdrop-blur hover:border-olive/50"
              >
                إغلاق
              </button>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
