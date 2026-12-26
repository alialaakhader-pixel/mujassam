"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import Viewer3D from "./Viewer3D";
import type { ExtraModel } from "@/lib/extra";

type Props = { model: ExtraModel; index?: number };

export default function ExtraCard({ model, index = 0 }: Props) {
  const animated = Boolean(model.clips?.length);
  const firstClip = model.clips?.[0]?.name ?? null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: Math.min(index, 8) * 0.04 }}
    >
      <Link
        href={`/m/?id=${model.id}`}
        className="group mj-focus block overflow-hidden rounded-2xl border border-line/80 bg-surface transition-all duration-300 hover:-translate-y-1 hover:border-olive/40 hover:shadow-lift"
      >
        <div className="relative aspect-square overflow-hidden bg-surface2">
          {animated ? (
            <Viewer3D url={model.glb} clip={firstClip} autoRotate mini />
          ) : model.thumb ? (
            <Image
              src={model.thumb}
              alt={model.arName}
              fill
              sizes="(max-width: 640px) 50vw, 25vw"
              className="object-cover"
              unoptimized
            />
          ) : (
            <div className="grid h-full place-items-center text-xs text-muted">بدون صورة</div>
          )}
          <span className="absolute end-2 top-2 rounded-md border border-olive/30 bg-ink/70 px-1.5 py-0.5 text-[10px] font-medium text-oliveSoft backdrop-blur">
            {model.license}
          </span>
          {animated && (
            <span className="absolute start-2 top-2 rounded-md border border-sand/30 bg-ink/70 px-1.5 py-0.5 text-[10px] text-sand backdrop-blur">
              متحرك
            </span>
          )}
        </div>
        <div className="space-y-1.5 p-3">
          <h3 className="truncate text-sm font-medium text-sand">{model.arName}</h3>
          <p className="truncate text-[11px] text-muted/80" dir="ltr" style={{ textAlign: "right" }}>
            {model.name}
          </p>
          <div className="flex items-center justify-between text-[11px] text-muted">
            <span className="rounded-md bg-surface2 px-1.5 py-0.5 text-sand/70">{model.category}</span>
            <span className="tabular-nums">{model.sizeMB.toFixed(1)} MB</span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
