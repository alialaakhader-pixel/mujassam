"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { arabicCategory, displayName } from "@/lib/arabic";
import { mb, thumbUrl, type Asset } from "@/lib/polyhaven";

type Props = {
  id: string;
  asset: Asset;
  index?: number;
  sizeBytes?: number;
};

export default function ModelCard({ id, asset, index = 0, sizeBytes }: Props) {
  const arName = displayName(id, asset);
  const arCategory = arabicCategory(asset);

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: Math.min(index, 11) * 0.03, ease: [0.22, 0.61, 0.36, 1] }}
    >
      <Link
        href={`/m/?id=${id}`}
        className="group mj-focus block overflow-hidden rounded-2xl border border-line/80 bg-surface transition-all duration-300 hover:-translate-y-1 hover:border-olive/40 hover:shadow-lift"
      >
        <div className="relative aspect-square overflow-hidden bg-surface2">
          <Image
            src={thumbUrl(id, 512)}
            alt={arName}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
            loading={index < 8 ? "eager" : "lazy"}
            unoptimized
          />
          <span className="absolute end-2 top-2 rounded-md border border-olive/30 bg-ink/70 px-1.5 py-0.5 text-[10px] font-medium text-oliveSoft backdrop-blur">
            مجاني
          </span>
        </div>

        <div className="space-y-1.5 p-3">
          <h3 className="truncate text-sm font-medium text-sand">{arName}</h3>
          <p className="truncate text-[11px] text-muted/80" dir="ltr" style={{ textAlign: "right" }}>
            {asset.name.replace(/[_-]+/g, " ")}
          </p>
          <div className="flex items-center justify-between text-[11px] text-muted">
            <span className="rounded-md bg-surface2 px-1.5 py-0.5 text-sand/70">{arCategory}</span>
            <span className="tabular-nums" dir="ltr" style={{ unicodeBidi: "isolate" }}>{sizeBytes ? mb(sizeBytes) : "…"}</span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
