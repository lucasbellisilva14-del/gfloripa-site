// Rastreamento via Google Tag Manager (contêiner da Nagamboa). As tags do
// Google Ads e GA4 ficam configuradas no GTM por quem cuida do tráfego; o
// site só empurra eventos para o dataLayer.
export const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID || 'GTM-TFSJCXG'

// Pixel da Meta instalado direto no código (não no GTM: os dois juntos
// contariam em dobro).
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || '894762695348374'

// Nome do evento que dispara a conversão "Formulário enviado" no GTM
// (acionador "Nagamboa | Formulário enviado com sucesso"). Mudar aqui exige
// mudar o acionador lá.
export const EVENTO_LEAD = 'nagamboa_lead_submit_success'

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[]
    fbq?: (...args: unknown[]) => void
  }
}

// Eventos padrão da Meta correspondentes aos nossos (os que importam para
// otimizar campanhas); os demais vão só para o GTM
const EVENTOS_META: Record<string, { evento: string; params?: Record<string, unknown> }> = {
  captacao_enviada: { evento: 'Lead', params: { content_category: 'captacao_proprietario' } },
  alerta_criado: { evento: 'Subscribe', params: { content_category: 'alerta_imoveis' } },
  favorito_adicionado: { evento: 'AddToWishlist' },
}

function metaTrack(evento: string, params?: Record<string, unknown>) {
  try {
    window.fbq?.('track', evento, params)
  } catch {
    // rastreamento nunca pode quebrar a experiência
  }
}

export function trackEvent(name: string, params?: Record<string, unknown>) {
  try {
    window.dataLayer = window.dataLayer || []
    window.dataLayer.push({ event: name, ...params })
  } catch {
    // rastreamento nunca pode quebrar a experiência
  }
  const meta = EVENTOS_META[name]
  if (meta) metaTrack(meta.evento, { ...meta.params, ...(typeof params?.codigo === 'string' ? { content_ids: [params.codigo] } : {}) })
}

// Conversão principal: lead enviado (formulário do imóvel ou Laís)
export function trackLead(origem: 'formulario' | 'lia', codigo?: string) {
  trackEvent(EVENTO_LEAD, { lead_origem: origem, imovel_codigo: codigo })
  metaTrack('Lead', { content_category: origem === 'lia' ? 'lead_lais' : 'lead_formulario', ...(codigo ? { content_ids: [codigo] } : {}) })
}

export function trackWhatsapp(origem: string) {
  trackEvent('whatsapp_aberto', { origem })
  metaTrack('Contact', { content_category: origem })
}
