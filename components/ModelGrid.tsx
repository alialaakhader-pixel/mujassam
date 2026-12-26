"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import ModelCard from "./ModelCard";
import SkeletonCard from "./SkeletonCard";
import { useSizes } from "./useSizes";
import type { Asset } from "@/lib/polyhaven";

type Props = {
  items: { id: string; asset: Asset }[];
  loading: boolean;
  pageSize?: number;
  error?: string | null;
  onRetry?: () => void;
};

export default function ModelGrid({ items, loading, pageSize = 24, error, onRetry }: Props) {
  const [count, setCount] = useState(pageSize);
  const sentinel = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setCount(pageSize);
  }, [items, pageSize]);

  useEffect(() => {
    const node = sentinel.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setCount((prev) => Math.min(prev + pageSize, items.length));
        }
      },
      { rootMargin: "600px 0px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [items.length, pageSize]);

  const visible = useMemo(() => items.slice(0, count), [items, count]);
  const ids = useMemo(() => visible.map((item) => item.id), [visible]);
  const sizes = useSizes(ids);

  if (error) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-8 text-center">
        <p className="text-sm text-sand/90">تعذّر تحميل المكتبة الآن.</p>
        <p className="mt-1 text-xs text-muted">تأكد من الاتصال ثم حاول مرة أخرى.</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mj-focus mt-4 rounded-xl border border-olive/50 bg-olive/15 px-4 py-2 text-sm text-sand transition-colors hover:bg-olive/25"
          >
            حاول تاني
          </button>
        )}
      </div>
    );
  }

  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 12 }).map((_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    );
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
        {visible.map((item, i) => (
          <ModelCard key={item.id} id={item.id} asset={item.asset} index={i} sizeBytes={sizes[item.id]} />
        ))}
      </div>
      {count < items.length && (
        <div ref={sentinel} className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonCard key={`more-${i}`} />
          ))}
        </div>
      )}
    </div>
  );
}
