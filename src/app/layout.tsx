import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Cormorant_Garamond, Source_Serif_4, Be_Vietnam_Pro } from 'next/font/google';
import { loadCatalog, loadDefaultTimeline } from '@/lib/server-data';
import './globals.css';

const cormorant = Cormorant_Garamond({
  subsets: ['vietnamese', 'latin'],
  weight: ['500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-cormorant',
  display: 'swap',
});

const sourceSerif = Source_Serif_4({
  subsets: ['vietnamese', 'latin'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-source-serif',
  display: 'swap',
});

const beVietnam = Be_Vietnam_Pro({
  subsets: ['vietnamese', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-be-vietnam',
  display: 'swap',
});

function buildMetadata(): Metadata {
  const catalog = loadCatalog();
  const meta = loadDefaultTimeline(catalog).meta;
  return {
    title: meta.pageTitle,
    description: meta.pageDescription,
    applicationName: meta.title,
  };
}

const siteMetadata = buildMetadata();

export const metadata: Metadata = siteMetadata;

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F8F5F0' },
    { media: '(prefers-color-scheme: dark)', color: '#1A1612' },
  ],
};

const themeScript = `(function(){try{var t=localStorage.getItem('ktb-theme');if(t!=='dark'&&t!=='light'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme='light';}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  const meta = loadDefaultTimeline(loadCatalog()).meta;
  return (
    <html
      lang={meta.language}
      suppressHydrationWarning
      className={`${cormorant.variable} ${sourceSerif.variable} ${beVietnam.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
