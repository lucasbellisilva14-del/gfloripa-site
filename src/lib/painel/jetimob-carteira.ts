// A carteira do corretor no Jetimob, num retrato só: leads novos ainda não
// resolvidos, oportunidades paradas, oportunidades sem nenhuma atividade
// marcada e a agenda (atrasadas, hoje e próximos dias). Lido pelo MCP com o
// login do corretor e guardado na config por alguns minutos, porque são
// dezenas de chamadas e a tela inicial não pode esperar por elas.
//
// Também faz a ponte entre lembretes do painel e atividades do Jetimob:
// concluir de um lado conclui do outro (casando por dia e assunto).

import type { PainelDb } from './db'
import { lerJson, mesmoTelefone, type FunilBruto } from './jetimob-acoes'
import { estadoConexao, usarFerramentas, type ResultadoFerramenta } from './jetimob-mcp'
import type { Cliente, Lembrete } from './tipos'

export type AtividadeJetimob = {
  id: number
  tipo: string
  assunto: string
  data: string // AAAA-MM-DD
  hora: string | null
  situacao: 'atrasada' | 'hoje' | 'futura' | 'concluida'
  pessoa: string | null
  pessoaId: number | null
  oportunidadeId: number | null
}

export type LeadJetimob = {
  id: number | string
  nome: string
  telefone: string | null
  email: string | null
  origem: string | null
  imovel: string | null
  criadoEm: string | null
  virouOportunidade: boolean
}

export type OportunidadeCarteira = {
  id: number
  nome: string
  telefone: string | null
  funil: string
  etapa: string
  naEtapaDesde: string | null
  criadaEm: string | null
  valorMax: number | null
  parada: boolean
  semAgendamento: boolean
}

export type CarteiraJetimob = {
  atualizado_em: string
  leadsNovos: LeadJetimob[]
  oportunidades: OportunidadeCarteira[] // paradas e/ou sem agendamento, sem repetição
  totalAbertas: number | null
  agenda: AtividadeJetimob[] // atrasadas dos últimos 30 dias, hoje e próximos 14 dias
  avisos: string[]
  // de quem é a carteira no Jetimob (null: não identificado, nada é lido)
  responsavel?: { id: number; nome: string } | null
}

const CHAVE = (corretorId: number) => `jetimob_carteira:${corretorId}`
export const VALIDADE_MIN = 15

// ---- funções puras (testadas) -----------------------------------------------

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()

export function dataBrParaIso(d: string | null | undefined): string | null {
  const m = (d ?? '').match(/^(\d{2})\/(\d{2})\/(\d{4})/)
  if (m) return `${m[3]}-${m[2]}-${m[1]}`
  const iso = (d ?? '').match(/^\d{4}-\d{2}-\d{2}/)
  return iso ? iso[0] : null
}

export const hojeSP = (agora = new Date()) => agora.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })

export function somarDias(iso: string, dias: number): string {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + dias)
  return d.toISOString().slice(0, 10)
}

type AtividadeBruta = {
  id: number
  type?: string
  subject?: string | null
  date?: string
  time?: string | null
  status?: string
  done?: boolean
  personName?: string | null
  personId?: number | null
  opportunityId?: number | null
}

export function lerAtividades(bruto: unknown, hoje: string): AtividadeJetimob[] {
  const itens = (bruto as { items?: AtividadeBruta[] } | null)?.items ?? []
  const saida: AtividadeJetimob[] = []
  for (const a of itens) {
    const data = dataBrParaIso(a.date)
    if (!data || typeof a.id !== 'number') continue
    const situacao: AtividadeJetimob['situacao'] = a.done ? 'concluida' : data < hoje ? 'atrasada' : data === hoje ? 'hoje' : 'futura'
    saida.push({
      id: a.id,
      tipo: a.type ?? 'Atividade',
      assunto: (a.subject ?? '').trim(),
      data,
      hora: a.time ?? null,
      situacao,
      pessoa: a.personName ?? null,
      pessoaId: a.personId ?? null,
      oportunidadeId: a.opportunityId ?? null,
    })
  }
  return saida
}

const texto = (v: unknown): string | null => {
  if (typeof v === 'string' && v.trim()) return v.trim()
  if (v && typeof v === 'object' && 'name' in v && typeof (v as { name: unknown }).name === 'string') return (v as { name: string }).name
  return null
}

