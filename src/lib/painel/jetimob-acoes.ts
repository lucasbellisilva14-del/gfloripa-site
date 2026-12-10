// Ações no Jetimob a partir da ficha do cliente, pelo MCP oficial com o
// login do próprio corretor: achar a pessoa e as oportunidades dela,
// registrar nota, criar tarefa na agenda e mudar a etapa do funil. Cada
// escrita só acontece quando o corretor clica no botão correspondente.

import type { PainelDb } from './db'
import { usarFerramentas, type ResultadoFerramenta } from './jetimob-mcp'

export type PessoaJetimob = { id: number; nome: string; telefones: string[]; emails: string[] }
export type EtapaJetimob = { id: number; nome: string }
export type OportunidadeJetimob = {
  id: number
  nome: string
  telefone: string | null
  funil: { id: number; nome: string; contrato: string }
  etapa: EtapaJetimob
  etapas: EtapaJetimob[]
  responsavel: string | null
  parada: boolean
}
export type FunilJetimob = { id: number; nome: string; contrato: string; etapas: EtapaJetimob[] }
export type BuscaJetimob = { pessoas: PessoaJetimob[]; oportunidades: OportunidadeJetimob[]; funis: FunilJetimob[] }

// ---- funções puras (testadas) -----------------------------------------------

export const digitos = (v: string | null | undefined) => (v ?? '').replace(/\D/g, '')

// Número brasileiro na forma canônica, sem DDI: DDD + número, com o nono
// dígito nos celulares. O WhatsApp guarda muitos números antigos sem o 9
// (554899427868), enquanto o Jetimob guarda com (+5548999427868); sem isso o
// filtro exato de telefone do Jetimob não acha a pessoa.
export function telefoneBr(telefone: string | null | undefined): string {
  let d = digitos(telefone).replace(/^0+/, '')
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2)
  if (d.length === 10 && /[6-9]/.test(d[2])) d = `${d.slice(0, 2)}9${d.slice(2)}`
  return d
}

// Telefone no formato que o filtro da Jetimob pede (E.164). Sem DDI,
// assume Brasil.
export function telefoneE164(telefone: string | null | undefined): string | null {
  const d = telefoneBr(telefone)
  if (d.length < 10) return null
  return d.length <= 11 ? `+55${d}` : `+${d}`
}

// Todas as formas em que o mesmo número pode estar gravado no Jetimob.
export function variantesE164(telefone: string | null | undefined): string[] {
  const e = telefoneE164(telefone)
  if (!e) return []
  const d = e.slice(3)
  const sem9 = d.length === 11 && d[2] === '9' && /[6-9]/.test(d[3]) ? `+55${d.slice(0, 2)}${d.slice(3)}` : null
  return sem9 ? [e, sem9] : [e]
}

// Mesmo número: os últimos 8 dígitos batem (ignora DDI e o 9) e, quando os
// dois têm DDD, o DDD também.
export function mesmoTelefone(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = telefoneBr(a)
  const y = telefoneBr(b)
  if (x.length < 8 || y.length < 8 || x.slice(-8) !== y.slice(-8)) return false
  return x.length < 10 || y.length < 10 || x.slice(0, 2) === y.slice(0, 2)
}

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

export function lerJson(r: ResultadoFerramenta): unknown {
  if (r.estruturado) return r.estruturado
  try {
    return JSON.parse(r.texto)
  } catch {
    return null
  }
}

export type FunilBruto = { id: number; name: string; contract?: string; steps?: { id: number; name: string }[] }
type ColunaBruta = { stepId: number; name: string; items?: { opportunityId: number; name: string; phone?: string | null; responsible?: string | null; isStagnant?: boolean; status?: string }[] }

// Oportunidades de um funil (resposta de oportunidades_listar) que são do
// cliente: pelo telefone quando há; sem telefone, pelo nome igual.
export function oportunidadesDoCliente(
  funil: FunilBruto,
  colunas: ColunaBruta[],
  cliente: { nome: string; telefone: string | null }
): OportunidadeJetimob[] {
  const etapas = (funil.steps ?? []).map((s) => ({ id: s.id, nome: s.name }))
  const saida: OportunidadeJetimob[] = []
  for (const col of colunas) {
    for (const it of col.items ?? []) {
      const bate = cliente.telefone ? mesmoTelefone(it.phone, cliente.telefone) : semAcento(it.name) === semAcento(cliente.nome)
      if (!bate) continue
      saida.push({
        id: it.opportunityId,
        nome: it.name,
        telefone: it.phone ?? null,
        funil: { id: funil.id, nome: funil.name, contrato: funil.contract ?? '' },
        etapa: { id: col.stepId, nome: col.name },
        etapas: etapas.length ? etapas : colunas.map((c) => ({ id: c.stepId, nome: c.name })),
        responsavel: it.responsible ?? null,
        parada: Boolean(it.isStagnant),
      })
    }
  }
  return saida
}

export function paraFunil(f: FunilBruto): FunilJetimob {
  return { id: f.id, nome: f.name, contrato: f.contract ?? '', etapas: (f.steps ?? []).map((s) => ({ id: s.id, nome: s.name })) }
}

