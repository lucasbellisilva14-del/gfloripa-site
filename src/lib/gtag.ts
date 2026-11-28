// Rastreamento via Google Tag Manager (contêiner da Nagamboa). As tags do
// Google Ads, GA4 e pixels ficam configuradas no GTM por quem cuida do
// tráfego; o site só empurra eventos para o dataLayer.
export const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID || 'GTM-TFSJCXG'

// Nome do evento que dispara a conversão "Formulário enviado" no GTM
// (acionador "Nagamboa | Formulário enviado com sucesso"). Mudar aqui exige
// mudar o acionador lá.
export const EVENTO_LEAD = 'nagamboa_lead_submit_success'

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[]
  }
}

export function trackEvent(name: string, params?: Record<string, unknown>) {
  try {
    window.dataLayer = window.dataLayer || []
    window.dataLayer.push({ event: name, ...params })
  } catch {
    // rastreamento nunca pode quebrar a experiência
  }
}

// Conversão principal: lead enviado (formulário do imóvel ou Laís)
export function trackLead(origem: 'formulario' | 'lia', codigo?: string) {
  trackEvent(EVENTO_LEAD, { lead_origem: origem, imovel_codigo: codigo })
}

export function trackWhatsapp(origem: string) {
  trackEvent('whatsapp_aberto', { origem })
}