// O formato dos itens de leads_listar não é documentado: aceita os nomes de
// campo mais prováveis.
export function lerLeads(bruto: unknown): LeadJetimob[] {
  const itens = (bruto as { items?: Record<string, unknown>[] } | null)?.items ?? []
  return itens.map((l) => {
    const fones = (l.phones as unknown[] | undefined) ?? []
    const emails = (l.emails as unknown[] | undefined) ?? []
    return {
      id: (l.id ?? l.inboxId ?? l.inbox_id) as number | string,
      nome: texto(l.name) ?? texto(l.fullName) ?? texto(l.full_name) ?? texto(l.personName) ?? 'Sem nome',
      telefone: texto(l.phone) ?? texto(fones[0]) ?? null,
      email: texto(l.email) ?? texto(emails[0]) ?? null,
      origem: texto(l.source) ?? texto(l.origin) ?? texto(l.sourceName) ?? null,
      imovel: texto(l.propertyCode) ?? texto(l.property_code) ?? texto((l.property as Record<string, unknown> | undefined)?.code) ?? null,
      criadoEm: texto(l.createdAt) ?? texto(l.created_at) ?? null,
      virouOportunidade: Boolean(l.opportunityId ?? l.opportunity_id ?? l.hasOpportunity ?? l.isOpportunity),
    }
  })
}

type ColunaBruta = {
  stepId: number
  name: string
  total?: number
  items?: { opportunityId: number; name: string; phone?: string | null; inStepSince?: string | null; createdAt?: string | null; maxValue?: number | null; isStagnant?: boolean }[]
}

export function lerOportunidades(funil: string, bruto: unknown, marca: { parada?: boolean; semAgendamento?: boolean }): OportunidadeCarteira[] {
  const colunas = (bruto as { columns?: ColunaBruta[] } | null)?.columns ?? []
  const saida: OportunidadeCarteira[] = []
  for (const c of colunas) {
    for (const it of c.items ?? []) {
      saida.push({
        id: it.opportunityId,
        nome: it.name,
        telefone: it.phone ?? null,
        funil,
        etapa: c.name,
        naEtapaDesde: it.inStepSince ?? null,
        criadaEm: it.createdAt ?? null,
        valorMax: typeof it.maxValue === 'number' ? it.maxValue : null,
        parada: Boolean(marca.parada || it.isStagnant),
        semAgendamento: Boolean(marca.semAgendamento),
      })
    }
  }
  return saida
}

export function totalDasColunas(bruto: unknown): number {
  const colunas = (bruto as { columns?: ColunaBruta[] } | null)?.columns ?? []
  return colunas.reduce((s, c) => s + (typeof c.total === 'number' ? c.total : (c.items ?? []).length), 0)
}

// Junta a mesma oportunidade vinda das duas listas (parada e sem agendamento).
export function juntarOportunidades(listas: OportunidadeCarteira[][]): OportunidadeCarteira[] {
  const porId = new Map<number, OportunidadeCarteira>()
  for (const o of listas.flat()) {
    const ja = porId.get(o.id)
    porId.set(o.id, ja ? { ...ja, parada: ja.parada || o.parada, semAgendamento: ja.semAgendamento || o.semAgendamento } : o)
  }
  // as duas coisas juntas primeiro, depois a mais antiga na etapa
  return [...porId.values()].sort(
    (a, b) => Number(b.parada && b.semAgendamento) - Number(a.parada && a.semAgendamento) || (a.naEtapaDesde ?? '9').localeCompare(b.naEtapaDesde ?? '9')
  )
}

// Mesmo compromisso: mesmo dia e assunto igual (ou um contém o outro).
export function mesmoAssunto(a: string, b: string): boolean {
  const x = semAcento(a)
  const y = semAcento(b)
  if (!x || !y) return false
  return x === y || (Math.min(x.length, y.length) >= 8 && (x.includes(y) || y.includes(x)))
}

