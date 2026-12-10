// "Registrar tudo no Jetimob" a partir de uma análise: cadastro do cliente
// (quando não existe), oportunidade no funil certo, etapa correspondente ao
// estágio da análise, nota, tarefas dos lembretes e visita. O plano é
// montado aqui e mostrado ao corretor, que ajusta e confirma; só então cada
// passo é executado, um por um, e o resultado de cada passo volta para a tela.

import type { PainelDb } from './db'
import type { Analise, Cliente, Estagio, TipoCliente } from './tipos'
import { usarFerramentas } from './jetimob-mcp'
import { buscarNoJetimob, lerJson, mesmoTelefone, telefoneE164, textoParaHtml, type BuscaJetimob, type FunilJetimob, type OportunidadeJetimob } from './jetimob-acoes'

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

// ---- sugestões (puras, testadas) ---------------------------------------------

// Funil pelo papel do cliente. Proprietário vai para o de captação;
// locatário para o de locação; o resto para o de venda principal (não a
// esteira nem o pós venda).
export function funilSugerido(funis: FunilJetimob[], tipo: TipoCliente): FunilJetimob | null {
  const nome = (f: FunilJetimob) => semAcento(f.nome)
  const contrato = (f: FunilJetimob) => semAcento(f.contrato)
  if (tipo === 'proprietario') {
    const f = funis.find((x) => nome(x).includes('capta'))
    if (f) return f
  }
  if (tipo === 'locatario') {
    const f = funis.find((x) => contrato(x).startsWith('loca')) ?? funis.find((x) => nome(x).includes('loca'))
    if (f) return f
  }
  const vendas = funis.filter((x) => contrato(x) === 'venda' && !/capta|esteira|pos venda|pos-venda/.test(nome(x)))
  return vendas.find((x) => nome(x) === 'funil de venda') ?? vendas[0] ?? funis[0] ?? null
}

// Etapas candidatas por estágio do painel, em ordem de preferência. Casam por
// nome (sem acento), primeiro igual, depois contendo.
const CANDIDATAS: Record<Estagio, string[]> = {
  primeiro_contato: ['novo lead', 'primeiro contato', 'captacao', 'atendimento'],
  qualificacao: ['qualificacao', 'em qualificacao', 'atendimento'],
  visita_agendada: ['visita', 'em qualificacao', 'atendimento'],
  visita_feita: ['visita', 'em qualificacao', 'atendimento'],
  proposta: ['assinar proposta', 'proposta', 'reserva', 'aguardando documentacao'],
  negociacao: ['negociacao', 'proposta', 'reserva', 'autorizacao de venda'],
  fechamento: ['assinar contrato', 'fechamento', 'autorizacao de venda'],
  perdido: [],
}

export function etapaSugerida(funil: FunilJetimob, estagio: Estagio): number | null {
  const etapas = funil.etapas.map((e) => ({ id: e.id, n: semAcento(e.nome) }))
  for (const c of CANDIDATAS[estagio]) {
    const igual = etapas.find((e) => e.n === c)
    if (igual) return igual.id
  }
  for (const c of CANDIDATAS[estagio]) {
    const contem = etapas.find((e) => e.n.includes(c))
    if (contem) return contem.id
  }
  return null
}

// Valor máximo em reais a partir do orçamento escrito ("até 800 mil",
// "R$ 1,2 milhão", "750.000"). Sem número claro, null.
export function valorDoOrcamento(texto: string | null): number | null {
  if (!texto) return null
  const t = semAcento(texto).replace(/r\$\s*/g, '')
  const numeros = [...t.matchAll(/(\d+(?:[.,]\d+)*)\s*(milhoes|milhao|mi\b|mil|k\b)?/g)]
    .map((m) => {
      const bruto = m[1]
      const escala = m[2]
      let n: number
      if (escala) n = Number(bruto.replace(/\./g, '').replace(',', '.'))
      else n = Number(bruto.replace(/[.,](?=\d{3}(\D|$))/g, '').replace(',', '.'))
      if (!Number.isFinite(n)) return 0
      if (escala === 'mil' || escala === 'k') n *= 1_000
      else if (escala && escala.startsWith('mi')) n *= 1_000_000
      return n
    })
    .filter((n) => n >= 10_000)
  return numeros.length ? Math.round(Math.max(...numeros)) : null
}

