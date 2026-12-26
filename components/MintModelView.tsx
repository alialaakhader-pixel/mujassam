"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import Viewer3D from "./Viewer3D";
import MintCard from "./MintCard";
import { saveBlob } from "@/lib/glb";
import { loadMint, mintCategoryName, mintMb, type MintModel } from "@/lib/mint";

type Props = { slug: string };

export default function MintModelView({ slug }: Props) {
  const [all, setAll] = useState<MintModel[] | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [status, setStatus] = useState<"idle" | "working" | "done" | "error">("idle");
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let alive = true;
    loadMint()
      .then((rows) => alive && setAll(rows))
      .catch(() => alive && setAll([]));
    return () => {
      alive = false;
    };
  }, []);

  const model = useMemo(() => all?.find((item) => item.s === slug) ?? null, [all, slug]);
  const related = useMemo(() => {
    if (!all || !model) return [] as MintModel[];
    return all.filter((item) => item.c === model.c && item.s !== model.s).slice(0, 8);
  }, [all, model]);

  const download = async () => {
    if (!model) return;
    setStatus("working");
    setProgress(0);
    try {
      const response = await fetch(model.u);
      if (!response.ok) throw new Error("HTTP " + response.status);
      const total = Number(response.headers.get("content-length") ?? 0) || model.b;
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
      saveBlob(new Blob(chunks as BlobPart[], { type: "model/gltf-binary" }), `${model.s}.glb`);
      setProgress(1);
      setStatus("done");
    } catch {
      setStatus("error");
    }
  };

  if (all && !model) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-20 text-center">
        <p className="text-sand">المجسم ده مش موجود في الفهرس.</p>
        <Link href="/mint" className="mt-4 inline-block text-sm text-oliveSoft hover:text-sand">
          ارجع للمكتبة المفتوحة
        </Link>
      </div>
    );
  }

  if (!model) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 py-8">
        <div className="h-[52vh] animate-pulse rounded-3xl border border-line/60 bg-surface" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6">
      <nav className="flex items-center gap-2 text-xs text-muted">
        <Link href="/" className="hover:text-sand">
          المكتبة
        </Link>
        <span>/</span>
        <Link href="/mint" className="hover:text-sand">
          المكتبة المفتوحة
        </Link>
        <span>/</span>
        <span className="text-sand/70">{mintCategoryName(model.c)}</span>
      </nav>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1.55fr_1fr]">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
          <div className="overflow-hidden rounded-3xl border border-line bg-surface">
            <div className="relative aspect-[4/3] w-full sm:aspect-[16/11] mj-studio">
              <Viewer3D url={model.u} clip={null} autoRotate={autoRotate} onInteract={() => setAutoRotate(false)} />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 bg-gradient-to-t from-ink/80 to-transparent px-3 py-2.5 text-[11px] text-muted">
                <span>اسحب للدوران · عجلة الماوس للتقريب</span>
                <span className="hidden sm:inline">الدوران التلقائي بيقف لما تلمس</span>
              </div>
            </div>
          </div>
        </motion.div>

        <div className="space-y-5">
          <div>
            <h1 className="text-xl font-semibold leading-8 text-sand" dir="ltr" style={{ textAlign: "right" }}>
              {model.n}
            </h1>
            <p className="mt-2 text-sm text-muted">
              {mintCategoryName(model.c)} · مجاني · مصدر مجتمعي مفتوح
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-line bg-surface px-2 py-3">
              <p className="text-[10px] text-muted">المثلثات</p>
              <p className="mt-1 text-sm font-medium text-sand tabular-nums">{model.t.toLocaleString("en-US")}</p>
            </div>
            <div className="rounded-xl border border-line bg-surface px-2 py-3">
              <p className="text-[10px] text-muted">الحجم</p>
              <p className="mt-1 text-sm font-medium text-sand">{mintMb(model.b)}</p>
            </div>
            <div className="rounded-xl border border-line bg-surface px-2 py-3">
              <p className="text-[10px] text-muted">الأبعاد (م)</p>
              <p className="mt-1 text-sm font-medium text-sand tabular-nums" dir="ltr">
                {model.d.map((value) => Number(value).toFixed(1)).join("×")}
              </p>
            </div>
          </div>

          <button
            onClick={download}
            disabled={status === "working"}
            className="mj-focus w-full rounded-xl bg-olive px-4 py-3 text-sm font-medium text-ink transition-colors hover:bg-oliveSoft disabled:opacity-70"
          >
            {status === "working"
              ? `جاري التجهيز ${Math.round(progress * 100)}%`
              : status === "done"
              ? "اتنزّل ✓ نزّله تاني"
              : "نزّل GLB"}
          </button>
          {status === "error" && <p className="text-xs text-red-400/80">النزيل فشل. جرّب تاني.</p>}

          <div className="rounded-2xl border border-line bg-surface p-4 text-xs leading-6 text-muted">
            <p className="text-sand">الترخيص</p>
            <p className="mt-1">
              مجاني — راجع صفحة المصدر قبل الاستخدام التجاري. المصدر:{" "}
              <a
                href={`https://mint.gg/free-3d-models/${model.s}`}
                target="_blank"
                rel="noreferrer noopener"
                className="text-oliveSoft hover:text-sand"
              >
                صفحة المجسم الأصلية
              </a>
              .
            </p>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-12">
          <h2 className="text-lg font-medium text-sand">مجسمات قريبة</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {related.map((item, index) => (
              <MintCard key={item.s} model={item} index={index} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