export function atividadeDoLembrete(l: Pick<Lembrete, 'titulo' | 'data'>, atividades: AtividadeJetimob[], nomeCliente?: string | null): AtividadeJetimob | null {
  const dia = hojeSP(new Date(l.data))
  const doDia = atividades.filter((a) => a.data === dia)
  const porAssunto = doDia.find((a) => mesmoAssunto(a.assunto, l.titulo))
  if (porAssunto) return porAssunto
  // sem assunto parecido: mesmo dia, mesma hora e mesmo primeiro nome
  const hora = new Date(l.data).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })
  const primeiro = semAcento(nomeCliente ?? '').split(' ')[0]
  if (!primeiro || primeiro.length < 3) return null
  return doDia.find((a) => a.hora === hora && semAcento(a.pessoa ?? '').split(' ')[0] === primeiro) ?? null
}

// Cliente do painel que corresponde a um item do Jetimob (telefone primeiro,
// depois nome igual).
export function clienteDoPainel(clientes: Cliente[], item: { nome: string; telefone: string | null }): Cliente | null {
  if (item.telefone) {
    const c = clientes.find((x) => mesmoTelefone(x.telefone, item.telefone))
    if (c) return c
  }
  const n = semAcento(item.nome)
  return n.length >= 3 ? (clientes.find((x) => semAcento(x.nome) === n) ?? null) : null
}

// ---- consulta e cache -----------------------------------------------------------

type Ferramenta = (nome: string, argumentos: Record<string, unknown>) => Promise<ResultadoFerramenta>

async function lerAgenda(ferramenta: Ferramenta, hoje: string, avisos: string[], quem: string): Promise<AtividadeJetimob[]> {
  const saida: AtividadeJetimob[] = []
  for (let page = 1; page <= 6; page++) {
    const r = await ferramenta('atividades_listar', { start: somarDias(hoje, -30), end: somarDias(hoje, 14), attributed_to: quem, page })
    if (r.erro) {
      avisos.push(`Agenda: ${r.texto.slice(0, 160)}`)
      break
    }
    const bruto = lerJson(r) as { hasNextPage?: boolean } | null
    saida.push(...lerAtividades(bruto, hoje))
    if (!bruto?.hasNextPage) break
  }
  return saida
}

async function montarCarteira(db: PainelDb, corretorId: number): Promise<CarteiraJetimob> {
  const hoje = hojeSP()
  const { identidadeJetimob, avisoIdentidade, filtroLeads, filtroResponsavel } = await import('./jetimob-usuario')
  const corretor = await db.obterCorretor(corretorId).catch(() => null)
  const id = await identidadeJetimob(db, corretorId)
  const aviso = avisoIdentidade(id, corretor?.nome ?? 'o corretor')
  const vazia = { atualizado_em: new Date().toISOString(), leadsNovos: [], oportunidades: [], totalAbertas: null, agenda: [], avisos: aviso ? [aviso] : [], responsavel: null }
  if (!id.usuario) return vazia
  const u = id.usuario
  return usarFerramentas(db, corretorId, async (ferramenta) => {
    const avisos: string[] = aviso ? [aviso] : []
    const agenda = await lerAgenda(ferramenta, hoje, avisos, filtroResponsavel(u))

    let leadsNovos: LeadJetimob[] = []
    const rl = await ferramenta('leads_listar', { responsavel: filtroLeads(u), status: '1' })
    if (rl.erro) avisos.push(`Leads: ${rl.texto.slice(0, 160)}`)
    else leadsNovos = lerLeads(lerJson(rl))

    const rf = await ferramenta('oportunidades_funis_listar', {})
    const funis = ((lerJson(rf) as { items?: FunilBruto[] } | null)?.items ?? [])
    const listas: OportunidadeCarteira[][] = []
    let totalAbertas: number | null = funis.length ? 0 : null
    for (const f of funis) {
      const base = { funil: String(f.id), responsavel: filtroResponsavel(u), status: 'abertas' }
      const rt = await ferramenta('oportunidades_listar', base)
      if (!rt.erro && totalAbertas !== null) totalAbertas += totalDasColunas(lerJson(rt))
      const rp = await ferramenta('oportunidades_listar', { ...base, atualizacao: 'estagnadas' })
      if (!rp.erro) listas.push(lerOportunidades(f.name, lerJson(rp), { parada: true }))
      const rs = await ferramenta('oportunidades_listar', { ...base, agendamento: 'sem_agendamento' })
      if (!rs.erro) listas.push(lerOportunidades(f.name, lerJson(rs), { semAgendamento: true }))
    }
    return {
      atualizado_em: new Date().toISOString(),
      leadsNovos,
      oportunidades: juntarOportunidades(listas),
      totalAbertas,
      agenda: agenda.filter((a) => a.situacao !== 'concluida' || a.data >= somarDias(hoje, -7)),
      avisos,
      responsavel: { id: u.id, nome: u.nome },
    }
  })
}

