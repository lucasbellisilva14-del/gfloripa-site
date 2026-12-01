// Limpeza automática (retenção) das conversas brutas. O gestor escolhe o
// prazo; o que passa dele tem o texto da conversa trocado por um aviso e as
// mensagens do WhatsApp apagadas. Fichas, análises (resumo, temperatura,
// próximos passos) e lembretes ficam. Roda no máximo uma vez por dia, puxada
// pelo pulso da ponte do WhatsApp e pela tela inicial do painel.

import type { PainelDb } from './db'
import { MARCA_TEXTO_APAGADO } from './tipos'

export const OPCOES_RETENCAO = [0, 90, 180, 365] as const // 0 = desligada
const CHAVE_DIAS = 'retencao_dias'
const CHAVE_ULTIMA = 'limpeza_ultima'
const DIA = 86_400_000

export type ResultadoLimpeza = { em: string; antes_de: string; conversas: number; mensagens: number }

export function normalizarRetencao(v: unknown): number {
  const n = Number(v)
  return (OPCOES_RETENCAO as readonly number[]).includes(n) ? n : 0
}

export async function obterRetencaoDias(db: PainelDb): Promise<number> {
  return normalizarRetencao(await db.obterConfig(CHAVE_DIAS).catch(() => null))
}

export async function salvarRetencaoDias(db: PainelDb, dias: number): Promise<void> {
  await db.salvarConfig(CHAVE_DIAS, String(normalizarRetencao(dias)))
}

export async function obterUltimaLimpeza(db: PainelDb): Promise<ResultadoLimpeza | null> {
  const bruto = await db.obterConfig(CHAVE_ULTIMA).catch(() => null)
  if (!bruto) return null
  try {
    return JSON.parse(bruto) as ResultadoLimpeza
  } catch {
    return null
  }
}

export function marcadorApagado(agora: Date, dias: number): string {
  const data = agora.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
  return `${MARCA_TEXTO_APAGADO} em ${data} pela limpeza automática (conversas com mais de ${dias} dias). A análise continua guardada.]`
}

// Limpa já, com o prazo dado. Grava o resultado para a tela mostrar.
export async function limparAgora(db: PainelDb, dias: number, agora = new Date()): Promise<ResultadoLimpeza> {
  const antes = new Date(agora.getTime() - dias * DIA).toISOString()
  const r = await db.limparDadosAntigos(antes, marcadorApagado(agora, dias))
  const resultado: ResultadoLimpeza = { em: agora.toISOString(), antes_de: antes, ...r }
  await db.salvarConfig(CHAVE_ULTIMA, JSON.stringify(resultado))
  return resultado
}

// Versão automática: só se a retenção estiver ligada e a última limpeza
// tiver mais de um dia. Marca o horário antes de limpar para dois pulsos
// seguidos não rodarem juntos.
export async function limpezaAutomatica(db: PainelDb, agora = new Date()): Promise<ResultadoLimpeza | null> {
  const dias = await obterRetencaoDias(db)
  if (!dias) return null
  const ultima = await obterUltimaLimpeza(db)
  if (ultima && agora.getTime() - Date.parse(ultima.em) < DIA) return null
  await db.salvarConfig(CHAVE_ULTIMA, JSON.stringify({ ...(ultima ?? { antes_de: '', conversas: 0, mensagens: 0 }), em: agora.toISOString() }))
  return limparAgora(db, dias, agora)
}
