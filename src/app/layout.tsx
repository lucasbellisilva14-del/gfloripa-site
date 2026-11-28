import type { Metadata, Viewport } from "next";
import Script from "next/script";
import ChatWidget from "@/components/ChatWidget";
import RevealObserver from "@/components/RevealObserver";
import { ADS_ID } from "@/lib/gtag";
import "./globals.css";

// Google Analytics 4 (opcional): usa o mesmo gtag.js já carregado para o Ads.
// Só aceita o formato G-XXXXXXX, já que o valor entra num script inline.
const GA4_ID = /^G-[A-Z0-9]+$/.test(process.env.NEXT_PUBLIC_GA4_ID ?? "") ? process.env.NEXT_PUBLIC_GA4_ID : null;

// Viewport explícita (sem maximum-scale nem user-scalable para não bloquear o zoom manual)
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0A1430",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://www.nagamboaimoveis.com.br"),
  title: "Nagamboa Imóveis | Garopaba e Praia da Gamboa",
  description: "Casas frente-mar, apartamentos com vista e terrenos à beira da Gamboa. Encontre seu refúgio em Garopaba, SC.",
  openGraph: {
    type: "website",
    siteName: "Nagamboa Imóveis",
    locale: "pt_BR",
    title: "Nagamboa Imóveis | Garopaba e Praia da Gamboa",
    description: "Casas frente-mar, apartamentos com vista e terrenos à beira da Gamboa. Encontre seu refúgio em Garopaba, SC.",
    url: "/",
    images: [{ url: "/assets/sobre-hero.webp", width: 1920, height: 1080, alt: "Praia da Gamboa, Garopaba" }],
  },
};

const realEstateAgentJsonLd = {
  "@context": "https://schema.org",
  "@type": "RealEstateAgent",
  name: "Nagamboa Imóveis",
  url: "https://www.nagamboaimoveis.com.br",
  areaServed: [
    { "@type": "City", name: "Garopaba" },
    { "@type": "Place", name: "Praia da Gamboa" },
  ],
  address: {
    "@type": "PostalAddress",
    addressLocality: "Garopaba",
    addressRegion: "SC",
    addressCountry: "BR",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className="h-full">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Marcellus&family=Jost:wght@300;400;500;600&display=swap" rel="stylesheet" />
      </head>
      <body style={{ background: '#0A1430', color: '#fff', fontFamily: "'Jost', sans-serif" }} className="min-h-full flex flex-col pad-b">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(realEstateAgentJsonLd) }}
        />
        <Script src={`https://www.googletagmanager.com/gtag/js?id=${ADS_ID}`} strategy="afterInteractive" />
        <Script id="gtag-init" strategy="afterInteractive">
          {`window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${ADS_ID}');${GA4_ID ? `
            gtag('config', '${GA4_ID}');` : ""}`}
        </Script>
        {children}
        <RevealObserver />
        <ChatWidget />
      </body>
    </html>
  );
}
