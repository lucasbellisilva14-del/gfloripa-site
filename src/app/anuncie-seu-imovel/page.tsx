import type { Metadata } from 'next'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import CaptacaoForm from '@/components/CaptacaoForm'

const TITULO = 'Anuncie seu imóvel em Garopaba | Nagamboa Imóveis'
const DESCRICAO =
  'Quer vender ou alugar seu imóvel em Garopaba e na Praia da Gamboa? Avaliação gratuita, divulgação no site e nos portais e destaque para imóveis exclusivos.'

export const metadata: Metadata = {
  title: TITULO,
  description: DESCRICAO,
  alternates: { canonical: '/anuncie-seu-imovel' },
  openGraph: {
    title: TITULO,
    description: DESCRICAO,
    url: '/anuncie-seu-imovel',
    type: 'website',
    siteName: 'Nagamboa Imóveis',
    locale: 'pt_BR',
  },
}

const beneficios = [
  {
    titulo: 'Avaliação gratuita',
    desc: 'Um corretor que conhece a região analisa o seu imóvel e indica o valor certo para vender ou alugar, sem custo e sem compromisso.',
  },
  {
    titulo: 'Divulgação no site e nos portais',
    desc: 'Seu imóvel aparece aqui no site da Nagamboa e nos principais portais imobiliários, com fotos e descrição bem cuidadas.',
  },
  {
    titulo: 'Exclusivos ganham destaque',
    desc: 'Imóveis com exclusividade recebem o selo Exclusivo Nagamboa e têm prioridade entre os destaques da página inicial do site.',
  },
]

export default function AnunciePage() {
  return (
    <div style={{ background: '#0A1430', minHeight: '100vh', fontFamily: "'Jost',sans-serif", color: '#fff' }}>
      <Header />

      <section className="sect" style={{ padding: '64px 48px 80px', background: 'linear-gradient(170deg,#0B1738,#0A1430 60%)' }}>
        <div className="two-col" style={{ maxWidth: 1180, margin: '0 auto', display: 'grid', gridTemplateColumns: '1fr 1.05fr', gap: 48, alignItems: 'start' }}>
          <div>
            <div style={{ fontSize: 12, letterSpacing: '.26em', textTransform: 'uppercase', color: '#E8B23A', marginBottom: 12 }}>Para proprietários</div>
            <h1 className="sec-h2" style={{ fontFamily: "'Marcellus',serif", fontSize: 42, lineHeight: 1.15, marginBottom: 18 }}>
              Anuncie seu imóvel com a Nagamboa
            </h1>
            <p style={{ fontSize: 16, lineHeight: 1.7, color: 'rgba(255,255,255,.72)', fontWeight: 300, marginBottom: 32 }}>
              Somos especialistas em Garopaba e na Praia da Gamboa. Cuidamos de tudo para o seu imóvel chegar a quem procura
              exatamente o que você tem: da avaliação à negociação.
            </p>
            <div style={{ display: 'grid', gap: 16 }}>
              {beneficios.map((b) => (
                <div key={b.titulo} style={{ display: 'flex', gap: 16, background: '#10204A', border: '1px solid rgba(255,255,255,.08)', borderRadius: 14, padding: '20px 22px' }}>
                  <div style={{ width: 34, height: 34, flexShrink: 0, borderRadius: '50%', border: '1.5px solid #E8B23A', color: '#E8B23A', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>✓</div>
                  <div>
                    <h2 style={{ fontFamily: "'Marcellus',serif", fontSize: 20, marginBottom: 6 }}>{b.titulo}</h2>
                    <p style={{ fontSize: 14.5, lineHeight: 1.6, color: 'rgba(255,255,255,.65)', fontWeight: 300 }}>{b.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ background: '#10204A', border: '1px solid rgba(232,178,58,.28)', borderRadius: 18, padding: '30px 28px' }}>
            <h2 style={{ fontFamily: "'Marcellus',serif", fontSize: 26, marginBottom: 6 }}>Fale sobre o seu imóvel</h2>
            <p style={{ fontSize: 14, color: 'rgba(255,255,255,.6)', marginBottom: 22 }}>
              Preencha os dados e um corretor entra em contato pelo WhatsApp.
            </p>
            <CaptacaoForm />
          </div>
        </div>
      </section>

      <Footer />
    </div>
  )
}
