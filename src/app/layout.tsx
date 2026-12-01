import type { Metadata, Viewport } from "next";
import { Anton, Caveat, Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import { site, person } from "@/data/content";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { SmoothScroll } from "@/components/providers/SmoothScroll";
import { ScrollProgress } from "@/components/ui/ScrollProgress";
import { LOADER_CSS, LOADER_SCRIPT, loaderHtml } from "./loader";
import { Navbar } from "@/components/sections/Navbar";
import "./globals.css";

const display = Space_Grotesk({ subsets: ["latin"], variable: "--font-space-grotesk", display: "swap" });
const sans = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap", weight: ["400", "500"] });
// Hero poster only: the giant background word and the handwritten "Hello, I'm".
const poster = Anton({ subsets: ["latin"], variable: "--font-anton", display: "swap", weight: "400" });
const script = Caveat({ subsets: ["latin"], variable: "--font-caveat", display: "swap", weight: ["600"] });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.title, template: `%s — ${person.fullName}` },
  description: site.description,
  applicationName: `${person.nickname} — Portfolio`,
  authors: [{ name: person.fullName }],
  creator: person.fullName,
  keywords: ["Web Developer", "Mobile Developer", "React Native", "Laravel", "Node.js", "Portfolio", "Philippines", "Lucena City"],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: `${person.fullName} — Portfolio`,
    title: site.title,
    description: site.description,
    locale: site.locale,
  },
  twitter: { card: "summary_large_image", title: site.title, description: site.description },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f2ee" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1116" },
  ],
  width: "device-width",
  initialScale: 1,
};

/**
 * Runs before first paint: applies the saved/system theme, skips the preloader on
 * repeat visits in the same session, and (home page, motion allowed) sets the hero
 * "build-pending" gate so nothing in the hero paints before its agent builds it.
 * Failsafe: if the intro module hasn't armed within 2.5s (slow/failed JS), drop the gate.
 * (On a first visit the inline loader owns that failsafe, timed from its hand-off.)
 */
const bootScript = `(function(){var d=document.documentElement;try{var t=localStorage.getItem('theme');if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}d.setAttribute('data-theme',t);if(sessionStorage.getItem('lj-visited')){d.classList.add('no-preloader','is-ready')}}catch(e){}try{if(location.pathname==='/'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){d.classList.add('build-pending');if(d.classList.contains('no-preloader'))setTimeout(function(){if(!d.classList.contains('build-armed'))d.classList.remove('build-pending')},2500)}}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${display.variable} ${sans.variable} ${mono.variable} ${poster.variable} ${script.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
        {/* the loader's critical CSS, inline so it is the very first thing painted */}
        <style dangerouslySetInnerHTML={{ __html: LOADER_CSS }} />
        <noscript>
          <style>{`.lj-loader{display:none!important}.hero-char,.fade-in-ready{opacity:1!important;transform:none!important;filter:none!important}`}</style>
        </noscript>
      </head>
      <body>
        {/* Percentage preloader (inline, see src/app/loader.ts). The script empties this wrapper when done. */}
        <div suppressHydrationWarning dangerouslySetInnerHTML={{ __html: loaderHtml({ initials: person.initials, place: "Lucena City, PH", role: person.role }) }} />
        <a href="#main" className="skip-link label-mono">
          Skip to content
        </a>
        <ThemeProvider>
          <SmoothScroll>
            <ScrollProgress />
            <Navbar />
            {children}
          </SmoothScroll>
        </ThemeProvider>
        <div className="grain" aria-hidden="true" />
        {/* runs after the page markup, so it can track the hero photo */}
        <script dangerouslySetInnerHTML={{ __html: LOADER_SCRIPT }} />
      </body>
    </html>
  );
}
