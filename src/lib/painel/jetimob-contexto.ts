// O que o CRM Jetimob já sabe do cliente, para a I.A. analisar a conversa
// com o registro oficial da imobiliária: oportunidades abertas (funil, etapa,
// se está parada), a linha do tempo recente (notas e atividades) e os imóveis
// já favoritados. Tudo pelo MCP com o login do corretor, só leitura.
//
// Nunca pode atrasar ou derrubar a análise: tem prazo curto e, em qualquer
// falha, a análise segue sem esse bloco.

import type { PainelDb } from './db'
import { buscarNoJetimob, lerJson, type OportunidadeJetimob } from './jetimob-acoes'
import { estadoConexao, usarFerramentas } from './jetimob-mcp'

export type EventoLinhaDoTempo = { data: string | null; atividade: boolean; texto: string; situacao: string | null; imoveis: string[] }

export type ContextoJetimob = {
  oportunidades: { id: number; funil: string; etapa: string; parada: boolean; responsavel: string | null }[]
  eventos: EventoLinhaDoTempo[]
  favoritos: string[]
}

const PRAZO_MS = Number(process.env.PAINEL_JETIMOB_CONTEXTO_MS ?? 12_000)
const MAX_EVENTOS = 10

// ---- funções puras (testadas) -----------------------------------------------

export function htmlParaTexto(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim()
}

