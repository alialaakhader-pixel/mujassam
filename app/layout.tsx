import type { Metadata } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import "./globals.css";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";

const arabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-arabic",
  display: "swap",
});

export const metadata: Metadata = {
  title: "مجسم — مجسمات واقعية مجانًا",
  description:
    "مكتبة عربية مجانية لمجسمات ثلاثية الأبعاد واقعية، تُحمَّل بصيغة GLB جاهزة لألعاب الويب وThree.js وBabylon.js وUnity.",
  openGraph: {
    title: "مجسم — مجسمات واقعية مجانًا",
    description: "مجسمات واقعية مجانية، معاينة ثلاثية الأبعاد، وتحميل GLB بضغطة.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={arabic.variable}>
      <body className="min-h-screen bg-ink text-sand antialiased">
        <SiteHeader />
        <main>{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
