import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-line/70 bg-ink">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-start md:justify-between">
        <div className="max-w-md">
          <div className="flex items-center gap-2 text-sand">
            <span className="grid h-7 w-7 place-items-center rounded-lg border border-olive/40 bg-olive/10 text-xs text-oliveSoft">
              م
            </span>
            <span className="font-semibold">مجسم</span>
          </div>
          <p className="mt-3 text-sm leading-6 text-muted">
            مكتبة عربية لمجسمات ثلاثية الأبعاد واقعية بترخيص ملك عام. كل مجسم هنا مجاني للاستخدام
            الشخصي والتجاري، ويُحمَّل بصيغة GLB جاهزة لألعاب الويب وThree.js وBabylon.js وUnity.
          </p>
        </div>

        <div className="flex flex-wrap gap-x-10 gap-y-3 text-sm">
          <div className="flex flex-col gap-2">
            <span className="text-xs tracking-widest text-muted/70">الموقع</span>
            <Link href="/" className="text-sand/90 hover:text-oliveSoft">
              المكتبة
            </Link>
            <Link href="/search" className="text-sand/90 hover:text-oliveSoft">
              البحث
            </Link>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-xs tracking-widest text-muted/70">المصدر</span>
            <a
              href="https://polyhaven.com/models"
              target="_blank"
              rel="noreferrer noopener"
              className="text-sand/90 hover:text-oliveSoft"
            >
              Poly Haven
            </a>
            <a
              href="https://polyhaven.com/license"
              target="_blank"
              rel="noreferrer noopener"
              className="text-sand/90 hover:text-oliveSoft"
            >
              رخصة CC0
            </a>
          </div>
        </div>
      </div>
      <div className="border-t border-line/60 py-4 text-center text-xs text-muted/70">
        كل المجسمات مجانية — بلا حساب، بلا دفع، بلا حدود.
      </div>
    </footer>
  );
}
