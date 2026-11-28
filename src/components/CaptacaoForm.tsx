'use client'

import { useState } from 'react'
import { trackEvent, trackWhatsapp } from '@/lib/gtag'
import { enviarLead, linkWhatsapp } from '@/lib/enviar-lead'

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

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 11.5,
  letterSpacing: '.12em',
  textTransform: 'uppercase',
  color: 'rgba(255,255,255,.6)',
  marginBottom: 6,
}

const TIPOS = ['Casa', 'Apartamento', 'Terreno', 'Casa em condomínio', 'Cobertura', 'Sala ou loja comercial', 'Outro']

export default function CaptacaoForm() {
  const [form, setForm] = useState({ nome: '', telefone: '', email: '', tipo: '', local: '', valor: '', mensagem: '', empresa: '' })
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [estado, setEstado] = useState<'form' | 'ok' | 'whatsapp'>('form')
  const [whatsapp, setWhatsapp] = useState('')

  function campo(nome: keyof typeof form) {
    return {
      value: form[nome],
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
        setForm((f) => ({ ...f, [nome]: e.target.value })),
    }
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (enviando) return
    setErro('')
    setEnviando(true)
    const r = await enviarLead('/api/captacao', form)
    setEnviando(false)
    if (r.status === 'invalido') {
      setErro(r.error)
      return
    }
    if (r.status === 'ok') {
      trackEvent('captacao_enviada', { tipo: form.tipo })
      setEstado('ok')
      return
    }
    setWhatsapp(r.whatsapp)
    setEstado('whatsapp')
  }

  if (estado === 'ok') {
    return (
      <div role="status" style={{ textAlign: 'center', padding: '24px 6px' }}>
        <div style={{ width: 64, height: 64, borderRadius: '50%', margin: '0 auto 18px', border: '2px solid #E8B23A', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#E8B23A', fontSize: 30 }}>✓</div>
        <h3 style={{ fontFamily: "'Marcellus',serif", fontSize: 26, marginBottom: 10 }}>Recebemos seus dados</h3>
        <p style={{ fontSize: 15, lineHeight: 1.65, color: 'rgba(255,255,255,.7)' }}>
          Obrigado, {form.nome.split(' ')[0]}! Um corretor da Nagamboa vai falar com você pelo WhatsApp para combinar a avaliação do seu imóvel.
        </p>
      </div>
    )
  }

  if (estado === 'whatsapp') {
    const texto = [
      `Olá! Sou ${form.nome} e quero anunciar meu imóvel com a Nagamboa.`,
      `Tipo: ${form.tipo}. Local: ${form.local}.`,
      form.valor ? `Valor pretendido: ${form.valor}.` : '',
      form.mensagem,
    ].filter(Boolean).join(' ')
    return (
      <div role="status" style={{ textAlign: 'center', padding: '24px 6px' }}>
        <h3 style={{ fontFamily: "'Marcellus',serif", fontSize: 24, marginBottom: 10 }}>Falta só um passo</h3>
        <p style={{ fontSize: 15, lineHeight: 1.65, color: 'rgba(255,255,255,.7)', marginBottom: 20 }}>
          Não conseguimos registrar seus dados agora. Envie as informações pelo WhatsApp e um corretor responde em seguida.
        </p>
        <a
          href={linkWhatsapp(whatsapp, texto)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackWhatsapp('captacao')}
          style={{ display: 'inline-block', background: '#E8B23A', color: '#0A1430', borderRadius: 40, padding: '14px 28px', fontSize: 14.5, fontWeight: 600 }}
        >
          Enviar pelo WhatsApp
        </a>
      </div>
    )
  }

  return (
    <form onSubmit={enviar} style={{ display: 'grid', gap: 14, position: 'relative' }}>
      <div>
        <label htmlFor="cap-nome" style={labelStyle}>Seu nome *</label>
        <input id="cap-nome" style={inputStyle} autoComplete="name" required {...campo('nome')} />
      </div>
      <div className="two-col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        <div>
          <label htmlFor="cap-tel" style={labelStyle}>WhatsApp com DDD *</label>
          <input id="cap-tel" style={inputStyle} type="tel" autoComplete="tel" inputMode="tel" required {...campo('telefone')} />
        </div>
        <div>
          <label htmlFor="cap-email" style={labelStyle}>E-mail *</label>
          <input id="cap-email" style={inputStyle} type="email" autoComplete="email" required {...campo('email')} />
        </div>
      </div>
      <div className="two-col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        <div>
          <label htmlFor="cap-tipo" style={labelStyle}>Tipo do imóvel *</label>
          <select id="cap-tipo" style={{ ...inputStyle, appearance: 'none', cursor: 'pointer' }} required {...campo('tipo')}>
            <option value="">Selecione</option>
            {TIPOS.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="cap-local" style={labelStyle}>Cidade / bairro *</label>
          <input id="cap-local" style={inputStyle} placeholder="Ex.: Gamboa, Garopaba" required {...campo('local')} />
        </div>
      </div>
      <div>
        <label htmlFor="cap-valor" style={labelStyle}>Valor pretendido (opcional)</label>
        <input id="cap-valor" style={inputStyle} inputMode="decimal" placeholder="Ex.: R$ 850.000" {...campo('valor')} />
      </div>
      <div>
        <label htmlFor="cap-msg" style={labelStyle}>Mensagem (opcional)</label>
        <textarea id="cap-msg" style={{ ...inputStyle, resize: 'vertical', minHeight: 90 }} placeholder="Conte um pouco sobre o imóvel" {...campo('mensagem')} />
      </div>
      {/* campo invisível contra robôs */}
      <div aria-hidden="true" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' }}>
        <input type="text" tabIndex={-1} autoComplete="off" {...campo('empresa')} />
      </div>
      {erro && <div role="alert" style={{ fontSize: 14, color: '#F0A0A0' }}>{erro}</div>}
      <button
        type="submit"
        disabled={enviando}
        style={{ background: '#E8B23A', color: '#0A1430', border: 'none', borderRadius: 12, padding: 16, fontSize: 15, fontWeight: 600, cursor: enviando ? 'wait' : 'pointer', opacity: enviando ? 0.7 : 1, fontFamily: "'Jost',sans-serif" }}
      >
        {enviando ? 'Enviando…' : 'Quero uma avaliação gratuita'}
      </button>
      <p style={{ fontSize: 12.5, color: 'rgba(255,255,255,.5)', textAlign: 'center' }}>
        Seus dados são usados só para o contato sobre o seu imóvel.
      </p>
    </form>
  )
}
