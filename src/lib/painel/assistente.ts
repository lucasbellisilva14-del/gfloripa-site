// Assistente do corretor: olha a carteira inteira (clientes do painel com a
// última análise, lembretes, WhatsApp ainda não analisado e, do Jetimob,
// leads novos, oportunidades esquecidas e a agenda) e devolve o que fazer
// primeiro: um resumo, o foco do dia, a lista de prioridades com o motivo, a
// mensagem pronta e a tarefa sugerida, mais riscos e oportunidades.
//
// Duas camadas:
//   1. regras (sem custo): cada item da carteira ganha uma pontuação pelos
//      sinais objetivos (temperatura, estágio, dias sem contato, lembrete
//      vencido, mensagem nova, oportunidade parada, lead sem atendimento).
//      Serve para escolher o que vai para a I.A. e como resposta quando não
//      há chave da Anthropic ou a chamada falha.
//   2. I.A.: recebe os itens mais relevantes, com os fatos de cada um, e
//      escreve o plano no tom do padrão de atendimento.
//
// Fica guardado por corretor (config assistente:<id>) e é refeito uma vez por
// dia, na primeira abertura do painel depois das 6h, ou quando o corretor pede.

import { estimarCustoUsd } from './analise'
import { extrairJson } from './analise-schema'
import type { PainelDb } from './db'
import { carteiraGuardada, carteiraJetimob, clienteDoPainel, type CarteiraJetimob } from './jetimob-carteira'
import { modeloDasAnalises } from './metas-e-modelo'
import { obterPadraoAtendimento } from './padrao-atendimento'
import type { Analise, ChatWhatsapp, Cliente, CorretorLogado, Lembrete } from './tipos'
import { ROTULO_ESTAGIO, ROTULO_TEMPERATURA, ROTULO_TIPO_CLIENTE } from './tipos'

import { ACOES, ROTULO_ACAO, URGENCIAS, type Acao, type Urgencia } from './assistente-rotulos'
export { ACOES, ROTULO_ACAO, URGENCIAS, type Acao, type Urgencia }

export type ItemCarteira = {
  ref: string // c:<cliente> | l:<lead> | o:<oportunidade>
  tipo: 'cliente' | 'lead' | 'oportunidade'
  nome: string
  telefone: string | null
  clienteId: string | null
  oportunidadeId: number | null
  pontos: number
  sinais: string[] // motivos objetivos, do mais forte para o mais fraco
  linhas: string[] // fatos que vão para a I.A.
}

export type Prioridade = {
  ref: string
  nome: string
  urgencia: Urgencia
  acao: Acao
  motivo: string
  mensagem: string | null
  tarefa: { titulo: string; em_dias: number } | null
  clienteId: string | null
  oportunidadeId: number | null
  telefone: string | null
}

export type Assistente = {
  gerado_em: string
  modo: 'ia' | 'regras'
  modelo: string | null
  custo_usd: number
  resumo: string
  foco: string[]
  prioridades: Prioridade[]
  riscos: string[]
  oportunidades: string[]
  feitos: string[] // refs que o corretor marcou como feitas
  base: { clientes: number; leads: number; oportunidades: number; comJetimob: boolean }
  aviso: string | null
  versao?: number // planos de versões antigas são refeitos
}

const chave = (corretorId: number) => `assistente:${corretorId}`
const MAX_ITENS_IA = 35
const MAX_PRIORIDADES = 12
const DIA = 86_400_000

// ---- camada de regras (pura, testada) ----------------------------------------

const dias = (iso: string | null | undefined, agora: number): number | null => {
  if (!iso) return null
  const t = Date.parse(iso)
  return Number.isFinite(t) ? Math.max(0, Math.floor((agora - t) / DIA)) : null
}

