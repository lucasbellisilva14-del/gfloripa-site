// Bloco H: assistente do corretor (regras de prioridade, validação da
// resposta da I.A. e plano sem I.A.).
import { test } from 'node:test'
import assert from 'node:assert/strict'

const a = await import('../../src/lib/painel/assistente.ts')

const AGORA = Date.parse('2026-12-10T12:00:00Z')
const diasAtras = (n) => new Date(AGORA - n * 86_400_000).toISOString()
const cliente = (id, extra) => ({
  id, corretor_id: 1, nome: `Cliente ${id}`, telefone: null, email: null, tipo: 'comprador', tipo_origem: 'ia', origem: null,
  temperatura: 'morno', nota_temperatura: 5, estagio: 'qualificacao', resumo: null, ultima_interacao: diasAtras(1),
  criado_em: diasAtras(30), atualizado_em: diasAtras(1), ...extra,
})

const base = {
  clientes: [
    cliente('quente', { temperatura: 'muito_quente', estagio: 'negociacao', ultima_interacao: diasAtras(6), telefone: '48999990000' }),
    cliente('morno'),
    cliente('perdido', { temperatura: 'frio', estagio: 'perdido', ultima_interacao: diasAtras(60) }),
    cliente('lembrete', { temperatura: 'morno' }),
  ],
  analises: [],
  lembretes: [{ id: 'l1', cliente_id: 'lembrete', corretor_id: 1, titulo: 'Mandar fotos', descricao: null, data: diasAtras(3), status: 'pendente', origem: 'ia', analise_id: null, criado_em: diasAtras(5), atualizado_em: diasAtras(5) }],
  chats: [],
  jetimob: {
    atualizado_em: diasAtras(0), totalAbertas: 3, avisos: [], agenda: [],
    leadsNovos: [{ id: 77, nome: 'Lead Novo', telefone: '48988887777', email: null, origem: 'Site', imovel: 'C0412', criadoEm: diasAtras(0), virouOportunidade: false }],
    oportunidades: [{ id: 900, nome: 'Cliente quente', telefone: '48999990000', funil: 'Venda', etapa: 'Proposta', naEtapaDesde: diasAtras(20), parada: true, semAgendamento: true, valorMax: 800000, responsavel: null }],
  },
  agora: AGORA,
}

test('ordena a carteira pelos sinais e junta o mesmo cliente do CRM', () => {
  const itens = a.montarItens(base)
  const refs = itens.map((i) => i.ref)
  assert.equal(refs[0], 'c:quente', 'negociação quente parada vem primeiro')
  assert.ok(refs.includes('l:77'), 'lead novo do Jetimob entra')
  assert.ok(!refs.includes('o:900'), 'oportunidade casada com o cliente não vira item separado')
  assert.equal(itens[0].oportunidadeId, 900)
  assert.ok(itens[0].sinais.some((s) => s.includes('parada')))
  const lemb = itens.find((i) => i.ref === 'c:lembrete')
  assert.ok(lemb.sinais[0].startsWith('lembrete vencido'))
  assert.ok(!refs.includes('c:perdido'), 'perdido sem motivo fica de fora')
})

test('plano por regras (sem I.A.)', () => {
  const itens = a.montarItens(base)
  const plano = a.planoPorRegras(itens, { clientes: 4, leads: 1, oportunidades: 1, comJetimob: true }, new Date(AGORA), 'aviso')
  assert.equal(plano.modo, 'regras')
  assert.equal(plano.prioridades[0].ref, 'c:quente')
  assert.equal(plano.prioridades[0].urgencia, 'agora')
  assert.equal(plano.prioridades.find((p) => p.ref === 'l:77').acao, 'qualificar')
  assert.ok(plano.foco[0].includes('lead'))
})

test('valida a resposta da I.A.: refs desconhecidas, repetidas, enums e travessão', () => {
  const itens = a.montarItens(base)
  const v = a.validarResposta({
    resumo: 'Carteira boa — mas com riscos.',
    foco_do_dia: ['Ligar para o lead', 'x'],
    prioridades: [
      { ref: 'l:77', urgencia: 'agora', acao: 'qualificar', motivo: 'Lead novo – responder rápido', mensagem: 'Oi! Vi seu interesse no C0412.', tarefa: null },
      { ref: 'c:inventado', urgencia: 'agora', acao: 'ligar', motivo: 'x', mensagem: null, tarefa: null },
      { ref: 'l:77', urgencia: 'hoje', acao: 'ligar', motivo: 'repetido', mensagem: null, tarefa: null },
      { ref: 'c:quente', urgencia: 'xyz', acao: 'voar', motivo: 'Proposta parada', mensagem: '  ', tarefa: { titulo: 'Retomar proposta', em_dias: 99 } },
    ],
    riscos: ['Perder a negociação'],
    oportunidades: [],
  }, itens)
  assert.deepEqual(v.prioridades.map((p) => p.ref), ['l:77', 'c:quente'])
  assert.ok(!/[\u2013\u2014]/.test(v.resumo + v.prioridades[0].motivo))
  assert.equal(v.prioridades[0].telefone, '48988887777')
  assert.equal(v.prioridades[1].urgencia, 'hoje')
  assert.equal(v.prioridades[1].acao, 'ligar')
  assert.equal(v.prioridades[1].mensagem, null)
  assert.equal(v.prioridades[1].tarefa.em_dias, 30)
  assert.equal(v.prioridades[1].oportunidadeId, 900)
})

