// Visão do gestor a partir do CRM: o funil real de cada corretor no Jetimob
// (abertas por etapa, paradas, sem próxima atividade) e de onde vêm os leads
// (origens dos últimos 30 dias, quantos viraram oportunidade). Lido pelo MCP
// com o login do gestor, que enxerga a imobiliária toda, e guardado por uma
// hora: são muitas chamadas e os números não mudam a cada minuto.

import type { PainelDb } from './db'
import { lerJson, type FunilBruto } from './jetimob-acoes'
import { estadoConexao, usarFerramentas, type ResultadoFerramenta } from './jetimob-mcp'
import { hojeSP, somarDias } from './jetimob-carteira'

export type LinhaCorretor = {
  responsavel: string
  abertas: number
  paradas: number
  semAgendamento: number
  porEtapa: Record<string, number> // só do Funil de Venda
}

export type LinhaOrigem = { origem: string; leads: number; viraramOportunidade: number; naoResolvidos: number }

export type EquipeJetimob = {
  atualizado_em: string
  etapasVenda: string[]
  funis: { nome: string; abertas: number }[]
  corretores: LinhaCorretor[]
  origens: LinhaOrigem[]
  leadsNoPeriodo: number
  amostra: boolean // true quando alguma lista veio cortada pela paginação
  avisos: string[]
}

const CHAVE = 'jetimob_equipe'
const VALIDADE_MIN = 60
const MAX_PAGINAS = 5

type ItemBruto = { opportunityId: number; responsible?: string | null; responsibleId?: number | null }
type ColunaBruta = { stepId: number; name: string; total?: number; items?: ItemBruto[] }

// ---- funções puras (testadas) -----------------------------------------------

export type OportunidadeEquipe = { id: number; responsavel: string; etapa: string }

export function lerColunas(bruto: unknown): { itens: OportunidadeEquipe[]; total: number } {
  const colunas = (bruto as { columns?: ColunaBruta[] } | null)?.columns ?? []
  const itens: OportunidadeEquipe[] = []
  let total = 0
  for (const c of colunas) {
    total += typeof c.total === 'number' ? c.total : (c.items ?? []).length
    for (const it of c.items ?? []) itens.push({ id: it.opportunityId, responsavel: it.responsible?.trim() || 'Sem responsável', etapa: c.name })
  }
  return { itens, total }
}

export const ehFunilDeVenda = (nome: string) => {
  const n = nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  return n.includes('venda') && !n.includes('esteira') && !n.includes('pos')
}

export function agruparPorCorretor(
  abertas: { funil: string; itens: OportunidadeEquipe[] }[],
  paradas: Set<number>,
  semAgendamento: Set<number>
): LinhaCorretor[] {
  const porNome = new Map<string, LinhaCorretor>()
  for (const { funil, itens } of abertas) {
    for (const o of itens) {
      const l = porNome.get(o.responsavel) ?? { responsavel: o.responsavel, abertas: 0, paradas: 0, semAgendamento: 0, porEtapa: {} }
      l.abertas++
      if (paradas.has(o.id)) l.paradas++
      if (semAgendamento.has(o.id)) l.semAgendamento++
      if (ehFunilDeVenda(funil)) l.porEtapa[o.etapa] = (l.porEtapa[o.etapa] ?? 0) + 1
      porNome.set(o.responsavel, l)
    }
  }
  return [...porNome.values()].sort((a, b) => b.abertas - a.abertas)
}

type LeadBruto = Record<string, unknown>
const nomeDe = (v: unknown): string | null =>
  typeof v === 'string' && v.trim() ? v.trim() : v && typeof v === 'object' && typeof (v as { name?: unknown }).name === 'string' ? (v as { name: string }).name : null

export function agruparOrigens(leads: LeadBruto[]): LinhaOrigem[] {
  const porOrigem = new Map<string, LinhaOrigem>()
  for (const l of leads) {
    const origem = nomeDe(l.source) ?? nomeDe(l.origin) ?? nomeDe(l.sourceName) ?? 'Não informado'
    const linha = porOrigem.get(origem) ?? { origem, leads: 0, viraramOportunidade: 0, naoResolvidos: 0 }
    linha.leads++
    if (l.opportunityId ?? l.opportunity_id ?? l.hasOpportunity ?? l.isOpportunity) linha.viraramOportunidade++
    const status = l.status ?? l.statusId
    if (status === 1 || status === '1' || (typeof status === 'string' && /nao|não/i.test(status))) linha.naoResolvidos++
    porOrigem.set(origem, linha)
  }
  return [...porOrigem.values()].sort((a, b) => b.leads - a.leads)
}

// ---- consulta e cache -----------------------------------------------------------

type Ferramenta = (nome: string, argumentos: Record<string, unknown>) => Promise<ResultadoFerramenta>

// Todas as páginas de uma listagem de oportunidades (até MAX_PAGINAS), sem
// repetir ids; avisa quando parou antes de acabar.
async function todasAsPaginas(ferramenta: Ferramenta, args: Record<string, unknown>): Promise<{ itens: OportunidadeEquipe[]; total: number; cortada: boolean } | null> {
  const vistos = new Map<number, OportunidadeEquipe>()
  let total = 0
  for (let page = 1; page <= MAX_PAGINAS; page++) {
    const r = await ferramenta('oportunidades_listar', { ...args, page })
    if (r.erro) return page === 1 ? null : { itens: [...vistos.values()], total, cortada: true }
    const lido = lerColunas(lerJson(r))
    total = Math.max(total, lido.total)
    const antes = vistos.size
    for (const o of lido.itens) vistos.set(o.id, o)
    if (vistos.size === antes || vistos.size >= total) break
  }
  return { itens: [...vistos.values()], total, cortada: vistos.size < total }
}

