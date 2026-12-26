"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { mintCategoryName, mintMb, mintThumb, type MintModel } from "@/lib/mint";

type Props = { model: MintModel; index?: number };

export default function MintCard({ model, index = 0 }: Props) {
  const triangles = model.t ? model.t.toLocaleString("en-US") : "—";

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: Math.min(index, 11) * 0.025, ease: [0.22, 0.61, 0.36, 1] }}
    >
      <Link
        href={`/m/?id=mint-${model.s}`}
        className="group mj-focus block overflow-hidden rounded-2xl border border-line/80 bg-surface transition-all duration-300 hover:-translate-y-1 hover:border-olive/40 hover:shadow-lift"
      >
        <div className="relative aspect-square overflow-hidden bg-surface2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={mintThumb(model.s)}
            alt={model.n}
            loading={index < 8 ? "eager" : "lazy"}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          />
          <span className="absolute end-2 top-2 rounded-md border border-olive/30 bg-ink/70 px-1.5 py-0.5 text-[10px] font-medium text-oliveSoft backdrop-blur">
            مجاني
          </span>
        </div>

        <div className="space-y-1.5 p-3">
          <h3 className="truncate text-sm font-medium text-sand" dir="ltr" style={{ textAlign: "right" }}>
            {model.n}
          </h3>
          <div className="flex items-center justify-between text-[11px] text-muted">
            <span className="rounded-md bg-surface2 px-1.5 py-0.5 text-sand/70">{mintCategoryName(model.c)}</span>
            <span className="tabular-nums">{mintMb(model.b)}</span>
          </div>
          <p className="text-[10px] text-muted/70 tabular-nums" dir="ltr" style={{ textAlign: "right" }}>
            {triangles} tris
          </p>
        </div>
      </Link>
    </motion.div>
  );
}