const corta = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 3).trimEnd()}...` : s)
export const semTravessao = (s: string) => s.replace(/\s*[\u2013\u2014]\s*/g, ', ').replace(/,\s*,/g, ',')

// ---- datas: tudo no calendário de Brasília ----------------------------------
// Lembrete sem fuso (2026-12-11 ou 2026-12-11T15:00) é hora de Brasília; o
// servidor roda em UTC. Para a I.A., toda data vai por extenso e com a
// distância já calculada (hoje, amanhã, há 2 dias), sem nada relativo solto.
const FUSO = 'America/Sao_Paulo'
export const diaSP = (ms: number) => new Date(ms).toLocaleDateString('sv-SE', { timeZone: FUSO })
const temFuso = (s: string) => /(?:[zZ]|[+-]\d{2}:?\d{2})$/.test(s)

export function diaDoLembrete(data: string): string {
  return temFuso(data) ? diaSP(Date.parse(data)) : data.slice(0, 10)
}
export function horaDoLembrete(data: string): string | null {
  if (temFuso(data)) return new Date(Date.parse(data)).toLocaleTimeString('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' })
  return /T\d{2}:\d{2}/.test(data) ? data.slice(11, 16) : null
}
export const diasEntre = (de: string, ate: string) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / DIA)
export function quando(dia: string, hoje: string): string {
  const n = diasEntre(hoje, dia)
  return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n === -1 ? 'ontem' : n < 0 ? `há ${-n} dias` : `daqui a ${n} dias`
}
export function porExtenso(dia: string, hora: string | null = null): string {
  const semana = new Date(`${dia}T12:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC', weekday: 'long' })
  return `${semana}, ${dia.slice(8, 10)}/${dia.slice(5, 7)}${hora ? ` às ${hora}` : ''}`
}
const dataRotulada = (dia: string, hoje: string, hora: string | null = null) => `${porExtenso(dia, hora)} (${quando(dia, hoje)})`

export type DadosCarteira = {
  clientes: Cliente[]
  analises: Analise[] // mais recentes primeiro
  lembretes: Lembrete[] // pendentes
  chats: ChatWhatsapp[]
  jetimob: CarteiraJetimob | null
  agora: number
}

const PONTOS_TEMPERATURA: Record<string, number> = { muito_quente: 40, quente: 30, morno: 15, frio: 4 }

