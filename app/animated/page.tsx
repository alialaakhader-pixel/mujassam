import Link from "next/link";
import ExtraCard from "@/components/ExtraCard";
import { ANIMATED } from "@/lib/extra";

export default function AnimatedPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-10 sm:px-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-sand sm:text-3xl">مجسمات متحركة</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            مجسمات فيها حركة مدمجة، تشغّلها في المعاينة (وقوف / مشي / جري) وتنزّلها GLB بالحركات جواه. كلها
            ملك عام أو CC-BY مسموح بيها تجاريًا.
          </p>
        </div>
        <Link href="/" className="text-xs text-muted hover:text-sand">
          كل المكتبة
        </Link>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
        {ANIMATED.map((model, index) => (
          <ExtraCard key={model.id} model={model} index={index} />
        ))}
      </div>
    </div>
  );
}
