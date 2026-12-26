"use client";

import { MINT_TOTAL } from "@/lib/mint";
import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import SearchBar from "./SearchBar";
import ModelGrid from "./ModelGrid";
import ExtraCard from "./ExtraCard";
import CategoryZipButton from "./CategoryZipButton";
import { ANIMATED, EXTRA_MODELS } from "@/lib/extra";
import { SECTIONS } from "./Sections";
import MintStrip from "./MintStrip";
import Link from "next/link";
import { CATEGORY_AR, matchesQuery, translateQuery } from "@/lib/arabic";
import { loadAssets, type AssetMap } from "@/lib/polyhaven";

const FEATURED_CATEGORIES = [
  "furniture",
  "props",
  "plants",
  "rocks",
  "industrial",
  "containers",
  "tools",
  "decorative",
  "lighting",
  "nature",
  "buildings",
  "food",
];

export default function HomeView() {
  const [assets, setAssets] = useState<AssetMap | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [showTop, setShowTop] = useState(false);

  const fetchAssets = useCallback(() => {
    setError(null);
    setAssets(null);
    loadAssets()
      .then((data) => setAssets(data))
      .catch((err) => setError(String(err?.message ?? err)));
  }, []);

  useEffect(() => {
    fetchAssets();
  }, [fetchAssets]);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 900);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const all = useMemo(() => {
    if (!assets) return [];
    return Object.entries(assets)
      .map(([id, asset]) => ({ id, asset }))
      .sort((a, b) => (b.asset.download_count ?? 0) - (a.asset.download_count ?? 0));
  }, [assets]);

  const categories = useMemo(() => {
    if (!assets) return [];
    const counts: Record<string, number> = {};
    for (const asset of Object.values(assets)) {
      for (const category of asset.categories ?? []) {
        if (category.startsWith("collection:")) continue;
        if (!CATEGORY_AR[category]) continue;
        counts[category] = (counts[category] ?? 0) + 1;
      }
    }
    const featured = FEATURED_CATEGORIES.filter((key) => counts[key]);
    const rest = Object.keys(counts)
      .filter((key) => !featured.includes(key))
      .sort((a, b) => counts[b] - counts[a]);
    return [...featured, ...rest].slice(0, 14).map((key) => ({ key, count: counts[key] }));
  }, [assets]);

  const filtered = useMemo(() => {
    const { english } = translateQuery(query);
    const section = SECTIONS.find((item) => item.key === activeSection);
    return all.filter(({ id, asset }) => {
      if (activeCategory && !(asset.categories ?? []).includes(activeCategory)) return false;
      if (section && !(asset.categories ?? []).some((category) => section.categories.includes(category))) {
        return false;
      }
      if (query.trim().length >= 2) return matchesQuery(id, asset, english);
      return true;
    });
  }, [all, activeCategory, activeSection, query]);

  return (
    <div>
      <section className="relative overflow-hidden border-b border-line/60">
        <div className="pointer-events-none absolute inset-0 mj-dots" />
        <div className="relative mx-auto w-full max-w-6xl px-4 pb-10 pt-14 sm:px-6 sm:pt-20">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 0.61, 0.36, 1] }}
            className="flex flex-col items-center text-center"
          >
            <span className="rounded-full border border-olive/30 bg-olive/10 px-3 py-1 text-[11px] text-oliveSoft">
              كل مجسم هنا مجاني
            </span>

            <h1 className="mt-5 text-4xl font-semibold leading-[1.25] tracking-tight text-sand sm:text-5xl">
              مجسمات واقعية، <span className="text-oliveSoft">مجانًا</span>، بضغطة
            </h1>

            <p className="mt-4 max-w-xl text-[15px] leading-7 text-muted">
              مكتبة عربية لمجسمات ثلاثية الأبعاد واقعية، تعاينها بالدوران وتحمّلها بصيغة GLB جاهزة
              على طول للعبة أو لمشروع Three.js أو Unity. بلا حساب وبلا دفع.
            </p>

            <div className="mt-8 w-full max-w-2xl">
              <SearchBar assets={assets} onQueryChange={setQuery} />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[11px] text-muted">
              <span className="tabular-nums">{all.length ? `${(all.length + MINT_TOTAL).toLocaleString("en-US")} مجسم` : "…"}</span>
              <span className="h-1 w-1 rounded-full bg-muted/50" />
              <span>بلا حدود تحميل</span>
              <span className="h-1 w-1 rounded-full bg-muted/50" />
              <span>جاهزة لـGLB</span>
            </div>
          </motion.div>

          <div className="pointer-events-none absolute end-8 top-10 hidden lg:block">
            <svg width="118" height="118" viewBox="0 0 120 120" className="mj-float opacity-40">
              <g fill="none" stroke="#7C8F5A" strokeWidth="1">
                <path d="M60 12 104 36v48L60 108 16 84V36L60 12Z" />
                <path d="M16 36 60 60l44-24M60 60v48" />
                <path d="M60 12v48M16 84l44-24 44 24" strokeOpacity="0.35" />
              </g>
            </svg>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveCategory(null)}
            className={`mj-focus rounded-full border px-3.5 py-1.5 text-[13px] transition-colors ${
              activeCategory === null
                ? "border-olive/60 bg-olive/15 text-sand"
                : "border-line bg-surface text-muted hover:border-olive/40 hover:text-sand"
            }`}
          >
            الكل
          </button>
          {SECTIONS.map((section) => (
            <button
              key={section.key}
              type="button"
              onClick={() => {
                setActiveSection(activeSection === section.key ? null : section.key);
                setActiveCategory(null);
              }}
              className={`mj-focus rounded-full border px-3.5 py-1.5 text-[13px] transition-colors ${
                activeSection === section.key
                  ? "border-olive/60 bg-olive/15 text-sand"
                  : "border-line bg-surface text-muted hover:border-olive/40 hover:text-sand"
              }`}
            >
              {section.label}
            </button>
          ))}
          {categories.map(({ key, count }) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveCategory(activeCategory === key ? null : key)}
              className={`mj-focus rounded-full border px-3.5 py-1.5 text-[13px] transition-colors ${
                activeCategory === key
                  ? "border-olive/60 bg-olive/15 text-sand"
                  : "border-line bg-surface text-muted hover:border-olive/40 hover:text-sand"
              }`}
            >
              {CATEGORY_AR[key]}
              <span className="ms-1.5 text-[10px] text-muted/70 tabular-nums">{count}</span>
            </button>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-lg font-medium text-sand">
            {activeSection
              ? SECTIONS.find((item) => item.key === activeSection)?.label
              : activeCategory
              ? CATEGORY_AR[activeCategory]
              : "الأكثر تحميلًا"}
          </h2>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted tabular-nums">{filtered.length} نتيجة</span>
            <CategoryZipButton
              ids={filtered.map((item) => item.id)}
              label={activeCategory ? CATEGORY_AR[activeCategory] : activeSection ?? "المكتبة"}
            />
          </div>
        </div>

        <div className="mt-4 pb-4">
          <ModelGrid items={filtered} loading={!assets && !error} error={error} onRetry={fetchAssets} />
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 pb-4 sm:px-6">
        <MintStrip />

        <div className="mt-10 flex items-end justify-between gap-3 border-t border-line/60 pt-8">
          <div>
            <h2 className="text-lg font-medium text-sand">مجسمات متحركة</h2>
            <p className="mt-1 text-xs text-muted">فيها حركة مدمجة — وقوف، مشي، جري — وتتلعب في المعاينة.</p>
          </div>
          <Link href="/animated" className="text-xs text-muted hover:text-sand">
            كل المتحركة
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {ANIMATED.slice(0, 4).map((model, index) => (
            <ExtraCard key={model.id} model={model} index={index} />
          ))}
        </div>

        <div className="mt-10 flex items-end justify-between gap-3 border-t border-line/60 pt-8">
          <div>
            <h2 className="text-lg font-medium text-sand">مكتبة إضافية</h2>
            <p className="mt-1 text-xs text-muted">مجسمات مجانية من Khronos وthree.js — مسموح بيها تجاريًا.</p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 pb-8 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {EXTRA_MODELS.filter((model) => !model.clips?.length).map((model, index) => (
            <ExtraCard key={model.id} model={model} index={index} />
          ))}
        </div>
      </section>

      {showTop && (
        <motion.button
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="ارجع لفوق"
          className="mj-focus fixed bottom-6 start-6 z-40 grid h-11 w-11 place-items-center rounded-full border border-line bg-surface/90 text-sand backdrop-blur transition-colors hover:border-olive/50"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M12 19V5M6 11l6-6 6 6" />
          </svg>
        </motion.button>
      )}
    </div>
  );
}
