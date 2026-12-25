import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";
import "./phone.css";
import { SITE_URL, personJsonLd, site } from "@/lib/site";

const space = Space_Grotesk({ variable: "--font-space", subsets: ["latin"], display: "swap" });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: site.meta.title, template: `%s | ${site.hero.name}` },
  description: site.meta.description,
  alternates: { canonical: "/" },
  authors: [{ name: site.hero.name, url: SITE_URL }],
  openGraph: {
    type: "profile",
    url: "/",
    siteName: site.hero.name,
    title: site.meta.title,
    description: site.meta.description,
    locale: "en_US",
  },
  twitter: { card: "summary_large_image", title: site.meta.title, description: site.meta.description },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f7fb" },
    { media: "(prefers-color-scheme: dark)", color: "#07070d" },
  ],
};

/*
 * Runs before first paint: applies the saved or system theme (no flash),
 * starts loading the hero still for that theme and screen (same breakpoints
 * as `.hero-still` in globals.css),
 * and opts the page into scroll reveals only when motion is allowed.
 * Touch screens under 1024px are marked `data-lite` (no live 3D, no blur), see lib/device.ts.
 * If the app bundle never boots, reveals are switched off after 2.5s so
 * content can't stay hidden.
 */
const bootScript = `(function(){try{var d=document.documentElement,s=localStorage.getItem('theme'),m=window.matchMedia;var t=s==='light'||s==='dark'?s:(m&&m('(prefers-color-scheme: dark)').matches?'dark':'light');d.dataset.theme=t;var w=innerWidth,L=new URLSearchParams(location.search).get('lite');if(L?L==='1':w<1024&&m('(pointer:coarse)').matches)d.setAttribute('data-lite','');var l=document.createElement('link');l.rel='preload';l.as='image';l.fetchPriority='high';l.href=d.hasAttribute('data-lite')?'/loops/hero'+(w>=640?'-wide':'')+'-'+t+'.webp':'/hero/'+(w>=1536?'wide':w>=1024?'desktop':w>=640?(w>innerHeight&&innerHeight<=500?'landscape':'tablet'):'phone')+'-'+t+'.webp';document.head.appendChild(l);if('IntersectionObserver' in window&&!(m&&m('(prefers-reduced-motion: reduce)').matches)){d.classList.add('reveal-ready');setTimeout(function(){if(!window.__revealBooted)d.classList.remove('reveal-ready')},2500)}}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${space.variable} ${inter.variable} ${jetbrains.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
        />
      </head>
      <body className="min-h-dvh overflow-x-clip">
        <div aria-hidden className="bg-ambient pointer-events-none fixed inset-0 -z-10" />
        {children}
      </body>
    </html>
  );
}