export function montarItens(d: DadosCarteira): ItemCarteira[] {
  const hojeDia = diaSP(d.agora)
  const ultimaPorCliente = new Map<string, Analise>()
  for (const a of d.analises) if (!ultimaPorCliente.has(a.cliente_id)) ultimaPorCliente.set(a.cliente_id, a)
  const itens = new Map<string, ItemCarteira>()

  for (const c of d.clientes) {
    const a = ultimaPorCliente.get(c.id)?.resultado ?? null
    const semContato = dias(c.ultima_interacao, d.agora)
    const item: ItemCarteira = { ref: `c:${c.id}`, tipo: 'cliente', nome: c.nome, telefone: c.telefone, clienteId: c.id, oportunidadeId: null, pontos: 0, sinais: [], linhas: [] }
    item.pontos += c.temperatura ? PONTOS_TEMPERATURA[c.temperatura] : 8
    const quente = c.temperatura === 'quente' || c.temperatura === 'muito_quente'
    if (c.estagio === 'negociacao' || c.estagio === 'proposta') {
      item.pontos += 15
      item.sinais.push(`em ${ROTULO_ESTAGIO[c.estagio].toLowerCase()}`)
    } else if (c.estagio === 'visita_agendada') item.pontos += 10
    if (c.estagio === 'perdido') item.pontos -= 30
    if (c.estagio === 'fechamento') item.pontos -= 10
    if (quente && semContato !== null && semContato >= 3) {
      item.pontos += Math.min(25, 10 + semContato * 2)
      item.sinais.unshift(`${ROTULO_TEMPERATURA[c.temperatura!].toLowerCase()} e sem contato há ${semContato} dias`)
    } else if (semContato !== null && semContato >= 14 && c.temperatura === 'morno') {
      item.pontos += 8
      item.sinais.push(`morno esfriando, ${semContato} dias sem contato`)
    }
    item.linhas.push(
      [
        ROTULO_TIPO_CLIENTE[c.tipo],
        c.temperatura ? `${ROTULO_TEMPERATURA[c.temperatura]}${c.nota_temperatura !== null ? ` ${c.nota_temperatura}` : ''}` : 'sem análise',
        c.estagio ? ROTULO_ESTAGIO[c.estagio] : null,
        semContato !== null ? `último contato há ${semContato} dia(s)` : null,
      ]
        .filter(Boolean)
        .join(' · ')
    )
    if (c.resumo) item.linhas.push(`Resumo: ${corta(c.resumo, 320)}`)
    const ultima = ultimaPorCliente.get(c.id)
    if (a && ultima) {
      const diaAnalise = diaSP(Date.parse(ultima.criado_em))
      item.linhas.push(`Última análise feita em ${dataRotulada(diaAnalise, hojeDia)}. Palavras como "hoje" e "amanhã" no resumo e nos passos abaixo valem para aquela data, não para hoje.`)
      if (a.proximos_passos.length) item.linhas.push(`Próximos passos combinados: ${a.proximos_passos.slice(0, 3).join('; ')}`)
      if (a.fatos.orcamento) item.linhas.push(`Orçamento: ${a.fatos.orcamento}`)
      if (a.fatos.objecoes.length) item.linhas.push(`Objeções: ${a.fatos.objecoes.slice(0, 3).join('; ')}`)
      if (a.fatos.imoveis_citados.length) item.linhas.push(`Imóveis: ${a.fatos.imoveis_citados.slice(0, 4).join(', ')}`)
      const risco = a.insights.find((i) => i.tipo === 'risco_perda' || i.tipo === 'urgencia' || i.tipo === 'concorrencia')
      if (risco) item.linhas.push(`Alerta da última análise: ${corta(risco.descricao, 200)}`)
    }
    itens.set(item.ref, item)
  }

  // lembretes pendentes, sempre com a data de Brasília por extenso
  for (const l of d.lembretes) {
    const item = l.cliente_id ? itens.get(`c:${l.cliente_id}`) : null
    if (!item) continue
    const dia = diaDoLembrete(l.data)
    const hora = horaDoLembrete(l.data)
    const distancia = diasEntre(hojeDia, dia)
    const quandoTxt = dataRotulada(dia, hojeDia, hora)
    if (distancia < 0) {
      item.pontos += 25
      item.sinais.unshift(`lembrete vencido: ${l.titulo}`)
      item.linhas.push(`Lembrete VENCIDO, era para ${quandoTxt}: ${l.titulo}`)
    } else if (distancia === 0) {
      item.pontos += 15
      item.sinais.unshift(`compromisso hoje: ${l.titulo}`)
      item.linhas.push(`Compromisso de HOJE, ${quandoTxt}: ${l.titulo}`)
    } else if (distancia === 1) {
      item.pontos += 8
      item.sinais.push(`compromisso amanhã: ${l.titulo}`)
      item.linhas.push(`Compromisso de AMANHÃ, ${quandoTxt}: ${l.titulo}`)
    } else item.linhas.push(`Compromisso futuro em ${quandoTxt}: ${l.titulo}`)
  }

  // WhatsApp com mensagens ainda não analisadas
  for (const ch of d.chats) {
    if (ch.arquivado) continue
    const novas = ch.total_mensagens - (ch.mensagens_analisadas ?? 0)
    if (novas <= 0 || !ch.cliente_id) continue
    const item = itens.get(`c:${ch.cliente_id}`)
    if (!item) continue
    const recente = (dias(ch.ultima_mensagem_em, d.agora) ?? 99) <= 2
    item.pontos += recente ? 18 : 6
    if (recente) item.sinais.unshift(`${novas} mensagem(ns) nova(s) no WhatsApp`)
    const diaMsg = ch.ultima_mensagem_em ? diaSP(Date.parse(ch.ultima_mensagem_em)) : null
    item.linhas.push(`WhatsApp: ${novas} mensagem(ns) ainda não analisada(s)${ch.ultimo_texto ? `, a última${diaMsg ? ` (de ${dataRotulada(diaMsg, hojeDia)})` : ''}: "${corta(ch.ultimo_texto, 140)}"` : ''}`)
  }

  // Jetimob: oportunidades e agenda casam com o cliente do painel quando dá
  const j = d.jetimob
  if (j) {
    for (const o of j.oportunidades) {
      const c = clienteDoPainel(d.clientes, o)
      const item: ItemCarteira = (c && itens.get(`c:${c.id}`)) || {
        ref: `o:${o.id}`, tipo: 'oportunidade', nome: o.nome, telefone: o.telefone, clienteId: null, oportunidadeId: o.id, pontos: 10, sinais: [], linhas: [],
      }
      item.oportunidadeId = o.id
      const naEtapa = dias(o.naEtapaDesde, d.agora)
      if (o.parada) {
        item.pontos += 12
        item.sinais.push(`parada no CRM em ${o.etapa}${naEtapa !== null ? ` há ${naEtapa} dias` : ''}`)
      }
      if (o.semAgendamento) {
        item.pontos += 10
        item.sinais.push('sem próxima atividade no CRM')
      }
      item.linhas.push(`CRM: ${o.funil}, etapa ${o.etapa}${naEtapa !== null ? ` há ${naEtapa} dia(s)` : ''}${o.parada ? ', PARADA' : ''}${o.semAgendamento ? ', SEM próxima atividade' : ''}${o.valorMax ? `, valor até R$ ${Math.round(o.valorMax).toLocaleString('pt-BR')}` : ''}`)
      itens.set(item.ref, item)
    }
    for (const l of j.leadsNovos) {
      const c = clienteDoPainel(d.clientes, l)
      if (c && itens.get(`c:${c.id}`)) {
        const item = itens.get(`c:${c.id}`)!
        item.pontos += 15
        item.sinais.unshift('lead novo no CRM ainda não resolvido')
        item.linhas.push(`Lead novo no CRM ainda não resolvido${l.origem ? `, origem ${l.origem}` : ''}`)
        continue
      }
      const idade = dias(l.criadoEm, d.agora)
      const item: ItemCarteira = {
        ref: `l:${l.id}`, tipo: 'lead', nome: l.nome, telefone: l.telefone, clienteId: null, oportunidadeId: null,
        pontos: (l.virouOportunidade ? 20 : 35) + (idade !== null && idade <= 1 ? 10 : 0),
        sinais: [`lead novo sem atendimento${idade !== null ? ` há ${idade} dia(s)` : ''}`],
        linhas: [`Lead novo no CRM, ainda não resolvido${l.origem ? `, origem ${l.origem}` : ''}${l.imovel ? `, interesse no imóvel ${l.imovel}` : ''}${idade !== null ? `, chegou há ${idade} dia(s)` : ''}${l.virouOportunidade ? ', já virou oportunidade' : ''}`],
      }
      itens.set(item.ref, item)
    }
    for (const at of j.agenda) {
      if (at.situacao !== 'atrasada' && at.situacao !== 'hoje') continue
      const alvo = [...itens.values()].find((i) => (at.oportunidadeId && i.oportunidadeId === at.oportunidadeId) || (at.pessoa && i.nome.toLowerCase() === at.pessoa.toLowerCase()))
      if (!alvo) continue
      const desc = `${at.tipo}${at.assunto ? `: ${at.assunto}` : ''}`
      if (at.situacao === 'atrasada') {
        alvo.pontos += 12
        alvo.sinais.push(`atividade atrasada no CRM (${desc})`)
        alvo.linhas.push(`Atividade ATRASADA no CRM, era para ${dataRotulada(at.data, hojeDia, at.hora)}: ${desc}`)
      } else {
        alvo.pontos += 10
        alvo.linhas.push(`Atividade de HOJE no CRM, ${dataRotulada(at.data, hojeDia, at.hora)}: ${desc}`)
      }
    }
  }

  return [...itens.values()].filter((i) => i.pontos > 0).sort((a, b) => b.pontos - a.pontos)
}