async function montar(db: PainelDb, gestorId: number): Promise<EquipeJetimob> {
  return usarFerramentas(db, gestorId, async (ferramenta) => {
    const avisos: string[] = []
    let amostra = false
    const rf = await ferramenta('oportunidades_funis_listar', {})
    const funis = ((lerJson(rf) as { items?: FunilBruto[] } | null)?.items ?? [])
    const abertas: { funil: string; itens: OportunidadeEquipe[] }[] = []
    const totais: { nome: string; abertas: number }[] = []
    const paradas = new Set<number>()
    const semAg = new Set<number>()
    let etapasVenda: string[] = []
    for (const f of funis) {
      const base = { funil: String(f.id), status: 'abertas' }
      const a = await todasAsPaginas(ferramenta, base)
      if (!a) {
        avisos.push(`Não consegui ler o ${f.name}.`)
        continue
      }
      amostra ||= a.cortada
      abertas.push({ funil: f.name, itens: a.itens })
      totais.push({ nome: f.name, abertas: a.total })
      if (ehFunilDeVenda(f.name) && !etapasVenda.length) etapasVenda = (f.steps ?? []).map((s) => s.name)
      const p = await todasAsPaginas(ferramenta, { ...base, atualizacao: 'estagnadas' })
      p?.itens.forEach((o) => paradas.add(o.id))
      const s = await todasAsPaginas(ferramenta, { ...base, agendamento: 'sem_agendamento' })
      s?.itens.forEach((o) => semAg.add(o.id))
    }

    // leads dos últimos 30 dias, página a página
    const hoje = hojeSP()
    const leads: LeadBruto[] = []
    for (let page = 1; page <= 10; page++) {
      const r = await ferramenta('leads_listar', { criado_de: `${somarDias(hoje, -30)}T03:00:00.000Z`, criado_ate: `${somarDias(hoje, 1)}T02:59:59.999Z`, page })
      if (r.erro) {
        avisos.push(`Leads: ${r.texto.slice(0, 160)}`)
        break
      }
      const b = lerJson(r) as { items?: LeadBruto[]; hasNextPage?: boolean } | null
      leads.push(...(b?.items ?? []))
      if (!b?.hasNextPage) break
      if (page === 10) amostra = true
    }

    return {
      atualizado_em: new Date().toISOString(),
      etapasVenda,
      funis: totais,
      corretores: agruparPorCorretor(abertas, paradas, semAg),
      origens: agruparOrigens(leads),
      leadsNoPeriodo: leads.length,
      amostra,
      avisos,
    }
  })
}

export async function equipeGuardada(db: PainelDb): Promise<EquipeJetimob | null> {
  const bruto = await db.obterConfig(CHAVE).catch(() => null)
  if (!bruto) return null
  try {
    return JSON.parse(bruto) as EquipeJetimob
  } catch {
    return null
  }
}

// null quando o gestor não conectou o Jetimob.
export async function equipeJetimob(db: PainelDb, gestorId: number, forcar = false): Promise<EquipeJetimob | null> {
  const { conectado } = await estadoConexao(db, gestorId).catch(() => ({ conectado: false }))
  if (!conectado) return null
  const guardada = await equipeGuardada(db)
  if (!forcar && guardada && Date.now() - new Date(guardada.atualizado_em).getTime() < VALIDADE_MIN * 60_000) return guardada
  const nova = await montar(db, gestorId)
  await db.salvarConfig(CHAVE, JSON.stringify(nova)).catch((err) => console.error('[painel] guardar equipe Jetimob', err))
  return nova
}

// Itens da pauta da reunião a partir do retrato guardado do Jetimob.
export function pautaJetimob(e: EquipeJetimob): string[] {
  const itens: string[] = []
  const reais = e.corretores.filter((c) => c.responsavel !== 'Sem responsável')
  const paradas = reais.reduce((s, c) => s + c.paradas, 0)
  const semAg = reais.reduce((s, c) => s + c.semAgendamento, 0)
  if (paradas || semAg) {
    const pior = [...reais].sort((a, b) => b.paradas + b.semAgendamento - (a.paradas + a.semAgendamento))[0]
    itens.push(`Funil no Jetimob: ${paradas} oportunidade(s) parada(s) e ${semAg} sem próxima atividade. Maior volume com ${pior.responsavel} (${pior.paradas} parada(s), ${pior.semAgendamento} sem atividade): combinar uma limpeza do funil.`)
  }
  const semDono = e.corretores.find((c) => c.responsavel === 'Sem responsável')
  if (semDono?.abertas) itens.push(`${semDono.abertas} oportunidade(s) aberta(s) sem responsável no Jetimob: distribuir.`)
  const naoResolvidos = e.origens.reduce((s, o) => s + o.naoResolvidos, 0)
  if (naoResolvidos) itens.push(`${naoResolvidos} lead(s) dos últimos 30 dias ainda não resolvido(s) no Jetimob.`)
  const melhor = e.origens.filter((o) => o.leads >= 5).sort((a, b) => b.viraramOportunidade / b.leads - a.viraramOportunidade / a.leads)[0]
  if (melhor) itens.push(`Origem que mais converte: ${melhor.origem} (${melhor.viraramOportunidade} de ${melhor.leads} leads viraram oportunidade).`)
  return itens
}
