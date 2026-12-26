"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import SearchBar from "./SearchBar";
import ModelGrid from "./ModelGrid";
import ExtraCard from "./ExtraCard";
import MintCard from "./MintCard";
import Link from "next/link";
import { loadMint, searchMint, type MintModel } from "@/lib/mint";
import { EXTRA_MODELS, matchesExtra } from "@/lib/extra";
import { CATEGORY_AR, matchesQuery, translateQuery } from "@/lib/arabic";
import { loadAssets, type AssetMap } from "@/lib/polyhaven";

const SUGGESTIONS = ["كرسي", "طاولة", "برميل", "صخرة", "نبات", "باب", "لمبة"];

export default function SearchView() {
  const params = useSearchParams();
  const router = useRouter();
  const q = params.get("q") ?? "";
  const [assets, setAssets] = useState<AssetMap | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState(q);
  const [mintAll, setMintAll] = useState<MintModel[]>([]);

  useEffect(() => {
    let alive = true;
    loadMint()
      .then((rows) => alive && setMintAll(rows))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const fetchAssets = useCallback(() => {
    setError(null);
    setAssets(null);
    loadAssets()
      .then(setAssets)
      .catch((err) => setError(String(err?.message ?? err)));
  }, []);

  useEffect(() => {
    fetchAssets();
  }, [fetchAssets]);

  useEffect(() => {
    setLive(q);
  }, [q]);

  const { english, matched } = useMemo(() => translateQuery(live), [live]);

  const results = useMemo(() => {
    if (!assets) return [];
    const all = Object.entries(assets)
      .map(([id, asset]) => ({ id, asset }))
      .sort((a, b) => (b.asset.download_count ?? 0) - (a.asset.download_count ?? 0));
    if (!live.trim()) return all;
    return all.filter(({ id, asset }) => matchesQuery(id, asset, english));
  }, [assets, english, live]);

  const extraResults = useMemo(() => {
    if (!live.trim()) return EXTRA_MODELS;
    return EXTRA_MODELS.filter((model) => matchesExtra(model, english));
  }, [english, live]);

  const mintResults = useMemo(() => {
    if (!live.trim() || !mintAll.length) return [] as MintModel[];
    return searchMint(mintAll, live).slice(0, 8);
  }, [mintAll, live]);

  const pushQuery = (value: string) => {
    const trimmed = value.trim();
    router.replace(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search", { scroll: false });
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-10 pt-10 sm:px-6">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
        <h1 className="text-2xl font-semibold text-sand sm:text-3xl">ابحث في المكتبة</h1>
        <p className="mt-2 text-sm text-muted">
          اكتب بالعربي أو بالإنجليزي — «كرسي خشب قديم» أو «old wooden chair».
        </p>

        <div className="mt-6 max-w-2xl">
          <SearchBar
            assets={assets}
            initialQuery={q}
            onQueryChange={(value) => {
              setLive(value);
              if (value.trim().length === 0 || value.trim().length >= 2) pushQuery(value);
            }}
          />
        </div>

      </motion.div>

      <div className="mt-8 flex items-center justify-between">
        <h2 className="text-sm text-muted">
          {live.trim() ? (
            <>
              نتايج «<span className="text-sand">{live}</span>» —{" "}
              <span className="tabular-nums text-sand">{results.length}</span>
            </>
          ) : (
            <>
              كل المجسمات — <span className="tabular-nums text-sand">{results.length}</span>
            </>
          )}
        </h2>
      </div>

      <div className="mt-4">
        {!assets && !error ? (
          <ModelGrid items={[]} loading />
        ) : results.length === 0 && assets ? (
          <div className="rounded-2xl border border-line bg-surface px-6 py-14 text-center">
            <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-line bg-surface2">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#7C8F5A" strokeWidth="1.4">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.6-3.6" />
              </svg>
            </div>
            <p className="text-sand">مفيش نتايج لـ«{live}».</p>
            <p className="mt-1 text-sm text-muted">جرّب كلمة أقصر، أو واحدة من دول:</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((word) => (
                <button
                  key={word}
                  type="button"
                  onClick={() => {
                    setLive(word);
                    pushQuery(word);
                  }}
                  className="mj-focus rounded-full border border-line bg-surface2 px-3 py-1 text-xs text-sand/90 hover:border-olive/50"
                >
                  {word}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            <ModelGrid items={results} loading={false} error={error} onRetry={fetchAssets} />
            {mintResults.length > 0 && (
              <div className="mt-10">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm text-muted">من المكتبة المفتوحة (CC0)</h3>
                  <Link href="/mint" className="text-xs text-muted hover:text-sand">
                    افتح المكتبة كاملة
                  </Link>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                  {mintResults.map((model, index) => (
                    <MintCard key={model.s} model={model} index={index} />
                  ))}
                </div>
              </div>
            )}
            {extraResults.length > 0 && (
              <div className="mt-10">
                <h3 className="text-sm text-muted">من مصادر تانية (Khronos · three.js)</h3>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                  {extraResults.map((model, index) => (
                    <ExtraCard key={model.id} model={model} index={index} />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {!live.trim() && assets && (
        <div className="mt-10">
          <h3 className="text-sm text-muted">تصنيفات مقترحة</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {Object.entries(CATEGORY_AR)
              .slice(0, 12)
              .map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setLive(label);
                    pushQuery(label);
                  }}
                  className="mj-focus rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-sand/85 hover:border-olive/50"
                >
                  {label}
                </button>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
