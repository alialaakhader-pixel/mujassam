"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function SiteHeader() {
  const pathname = usePathname();
  const onSearch = pathname?.startsWith("/search");

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-ink/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="group flex items-center gap-2.5 mj-focus rounded-lg">
          <span className="relative grid h-9 w-9 place-items-center rounded-xl border border-olive/40 bg-olive/10">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9BAE78" strokeWidth="1.5">
              <path d="M12 2.6 21 7.5v9L12 21.4 3 16.5v-9L12 2.6Z" />
              <path d="M3 7.5 12 12.4l9-4.9M12 12.4v9" />
            </svg>
          </span>
          <span className="flex flex-col leading-none">
            <span className="text-lg font-semibold tracking-tight text-sand">مجسم</span>
            <span className="mt-1 text-[10px] font-medium tracking-[0.18em] text-muted">MUJASSAM</span>
          </span>
        </Link>

        <nav className="flex items-center gap-1 text-sm">
          <Link
            href="/"
            className={`mj-focus rounded-lg px-3 py-2 transition-colors ${
              pathname === "/" ? "text-sand" : "text-muted hover:text-sand"
            }`}
          >
            المكتبة
          </Link>
          <Link
            href="/mint"
            className={`mj-focus rounded-lg px-3 py-2 transition-colors ${
              pathname?.startsWith("/mint") ? "text-sand" : "text-muted hover:text-sand"
            }`}
          >
            المكتبة المفتوحة
          </Link>
          <Link
            href="/animated"
            className={`mj-focus rounded-lg px-3 py-2 transition-colors ${
              pathname?.startsWith("/animated") ? "text-sand" : "text-muted hover:text-sand"
            }`}
          >
            متحركة
          </Link>
          <Link
            href="/sculpt"
            className={`mj-focus rounded-lg px-3 py-2 transition-colors ${
              pathname?.startsWith("/sculpt") ? "text-sand" : "text-muted hover:text-sand"
            }`}
          >
            اصنع شخصية
          </Link>
          <Link
            href="/build"
            className={`mj-focus rounded-lg px-3 py-2 transition-colors ${
              pathname?.startsWith("/build") ? "text-sand" : "text-muted hover:text-sand"
            }`}
          >
            اصنع مجسمك
          </Link>
          <Link
            href="/search"
            className={`mj-focus rounded-lg px-3 py-2 transition-colors ${
              onSearch ? "text-sand" : "text-muted hover:text-sand"
            }`}
          >
            بحث
          </Link>
          <a
            href="https://polyhaven.com/license"
            target="_blank"
            rel="noreferrer noopener"
            className="mj-focus ms-2 hidden rounded-lg border border-line px-3 py-1.5 text-xs text-muted transition-colors hover:border-olive/50 hover:text-sand sm:block"
          >
            مجاني
          </a>
        </nav>
      </div>
    </header>
  );
}
