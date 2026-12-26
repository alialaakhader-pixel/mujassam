"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import MintCard from "./MintCard";
import { loadMint, mintCategoryName, searchMint, type MintModel } from "@/lib/mint";

const PAGE = 48;

export default function MintView() {
  const [all, setAll] = useState<MintModel[] | null>(null);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [visible, setVisible] = useState(PAGE);
  const [budget, setBudget] = useState<"any" | "game" | "light">("any");

  useEffect(() => {
    let alive = true;
    loadMint()
      .then((rows) => alive && setAll(rows))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, []);

  const categories = useMemo(() => {
    if (!all) return [] as { key: string; count: number }[];
    const counts = new Map<string, number>();
    for (const model of all) counts.set(model.c, (counts.get(model.c) ?? 0) + 1);
    return [...counts.entries()]
      .map(([key, count]) => ({ key, count }))
      .sort((a, b) => b.count - a.count);
  }, [all]);

  const results = useMemo(() => {
    if (!all) return [] as MintModel[];
    const scoped = category ? all.filter((model) => model.c === category) : all;
    const byBudget =
      budget === "game"
        ? scoped.filter((model) => model.t > 0 && model.t <= 20000)
        : budget === "light"
        ? scoped.filter((model) => model.b > 0 && model.b <= 1024 * 1024)
        : scoped;
    return searchMint(byBudget, query);
  }, [all, category, query]);

  useEffect(() => {
    setVisible(PAGE);
  }, [query, category, budget]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-sand sm:text-3xl">المكتبة المفتوحة</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            {all ? `${all.length.toLocaleString("en-US")} مجسم` : "…"} بترخيص CC0، بمعاينة 3D ونزّل GLB مباشر. مصادر
            مجتمعية مفتوحة زيها زي Poly Haven.
          </p>
        </div>
        <Link
          href="/"
          className="mj-focus rounded-xl border border-line px-3 py-2 text-xs text-muted transition-colors hover:border-olive/50 hover:text-sand"
        >
          ارجع لمكتبة Poly Haven
        </Link>
      </div>

      <div className="mt-6 flex flex-col gap-3">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="ابحث بالاسم أو التصنيف… مثال: كرسي، سيارة، dinosaur"
          className="mj-focus w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm text-sand placeholder:text-muted/70"
        />
        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: "any" as const, label: "أي حجم" },
            { key: "game" as const, label: "جاهز للعبة · أقل من ٢٠ ألف مثلث" },
            { key: "light" as const, label: "خفيف · أقل من ١ م.ب" },
          ].map((item) => (
            <button
              key={item.key}
              onClick={() => setBudget(item.key)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] transition-colors ${
                budget === item.key ? "border-olive/60 bg-olive/15 text-sand" : "border-line text-muted hover:text-sand"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setCategory(null)}
            className={`rounded-lg border px-2.5 py-1 text-[11px] transition-colors ${
              category === null ? "border-olive/60 bg-olive/15 text-sand" : "border-line text-muted hover:text-sand"
            }`}
          >
            الكل
          </button>
          {categories.map((item) => (
            <button
              key={item.key}
              onClick={() => setCategory(item.key)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] transition-colors ${
                category === item.key
                  ? "border-olive/60 bg-olive/15 text-sand"
                  : "border-line text-muted hover:text-sand"
              }`}
            >
              {mintCategoryName(item.key)}
              <span className="ms-1.5 tabular-nums text-muted/60">{item.count}</span>
            </button>
          ))}
        </div>
      </div>

      {error && <p className="mt-10 text-sm text-muted">مش قادر أحمّل الفهرس. جرّب تحديث الصفحة.</p>}

      {!all && !error && (
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={index} className="h-56 animate-pulse rounded-2xl border border-line/60 bg-surface" />
          ))}
        </div>
      )}

      {all && (
        <>
          <p className="mt-6 text-xs text-muted tabular-nums">
            {results.length.toLocaleString("en-US")} نتيجة
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {results.slice(0, visible).map((model, index) => (
              <MintCard key={model.s} model={model} index={index % PAGE} />
            ))}
          </div>
          {visible < results.length && (
            <div className="mt-8 flex justify-center">
              <button
                onClick={() => setVisible((value) => value + PAGE * 2)}
                className="mj-focus rounded-xl border border-line px-5 py-2.5 text-sm text-sand transition-colors hover:border-olive/50"
              >
                حمّل المزيد
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
