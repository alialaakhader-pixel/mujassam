import { Suspense } from "react";
import SearchView from "@/components/SearchView";

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-16 text-sm text-muted">بنحمّل…</div>}>
      <SearchView />
    </Suspense>
  );
}
