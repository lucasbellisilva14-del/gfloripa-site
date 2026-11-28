'use client'

import { useState } from 'react'
import { trackEvent, trackWhatsapp } from '@/lib/gtag'
import { enviarLead, linkWhatsapp } from '@/lib/enviar-lead'

const NEGOCIOS: Record<string, string> = {
  compra: 'Comprar',
  aluguel: 'Alugar',
  temporada: 'Temporada',
  lancamento: 'Lançamentos',
}

function reais(v: string): string {
  const n = parseInt(v)
  return n > 0 ? n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }) : ''
}

// Filtros ativos da listagem em linhas legíveis para o corretor
export function descreverFiltros(f: Record<string, string>): string[] {
  const linhas: string[] = []
  if (f.contrato) linhas.push(`Negócio: ${NEGOCIOS[f.contrato] ?? f.contrato}`)
  if (f.tipo) linhas.push(`Tipo: ${f.tipo}`)
  const locais = (f.locais ?? '')
    .split(',')
    .map((item) => {
      const [bairro, cidade] = item.split('|').map((s) => s.trim())
      return bairro ? (cidade ? `${bairro} (${cidade})` : bairro) : ''
    })
    .filter(Boolean)
  if (locais.length) linhas.push(`Locais: ${locais.join(', ')}`)
  if (f.cidade) linhas.push(`Cidade: ${f.cidade}`)
  if (f.bairro) linhas.push(`Bairro / região: ${f.bairro}`)
  if (parseInt(f.quartos ?? '') > 0) linhas.push(`Quartos: ${f.quartos} ou mais`)
  if (parseInt(f.banheiros ?? '') > 0) linhas.push(`Banheiros: ${f.banheiros} ou mais`)
  if (parseInt(f.vagas ?? '') > 0) linhas.push(`Vagas: ${f.vagas} ou mais`)
  const min = reais(f.preco_min ?? '')
  const max = reais(f.preco_max ?? '')
  if (min && max) linhas.push(`Preço: de ${min} a ${max}`)
  else if (min) linhas.push(`Preço: a partir de ${min}`)
  else if (max) linhas.push(`Preço: até ${max}`)
  if (parseInt(f.area_min ?? '') > 0) linhas.push(`Área: a partir de ${f.area_min} m²`)
  if (f.exclusivos === '1') linhas.push('Somente imóveis exclusivos')
  if (f.busca?.trim()) linhas.push(`Busca por texto: ${f.busca.trim()}`)
  return linhas
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  background: '#0B1738',
  border: '1px solid rgba(255,255,255,.14)',
  borderRadius: 11,
  padding: '13px 15px',
  fontSize: 15,
  color: '#fff',
  outline: 'none',
  fontFamily: "'Jost',sans-serif",
}

