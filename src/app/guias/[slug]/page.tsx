import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import FaleComLais from '@/components/FaleComLais'
import Prosa, { Inline } from '@/components/guias/Prosa'
import CardImovelGuia from '@/components/guias/CardImovelGuia'
import { GUIAS, SITE_URL, formatarData, getGuia, tempoDeLeitura, urlDoGuia, type Guia } from '@/lib/guias'
import { parseMarkdown, textoPuro } from '@/lib/guias/markdown'
import { getAllProperties, type Property } from '@/lib/jetimob'

// Os guias são estáticos; os imóveis relacionados são renovados a cada hora
export const revalidate = 3600
export const dynamicParams = false

export function generateStaticParams() {
  return GUIAS.map((g) => ({ slug: g.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const guia = getGuia(slug)
  if (!guia) return { title: 'Guia não encontrado | Nagamboa Imóveis', robots: { index: false } }
  const url = urlDoGuia(guia)
  return {
    title: guia.tituloSeo,
    description: guia.descricao,
    keywords: guia.palavrasChave,
    alternates: { canonical: url },
    openGraph: {
      type: 'article',
      url,
      title: guia.tituloSeo,
      description: guia.descricao,
      siteName: 'Nagamboa Imóveis',
      locale: 'pt_BR',
      publishedTime: guia.publicadoEm,
      modifiedTime: guia.atualizadoEm,
      authors: ['Nagamboa Imóveis'],
      section: guia.categoria,
      images: [{ url: guia.imagem, alt: guia.titulo }],
    },
    twitter: { card: 'summary_large_image', title: guia.tituloSeo, description: guia.descricao, images: [guia.imagem] },
  }
}

const ORGANIZACAO = {
  '@type': 'Organization',
  name: 'Nagamboa Imóveis',
  url: SITE_URL,
  logo: { '@type': 'ImageObject', url: `${SITE_URL}/assets/logo-white.png` },
}

function jsonLd(guia: Guia) {
  const url = urlDoGuia(guia)
  const grafo: Record<string, unknown>[] = [
    {
      '@type': 'Article',
      '@id': `${url}#artigo`,
      headline: guia.titulo,
      description: guia.descricao,
      image: `${SITE_URL}${guia.imagem}`,
      datePublished: guia.publicadoEm,
      dateModified: guia.atualizadoEm,
      inLanguage: 'pt-BR',
      articleSection: guia.categoria,
      keywords: guia.palavrasChave.join(', '),
      mainEntityOfPage: { '@type': 'WebPage', '@id': url },
      author: ORGANIZACAO,
      publisher: ORGANIZACAO,
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Início', item: SITE_URL },
        { '@type': 'ListItem', position: 2, name: 'Guias', item: `${SITE_URL}/guias` },
        { '@type': 'ListItem', position: 3, name: guia.titulo, item: url },
      ],
    },
  ]
  if (guia.faq.length) {
    grafo.push({
      '@type': 'FAQPage',
      mainEntity: guia.faq.map((f) => ({
        '@type': 'Question',
        name: f.pergunta,
        acceptedAnswer: { '@type': 'Answer', text: textoPuro(f.resposta) },
      })),
    })
  }
  return { '@context': 'https://schema.org', '@graph': grafo }
}

// Imóveis do tema do guia: exclusivos primeiro, depois os que têm foto
async function imoveisRelacionados(guia: Guia): Promise<{ lista: Property[]; total: number }> {
  try {
    const todos = (await getAllProperties()).filter(guia.imoveis.filtro)
    const ordenados = [...todos].sort(
      (a, b) => Number(!!b.exclusividade) - Number(!!a.exclusividade) || Number(!!b.imagens?.length) - Number(!!a.imagens?.length)
    )
    return { lista: ordenados.slice(0, 3), total: todos.length }
  } catch {
    return { lista: [], total: 0 }
  }
}

const rotulo = { fontSize: 12, letterSpacing: '.26em', textTransform: 'uppercase' as const, color: '#E8B23A' }

export default async function GuiaPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const guia = getGuia(slug)
  if (!guia) notFound()

  const blocos = parseMarkdown(guia.corpo)
  const secoes = blocos.filter((b) => b.tipo === 'h2')
  const mostrarSumario = secoes.length >= 4
  const minutos = tempoDeLeitura(guia)
  const { lista, total } = await imoveisRelacionados(guia)
  const outros = guia.relacionados.map(getGuia).filter((g): g is Guia => !!g)

  return (
    <div style={{ background: '#0A1430', minHeight: '100vh', fontFamily: "'Jost',sans-serif", color: '#fff' }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd(guia)).replace(/</g, '\\u003c') }}
      />
      <Header />

      <article className="sect" style={{ padding: '28px 48px 24px' }}>
        <div style={{ maxWidth: 720, margin: '0 auto' }}>
          <nav aria-label="Trilha de navegação" style={{ fontSize: 13, color: 'rgba(255,255,255,.6)', marginBottom: 26 }}>
            <Link href="/">Início</Link>
            {' '}&nbsp;/&nbsp;{' '}
            <Link href="/guias">Guias</Link>
            {' '}&nbsp;/&nbsp;{' '}
            <span style={{ color: '#E8B23A' }}>{guia.categoria}</span>
          </nav>

          <div style={rotulo}>{guia.categoria}</div>
          <h1 style={{ fontFamily: "'Marcellus',serif", fontSize: 'clamp(31px, 6vw, 46px)', lineHeight: 1.14, margin: '14px 0 18px' }}>{guia.titulo}</h1>
          <p style={{ fontSize: 19, lineHeight: 1.6, color: 'rgba(255,255,255,.75)', fontWeight: 300 }}>{guia.resumo}</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 18px', fontSize: 13.5, color: 'rgba(255,255,255,.6)', marginTop: 20 }}>
            <span>Por Nagamboa Imóveis</span>
            <span>
              Atualizado em <time dateTime={guia.atualizadoEm}>{formatarData(guia.atualizadoEm)}</time>
            </span>
            <span>{minutos} min de leitura</span>
          </div>

          <div style={{ position: 'relative', height: 'clamp(190px, 42vw, 340px)', borderRadius: 16, overflow: 'hidden', margin: '30px 0 8px', background: '#10204A' }}>
            <Image src={guia.imagem} alt="" fill priority sizes="(max-width: 860px) 100vw, 720px" style={{ objectFit: 'cover' }} />
            <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'linear-gradient(180deg,transparent 55%,rgba(10,20,48,.55))' }} />
          </div>

          {mostrarSumario && (
            <nav aria-label="Sumário" style={{ background: '#0B1738', border: '1px solid rgba(255,255,255,.08)', borderRadius: 14, padding: '20px 24px', margin: '30px 0 10px' }}>
              <div style={{ ...rotulo, fontSize: 11.5, marginBottom: 12 }}>Sumário</div>
              <ol style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 4 }}>
                {secoes.map((s) =>
                  s.tipo === 'h2' ? (
                    <li key={s.id} style={{ fontSize: 15.5, lineHeight: 1.5, color: 'rgba(255,255,255,.78)' }}>
                      <a href={`#${s.id}`} style={{ display: 'inline-block', padding: '5px 0' }}>{s.texto}</a>
                    </li>
                  ) : null
                )}
                {guia.faq.length > 0 && (
                  <li style={{ fontSize: 15.5, lineHeight: 1.5, color: 'rgba(255,255,255,.78)' }}>
                    <a href="#perguntas-frequentes" style={{ display: 'inline-block', padding: '5px 0' }}>Perguntas frequentes</a>
                  </li>
                )}
              </ol>
            </nav>
          )}

          <Prosa blocos={blocos} />

          {guia.faq.length > 0 && (
            <section aria-labelledby="perguntas-frequentes" style={{ marginTop: 44 }}>
              <h2 id="perguntas-frequentes" style={{ fontFamily: "'Marcellus',serif", fontSize: 30, lineHeight: 1.25, marginBottom: 8, scrollMarginTop: 96 }}>
                Perguntas frequentes
              </h2>
              {guia.faq.map((f) => (
                <div key={f.pergunta} style={{ borderBottom: '1px solid rgba(255,255,255,.1)', padding: '20px 0' }}>
                  <h3 style={{ fontFamily: "'Marcellus',serif", fontSize: 20, lineHeight: 1.35, color: '#E8B23A', marginBottom: 8 }}>{f.pergunta}</h3>
                  <p style={{ fontSize: 16.5, lineHeight: 1.75, color: 'rgba(255,255,255,.8)', fontWeight: 300 }}>
                    <Inline texto={f.resposta} />
                  </p>
                </div>
              ))}
            </section>
          )}

          {guia.avisoProfissional && (
            <p style={{ fontSize: 13.5, lineHeight: 1.6, color: 'rgba(255,255,255,.55)', marginTop: 28, fontStyle: 'italic' }}>
              Conteúdo informativo, revisado em {formatarData(guia.atualizadoEm)}. Regras, alíquotas e condições mudam e variam
              por município e instituição; ele não substitui a orientação de advogado, contador, cartório ou do seu banco.
            </p>
          )}

          <div style={{ background: 'linear-gradient(140deg,#10204A,#0B1738)', border: '1px solid rgba(232,178,58,.3)', borderRadius: 18, padding: '30px 28px', marginTop: 40 }}>
            <div style={{ fontFamily: "'Marcellus',serif", fontSize: 25, lineHeight: 1.3 }}>Ficou alguma dúvida?</div>
            <p style={{ fontSize: 16, lineHeight: 1.65, color: 'rgba(255,255,255,.72)', fontWeight: 300, margin: '10px 0 20px' }}>
              A Laís, nossa assistente, responde na hora e chama um corretor da Nagamboa quando você quiser conversar com uma pessoa.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center' }}>
              <FaleComLais assunto={guia.assuntoLais} />
              <Link
                href={guia.imoveis.link}
                style={{ display: 'inline-block', padding: '12px 22px', borderRadius: 40, border: '1px solid rgba(255,255,255,.25)', fontSize: 14, color: '#fff' }}
              >
                {guia.imoveis.linkTexto} →
              </Link>
            </div>
          </div>
        </div>
      </article>

      {lista.length > 0 && (
        <section className="sect" style={{ padding: '48px 48px 20px' }}>
          <div style={{ maxWidth: 1100, margin: '0 auto' }}>
            <div style={rotulo}>Do nosso portfólio</div>
            <h2 style={{ fontFamily: "'Marcellus',serif", fontSize: 30, lineHeight: 1.25, margin: '10px 0 6px' }}>{guia.imoveis.titulo}</h2>
            <p style={{ fontSize: 15, color: 'rgba(255,255,255,.65)', marginBottom: 24 }}>
              {total === 1 ? 'Hoje temos 1 imóvel nesta seleção.' : `Hoje temos ${total} imóveis nesta seleção.`}{' '}
              <Link href={guia.imoveis.link} style={{ color: '#E8B23A' }}>{guia.imoveis.linkTexto} →</Link>
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 20 }}>
              {lista.map((p) => (
                <CardImovelGuia key={p.codigo} imovel={p} />
              ))}
            </div>
          </div>
        </section>
      )}

      {outros.length > 0 && (
        <section className="sect" style={{ padding: '48px 48px 80px' }}>
          <div style={{ maxWidth: 1100, margin: '0 auto' }}>
            <div style={rotulo}>Continue lendo</div>
            <h2 style={{ fontFamily: "'Marcellus',serif", fontSize: 30, lineHeight: 1.25, margin: '10px 0 24px' }}>Outros guias</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 20 }}>
              {outros.map((g) => (
                <Link key={g.slug} href={`/guias/${g.slug}`} style={{ display: 'block', background: '#10204A', border: '1px solid rgba(255,255,255,.08)', borderRadius: 14, padding: '22px 22px 24px' }}>
                  <div style={{ fontSize: 11.5, letterSpacing: '.18em', textTransform: 'uppercase', color: '#E8B23A' }}>{g.categoria}</div>
                  <div style={{ fontFamily: "'Marcellus',serif", fontSize: 20, lineHeight: 1.3, margin: '10px 0 8px' }}>{g.titulo}</div>
                  <div style={{ fontSize: 13, color: 'rgba(255,255,255,.6)' }}>{tempoDeLeitura(g)} min de leitura</div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <Footer />
    </div>
  )
}
