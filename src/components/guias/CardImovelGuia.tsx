import Link from 'next/link'
import Image from 'next/image'
import { formatPrice, type Property } from '@/lib/jetimob'

// Card leve para os imóveis relacionados dos guias (o PropertyCard da
// listagem tem regras de contrato e animações que aqui não fazem falta).

// Títulos do painel às vezes trazem travessão, que o site não usa
const limparTitulo = (t: string) => (t ?? '').replace(/\s*[\u2013\u2014]\s*/g, ', ').replace(/\s+/g, ' ').trim()

export default function CardImovelGuia({ imovel }: { imovel: Property }) {
  const titulo = limparTitulo(imovel.titulo_anuncio)
  const img = imovel.imagens?.[0]?.link
  const preco = imovel.valor_venda_visivel && imovel.valor_venda ? formatPrice(imovel.valor_venda) : 'Consulte'
  const local = [imovel.subtipo || imovel.tipo, imovel.endereco_bairro].filter(Boolean).join(' · ')
  return (
    <Link
      href={`/imovel/${imovel.codigo}`}
      style={{ display: 'block', background: '#10204A', border: '1px solid rgba(255,255,255,.08)', borderRadius: 14, overflow: 'hidden' }}
    >
      <div style={{ position: 'relative', height: 170, background: 'linear-gradient(150deg,#0E1D48,#1B4965 55%,#5FA8A0)' }}>
        {img && <Image src={img} alt={titulo} fill sizes="(max-width: 860px) 100vw, 360px" style={{ objectFit: 'cover' }} />}
      </div>
      <div style={{ padding: '16px 18px 18px' }}>
        <div style={{ fontSize: 12, letterSpacing: '.1em', textTransform: 'uppercase', color: 'rgba(255,255,255,.6)' }}>{local}</div>
        <div style={{ fontFamily: "'Marcellus',serif", fontSize: 18, lineHeight: 1.3, marginTop: 6, color: '#fff' }}>{titulo}</div>
        <div style={{ fontFamily: "'Marcellus',serif", fontSize: 19, color: '#E8B23A', marginTop: 10 }}>{preco}</div>
      </div>
    </Link>
  )
}