const hojeSP = (agora: Date) => agora.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })

export type TarefaPlano = { titulo: string; data: string; hora: string; tipo: 1 | 4 | 5 | 6 }
export type VisitaPlano = { codigo: string; data: string; hora: string }

export type PlanoRegistro = {
  cliente: { nome: string; telefone: string | null; email: string | null }
  pessoa: { id: number; nome: string } | null // null = cadastrar
  podeCadastrar: boolean
  origens: { id: string; nome: string }[]
  origemSugerida: string | null
  funis: FunilJetimob[]
  funilId: number | null
  etapaId: number | null
  oportunidadesAbertas: OportunidadeJetimob[]
  valorMax: number | null
  nota: string
  tarefas: TarefaPlano[]
  visita: VisitaPlano | null
  avisos: string[]
}

const tipoDaTarefa = (titulo: string): 1 | 4 | 5 | 6 => {
  const t = semAcento(titulo)
  if (/visita/.test(t)) return 6
  if (/ligar|ligacao|telefonar/.test(t)) return 1
  if (/mensagem|whats|enviar|mandar|retornar|responder|cobrar/.test(t)) return 5
  return 4
}

// Origem do Jetimob pela origem do atendimento no painel.
export function origemSugerida(origens: { id: string; nome: string }[], origemPainel: string | null): string | null {
  const alvo = semAcento(origemPainel ?? '')
  const porNome = (re: RegExp) => origens.find((o) => re.test(semAcento(o.nome)))
  if (/instagram/.test(alvo)) return porNome(/^instagram$/)?.id ?? null
  if (/telefone|ligacao/.test(alvo)) return porNome(/^telefone$/)?.id ?? null
  return porNome(/^whatsapp$/)?.id ?? null
}

export function montarPlano(entrada: {
  analise: Analise
  cliente: Cliente
  busca: BuscaJetimob
  origens: { id: string; nome: string }[]
  agora?: Date
}): PlanoRegistro {
  const { analise, cliente, busca, origens } = entrada
  const r = analise.resultado
  const hoje = hojeSP(entrada.agora ?? new Date())
  const avisos: string[] = []
  const funil = funilSugerido(busca.funis, r.tipo_cliente)
  const pessoa = busca.pessoas[0] ? { id: busca.pessoas[0].id, nome: busca.pessoas[0].nome } : null
  if (busca.pessoas.length > 1) avisos.push(`Há ${busca.pessoas.length} cadastros parecidos no Jetimob; usaremos ${busca.pessoas[0].nome} (#${busca.pessoas[0].id}).`)
  const telefone = cliente.telefone ?? r.fatos.contato.telefone
  const email = cliente.email ?? r.fatos.contato.email
  const podeCadastrar = Boolean(telefone && telefoneE164(telefone))
  if (!pessoa && !podeCadastrar) avisos.push('Cliente sem telefone: cadastre o telefone na ficha para criar o cadastro no Jetimob.')
  if (r.estagio === 'perdido') avisos.push('A análise marcou o cliente como perdido: a etapa não será alterada.')

  const tarefas: TarefaPlano[] = r.lembretes
    .filter((l) => l.data.slice(0, 10) >= hoje)
    .slice(0, 5)
    .map((l) => ({ titulo: l.titulo.slice(0, 200), data: l.data.slice(0, 10), hora: /T\d{2}:\d{2}/.test(l.data) ? l.data.slice(11, 16) : '09:00', tipo: tipoDaTarefa(l.titulo) }))
  if (!tarefas.length && r.proximos_passos[0]) {
    const amanha = hojeSP(new Date((entrada.agora ?? new Date()).getTime() + 86_400_000))
    tarefas.push({ titulo: `${cliente.nome}: ${r.proximos_passos[0]}`.slice(0, 200), data: amanha, hora: '09:00', tipo: tipoDaTarefa(r.proximos_passos[0]) })
  }

  // visita: só com estágio de visita marcada, um imóvel citado e um lembrete de visita
  let visita: VisitaPlano | null = null
  const lembreteVisita = tarefas.find((t) => t.tipo === 6)
  if (r.estagio === 'visita_agendada' && r.fatos.imoveis_citados[0] && lembreteVisita) {
    visita = { codigo: r.fatos.imoveis_citados[0], data: lembreteVisita.data, hora: lembreteVisita.hora }
  }

  return {
    cliente: { nome: cliente.nome, telefone, email },
    pessoa,
    podeCadastrar,
    origens,
    origemSugerida: origemSugerida(origens, cliente.origem),
    funis: busca.funis,
    funilId: funil?.id ?? null,
    etapaId: funil ? etapaSugerida(funil, r.estagio) : null,
    oportunidadesAbertas: busca.oportunidades,
    valorMax: r.tipo_cliente === 'proprietario' ? null : valorDoOrcamento(r.fatos.orcamento),
    nota: `${r.texto_jetimob}\n\nTemperatura: ${r.temperatura.nivel.replace('_', ' ')} (${r.temperatura.nota}/100). ${r.temperatura.justificativa}`.trim(),
    tarefas,
    visita,
    avisos,
  }
}

