// Envio dos formulários de lead do site (lado do navegador). Junta a URL e os
// parâmetros de campanha e traduz a resposta da rota em três situações:
// registrado no CRM, CRM indisponível (oferece WhatsApp) ou dado inválido.

export type ResultadoLead =
  | { status: 'ok' }
  | { status: 'whatsapp'; whatsapp: string }
  | { status: 'invalido'; error: string }

const WHATSAPP_GERAL = '5548984727799'

export async function enviarLead(rota: string, dados: Record<string, unknown>): Promise<ResultadoLead> {
  const params = new URLSearchParams(window.location.search)
  try {
    const res = await fetch(rota, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...dados,
        url: window.location.href,
        gclid: params.get('gclid') ?? '',
        utm_source: params.get('utm_source') ?? '',
        utm_medium: params.get('utm_medium') ?? '',
        utm_campaign: params.get('utm_campaign') ?? '',
      }),
    })
    const data = await res.json().catch(() => null)
    if (res.status === 400) return { status: 'invalido', error: data?.error ?? 'Verifique os dados e tente novamente' }
    if (res.ok && data?.ok) return { status: 'ok' }
    return { status: 'whatsapp', whatsapp: data?.whatsapp ?? WHATSAPP_GERAL }
  } catch {
    return { status: 'whatsapp', whatsapp: WHATSAPP_GERAL }
  }
}

export function linkWhatsapp(numero: string, texto: string): string {
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`
}