// Texto simples vira HTML com quebras de linha preservadas.
export function textoParaHtml(texto: string): string {
  const esc = texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return esc
    .split(/\n{2,}/)
    .map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`)
    .join('')
}

function falhou(r: ResultadoFerramenta, acao: string): never {
  throw new Error(`Jetimob recusou ${acao}: ${r.texto.slice(0, 300) || 'sem detalhe'}`)
}

// ---- consultas e ações --------------------------------------------------------

type PessoaBruta = { id: number; name: string; phones?: string[]; emails?: string[] }
type Ferramenta = (nome: string, argumentos: Record<string, unknown>) => Promise<ResultadoFerramenta>

// A pessoa encontrada é mesmo o cliente? Com telefone, só vale quem tem o
// mesmo número (ou o mesmo e-mail); sem telefone, o e-mail; sem nenhum dos
// dois, o nome completo igual.
export function pessoaDoCliente(p: PessoaJetimob, cliente: { nome: string; telefone: string | null; email: string | null }): boolean {
  const email = cliente.email?.trim().toLowerCase()
  const mesmoEmail = Boolean(email && p.emails.some((e) => e.trim().toLowerCase() === email))
  if (cliente.telefone && telefoneE164(cliente.telefone)) return p.telefones.some((t) => mesmoTelefone(t, cliente.telefone)) || mesmoEmail
  if (email) return mesmoEmail
  return semAcento(p.nome) === semAcento(cliente.nome)
}

// Procura a pessoa de todos os jeitos, do mais certeiro ao mais solto, e só
// aceita quem passa em pessoaDoCliente: telefone nas duas formas (com e sem o
// 9), busca livre pelos 8 últimos dígitos, e-mail e, por último, nome.
export async function acharPessoas(ferramenta: Ferramenta, cliente: { nome: string; telefone: string | null; email: string | null }): Promise<PessoaJetimob[]> {
  const tentativas: Record<string, unknown>[] = []
  for (const e of variantesE164(cliente.telefone)) tentativas.push({ phone: e })
  const fim = telefoneBr(cliente.telefone).slice(-8)
  if (fim.length === 8) tentativas.push({ search: fim })
  if (cliente.email?.includes('@')) tentativas.push({ email: cliente.email.trim() })
  if (cliente.nome.trim().length >= 3) tentativas.push({ name: cliente.nome.trim() })
  const vistos = new Map<number, PessoaJetimob>()
  for (const filtro of tentativas) {
    const r = await ferramenta('pessoas_listar', { ...filtro, per_page: 20 })
    if (r.erro) continue
    const itens = ((lerJson(r) as { items?: PessoaBruta[] } | null)?.items ?? [])
    for (const p of itens) {
      const pessoa = { id: p.id, nome: p.name, telefones: p.phones ?? [], emails: p.emails ?? [] }
      if (pessoaDoCliente(pessoa, cliente)) vistos.set(pessoa.id, pessoa)
    }
    if (vistos.size) break
  }
  return [...vistos.values()]
}

// Pessoa dona de uma oportunidade (quando a oportunidade bate e a pessoa não
// apareceu na busca).
export function idDaPessoaNaOportunidade(bruto: unknown): number | null {
  const raiz = (bruto ?? {}) as Record<string, unknown>
  const o = (raiz.opportunity ?? raiz) as Record<string, unknown>
  const pessoa = o.person as Record<string, unknown> | undefined
  const id = Number(o.person_id ?? o.personId ?? pessoa?.id)
  return Number.isInteger(id) && id > 0 ? id : null
}

export async function pessoaDaOportunidade(ferramenta: Ferramenta, oportunidade: { id: number; nome: string; telefone: string | null }): Promise<PessoaJetimob | null> {
  const r = await ferramenta('oportunidades_obter', { opportunity_id: oportunidade.id })
  if (r.erro) return null
  const id = idDaPessoaNaOportunidade(lerJson(r))
  return id ? { id, nome: oportunidade.nome, telefones: oportunidade.telefone ? [oportunidade.telefone] : [], emails: [] } : null
}

export async function buscarNoJetimob(db: PainelDb, corretorId: number, cliente: { nome: string; telefone: string | null; email: string | null }): Promise<BuscaJetimob> {
  return usarFerramentas(db, corretorId, async (ferramenta) => {
    const pessoas = await acharPessoas(ferramenta, cliente)

    // oportunidades abertas em cada funil, buscando pelo primeiro nome
    const rf = await ferramenta('oportunidades_funis_listar', {})
    const funis = ((lerJson(rf) as { items?: FunilBruto[] } | null)?.items ?? [])
    const primeiroNome = cliente.nome.trim().split(/\s+/)[0] ?? ''
    const oportunidades: OportunidadeJetimob[] = []
    for (const funil of funis) {
      // busca pelo primeiro nome; sem nome útil, varre o funil e casa pelo telefone
      const nomeUtil = primeiroNome.length >= 3 && !/^cliente$/i.test(primeiroNome)
      if (!nomeUtil && !cliente.telefone) continue
      const filtro = nomeUtil ? { busca: primeiroNome } : {}
      const r = await ferramenta('oportunidades_listar', { funil: String(funil.id), status: 'abertas', ...filtro })
      if (r.erro) continue
      const colunas = ((lerJson(r) as { columns?: ColunaBruta[] } | null)?.columns ?? [])
      oportunidades.push(...oportunidadesDoCliente(funil, colunas, cliente))
    }
    // a oportunidade bateu pelo telefone mas a pessoa não apareceu: pega a dona
    if (!pessoas.length && oportunidades[0]) {
      const dona = await pessoaDaOportunidade(ferramenta, oportunidades[0])
      if (dona) pessoas.push(dona)
    }
    return { pessoas, oportunidades, funis: funis.map(paraFunil) }
  })
}

export type AcaoJetimob =
  | { acao: 'nota_pessoa'; person_id: number; texto: string }
  | { acao: 'nota_oportunidade'; opportunity_id: number; texto: string }
  | { acao: 'tarefa'; tipo: 1 | 4 | 5 | 6; data: string; hora: string; assunto: string; descricao?: string; opportunity_id?: number | null }
  | { acao: 'mover_etapa'; opportunity_id: number; etapa_id: number }

// Valida o corpo vindo da tela. Devolve a ação ou a mensagem de erro.
export function validarAcao(b: Record<string, unknown>): AcaoJetimob | string {
  const id = (v: unknown) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : null)
  const texto = typeof b.texto === 'string' ? b.texto.trim().slice(0, 8000) : ''
  switch (b.acao) {
    case 'nota_pessoa':
      if (!id(b.person_id)) return 'Escolha a pessoa no Jetimob'
      if (!texto) return 'Escreva a nota'
      return { acao: 'nota_pessoa', person_id: id(b.person_id)!, texto }
    case 'nota_oportunidade':
      if (!id(b.opportunity_id)) return 'Escolha a oportunidade'
      if (!texto) return 'Escreva a nota'
      return { acao: 'nota_oportunidade', opportunity_id: id(b.opportunity_id)!, texto }
    case 'tarefa': {
      const tipo = Number(b.tipo)
      if (![1, 4, 5, 6].includes(tipo)) return 'Tipo de tarefa inválido'
      const data = String(b.data ?? '')
      const hora = String(b.hora ?? '')
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return 'Data inválida'
      if (!/^\d{2}:\d{2}$/.test(hora)) return 'Hora inválida'
      const assunto = typeof b.assunto === 'string' ? b.assunto.trim().slice(0, 200) : ''
      if (!assunto) return 'Escreva o assunto'
      const descricao = typeof b.descricao === 'string' && b.descricao.trim() ? b.descricao.trim().slice(0, 4000) : undefined
      return { acao: 'tarefa', tipo: tipo as 1 | 4 | 5 | 6, data, hora, assunto, descricao, opportunity_id: id(b.opportunity_id) }
    }
    case 'mover_etapa':
      if (!id(b.opportunity_id) || !id(b.etapa_id)) return 'Escolha a oportunidade e a etapa'
      return { acao: 'mover_etapa', opportunity_id: id(b.opportunity_id)!, etapa_id: id(b.etapa_id)! }
    default:
      return 'Ação desconhecida'
  }
}

export async function executarAcao(db: PainelDb, corretorId: number, a: AcaoJetimob): Promise<string> {
  // tarefa vai para a agenda do corretor do painel, não da conta conectada
  const dono = a.acao === 'tarefa' ? await (await import('./jetimob-usuario')).responsavelParaCriar(db, corretorId) : 'eu'
  return usarFerramentas(db, corretorId, async (ferramenta) => {
    if (a.acao === 'nota_pessoa') {
      const r = await ferramenta('pessoas_adicionar_nota', { person_id: a.person_id, text: textoParaHtml(a.texto) })
      if (r.erro) falhou(r, 'a nota')
      return 'Nota registrada na pessoa no Jetimob.'
    }
    if (a.acao === 'nota_oportunidade') {
      const r = await ferramenta('oportunidades_adicionar_nota', { opportunity_id: a.opportunity_id, text: textoParaHtml(a.texto) })
      if (r.erro) falhou(r, 'a nota')
      return 'Nota registrada na oportunidade no Jetimob.'
    }
    if (a.acao === 'tarefa') {
      const r = await ferramenta('atividades_criar', {
        type: a.tipo,
        responsible: dono,
        date: a.data,
        time: a.hora,
        duration_minutes: 30,
        subject: a.assunto,
        ...(a.descricao ? { description: a.descricao } : {}),
        ...(a.opportunity_id ? { opportunity_id: a.opportunity_id } : {}),
      })
      if (r.erro) falhou(r, 'a tarefa')
      return 'Tarefa criada na sua agenda do Jetimob.'
    }
    const r = await ferramenta('oportunidades_mover_etapa', { opportunity_id: a.opportunity_id, new_step_id: a.etapa_id })
    if (r.erro) falhou(r, 'a mudança de etapa')
    return 'Etapa alterada no Jetimob.'
  })
}