export default function AlertaImoveis({ filtros }: { filtros: Record<string, string> }) {
  const [nome, setNome] = useState('')
  const [telefone, setTelefone] = useState('')
  const [email, setEmail] = useState('')
  const [empresa, setEmpresa] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [estado, setEstado] = useState<'form' | 'ok' | 'whatsapp'>('form')
  const [whatsapp, setWhatsapp] = useState('')

  const perfil = descreverFiltros(filtros)

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (enviando) return
    setErro('')
    setEnviando(true)
    const r = await enviarLead('/api/alerta', { nome, telefone, email, empresa, filtros: perfil })
    setEnviando(false)
    if (r.status === 'invalido') {
      setErro(r.error)
      return
    }
    if (r.status === 'ok') {
      trackEvent('alerta_criado', { filtros: perfil.length })
      setEstado('ok')
      return
    }
    setWhatsapp(r.whatsapp)
    setEstado('whatsapp')
  }

  return (
    <div style={{ background: '#10204A', border: '1px solid rgba(232,178,58,.3)', borderRadius: 16, padding: '30px 28px', marginTop: 40, maxWidth: 820, marginLeft: 'auto', marginRight: 'auto', textAlign: 'left' }}>
      {estado === 'ok' ? (
        <div role="status">
          <h2 style={{ fontFamily: "'Marcellus',serif", fontSize: 24, marginBottom: 8 }}>Alerta criado</h2>
          <p style={{ fontSize: 15, lineHeight: 1.6, color: 'rgba(255,255,255,.7)' }}>
            Pronto, {nome.split(' ')[0]}! Assim que entrar um imóvel com esse perfil, um corretor avisa você pelo WhatsApp.
          </p>
        </div>
      ) : estado === 'whatsapp' ? (
        <div role="status">
          <h2 style={{ fontFamily: "'Marcellus',serif", fontSize: 24, marginBottom: 8 }}>Falta só um passo</h2>
          <p style={{ fontSize: 15, lineHeight: 1.6, color: 'rgba(255,255,255,.7)', marginBottom: 18 }}>
            Não conseguimos registrar o alerta agora. Envie o seu perfil pelo WhatsApp e um corretor avisa quando surgir algo.
          </p>
          <a
            href={linkWhatsapp(whatsapp, `Olá! Sou ${nome} e quero receber novidades de imóveis.${perfil.length ? ` Procuro: ${perfil.join('; ')}.` : ''}`)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackWhatsapp('alerta')}
            style={{ display: 'inline-block', background: '#E8B23A', color: '#0A1430', borderRadius: 40, padding: '13px 26px', fontSize: 14.5, fontWeight: 600 }}
          >
            Enviar pelo WhatsApp
          </a>
        </div>
      ) : (
        <>
          <div style={{ fontSize: 11.5, letterSpacing: '.2em', textTransform: 'uppercase', color: '#E8B23A', marginBottom: 8 }}>Alerta de imóveis</div>
          <h2 style={{ fontFamily: "'Marcellus',serif", fontSize: 26, marginBottom: 8 }}>Não achou o que procura? Receba novidades</h2>
          <p style={{ fontSize: 14.5, lineHeight: 1.6, color: 'rgba(255,255,255,.65)', marginBottom: 16 }}>
            Deixe seu contato e avisamos pelo WhatsApp quando entrar um imóvel com o perfil que você buscou.
          </p>
          {perfil.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
              {perfil.map((p) => (
                <span key={p} style={{ fontSize: 12.5, background: 'rgba(232,178,58,.12)', border: '1px solid rgba(232,178,58,.35)', color: '#F3D58E', borderRadius: 30, padding: '5px 12px' }}>{p}</span>
              ))}
            </div>
          )}
          <form onSubmit={enviar} style={{ position: 'relative' }}>
            <div className="three-col" style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12 }}>
              <input style={inputStyle} aria-label="Seu nome" placeholder="Seu nome" autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} required />
              <input style={inputStyle} aria-label="WhatsApp com DDD" placeholder="WhatsApp com DDD" type="tel" inputMode="tel" autoComplete="tel" value={telefone} onChange={(e) => setTelefone(e.target.value)} required />
              <input style={inputStyle} aria-label="E-mail" placeholder="E-mail" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div aria-hidden="true" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' }}>
              <input type="text" tabIndex={-1} autoComplete="off" value={empresa} onChange={(e) => setEmpresa(e.target.value)} />
            </div>
            {erro && <div role="alert" style={{ fontSize: 14, color: '#F0A0A0', marginTop: 12 }}>{erro}</div>}
            <button
              type="submit"
              disabled={enviando}
              style={{ marginTop: 14, background: '#E8B23A', color: '#0A1430', border: 'none', borderRadius: 40, padding: '14px 28px', fontSize: 14.5, fontWeight: 600, cursor: enviando ? 'wait' : 'pointer', opacity: enviando ? 0.7 : 1, fontFamily: "'Jost',sans-serif" }}
            >
              {enviando ? 'Enviando…' : 'Quero receber novidades'}
            </button>
          </form>
        </>
      )}
    </div>
  )
}