// ---- o que a tela confirma ---------------------------------------------------

export type PedidoRegistro = {
  person_id: number | null
  cadastrar: { nome: string; telefone: string; email: string | null; origem_id: string | null } | null
  funil_id: number
  etapa_id: number | null
  valor_max: number | null
  nota: string
  tarefas: TarefaPlano[]
  visita: VisitaPlano | null
}

export function validarPedido(b: Record<string, unknown>): PedidoRegistro | string {
  const inteiro = (v: unknown) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : null)
  const data = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)
  const hora = (v: unknown) => (typeof v === 'string' && /^\d{2}:\d{2}$/.test(v) ? v : null)
  const funil_id = inteiro(b.funil_id)
  if (!funil_id) return 'Escolha o funil'
  const person_id = inteiro(b.person_id)
  let cadastrar: PedidoRegistro['cadastrar'] = null
  if (!person_id) {
    const c = (b.cadastrar ?? {}) as Record<string, unknown>
    const nome = typeof c.nome === 'string' ? c.nome.trim().slice(0, 120) : ''
    const telefone = typeof c.telefone === 'string' ? c.telefone.trim() : ''
    if (!nome || !telefoneE164(telefone)) return 'Para cadastrar no Jetimob, informe nome e telefone'
    cadastrar = { nome, telefone, email: typeof c.email === 'string' && c.email.includes('@') ? c.email.trim() : null, origem_id: c.origem_id ? String(c.origem_id) : null }
  }
  const tarefas: TarefaPlano[] = []
  for (const t of Array.isArray(b.tarefas) ? b.tarefas.slice(0, 8) : []) {
    const x = t as Record<string, unknown>
    const titulo = typeof x.titulo === 'string' ? x.titulo.trim().slice(0, 200) : ''
    const d = data(x.data)
    const h = hora(x.hora)
    const tipo = Number(x.tipo)
    if (!titulo || !d || !h || ![1, 4, 5, 6].includes(tipo)) return 'Tarefa com data, hora ou assunto inválido'
    tarefas.push({ titulo, data: d, hora: h, tipo: tipo as TarefaPlano['tipo'] })
  }
  let visita: VisitaPlano | null = null
  if (b.visita) {
    const v = b.visita as Record<string, unknown>
    const codigo = typeof v.codigo === 'string' ? v.codigo.trim() : ''
    if (!codigo || !data(v.data) || !hora(v.hora)) return 'Visita com imóvel, data ou hora inválido'
    visita = { codigo, data: data(v.data)!, hora: hora(v.hora)! }
  }
  const valor = Number(b.valor_max)
  return {
    person_id,
    cadastrar,
    funil_id,
    etapa_id: inteiro(b.etapa_id),
    valor_max: Number.isFinite(valor) && valor > 0 ? Math.round(valor) : null,
    nota: typeof b.nota === 'string' ? b.nota.trim().slice(0, 8000) : '',
    tarefas,
    visita,
  }
}

// ---- execução ------------------------------------------------------------------

export type PassoRegistro = { passo: string; ok: boolean; detalhe: string }

