import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import { GUIAS, SITE_URL, tempoDeLeitura, urlDoGuia } from '@/lib/guias'

const TITULO = 'Guias sobre Garopaba e compra de imóveis | Nagamboa'
const DESCRICAO =
  'Guias da Nagamboa Imóveis sobre a Praia da Gamboa, os bairros de Garopaba, temporada das baleias, financiamento, ITBI e como comprar terreno com segurança.'

export const metadata: Metadata = {
  title: TITULO,
  description: DESCRICAO,
  alternates: { canonical: `${SITE_URL}/guias` },
  openGraph: {
    type: 'website',
    url: `${SITE_URL}/guias`,
    title: TITULO,
    description: DESCRICAO,
    siteName: 'Nagamboa Imóveis',
    locale: 'pt_BR',
    images: [{ url: '/assets/sobre-hero.webp', alt: 'Praia da Gamboa, Garopaba' }],
  },
}

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'CollectionPage',
      '@id': `${SITE_URL}/guias`,
      name: 'Guias Nagamboa Imóveis',
      description: DESCRICAO,
      inLanguage: 'pt-BR',
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: GUIAS.map((g, i) => ({ '@type': 'ListItem', position: i + 1, url: urlDoGuia(g), name: g.titulo })),
      },
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Início', item: SITE_URL },
        { '@type': 'ListItem', position: 2, name: 'Guias', item: `${SITE_URL}/guias` },
      ],
    },
  ],
}

export default function GuiasPage() {
  return (
    <div style={{ background: '#0A1430', minHeight: '100vh', fontFamily: "'Jost',sans-serif", color: '#fff' }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <Header />

      <section className="sect" style={{ padding: '56px 48px 36px', background: 'radial-gradient(ellipse at 75% 0%, rgba(232,178,58,.13), transparent 55%), #0A1430' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto' }}>
          <nav aria-label="Trilha de navegação" style={{ fontSize: 13, color: 'rgba(255,255,255,.6)', marginBottom: 24 }}>
            <Link href="/">Início</Link>
            {' '}&nbsp;/&nbsp;{' '}
            <span style={{ color: '#E8B23A' }}>Guias</span>
          </nav>
          <div style={{ fontSize: 12, letterSpacing: '.26em', textTransform: 'uppercase', color: '#E8B23A' }}>Guias Nagamboa</div>
          <h1 style={{ fontFamily: "'Marcellus',serif", fontSize: 'clamp(32px, 6vw, 50px)', lineHeight: 1.12, margin: '14px 0 16px', maxWidth: 760 }}>
            O que você precisa saber antes de escolher seu lugar em Garopaba
          </h1>
          <p style={{ fontSize: 17.5, lineHeight: 1.65, color: 'rgba(255,255,255,.72)', fontWeight: 300, maxWidth: 640 }}>
            Bairros, praias, temporada das baleias, documentação, financiamento e custos de compra, escritos por quem trabalha com
            imóveis na Gamboa há mais de quinze anos.
          </p>
        </div>
      </section>

      <section className="sect" style={{ padding: '20px 48px 90px' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 24 }}>
          {GUIAS.map((g, i) => (
            <Link
              key={g.slug}
              href={`/guias/${g.slug}`}
              className="pcard"
              style={{ display: 'flex', flexDirection: 'column', background: '#10204A', border: '1px solid rgba(255,255,255,.08)', borderRadius: 16, overflow: 'hidden' }}
            >
              <div style={{ position: 'relative', height: 180, overflow: 'hidden', background: '#0B1738' }}>
                <Image src={g.imagem} alt="" fill priority={i < 3} className="pimg" sizes="(max-width: 860px) 100vw, 360px" style={{ objectFit: 'cover' }} />
                <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg,transparent 40%,rgba(10,20,48,.8))' }} />
                <span style={{ position: 'absolute', left: 16, bottom: 14, fontSize: 11.5, letterSpacing: '.16em', textTransform: 'uppercase', color: '#E8B23A' }}>{g.categoria}</span>
              </div>
              <div style={{ padding: '20px 22px 24px', display: 'flex', flexDirection: 'column', flex: 1 }}>
                <h2 style={{ fontFamily: "'Marcellus',serif", fontSize: 22, lineHeight: 1.28 }}>{g.titulo}</h2>
                <p style={{ fontSize: 15, lineHeight: 1.6, color: 'rgba(255,255,255,.68)', fontWeight: 300, margin: '10px 0 18px', flex: 1 }}>{g.resumo}</p>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 13, color: 'rgba(255,255,255,.6)' }}>
                  <span>{tempoDeLeitura(g)} min de leitura</span>
                  <span className="parrow">ler guia →</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <Footer />
    </div>
  )
}
