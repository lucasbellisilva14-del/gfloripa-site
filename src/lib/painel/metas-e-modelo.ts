// Configurações do gestor guardadas em painel_config: metas semanais da
// equipe e qual modelo da I.A. faz as análises do dia a dia.

import type { PainelDb } from './db'
import { estimarCustoUsd, modeloAnalise } from './analise'

// ---- metas ----------------------------------------------------------------

export type Metas = {
  analises_semana: number | null // por corretor
  novos_clientes_semana: number | null // por corretor
}

const CHAVE_METAS = 'metas_equipe'
const SEM_META: Metas = { analises_semana: null, novos_clientes_semana: null }

const inteiroOuNulo = (v: unknown): number | null => {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? Math.min(999, Math.round(n)) : null
}

export function normalizarMetas(bruto: unknown): Metas {
  if (!bruto || typeof bruto !== 'object') return { ...SEM_META }
  const b = bruto as Record<string, unknown>
  return { analises_semana: inteiroOuNulo(b.analises_semana), novos_clientes_semana: inteiroOuNulo(b.novos_clientes_semana) }
}

export async function obterMetas(db: PainelDb): Promise<Metas> {
  const bruto = await db.obterConfig(CHAVE_METAS).catch(() => null)
  if (!bruto) return { ...SEM_META }
  try {
    return normalizarMetas(JSON.parse(bruto))
  } catch {
    return { ...SEM_META }
  }
}

export async function salvarMetas(db: PainelDb, metas: Metas): Promise<void> {
  await db.salvarConfig(CHAVE_METAS, JSON.stringify(metas))
}

// ---- modelo das análises ----------------------------------------------------

export type NivelModelo = 'padrao' | 'economico'

// O padrão é o modelo configurado no servidor (PAINEL_ANTHROPIC_MODEL, ou o
// Sonnet). O econômico é o Haiku: cerca de 20 vezes mais barato por token,
// com análise um pouco menos detalhada. O relatório da equipe usa sempre o
// padrão.
export const MODELO_ECONOMICO = 'claude-haiku-5-5'
const CHAVE_MODELO = 'modelo_analise'

export function idDoModelo(nivel: NivelModelo): string {
  return nivel === 'economico' ? MODELO_ECONOMICO : modeloAnalise()
}

export async function nivelDoModelo(db: PainelDb): Promise<NivelModelo> {
  const v = await db.obterConfig(CHAVE_MODELO).catch(() => null)
  return v === 'economico' ? 'economico' : 'padrao'
}

export async function modeloDasAnalises(db: PainelDb): Promise<string> {
  return idDoModelo(await nivelDoModelo(db))
}

export async function salvarNivelDoModelo(db: PainelDb, nivel: NivelModelo): Promise<void> {
  await db.salvarConfig(CHAVE_MODELO, nivel)
}

// Custo estimado de uma análise típica em cada modelo, a partir dos tokens
// médios das análises reais (as de demonstração não contam). Sem histórico,
// usa um tamanho típico de conversa.
export function custoPorAnalise(analises: { tokens_entrada: number; tokens_saida: number; demo: boolean }[]): { padrao: number; economico: number; base: number } {
  const reais = analises.filter((a) => !a.demo && a.tokens_entrada > 0).slice(0, 50)
  const entrada = reais.length ? reais.reduce((s, a) => s + a.tokens_entrada, 0) / reais.length : 6000
  const saida = reais.length ? reais.reduce((s, a) => s + a.tokens_saida, 0) / reais.length : 2500
  return {
    padrao: estimarCustoUsd(idDoModelo('padrao'), entrada, saida),
    economico: estimarCustoUsd(MODELO_ECONOMICO, entrada, saida),
    base: reais.length,
  }
}
