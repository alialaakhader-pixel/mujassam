"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import ModelViewer from "./ModelViewer";
import DownloadPanel from "./DownloadPanel";
import CodeSnippet from "./CodeSnippet";
import ModelCard from "./ModelCard";
import { arabicCategory, displayName } from "@/lib/arabic";
import { includeFromBundle } from "@/lib/loadGltf";
import {
  gltfBundle,
  gltfUrl,
  loadAssets,
  loadFiles,
  resolutions,
  textures,
  thumbUrl,
  type AssetMap,
} from "@/lib/polyhaven";

type Props = { id: string };

export default function ModelView({ id }: Props) {
  const [assets, setAssets] = useState<AssetMap | null>(null);
  const [files, setFiles] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(() => {
    setError(null);
    loadAssets()
      .then((data) => {
        setAssets(data);
        if (!data[id]) setError("not-found");
      })
      .catch((err) => setError(String(err?.message ?? err)));
    loadFiles(id)
      .then(setFiles)
      .catch((err) => setError(String(err?.message ?? err)));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const asset = assets?.[id];
  const arName = asset ? displayName(id, asset) : "";
  const arCategory = asset ? arabicCategory(asset) : "";

  const previewRes = useMemo(() => {
    const list = resolutions(files);
    if (!list.length) return null;
    return list.includes("1k") ? "1k" : list[0];
  }, [files]);

  const previewUrl = previewRes ? gltfUrl(files, previewRes) : null;
  const include = useMemo(() => (previewRes ? includeFromBundle(gltfBundle(files, previewRes)) : {}), [files, previewRes]);
  const swatches = useMemo(() => (previewRes ? textures(files, previewRes) : []), [files, previewRes]);

  const related = useMemo(() => {
    if (!assets || !asset) return [];
    const tags = new Set(asset.tags ?? []);
    const cats = new Set(asset.categories ?? []);
    return Object.entries(assets)
      .filter(([otherId]) => otherId !== id)
      .map(([otherId, other]) => {
        let score = 0;
        for (const tag of other.tags ?? []) if (tags.has(tag)) score += 2;
        for (const cat of other.categories ?? []) if (cats.has(cat)) score += 3;
        return { id: otherId, asset: other, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score || (b.asset.download_count ?? 0) - (a.asset.download_count ?? 0))
      .slice(0, 6);
  }, [assets, asset, id]);

  const share = async () => {
    const text = `«${arName}» — مجسم واقعي مجاني بترخيص CC0، جاهز للتحميل بصيغة GLB من مجسم.`;
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  if (error === "not-found") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <p className="text-lg text-sand">المجسم ده مش موجود.</p>
        <Link href="/" className="mt-4 inline-block rounded-xl border border-olive/50 bg-olive/15 px-4 py-2 text-sm text-sand">
          ارجع للمكتبة
        </Link>
      </div>
    );
  }

  if (error && !asset) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <p className="text-lg text-sand">تعذّر تحميل المجسم.</p>
        <button
          type="button"
          onClick={load}
          className="mt-4 rounded-xl border border-olive/50 bg-olive/15 px-4 py-2 text-sm text-sand"
        >
          حاول تاني
        </button>
      </div>
    );
  }

  const dimensions = asset?.dimensions;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6">
      <nav className="flex items-center gap-2 text-xs text-muted">
        <Link href="/" className="hover:text-sand">
          المكتبة
        </Link>
        <span>/</span>
        <span className="text-sand/80">{arCategory || "مجسم"}</span>
      </nav>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1.55fr_1fr]">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
          <ModelViewer id={id} name={arName || id} url={previewUrl} include={include} />

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Fact label="عدد المثلثات" value={asset?.polycount ? asset.polycount.toLocaleString("en-US") : "—"} />
            <Fact
              label="الأبعاد"
              value={
                dimensions
                  ? `${(dimensions[0] / 1000).toFixed(2)} × ${(dimensions[1] / 1000).toFixed(2)} × ${(dimensions[2] / 1000).toFixed(2)} م`
                  : "—"
              }
            />
            <Fact
              label="أعلى دقة"
              value={asset?.max_resolution?.[0] ? `${asset.max_resolution[0]} px` : "—"}
            />
            <Fact label="مرات التحميل" value={asset?.download_count ? asset.download_count.toLocaleString("en-US") : "—"} />
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.08 }}
          className="space-y-4"
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="text-2xl font-semibold leading-snug text-sand sm:text-3xl">{arName || id}</h1>
                <p className="mt-1 text-sm text-muted" dir="ltr">
                  {asset?.name ?? id}
                </p>
              </div>
              <button
                type="button"
                onClick={share}
                className="mj-focus shrink-0 rounded-xl border border-line bg-surface px-3 py-2 text-xs text-sand/90 transition-colors hover:border-olive/50"
              >
                {copied ? "اتنسخ ✓" : "شارك"}
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="rounded-full border border-line bg-surface px-2.5 py-1 text-sand/80">{arCategory}</span>
              <a
                href="https://polyhaven.com/license"
                target="_blank"
                rel="noreferrer noopener"
                className="rounded-full border border-olive/40 bg-olive/10 px-2.5 py-1 text-oliveSoft hover:bg-olive/20"
              >
                مجاني
              </a>
              {asset?.authors && (
                <span className="text-muted">
                  بواسطة {Object.keys(asset.authors).join(" · ")}
                </span>
              )}
            </div>

            {asset?.polycount && asset.polycount <= 20000 && (
              <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-olive/40 bg-olive/10 px-2.5 py-1 text-[11px] text-oliveSoft">
                <span className="h-1.5 w-1.5 rounded-full bg-oliveSoft" />
                جاهز للعبة · تحت ٢٠ ألف مثلث
              </span>
            )}

            {asset?.description && (
              <p className="mt-4 text-[13px] leading-6 text-muted" dir="ltr" style={{ textAlign: "left" }}>{asset.description}</p>
            )}
          </div>

          {files ? (
            <DownloadPanel id={id} files={files} />
          ) : (
            <div className="rounded-3xl border border-line bg-surface p-5">
              <div className="mj-shimmer h-4 w-24 rounded" />
              <div className="mj-shimmer mt-4 h-10 w-full rounded-xl" />
              <div className="mj-shimmer mt-3 h-12 w-full rounded-xl" />
            </div>
          )}

          <CodeSnippet filename={`${id}_${previewRes ?? "1k"}.glb`} />

          {swatches.length > 0 && (
            <div className="rounded-3xl border border-line bg-surface p-5">
              <h2 className="text-sm font-medium text-sand">خرائط المادة</h2>
              <p className="mt-1 text-[11px] text-muted">PBR — دقة {previewRes}</p>
              <div className="mt-3 grid grid-cols-4 gap-2">
                {swatches.map((texture) => (
                  <div key={texture.url} className="overflow-hidden rounded-xl border border-line bg-surface2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={texture.url}
                      alt={texture.label}
                      loading="lazy"
                      className="aspect-square w-full object-cover"
                    />
                    <div className="px-1.5 py-1 text-center text-[10px] text-muted">{texture.label}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      </div>

      {related.length > 0 && (
        <section className="mt-12">
          <div className="flex items-end justify-between">
            <h2 className="text-lg font-medium text-sand">مشابه</h2>
            <Link href="/" className="text-xs text-muted hover:text-sand">
              كل المكتبة
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
            {related.map((item, index) => (
              <ModelCard key={item.id} id={item.id} asset={item.asset} index={index} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface px-3 py-2.5">
      <div className="text-[10px] text-muted">{label}</div>
      <div className="mt-1 truncate text-[13px] text-sand/90 tabular-nums" dir="ltr">
        {value}
      </div>
    </div>
  );
}
