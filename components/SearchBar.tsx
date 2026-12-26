"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { arabicName, matchesQuery, translateQuery } from "@/lib/arabic";
import type { AssetMap } from "@/lib/polyhaven";

type Props = {
  assets: AssetMap | null;
  initialQuery?: string;
  autoFocus?: boolean;
  onQueryChange?: (value: string) => void;
};

export default function SearchBar({ assets, initialQuery = "", autoFocus, onQueryChange }: Props) {
  const [value, setValue] = useState(initialQuery);
  const [debounced, setDebounced] = useState(initialQuery);
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const boxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), 250);
    return () => window.clearTimeout(timer);
  }, [value]);

  useEffect(() => {
    onQueryChange?.(debounced);
  }, [debounced, onQueryChange]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const { english, matched } = useMemo(() => translateQuery(debounced), [debounced]);

  const suggestions = useMemo(() => {
    if (!assets || debounced.trim().length < 2) return [];
    return Object.entries(assets)
      .filter(([id, asset]) => matchesQuery(id, asset, english))
      .sort((a, b) => (b[1].download_count ?? 0) - (a[1].download_count ?? 0))
      .slice(0, 6);
  }, [assets, debounced, english]);

  const submit = (event?: React.FormEvent) => {
    event?.preventDefault();
    const q = value.trim();
    setOpen(false);
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
  };

  return (
    <div ref={boxRef} className="relative w-full">
      <form onSubmit={submit} className="relative">
        <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-muted">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.6-3.6" />
          </svg>
        </span>
        <input
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          autoFocus={autoFocus}
          dir="auto"
          placeholder="دوّر على كرسي، طاولة، برميل، صخرة…"
          className="mj-focus h-14 w-full rounded-2xl border border-line bg-surface pl-24 pr-11 text-[15px] text-sand placeholder:text-muted/70 focus:border-olive/60"
        />
        <button
          type="submit"
          className="mj-focus absolute inset-y-2 left-2 rounded-xl bg-olive px-4 text-sm font-medium text-ink transition-colors hover:bg-oliveSoft"
        >
          دوّر
        </button>
      </form>

      {matched.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
          <span>بحث بالإنجليزي عن:</span>
          {matched.map((item) => (
            <span
              key={item.ar}
              className="rounded-md border border-olive/30 bg-olive/10 px-1.5 py-0.5 text-oliveSoft"
              dir="ltr"
            >
              {item.en}
            </span>
          ))}
        </div>
      )}

      {open && suggestions.length > 0 && (
        <div className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-2xl border border-line bg-surface shadow-lift">
          {suggestions.map(([id, asset]) => (
            <Link
              key={id}
              href={`/m/?id=${id}`}
              onClick={() => setOpen(false)}
              className="flex items-center justify-between gap-3 border-b border-line/60 px-4 py-2.5 text-sm text-sand/90 last:border-0 hover:bg-surface2"
            >
              <span className="truncate">{arabicName(id, asset.name)}</span>
              <span className="shrink-0 text-[11px] text-muted" dir="ltr">
                {asset.name}
              </span>
            </Link>
          ))}
        </div>
      )}

      {open && debounced.trim().length >= 2 && suggestions.length === 0 && assets && (
        <div className="absolute inset-x-0 top-full z-30 mt-2 rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-muted shadow-lift">
          مفيش نتايج لـ«{debounced}». جرّب كلمة أبسط زي «كرسي» أو «حجر».
        </div>
      )}
    </div>
  );
}