function acaoPorSinais(i: ItemCarteira): Acao {
  const s = i.sinais.join(' ').toLowerCase()
  if (i.tipo === 'lead') return 'qualificar'
  if (s.includes('negocia') || s.includes('proposta')) return 'proposta'
  if (s.includes('whatsapp')) return 'mensagem'
  if (s.includes('sem contato') || s.includes('esfriando')) return 'reativar'
  if (s.includes('parada') || s.includes('sem próxima')) return 'registrar'
  return 'ligar'
}

// Lead novo, compromisso vencido ou de hoje, negociação e mensagem nova não
// esperam a semana, mesmo com pontuação mais baixa.
function urgenciaPorSinais(i: ItemCarteira): Urgencia {
  if (i.pontos >= 60) return 'agora'
  const s = i.sinais.join(' ').toLowerCase()
  if (i.pontos >= 35 || i.tipo === 'lead' || /lembrete vencido|compromisso hoje|negocia|proposta|whatsapp|lead novo/.test(s)) return 'hoje'
  return 'semana'
}

// Plano sem I.A.: os itens de maior pontuação, com o sinal mais forte como motivo.
export function prioridadesPorRegras(itens: ItemCarteira[]): Prioridade[] {
  return itens
    .filter((i) => i.sinais.length)
    .slice(0, 8)
    .map((i) => ({
      ref: i.ref,
      nome: i.nome,
      urgencia: urgenciaPorSinais(i),
      acao: acaoPorSinais(i),
      motivo: semTravessao(i.sinais.slice(0, 2).join('; ')),
      mensagem: null,
      tarefa: null,
      clienteId: i.clienteId,
      oportunidadeId: i.oportunidadeId,
      telefone: i.telefone,
    }))
}

