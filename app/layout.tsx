import type { Metadata, Viewport } from "next";
import { Fraunces, JetBrains_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SITE } from "@/lib/content";
import "./globals.css";

// With its optical size axis: the same face draws the reading text and small
// headings sturdy and the name on the first screen, a third of the window
// tall, with the fine contrast of a display cut. The name's placement on the
// Earth's limb is measured from that cut (lib/earth/coast.ts). The italic is
// for captions and the line under each section's title.
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  axes: ["opsz"],
  style: ["normal", "italic"],
});

// On a slow connection the loading line's first words are up before their font
// is, so what stands in for it is a monospace too, and not Next's own choice,
// Arial.
const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jbmono",
  subsets: ["latin"],
  adjustFontFallback: false,
  fallback: ["ui-monospace", "Menlo", "Cascadia Mono", "Consolas", "Roboto Mono", "monospace"],
});

// Phones tint their address/status bar with theme-color, so it blends into
// the night sky instead of showing a white or grey strip above the site.
export const viewport: Viewport = {
  themeColor: "#07080d",
  colorScheme: "dark",
};

const DESCRIPTION =
  "Computer Science student at the University of Waterloo. AI engineer at Instant Scaling and software engineer at UW Orbital.";

export const metadata: Metadata = {
  // Relative URLs below (canonical, link preview image) resolve against this.
  metadataBase: new URL(SITE.url),
  title: "Andrew Li",
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  icons: {
    // One square source everywhere: the tab shows the square icon, and Google
    // masks it into a circle on its own end (the star has padding, so it
    // survives the crop cleanly).
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    shortcut: "/favicon.ico",
    apple: "/app-icon-og-v2.png",
  },
  openGraph: {
    title: "Andrew Li",
    description: DESCRIPTION,
    url: "/",
    siteName: "Andrew Li",
    // Link preview card for LinkedIn, X, iMessage and so on. Only text that
    // doesn't change with the hero, so it never needs updating with it.
    images: [
      {
        // A new file name when the image changes, so link previews that
        // cached the old one fetch it fresh.
        url: "/og-image-v5.jpg",
        width: 1200,
        height: 630,
        alt: "Andrew Li, software engineer working on edge AI, above eastern North America at night with a satellite in orbit",
      },
    ],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Andrew Li",
    description: DESCRIPTION,
    images: ["/og-image-v5.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${jetbrainsMono.variable} h-full antialiased`}
      // The inline script below adds `js` before hydration, so React would
      // otherwise warn about the className mismatch on <html>.
      suppressHydrationWarning
    >
      <head>
        {/* Runs before first paint. It marks JS as available, so animated
            content can wait for its animation instead of flashing the final
            state. It holds the page still from the first paint (m-pre), not
            only once the scene's code has run, and lets it go after 4 s if
            the scene never takes over. And it marks when the loading line is
            due (m-due): 0.9 s after the page was asked for, however late the
            first paint comes. The styles for all three are in globals.css.
            An old link to the About section, #about-me, is put right. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){var h=document.documentElement.classList;h.add('js','m-pre');" +
              "setTimeout(function(){h.remove('m-pre')},4000);" +
              "var due=function(){h.add('m-due')},left=900-performance.now();" +
              "if(left<=0)due();else setTimeout(due,left);" +
              "if(location.hash==='#about-me')history.replaceState(null,'','#about')})()",
          }}
        />
      </head>
      <body className="min-h-full">
        {children}
        {/* Vercel Web Analytics: page views and referrers, with no cookies.
            Its script only exists on Vercel once Analytics is switched on
            for the project in the Vercel dashboard. */}
        <Analytics />
      </body>
    </html>
  );
}
