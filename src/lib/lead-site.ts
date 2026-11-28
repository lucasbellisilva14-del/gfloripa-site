// Utilidades comuns às rotas de lead do site (captação de proprietário,
// alerta de imóveis): leitura do corpo, validação dos campos de contato e
// limpeza dos textos livres antes de irem para o CRM.

// WhatsApp geral da imobiliária, usado como alternativa quando o CRM falha
export const WHATSAPP_GERAL = '5548984727799'

export type Contato = { nome: string; telefone: string; email: string }

export type Rastreio = {
  url?: string
  gclid?: string
  utm_source?: string
  utm_medium?: string
  utm_campaign?: string
}

// Texto livre: sem caracteres de controle, espaços normalizados, tamanho limitado
export function limpar(valor: unknown, max = 200): string {
  if (typeof valor !== 'string') return ''
  return valor
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim()
    .slice(0, max)
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

// Devolve o contato validado ou a mensagem de erro para o usuário
export function validarContato(body: Record<string, unknown>): Contato | string {
  const nome = limpar(body.nome, 120)
  const telefone = limpar(body.telefone, 30)
  const email = limpar(body.email, 160)
  if (!nome || !telefone || !email) return 'Preencha nome, WhatsApp e e-mail'
  const digitos = telefone.replace(/\D/g, '')
  if (digitos.length < 10 || digitos.length > 13) return 'Informe um WhatsApp válido, com DDD'
  if (!EMAIL_RE.test(email)) return 'Informe um e-mail válido'
  return { nome, telefone, email }
}

export function lerRastreio(body: Record<string, unknown>): Rastreio {
  return {
    url: limpar(body.url, 500) || undefined,
    gclid: limpar(body.gclid, 200) || undefined,
    utm_source: limpar(body.utm_source, 100) || undefined,
    utm_medium: limpar(body.utm_medium, 100) || undefined,
    utm_campaign: limpar(body.utm_campaign, 100) || undefined,
  }
}

export async function lerCorpo(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await request.json()
    return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null
  } catch {
    return null
  }
}