export function planoPorRegras(itens: ItemCarteira[], base: Assistente['base'], agora: Date, aviso: string | null): Assistente {
  const prioridades = prioridadesPorRegras(itens)
  const leads = itens.filter((i) => i.tipo === 'lead').length
  const vencidos = itens.filter((i) => i.sinais.some((s) => s.startsWith('lembrete vencido'))).length
  const foco = [
    leads ? `Atender ${leads} lead(s) novo(s) do CRM ainda sem retorno.` : null,
    vencidos ? `Resolver ${vencidos} lembrete(s) vencido(s).` : null,
    prioridades[0] ? `Começar por ${prioridades[0].nome} (${prioridades[0].motivo}).` : null,
  ].filter((x): x is string => Boolean(x))
  return {
    gerado_em: agora.toISOString(),
    modo: 'regras',
    modelo: null,
    custo_usd: 0,
    resumo: prioridades.length
      ? `${prioridades.length} cliente(s) pedem atenção. A ordem abaixo segue os sinais objetivos da carteira (temperatura, dias sem contato, lembretes, mensagens novas e o CRM).`
      : 'Carteira em dia: nenhum sinal de urgência agora.',
    foco,
    prioridades,
    riscos: [],
    oportunidades: [],
    feitos: [],
    base,
    aviso,
  }
}

// ---- camada de I.A. -------------------------------------------------------------

const strOuNulo = { anyOf: [{ type: 'string' }, { type: 'null' }] } as const
export const ASSISTENTE_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['resumo', 'foco_do_dia', 'prioridades', 'riscos', 'oportunidades'],
  properties: {
    resumo: { type: 'string' },
    foco_do_dia: { type: 'array', items: { type: 'string' } },
    prioridades: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['ref', 'urgencia', 'acao', 'motivo', 'mensagem', 'tarefa'],
        properties: {
          ref: { type: 'string' },
          urgencia: { type: 'string', enum: [...URGENCIAS] },
          acao: { type: 'string', enum: [...ACOES] },
          motivo: { type: 'string' },
          mensagem: strOuNulo,
          tarefa: {
            anyOf: [
              { type: 'null' },
              { type: 'object', additionalProperties: false, required: ['titulo', 'em_dias'], properties: { titulo: { type: 'string' }, em_dias: { type: 'integer' } } },
            ],
          },
        },
      },
    },
    riscos: { type: 'array', items: { type: 'string' } },
    oportunidades: { type: 'array', items: { type: 'string' } },
  },
} as const

const PAPEL = `Você é o assistente pessoal de um corretor da Nagamboa Imóveis (Garopaba, SC). Todo dia você olha a carteira inteira dele e diz, sem rodeio, o que fazer primeiro para vender ou alugar mais. Você conhece o PADRÃO DE ATENDIMENTO da imobiliária (abaixo) e escreve no tom dele.

Como pensar:
- Priorize pelo dinheiro em jogo e pela chance de perder: negociação e proposta em andamento, cliente quente esfriando, lead novo sem retorno (minutos contam), compromisso vencido, mensagem nova sem resposta, oportunidade parada no CRM.
- Lead novo sem atendimento quase sempre vem primeiro: quem responde rápido ganha.
- Cliente frio ou perdido só entra se houver motivo concreto para reativar.
- Junte o que é da mesma pessoa; nunca repita uma pessoa.
- Seja específico: cite o imóvel, o orçamento, a objeção ou o passo combinado que está nos dados. Nada genérico como "fazer follow-up".
- Use SOMENTE os fatos fornecidos. Não invente nomes, valores, imóveis ou datas.
- Datas: a data de HOJE está no topo. Confie só nas datas por extenso dos itens, que já trazem entre parênteses se é hoje, amanhã ou quantos dias faltam. "Hoje" e "amanhã" dentro de resumos, passos combinados e mensagens antigas valem para a data em que foram escritos, nunca para hoje. Só diga que algo é hoje se o item disser (hoje). Na mensagem ao cliente, para compromisso que não é hoje, use o dia da semana (ex.: "nossa visita de sexta"). Se a data de um compromisso não estiver clara, peça confirmação em vez de afirmar.

O que devolver:
- resumo: 2 a 3 frases sobre o estado da carteira hoje, com números.
- foco_do_dia: 3 a 5 tarefas curtas, em ordem, que fecham o dia bem feito.
- prioridades: até ${MAX_PRIORIDADES}, da mais importante para a menos. ref é exatamente o código entre colchetes do item (ex.: c:abc123, l:55, o:9001). motivo em uma frase com o porquê concreto. urgencia: agora (próximas 2 horas), hoje, ou semana. acao: a principal. mensagem: texto pronto para mandar no WhatsApp, em primeira pessoa como o corretor, 1 a 3 frases, natural, sem promessas que ele não fez; null quando a ação for só interna. tarefa: quando valer registrar um compromisso, {titulo curto, em_dias: 0 hoje, 1 amanhã...}; senão null.
- riscos: até 4 frases sobre o que pode ser perdido se nada for feito.
- oportunidades: até 4 frases sobre o que pode ser ganho (cliente pronto para proposta, imóvel que casa, reativação promissora).
- Nunca use travessão (—) nem meia-risca (–). Português do Brasil.`

