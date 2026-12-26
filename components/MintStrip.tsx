"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import MintCard from "./MintCard";
import { loadMint, type MintModel } from "@/lib/mint";

// A small cross-section of the open library: one model from eight different
// categories, so the band never looks like eight variations of the same prop.
export default function MintStrip() {
  const [items, setItems] = useState<MintModel[]>([]);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    let alive = true;
    loadMint()
      .then((rows) => {
        if (!alive) return;
        const byCategory = new Map<string, MintModel>();
        for (const model of rows) {
          const current = byCategory.get(model.c);
          if (!current || (model.t && model.t < current.t)) byCategory.set(model.c, model);
        }
        const pick = [...byCategory.values()].filter((model) => model.t > 0).slice(0, 8);
        setItems(pick);
        setTotal(rows.length);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  if (!items.length) return null;

  return (
    <div className="mt-10 border-t border-line/60 pt-8">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-medium text-sand">
            المكتبة المفتوحة — <span className="tabular-nums">{total.toLocaleString("en-US")}</span> مجسم
          </h2>
          <p className="mt-1 text-xs text-muted">
            فهرس مجاني مجتمعي بمعاينة 3D ونزّل GLB مباشر — كل التصنيفات، من الأثاث للفضاء.
          </p>
        </div>
        <Link href="/mint" className="text-xs text-muted hover:text-sand">
          افتح المكتبة
        </Link>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
        {items.map((model, index) => (
          <MintCard key={model.s} model={model} index={index} />
        ))}
      </div>
    </div>
  );
}
