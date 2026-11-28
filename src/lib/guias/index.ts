import type { Guia } from './tipos'
import { contarPalavras } from './markdown'
import { praiaDaGamboa } from './artigos/praia-da-gamboa-garopaba'
import { baleiaFranca } from './artigos/baleia-franca-garopaba'
import { comprarTerreno } from './artigos/comprar-terreno-em-loteamento'
import { morarEmGaropaba } from './artigos/morar-em-garopaba'
import { investirTemporada } from './artigos/investir-imovel-temporada-garopaba'
import { financiamento } from './artigos/financiamento-imobiliario-passo-a-passo'
import { itbiEscrituraRegistro } from './artigos/itbi-escritura-registro-custos-santa-catarina'
import { bairrosDeGaropaba } from './artigos/bairros-de-garopaba'

export type { Guia, Pergunta } from './tipos'

export const SITE_URL = 'https://www.nagamboaimoveis.com.br'

// Ordem de exibição no índice /guias
export const GUIAS: Guia[] = [
  praiaDaGamboa,
  bairrosDeGaropaba,
  morarEmGaropaba,
  baleiaFranca,
  comprarTerreno,
  investirTemporada,
  financiamento,
  itbiEscrituraRegistro,
]

export function getGuia(slug: string): Guia | undefined {
  return GUIAS.find((g) => g.slug === slug)
}

export function palavrasDoGuia(g: Guia): number {
  return contarPalavras(g.corpo) + g.faq.reduce((n, f) => n + contarPalavras(`${f.pergunta} ${f.resposta}`), 0)
}

/** Minutos de leitura, a ~200 palavras por minuto */
export function tempoDeLeitura(g: Guia): number {
  return Math.max(1, Math.round(palavrasDoGuia(g) / 200))
}

export function urlDoGuia(g: Guia): string {
  return `${SITE_URL}/guias/${g.slug}`
}

export function formatarData(iso: string): string {
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d)).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}