type RespostaIa = {
  resumo: string
  foco_do_dia: string[]
  prioridades: { ref: string; urgencia: string; acao: string; motivo: string; mensagem: string | null; tarefa: { titulo: string; em_dias: number } | null }[]
  riscos: string[]
  oportunidades: string[]
}

export function mensagemParaIa(itens: ItemCarteira[], corretorNome: string, agora: Date): string {
  const hoje = agora.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })
  const blocos = itens.slice(0, MAX_ITENS_IA).map((i) => {
    const tipo = i.tipo === 'lead' ? 'LEAD DO CRM' : i.tipo === 'oportunidade' ? 'OPORTUNIDADE DO CRM' : 'CLIENTE'
    return [`[${i.ref}] ${i.nome} (${tipo})`, ...i.linhas.map((l) => `  - ${l}`)].join('\n')
  })
  return [
    `HOJE: ${hoje}`,
    `CORRETOR: ${corretorNome}`,
    `CARTEIRA (${itens.length} itens com algum sinal; abaixo os ${Math.min(itens.length, MAX_ITENS_IA)} mais relevantes pelas regras):`,
    '',
    blocos.join('\n\n'),
    '',
    'Devolva o plano no formato JSON exigido.',
  ].join('\n')
}

// Confere a resposta: só refs conhecidas, sem repetir, enums válidos, textos
// sem travessão. Item inválido é descartado em vez de derrubar o plano.
export function validarResposta(bruto: unknown, itens: ItemCarteira[]): Omit<Assistente, 'gerado_em' | 'modo' | 'modelo' | 'custo_usd' | 'feitos' | 'base' | 'aviso'> {
  const r = (bruto ?? {}) as Partial<RespostaIa>
  const porRef = new Map(itens.map((i) => [i.ref, i]))
  const vistos = new Set<string>()
  const prioridades: Prioridade[] = []
  for (const p of Array.isArray(r.prioridades) ? r.prioridades : []) {
    const item = porRef.get(String(p?.ref ?? '').trim())
    if (!item || vistos.has(item.ref)) continue
    vistos.add(item.ref)
    const tarefa = p.tarefa && typeof p.tarefa.titulo === 'string' && p.tarefa.titulo.trim()
      ? { titulo: semTravessao(corta(p.tarefa.titulo.trim(), 120)), em_dias: Math.min(30, Math.max(0, Math.round(Number(p.tarefa.em_dias) || 0))) }
      : null
    prioridades.push({
      ref: item.ref,
      nome: item.nome,
      urgencia: (URGENCIAS as readonly string[]).includes(p.urgencia) ? (p.urgencia as Urgencia) : 'hoje',
      acao: (ACOES as readonly string[]).includes(p.acao) ? (p.acao as Acao) : 'ligar',
      motivo: semTravessao(String(p.motivo ?? '').trim()) || item.sinais[0] || '',
      mensagem: typeof p.mensagem === 'string' && p.mensagem.trim() ? semTravessao(p.mensagem.trim()) : null,
      tarefa,
      clienteId: item.clienteId,
      oportunidadeId: item.oportunidadeId,
      telefone: item.telefone,
    })
    if (prioridades.length >= MAX_PRIORIDADES) break
  }
  const lista = (v: unknown, n: number) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()).slice(0, n).map((x) => semTravessao(String(x).trim())) : [])
  return {
    resumo: semTravessao(String(r.resumo ?? '').trim()),
    foco: lista(r.foco_do_dia, 5),
    prioridades,
    riscos: lista(r.riscos, 4),
    oportunidades: lista(r.oportunidades, 4),
  }
}

