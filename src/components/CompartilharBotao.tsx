'use client'

import { trackEvent } from '@/lib/gtag'

// Compartilhar o imóvel: menu nativo do aparelho quando existe (celulares),
// senão abre o WhatsApp com o título e o link prontos
export default function CompartilharBotao({ titulo, url, codigo }: { titulo: string; url: string; codigo: string }) {
  async function compartilhar() {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: titulo, text: titulo, url })
        trackEvent('imovel_compartilhado', { codigo, metodo: 'nativo' })
        return
      } catch (err) {
        // usuário fechou o menu: não abre o WhatsApp por cima
        if (err instanceof DOMException && err.name === 'AbortError') return
      }
    }
    trackEvent('imovel_compartilhado', { codigo, metodo: 'whatsapp' })
    window.open(`https://wa.me/?text=${encodeURIComponent(`${titulo}\n${url}`)}`, '_blank', 'noopener,noreferrer')
  }

  return (
    <button
      type="button"
      onClick={compartilhar}
      style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, flex: 1, minHeight: 44, background: 'transparent', border: '1.5px solid rgba(255,255,255,.22)', color: '#fff', borderRadius: 12, padding: '10px 14px', fontSize: 14, cursor: 'pointer', fontFamily: "'Jost',sans-serif" }}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="18" cy="5" r="3" />
        <circle cx="6" cy="12" r="3" />
        <circle cx="18" cy="19" r="3" />
        <path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />
      </svg>
      Compartilhar
    </button>
  )
}
