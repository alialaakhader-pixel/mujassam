"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import ModelView from "@/components/ModelView";
import ExtraModelView from "@/components/ExtraModelView";
import MintModelView from "@/components/MintModelView";
import { EXTRA_BY_ID } from "@/lib/extra";

// صفحة المجسم بتقرا النوع من الـid في الرابط (?id=)، عشان الموقع يفضل ملفات
// ثابتة تنفع على GitHub Pages من غير سيرفر.
function ModelRoute() {
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  if (!id) {
    return <p className="mx-auto max-w-3xl px-4 py-20 text-center text-sm text-muted">اختار مجسم من المكتبة.</p>;
  }
  const extra = EXTRA_BY_ID[id];
  if (extra) return <ExtraModelView model={extra} />;
  if (id.startsWith("mint-")) return <MintModelView slug={id.slice(5)} />;
  return <ModelView id={id} />;
}

export default function ModelPage() {
  return (
    <Suspense fallback={<p className="px-4 py-20 text-center text-sm text-muted">بيحمّل…</p>}>
      <ModelRoute />
    </Suspense>
  );
}