const cortar = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 3).trimEnd()}...` : s)

type EventoBruto = {
  isActivity?: boolean
  text?: string | null
  title?: string | null
  subject?: string | null
  dateLabel?: string | null
  date?: string | null
  createdAt?: string | null
  conclusionAt?: string | null
  cancelReason?: string | null
  propertyCodes?: string[] | null
}

// Linha do tempo da oportunidade (oportunidades_notas_listar) ou da pessoa
// (pessoas_notas_listar) no formato curto que vai para o prompt.
export function lerEventos(bruto: unknown): EventoLinhaDoTempo[] {
  const itens = (bruto as { items?: EventoBruto[]; data?: EventoBruto[] } | null)?.items ?? (bruto as { data?: EventoBruto[] } | null)?.data ?? (Array.isArray(bruto) ? (bruto as EventoBruto[]) : [])
  const saida: EventoLinhaDoTempo[] = []
  for (const e of itens) {
    const atividade = Boolean(e.isActivity)
    const corpo = htmlParaTexto(e.text ?? '')
    const titulo = (e.subject ?? e.title ?? '').trim()
    const texto = atividade ? [titulo, corpo].filter(Boolean).join(': ') : corpo || titulo
    if (!texto) continue
    const situacao = !atividade ? null : e.cancelReason ? 'cancelada' : e.conclusionAt ? 'concluída' : 'pendente'
    saida.push({
      data: e.dateLabel ?? (e.date ?? e.createdAt ?? null)?.slice(0, 10) ?? null,
      atividade,
      texto: cortar(texto.replace(/\n+/g, ' / '), 280),
      situacao,
      imoveis: (e.propertyCodes ?? []).filter(Boolean),
    })
  }
  return saida
}

// Códigos dos favoritos (oportunidades_imoveis_favoritos_listar). O formato
// exato não é documentado; aceita os nomes de campo mais prováveis.
export function lerFavoritos(bruto: unknown): string[] {
  const itens = (bruto as { items?: Record<string, unknown>[]; data?: Record<string, unknown>[] } | null)?.items ?? (bruto as { data?: Record<string, unknown>[] } | null)?.data ?? []
  const codigos: string[] = []
  for (const it of itens) {
    const c = it.code ?? it.codigo ?? it.reference ?? it.referencia ?? (it.property as Record<string, unknown> | undefined)?.code
    if (typeof c === 'string' && c.trim()) codigos.push(c.trim().toUpperCase())
  }
  return [...new Set(codigos)]
}

// Bloco de texto que entra no prompt da análise.
export function linhasDoContexto(c: ContextoJetimob): string[] {
  const linhas: string[] = []
  if (!c.oportunidades.length) linhas.push('- Sem oportunidade aberta no CRM para este cliente.')
  for (const o of c.oportunidades) {
    linhas.push(`- Oportunidade aberta no ${o.funil}, etapa "${o.etapa}"${o.parada ? ' (marcada como PARADA no CRM)' : ''}${o.responsavel ? `, responsável ${o.responsavel}` : ''}.`)
  }
  if (c.favoritos.length) linhas.push(`- Imóveis já favoritados para o cliente no CRM: ${c.favoritos.join(', ')}.`)
  if (c.eventos.length) {
    linhas.push('- Linha do tempo recente no CRM (mais recente primeiro):')
    for (const e of c.eventos) {
      const tipo = e.atividade ? `Atividade ${e.situacao ?? ''}`.trim() : 'Nota'
      const imoveis = e.imoveis.length ? ` [imóveis: ${e.imoveis.join(', ')}]` : ''
      linhas.push(`  · ${e.data ?? 's/ data'} ${tipo}: ${e.texto}${imoveis}`)
    }
  }
  return linhas
}

// ---- consulta -------------------------------------------------------------------

function comPrazo<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(null), ms)
    p.then(
      (v) => {
        clearTimeout(t)
        resolve(v)
      },
      (err) => {
        clearTimeout(t)
        console.warn('Painel: contexto do Jetimob indisponível:', (err as Error).message)
        resolve(null)
      }
    )
  })
}

async function consultar(db: PainelDb, corretorId: number, cliente: { nome: string; telefone: string | null; email: string | null }): Promise<ContextoJetimob | null> {
  const busca = await buscarNoJetimob(db, corretorId, cliente)
  const pessoa = busca.pessoas[0] ?? null
  if (!pessoa && !busca.oportunidades.length) return null
  // no máximo duas oportunidades: as que não estão paradas primeiro
  const ops: OportunidadeJetimob[] = [...busca.oportunidades].sort((a, b) => Number(a.parada) - Number(b.parada)).slice(0, 2)
  return usarFerramentas(db, corretorId, async (ferramenta) => {
    const eventos: EventoLinhaDoTempo[] = []
    const favoritos: string[] = []
    for (const o of ops) {
      const rn = await ferramenta('oportunidades_notas_listar', { opportunity_id: o.id })
      if (!rn.erro) eventos.push(...lerEventos(lerJson(rn)))
      const rf = await ferramenta('oportunidades_imoveis_favoritos_listar', { opportunity_id: o.id })
      if (!rf.erro) favoritos.push(...lerFavoritos(lerJson(rf)))
    }
    if (!ops.length && pessoa) {
      const rp = await ferramenta('pessoas_notas_listar', { person_id: pessoa.id, per_page: MAX_EVENTOS })
      if (!rp.erro) eventos.push(...lerEventos(lerJson(rp)))
    }
    return {
      oportunidades: ops.map((o) => ({ id: o.id, funil: o.funil.nome, etapa: o.etapa.nome, parada: o.parada, responsavel: o.responsavel })),
      eventos: eventos.slice(0, MAX_EVENTOS),
      favoritos: [...new Set(favoritos)],
    }
  })
}

// Contexto do CRM, ou null quando o corretor não conectou o Jetimob, o
// cliente não é achado, ou o Jetimob não responde a tempo.
export async function contextoJetimob(
  db: PainelDb,
  corretorId: number,
  cliente: { nome: string; telefone: string | null; email: string | null },
  prazoMs = PRAZO_MS
): Promise<ContextoJetimob | null> {
  if (!cliente.telefone && !cliente.email && !cliente.nome.trim().includes(' ')) return null
  const { conectado } = await estadoConexao(db, corretorId).catch(() => ({ conectado: false }))
  if (!conectado) return null
  return comPrazo(consultar(db, corretorId, cliente), prazoMs)
}

// Só os favoritos (para a sugestão de imóveis), com prazo curto.
export async function favoritosNoJetimob(db: PainelDb, corretorId: number, cliente: { nome: string; telefone: string | null; email: string | null }, prazoMs = 10_000): Promise<string[] | null> {
  const { conectado } = await estadoConexao(db, corretorId).catch(() => ({ conectado: false }))
  if (!conectado) return null
  return comPrazo(
    (async () => {
      const busca = await buscarNoJetimob(db, corretorId, cliente)
      if (!busca.oportunidades.length) return []
      return usarFerramentas(db, corretorId, async (ferramenta) => {
        const codigos: string[] = []
        for (const o of busca.oportunidades.slice(0, 3)) {
          const r = await ferramenta('oportunidades_imoveis_favoritos_listar', { opportunity_id: o.id })
          if (!r.erro) codigos.push(...lerFavoritos(lerJson(r)))
        }
        return [...new Set(codigos)]
      })
    })(),
    prazoMs
  )
}
