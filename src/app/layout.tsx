import type { Metadata, Viewport } from "next";
import Script from "next/script";
import ChatWidget from "@/components/ChatWidget";
import RevealObserver from "@/components/RevealObserver";
import { GTM_ID as GTM_ID_BRUTO, META_PIXEL_ID as META_ID_BRUTO } from "@/lib/gtag";
import "./globals.css";

// Google Tag Manager: Ads, GA4 e pixels são configurados lá por quem cuida do
// tráfego. Só aceita o formato GTM-XXXXXXX, já que o valor entra num script inline.
const GTM_ID = /^GTM-[A-Z0-9]+$/.test(GTM_ID_BRUTO) ? GTM_ID_BRUTO : null;
// Pixel da Meta: só dígitos, já que o valor entra num script inline
const META_PIXEL_ID = /^\d+$/.test(META_ID_BRUTO) ? META_ID_BRUTO : null;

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
        {META_PIXEL_ID && (
          <>
            <Script id="meta-pixel" strategy="afterInteractive">
              {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${META_PIXEL_ID}');fbq('track','PageView');`}
            </Script>
            <noscript>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img height="1" width="1" style={{ display: 'none' }} alt="" src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`} />
            </noscript>
          </>
        )}
        {GTM_ID && (
          <>
            <noscript>
              <iframe
                src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
                height="0"
                width="0"
                style={{ display: 'none', visibility: 'hidden' }}
              />
            </noscript>
            <Script id="gtm" strategy="afterInteractive">
              {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${GTM_ID}');`}
            </Script>
          </>
        )}
        {children}
        <RevealObserver />
        <ChatWidget />
      </body>
    </html>
  );
}