async function chamarIa(itens: ItemCarteira[], corretor: CorretorLogado, modelo: string, agora: Date): Promise<{ resposta: unknown; modelo: string; custo: number }> {
  const apiKey = process.env.ANTHROPIC_API_KEY!
  const { texto: padrao } = await obterPadraoAtendimento()
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2026-10-21' },
    body: JSON.stringify({
      model: modelo,
      max_tokens: 12000,
      output_config: { effort: process.env.PAINEL_ANTHROPIC_EFFORT || 'medium', format: { type: 'json_schema', schema: ASSISTENTE_JSON_SCHEMA } },
      system: [
        { type: 'text', text: PAPEL },
        { type: 'text', text: `PADRÃO DE ATENDIMENTO DA IMOBILIÁRIA:\n\n${padrao}`, cache_control: { type: 'ephemeral' } },
      ],
      messages: [{ role: 'user', content: mensagemParaIa(itens, corretor.nome, agora) }],
    }),
  })
  if (!res.ok) throw new Error(`Anthropic API ${res.status}: ${(await res.text().catch(() => '')).slice(0, 300)}`)
  const corpo = (await res.json()) as {
    content?: { type: string; text?: string }[]
    stop_reason?: string
    usage?: { input_tokens?: number; output_tokens?: number; cache_read_input_tokens?: number; cache_creation_input_tokens?: number }
    model?: string
  }
  if (corpo.stop_reason === 'refusal') throw new Error('A I.A. recusou montar o plano.')
  if (corpo.stop_reason === 'max_tokens') throw new Error('A resposta da I.A. foi cortada por tamanho.')
  const texto = (corpo.content ?? []).filter((b) => b.type === 'text' && b.text).map((b) => b.text).join('')
  const u = corpo.usage ?? {}
  const entrada = (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0)
  return { resposta: extrairJson(texto), modelo: corpo.model ?? modelo, custo: estimarCustoUsd(modelo, entrada, u.output_tokens ?? 0) }
}

// ---- montar, guardar, ler ------------------------------------------------------------

export async function assistenteGuardado(db: PainelDb, corretorId: number): Promise<Assistente | null> {
  const bruto = await db.obterConfig(chave(corretorId)).catch(() => null)
  if (!bruto) return null
  try {
    return JSON.parse(bruto) as Assistente
  } catch {
    return null
  }
}

// Vence uma vez por dia: depois das 6h de Brasília, o plano de ontem é velho.
export const VERSAO_ASSISTENTE = 2

export function assistenteVencido(a: Assistente | null, agora = new Date()): boolean {
  if (!a || a.versao !== VERSAO_ASSISTENTE) return true
  const hojeSP = agora.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
  const horaSP = Number(new Intl.DateTimeFormat('pt-BR', { hour: 'numeric', hour12: false, timeZone: 'America/Sao_Paulo' }).format(agora))
  const geradoSP = new Date(a.gerado_em).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
  return geradoSP < hojeSP && horaSP >= 6
}