// Procura um número de id numa resposta de formato pouco documentado.
export function acharId(obj: unknown, chaves = ['id', 'opportunityId', 'opportunity_id']): number | null {
  if (!obj || typeof obj !== 'object') return null
  const o = obj as Record<string, unknown>
  for (const k of chaves) if (typeof o[k] === 'number' && (o[k] as number) > 0) return o[k] as number
  for (const v of Object.values(o)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const achado = acharId(v, chaves)
      if (achado) return achado
    }
  }
  return null
}

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function executarRegistro(
  db: PainelDb,
  corretor: { id: number; email: string | null },
  pedido: PedidoRegistro,
  contexto: { telefoneCliente: string | null }
): Promise<PassoRegistro[]> {
  const passos: PassoRegistro[] = []
  const registrar = (passo: string, ok: boolean, detalhe: string) => passos.push({ passo, ok, detalhe })

  // 1. cadastro pela API de leads (o MCP não cria pessoa)
  if (!pedido.person_id && pedido.cadastrar) {
    try {
      // import tardio: o módulo do site usa next/cache, que só existe no servidor
      const { createLead } = await import('@/lib/jetimob')
      await createLead({
        full_name: pedido.cadastrar.nome,
        email: pedido.cadastrar.email ?? `${pedido.cadastrar.telefone.replace(/\D/g, '')}@sem-email.nagamboa.local`,
        phone: pedido.cadastrar.telefone,
        responsible: corretor.email ?? undefined,
        subject: 'Painel do Corretor: novo atendimento',
        message: 'Cadastro criado pelo Painel do Corretor a partir da análise do atendimento.',
        source: 'Painel do Corretor',
        origem_id: pedido.cadastrar.origem_id ?? undefined,
      })
      registrar('Cadastro do cliente', true, 'Lead criado no Jetimob.')
    } catch (err) {
      registrar('Cadastro do cliente', false, (err as Error).message)
      return passos
    }
  }

  await usarFerramentas(db, corretor.id, async (ferramenta) => {
    // acha a pessoa recém-criada (o Jetimob leva alguns segundos)
    let personId = pedido.person_id
    if (!personId && pedido.cadastrar) {
      const e164 = telefoneE164(pedido.cadastrar.telefone)
      for (let i = 0; i < 4 && !personId; i++) {
        await espera(i === 0 ? 1500 : 2500)
        const r = await ferramenta('pessoas_listar', { phone: e164, per_page: 3 })
        const itens = ((lerJson(r) as { items?: { id: number }[] } | null)?.items ?? [])
        personId = itens[0]?.id ?? null
      }
      if (!personId) {
        registrar('Localizar cadastro', false, 'O lead foi criado, mas o cadastro ainda não apareceu no Jetimob. Tente de novo em um minuto (não vai duplicar).')
        return
      }
      registrar('Localizar cadastro', true, `Pessoa #${personId}.`)
    }

    // 2. oportunidade aberta no funil escolhido, ou uma nova
    let oportunidadeId: number | null = null
    let etapaAtual: number | null = null
    const lista = await ferramenta('oportunidades_listar', { funil: String(pedido.funil_id), status: 'abertas', busca: (pedido.cadastrar?.nome ?? '').split(/\s+/)[0] || undefined })
    const colunas = ((lerJson(lista) as { columns?: { stepId: number; items?: { opportunityId: number; phone?: string | null }[] }[] } | null)?.columns ?? [])
    const telefone = pedido.cadastrar?.telefone ?? contexto.telefoneCliente
    for (const c of colunas) {
      const achada = (c.items ?? []).find((it) => telefone && mesmoTelefone(it.phone, telefone))
      if (achada) {
        oportunidadeId = achada.opportunityId
        etapaAtual = c.stepId
        break
      }
    }
    if (!oportunidadeId) {
      const r = await ferramenta('oportunidades_criar', {
        person_id: personId,
        funil: String(pedido.funil_id),
        responsavel: 'eu',
        ...(pedido.etapa_id ? { etapa: String(pedido.etapa_id) } : {}),
        ...(pedido.valor_max ? { valor_max: pedido.valor_max } : {}),
      })
      if (r.erro) {
        registrar('Oportunidade', false, r.texto.slice(0, 300) || 'O Jetimob recusou criar a oportunidade.')
      } else {
        oportunidadeId = acharId(lerJson(r))
        etapaAtual = pedido.etapa_id
        registrar('Oportunidade', true, oportunidadeId ? `Criada (#${oportunidadeId}).` : 'Criada.')
      }
    } else {
      registrar('Oportunidade', true, `Já existia (#${oportunidadeId}).`)
      if (pedido.etapa_id && etapaAtual !== pedido.etapa_id) {
        const r = await ferramenta('oportunidades_mover_etapa', { opportunity_id: oportunidadeId, new_step_id: pedido.etapa_id })
        registrar('Etapa do funil', !r.erro, r.erro ? r.texto.slice(0, 300) : 'Etapa atualizada.')
      }
    }

    // 3. nota (na oportunidade; sem ela, na pessoa)
    if (pedido.nota) {
      const r = oportunidadeId
        ? await ferramenta('oportunidades_adicionar_nota', { opportunity_id: oportunidadeId, text: textoParaHtml(pedido.nota) })
        : await ferramenta('pessoas_adicionar_nota', { person_id: personId, text: textoParaHtml(pedido.nota) })
      registrar('Nota', !r.erro, r.erro ? r.texto.slice(0, 300) : oportunidadeId ? 'Registrada na oportunidade.' : 'Registrada na pessoa.')
    }

    // 4. tarefas na agenda do corretor
    for (const t of pedido.tarefas) {
      const r = await ferramenta('atividades_criar', {
        type: t.tipo,
        responsible: 'eu',
        date: t.data,
        time: t.hora,
        duration_minutes: 30,
        subject: t.titulo,
        ...(oportunidadeId ? { opportunity_id: oportunidadeId } : {}),
      })
      registrar(`Tarefa: ${t.titulo}`, !r.erro, r.erro ? r.texto.slice(0, 300) : `Agendada para ${t.data.split('-').reverse().join('/')} às ${t.hora}.`)
    }

    // 5. visita com o imóvel (precisa da oportunidade e do id interno do imóvel)
    if (pedido.visita) {
      if (!oportunidadeId) {
        registrar('Visita', false, 'Sem oportunidade, a visita não pode ser vinculada ao imóvel.')
        return
      }
      const ri = await ferramenta('imoveis_listar', { codigo: pedido.visita.codigo, per_page: 10 })
      const itens = ((lerJson(ri) as { items?: Record<string, unknown>[] } | null)?.items ?? [])
      const alvo = semAcento(pedido.visita.codigo)
      const imovel = itens.find((i) => semAcento(String(i.code ?? i.codigo ?? '')) === alvo) ?? itens[0]
      const imovelId = imovel ? acharId(imovel, ['id']) : null
      const codigo = imovel ? String(imovel.code ?? imovel.codigo ?? pedido.visita.codigo) : null
      if (!imovelId || !codigo) {
        registrar('Visita', false, `Imóvel ${pedido.visita.codigo} não encontrado no Jetimob.`)
        return
      }
      const r = await ferramenta('oportunidades_agendar_visita', {
        opportunity_id: oportunidadeId,
        responsible: 'eu',
        date: pedido.visita.data,
        time: pedido.visita.hora,
        duration_minutes: 60,
        subject: `Visita ao imóvel ${codigo}`,
        imoveis: [{ id: imovelId, codigo }],
      })
      registrar('Visita', !r.erro, r.erro ? r.texto.slice(0, 300) : `Agendada com o imóvel ${codigo}.`)
    }
  })
  return passos
}

// Monta o plano para a tela: busca no Jetimob e as origens de lead.
export async function prepararPlano(db: PainelDb, corretorId: number, analise: Analise, cliente: Cliente): Promise<PlanoRegistro> {
  const telefone = cliente.telefone ?? analise.resultado.fatos.contato.telefone
  const email = cliente.email ?? analise.resultado.fatos.contato.email
  const [busca, origens] = await Promise.all([
    buscarNoJetimob(db, corretorId, { nome: cliente.nome, telefone, email }),
    usarFerramentas(db, corretorId, async (ferramenta) => {
      const r = await ferramenta('leads_origens_listar', {})
      const itens = ((lerJson(r) as { items?: { id: number | string; name: string }[] } | null)?.items ?? [])
      return itens.filter((o) => o.id !== 'nao-informado').map((o) => ({ id: String(o.id), nome: o.name }))
    }).catch(() => [] as { id: string; nome: string }[]),
  ])
  return montarPlano({ analise, cliente: { ...cliente, telefone, email }, busca, origens })
}