test('mensagem para a I.A. traz as refs e os fatos', () => {
  const itens = a.montarItens(base)
  const m = a.mensagemParaIa(itens, 'Marcia', new Date(AGORA))
  assert.ok(m.includes('[c:quente]'))
  assert.ok(m.includes('[l:77] Lead Novo (LEAD DO CRM)'))
  assert.ok(m.includes('PARADA'))
})

test('plano vence uma vez por dia, depois das 6h de Brasília', () => {
  const plano = { gerado_em: '2026-12-09T20:00:00Z', versao: 2 }
  assert.equal(a.assistenteVencido(null), true)
  assert.equal(a.assistenteVencido(plano, new Date('2026-12-10T08:00:00Z')), false) // 5h em SP
  assert.equal(a.assistenteVencido(plano, new Date('2026-12-10T10:00:00Z')), true) // 7h em SP
  assert.equal(a.assistenteVencido({ gerado_em: '2026-12-10T10:30:00Z', versao: 2 }, new Date('2026-12-10T18:00:00Z')), false)
})

// Caso real (10/12/2026): visita do Binho na sexta 11/12 virou "hoje". O
// lembrete é hora de Brasília sem fuso e o servidor roda em UTC; e a análise
// da véspera dizia "amanhã".
test('datas no calendário de Brasília, por extenso e com a distância calculada', () => {
  assert.equal(a.diaDoLembrete('2026-12-11T15:00'), '2026-12-11')
  assert.equal(a.diaDoLembrete('2026-12-11T01:30:00Z'), '2026-12-10', '01:30 UTC ainda é dia 10 em Brasília')
  assert.equal(a.horaDoLembrete('2026-12-11T15:00'), '15:00')
  assert.equal(a.quando('2026-12-11', '2026-12-10'), 'amanhã')
  assert.equal(a.quando('2026-12-08', '2026-12-10'), 'há 2 dias')
  assert.equal(a.porExtenso('2026-12-11', '15:00'), 'sexta-feira, 11/12 às 15:00')
})

test('visita de sexta vista na quinta à noite (já sexta em UTC) é amanhã, não hoje', () => {
  const quintaNoite = Date.parse('2026-12-11T02:30:00Z') // quinta 23:30 em Brasília
  const binho = { id: 'binho', corretor_id: 1, nome: 'Binho', telefone: null, email: null, tipo: 'locatario', tipo_origem: 'ia', origem: null, temperatura: 'quente', nota_temperatura: 70, estagio: 'visita_agendada', resumo: 'Visita marcada para amanhã no sítio SI02920.', ultima_interacao: '2026-12-10T14:00:00Z', criado_em: '2026-12-01T00:00:00Z', atualizado_em: '2026-12-10T14:00:00Z' }
  const analise = { id: 'an1', conversa_id: 'cv', cliente_id: 'binho', corretor_id: 1, modelo: 'x', tokens_entrada: 0, tokens_saida: 0, custo_usd: 0, demo: false, criado_em: '2026-12-10T14:00:00Z',
    resultado: { proximos_passos: ['Confirmar a visita de amanhã'], fatos: { orcamento: null, objecoes: [], imoveis_citados: ['SI02920'] }, insights: [] } }
  const lembrete = { id: 'lv', cliente_id: 'binho', corretor_id: 1, titulo: 'Visita ao sítio SI02920', descricao: null, data: '2026-12-11T15:00', status: 'pendente', origem: 'ia', analise_id: 'an1', criado_em: '2026-12-10T14:00:00Z', atualizado_em: '2026-12-10T14:00:00Z' }
  const [item] = a.montarItens({ clientes: [binho], analises: [analise], lembretes: [lembrete], chats: [], jetimob: null, agora: quintaNoite })
  const texto = item.linhas.join('\n')
  assert.ok(!item.sinais.some((s) => s.startsWith('compromisso hoje')))
  assert.ok(texto.includes('Compromisso de AMANHÃ, sexta-feira, 11/12 às 15:00 (amanhã): Visita ao sítio SI02920'))
  assert.ok(texto.includes('Última análise feita em quinta-feira, 10/12 (hoje)'))
  // na sexta de manhã, aí sim é hoje
  const [sexta] = a.montarItens({ clientes: [binho], analises: [analise], lembretes: [lembrete], chats: [], jetimob: null, agora: Date.parse('2026-12-11T12:00:00Z') })
  assert.ok(sexta.sinais[0].startsWith('compromisso hoje'))
  assert.ok(sexta.linhas.join('\n').includes('Última análise feita em quinta-feira, 10/12 (ontem)'))
})