export async function gerarAssistente(db: PainelDb, corretor: CorretorLogado): Promise<Assistente> {
  const agora = new Date()
  // Jetimob: o retrato guardado serve; se venceu, tenta um novo com prazo
  let jetimob: CarteiraJetimob | null = await carteiraGuardada(db, corretor.id)
  const novo = await Promise.race([
    carteiraJetimob(db, corretor.id).catch(() => null),
    new Promise<null>((r) => setTimeout(() => r(null), 45_000)),
  ])
  if (novo) jetimob = novo
  const [clientes, analises, lembretes, chats] = await Promise.all([
    db.listarClientes(corretor.id),
    db.listarAnalisesRecentes(corretor.id, 400),
    db.listarLembretes({ corretor_id: corretor.id, status: 'pendente' }),
    db.listarChatsWhatsapp(corretor.id).catch(() => []),
  ])
  const itens = montarItens({ clientes, analises, lembretes, chats, jetimob, agora: agora.getTime() })
  const base = {
    clientes: clientes.length,
    leads: jetimob?.leadsNovos.length ?? 0,
    oportunidades: jetimob?.oportunidades.length ?? 0,
    comJetimob: Boolean(jetimob),
  }

  let plano: Assistente
  if (!process.env.ANTHROPIC_API_KEY || !itens.length) {
    plano = planoPorRegras(itens, base, agora, process.env.ANTHROPIC_API_KEY ? null : 'Sem a chave da I.A.: plano montado só pelas regras.')
  } else {
    try {
      const r = await chamarIa(itens, corretor, await modeloDasAnalises(db), agora)
      const v = validarResposta(r.resposta, itens)
      if (!v.prioridades.length) throw new Error('A I.A. não devolveu prioridades válidas.')
      plano = { ...v, gerado_em: agora.toISOString(), modo: 'ia', modelo: r.modelo, custo_usd: r.custo, feitos: [], base, aviso: null }
    } catch (err) {
      console.error('[painel] assistente', err)
      plano = planoPorRegras(itens, base, agora, `A I.A. não respondeu (${(err as Error).message.slice(0, 120)}); plano montado pelas regras.`)
    }
  }
  // aviso da conexão do Jetimob (conta de outra pessoa, usuário não achado)
  const avisoJetimob = jetimob?.avisos.find((a) => a.startsWith('Jetimob conectado') || a.startsWith('O Jetimob está conectado'))
  if (avisoJetimob) plano.aviso = [plano.aviso, avisoJetimob].filter(Boolean).join(' ')
  plano.versao = VERSAO_ASSISTENTE
  await db.salvarConfig(chave(corretor.id), JSON.stringify(plano))
  return plano
}

export async function marcarFeito(db: PainelDb, corretorId: number, ref: string, feito: boolean): Promise<Assistente | null> {
  const a = await assistenteGuardado(db, corretorId)
  if (!a) return null
  const feitos = new Set(a.feitos)
  if (feito) feitos.add(ref)
  else feitos.delete(ref)
  const novo = { ...a, feitos: [...feitos] }
  await db.salvarConfig(chave(corretorId), JSON.stringify(novo))
  return novo
}

// Tarefa sugerida vira atividade na agenda do Jetimob, vinculada à
// oportunidade quando há uma. Só a pedido do corretor (botão na tela).
const TIPO_ATIVIDADE: Record<Acao, number> = { ligar: 1, mensagem: 5, visita: 6, proposta: 3, qualificar: 1, reativar: 5, registrar: 4 }

export async function criarTarefaJetimob(db: PainelDb, corretorId: number, p: Prioridade): Promise<string> {
  const { estadoConexao, usarFerramentas } = await import('./jetimob-mcp')
  const { conectado } = await estadoConexao(db, corretorId).catch(() => ({ conectado: false }))
  if (!conectado) throw new Error('Conecte o Jetimob em Configurações para criar tarefas lá.')
  const dono = await (await import('./jetimob-usuario')).responsavelParaCriar(db, corretorId)
  const titulo = p.tarefa?.titulo || `${ROTULO_ACAO[p.acao]}: ${p.nome}`
  const data = new Date(Date.now() + (p.tarefa?.em_dias ?? 0) * DIA).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
  const args: Record<string, unknown> = {
    type: TIPO_ATIVIDADE[p.acao],
    responsible: dono,
    date: data,
    time: '09:00',
    duration_minutes: 30,
    subject: corta(`${titulo}${p.oportunidadeId ? '' : ` (${p.nome})`}`, 120),
    description: [p.motivo, p.mensagem ? `Mensagem sugerida: ${p.mensagem}` : null].filter(Boolean).join('\n'),
  }
  if (p.oportunidadeId) args.opportunity_id = p.oportunidadeId
  const r = await usarFerramentas(db, corretorId, (ferramenta) => ferramenta('atividades_criar', args))
  if (r.erro) throw new Error(r.texto.slice(0, 200) || 'O Jetimob recusou a atividade.')
  return `${titulo} em ${data.slice(8, 10)}/${data.slice(5, 7)}`
}