export async function carteiraGuardada(db: PainelDb, corretorId: number): Promise<CarteiraJetimob | null> {
  const bruto = await db.obterConfig(CHAVE(corretorId)).catch(() => null)
  if (!bruto) return null
  try {
    return JSON.parse(bruto) as CarteiraJetimob
  } catch {
    return null
  }
}

export function carteiraVencida(c: CarteiraJetimob | null, agora = Date.now()): boolean {
  // retrato de antes da identificação do usuário no Jetimob não vale
  return !c || !('responsavel' in c) || agora - new Date(c.atualizado_em).getTime() > VALIDADE_MIN * 60_000
}

// Retrato da carteira: o guardado se ainda vale, senão um novo. null quando
// o corretor não conectou o Jetimob.
export async function carteiraJetimob(db: PainelDb, corretorId: number, forcar = false): Promise<CarteiraJetimob | null> {
  const { conectado } = await estadoConexao(db, corretorId).catch(() => ({ conectado: false }))
  if (!conectado) return null
  const guardada = await carteiraGuardada(db, corretorId)
  if (!forcar && !carteiraVencida(guardada)) return guardada
  const nova = await montarCarteira(db, corretorId)
  await db.salvarConfig(CHAVE(corretorId), JSON.stringify(nova)).catch((err) => console.error('[painel] guardar carteira', err))
  await sincronizarLembretes(db, corretorId, nova.agenda).catch((err) => console.error('[painel] sincronizar lembretes', err))
  return nova
}

// Atividade concluída no Jetimob conclui o lembrete pendente do painel que
// é o mesmo compromisso.
async function sincronizarLembretes(db: PainelDb, corretorId: number, agenda: AtividadeJetimob[]): Promise<number> {
  const concluidas = agenda.filter((a) => a.situacao === 'concluida')
  if (!concluidas.length) return 0
  const [pendentes, clientes] = await Promise.all([db.listarLembretes({ corretor_id: corretorId, status: 'pendente' }), db.listarClientes(corretorId)])
  let n = 0
  for (const l of pendentes) {
    const nome = clientes.find((c) => c.id === l.cliente_id)?.nome ?? null
    if (atividadeDoLembrete(l, concluidas, nome)) {
      await db.atualizarLembrete(l.id, { status: 'concluido' })
      n++
    }
  }
  return n
}

// Lembrete concluído no painel: conclui a atividade correspondente no
// Jetimob (o clique do corretor em "concluir" é a confirmação). Devolve o
// assunto da atividade concluída, ou null quando não havia par.
export async function concluirNoJetimob(db: PainelDb, corretorId: number, lembrete: Lembrete, nomeCliente: string | null): Promise<string | null> {
  const { conectado } = await estadoConexao(db, corretorId).catch(() => ({ conectado: false }))
  if (!conectado) return null
  const dia = hojeSP(new Date(lembrete.data))
  const { identidadeJetimob, filtroResponsavel } = await import('./jetimob-usuario')
  const id = await identidadeJetimob(db, corretorId)
  if (!id.usuario) return null
  const quem = filtroResponsavel(id.usuario)
  return usarFerramentas(db, corretorId, async (ferramenta) => {
    const r = await ferramenta('atividades_listar', { start: dia, end: dia, attributed_to: quem })
    if (r.erro) return null
    const abertas = lerAtividades(lerJson(r), hojeSP()).filter((a) => a.situacao !== 'concluida')
    const alvo = atividadeDoLembrete(lembrete, abertas, nomeCliente)
    if (!alvo) return null
    const c = await ferramenta('atividades_concluir', { activity_id: alvo.id })
    if (c.erro) return null
    // o retrato guardado fica velho: força nova leitura na próxima abertura
    const guardada = await carteiraGuardada(db, corretorId)
    if (guardada) {
      guardada.agenda = guardada.agenda.map((a) => (a.id === alvo.id ? { ...a, situacao: 'concluida' } : a))
      await db.salvarConfig(CHAVE(corretorId), JSON.stringify(guardada)).catch(() => undefined)
    }
    return alvo.assunto || alvo.tipo
  })
}
