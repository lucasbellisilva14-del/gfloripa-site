// Registrar tudo no Jetimob: funil e etapa sugeridos, orçamento em reais,
// plano a partir da análise e validação do que a tela confirma.
import { test } from 'node:test'
import assert from 'node:assert/strict'

const r = await import('../../src/lib/painel/jetimob-registro.ts')

// funis reais da Nagamboa (nomes e etapas como vieram do Jetimob)
const funis = [
  { id: 68852, nome: 'Funil de Captação', contrato: 'Venda', etapas: ['Primeiro Contato', 'Em qualificação', 'Aguardando documentação', 'Autorização de Venda', 'Preparação do anúncio', 'Imóvel publicado', 'Não captado'].map((n, i) => ({ id: 100 + i, nome: n })) },
  { id: 68906, nome: 'Funil de Esteira de Vendas', contrato: 'Venda', etapas: [{ id: 200, nome: 'Proposta de Compra e Venda' }] },
  { id: 68845, nome: 'Funil de Pós Venda', contrato: 'Venda', etapas: [{ id: 300, nome: 'Entrada no Pós Venda' }] },
  { id: 27244, nome: 'Funil de Venda', contrato: 'Venda', etapas: ['Novo lead', 'Aguardando lead', 'Qualificação', 'Atendimento longo prazo', 'Atendimento', 'Visita', 'Negociação', 'Assinar proposta', 'Assinar contrato', 'Pós venda'].map((n, i) => ({ id: 400 + i, nome: n })) },
  { id: 27245, nome: 'Funil de Locação', contrato: 'Locação', etapas: ['Captação', 'Qualificação', 'Visita', 'Proposta', 'Documentação', 'Vistoria', 'Fechamento'].map((n, i) => ({ id: 500 + i, nome: n })) },
  { id: 27246, nome: 'Funil de Temporada', contrato: 'Temporada', etapas: [{ id: 600, nome: 'Captação' }, { id: 601, nome: 'Atendimento' }, { id: 602, nome: 'Reserva' }] },
]
const etapa = (funilId, estagio) => {
  const f = funis.find((x) => x.id === funilId)
  return f.etapas.find((e) => e.id === r.etapaSugerida(f, estagio))?.nome ?? null
}

test('funil pelo papel do cliente', () => {
  assert.equal(r.funilSugerido(funis, 'comprador').id, 27244)
  assert.equal(r.funilSugerido(funis, 'indefinido').id, 27244)
  assert.equal(r.funilSugerido(funis, 'locatario').id, 27245)
  assert.equal(r.funilSugerido(funis, 'proprietario').id, 68852)
})

test('etapa pelo estágio da análise, nos funis reais', () => {
  assert.equal(etapa(27244, 'primeiro_contato'), 'Novo lead')
  assert.equal(etapa(27244, 'qualificacao'), 'Qualificação')
  assert.equal(etapa(27244, 'visita_agendada'), 'Visita')
  assert.equal(etapa(27244, 'proposta'), 'Assinar proposta')
  assert.equal(etapa(27244, 'negociacao'), 'Negociação')
  assert.equal(etapa(27244, 'fechamento'), 'Assinar contrato')
  assert.equal(etapa(27244, 'perdido'), null)
  assert.equal(etapa(27245, 'negociacao'), 'Proposta')
  assert.equal(etapa(27245, 'fechamento'), 'Fechamento')
  assert.equal(etapa(68852, 'qualificacao'), 'Em qualificação')
  assert.equal(etapa(68852, 'fechamento'), 'Autorização de Venda')
})

test('valor do orçamento em reais', () => {
  assert.equal(r.valorDoOrcamento('até 800 mil'), 800000)
  assert.equal(r.valorDoOrcamento('R$ 1,2 milhão'), 1200000)
  assert.equal(r.valorDoOrcamento('entre 600 e 750.000'), 750000)
  assert.equal(r.valorDoOrcamento('R$ 450.000,00 à vista'), 450000)
  assert.equal(r.valorDoOrcamento('não informou'), null)
  assert.equal(r.valorDoOrcamento(null), null)
})

test('acharId encontra o id em resposta aninhada', () => {
  assert.equal(r.acharId({ opportunity: { id: 42 } }), 42)
  assert.equal(r.acharId({ opportunityId: 7, person: { id: 3 } }), 7)
  assert.equal(r.acharId({ ok: true }), null)
})

const analise = (extra = {}) => ({
  id: 'a1', cliente_id: 'c1', corretor_id: 1, conversa_id: 'v1', criado_em: '', modelo: '', tokens_entrada: 0, tokens_saida: 0, custo_usd: 0, demo: false,
  resultado: {
    transcricao: null, resumo: '', tipo_cliente: 'comprador', temperatura: { nivel: 'quente', nota: 72, justificativa: 'Orçamento definido.' },
    estagio: 'visita_agendada',
    fatos: { orcamento: 'até 800 mil', forma_pagamento: null, prazo: null, composicao_familiar: null, regiao_desejada: null, tipo_imovel: null, imoveis_citados: ['133-IMO'], objecoes: [], preferencias: [], contato: { nome: null, telefone: null, email: null } },
    insights: [], proxima_mensagem: { curta: '', longa: '' }, texto_jetimob: 'Cliente quer visitar o 133-IMO.',
    lembretes: [
      { titulo: 'Visita ao 133-IMO', data: '2026-12-20T15:00:00', trecho: '', confianca: 'alta' },
      { titulo: 'Ligar para confirmar', data: '2026-12-01', trecho: '', confianca: 'alta' },
    ],
    perguntas_abertas: [], proximos_passos: ['Mandar fotos'], qualidade_atendimento: { nota: 80, pontos_fortes: [], faltou_perguntar: [], observacoes: '' },
    ...extra,
  },
})
const cliente = { id: 'c1', corretor_id: 1, nome: 'Mariana Costa', telefone: '(48) 99911-0001', email: null, tipo: 'comprador', tipo_origem: 'ia', origem: 'whatsapp', temperatura: null, nota_temperatura: null, estagio: null, resumo: null, ultima_interacao: null, criado_em: '', atualizado_em: '' }
const origens = [{ id: '1138832', nome: 'WhatsApp' }, { id: '1138822', nome: 'Instagram' }]

test('plano: cliente novo, funil de venda na etapa Visita, tarefas futuras e visita', () => {
  const p = r.montarPlano({ analise: analise(), cliente, busca: { pessoas: [], oportunidades: [], funis }, origens, agora: new Date('2026-12-10T12:00:00Z') })
  assert.equal(p.pessoa, null)
  assert.equal(p.podeCadastrar, true)
  assert.equal(p.origemSugerida, '1138832')
  assert.equal(p.funilId, 27244)
  assert.equal(p.etapaId, 405)
  assert.equal(p.valorMax, 800000)
  assert.deepEqual(p.tarefas.map((t) => [t.titulo, t.data, t.hora, t.tipo]), [['Visita ao 133-IMO', '2026-12-20', '15:00', 6]])
  assert.deepEqual(p.visita, { codigo: '133-IMO', data: '2026-12-20', hora: '15:00' })
  assert.ok(p.nota.includes('Temperatura: quente (72/100)'))
  assert.ok(!/[–—]/.test(p.nota))
})

test('plano: sem lembrete futuro vira tarefa do próximo passo; sem telefone avisa', () => {
  const a = analise({ lembretes: [], estagio: 'qualificacao' })
  const p = r.montarPlano({ analise: a, cliente: { ...cliente, telefone: null }, busca: { pessoas: [], oportunidades: [], funis }, origens, agora: new Date('2026-12-10T12:00:00Z') })
  assert.equal(p.tarefas.length, 1)
  assert.equal(p.tarefas[0].data, '2026-12-11')
  assert.equal(p.tarefas[0].tipo, 5)
  assert.equal(p.visita, null)
  assert.equal(p.podeCadastrar, false)
  assert.ok(p.avisos.some((x) => x.includes('sem telefone')))
})

test('validarPedido', () => {
  assert.equal(r.validarPedido({}), 'Escolha o funil')
  assert.equal(r.validarPedido({ funil_id: 1 }), 'Para cadastrar no Jetimob, informe nome e telefone')
  const ok = r.validarPedido({ funil_id: '27244', etapa_id: '', cadastrar: { nome: 'Mariana', telefone: '48 99911-0001', origem_id: '1138832' }, valor_max: '800000', nota: ' x ', tarefas: [{ titulo: 'Ligar', data: '2026-12-11', hora: '09:00', tipo: 1 }], visita: null })
  assert.equal(ok.etapa_id, null)
  assert.equal(ok.valor_max, 800000)
  assert.equal(ok.nota, 'x')
  assert.equal(ok.cadastrar.email, null)
  assert.equal(r.validarPedido({ funil_id: 1, person_id: 9, tarefas: [{ titulo: 'x', data: '11/12', hora: '9h', tipo: 1 }] }), 'Tarefa com data, hora ou assunto inválido')
  assert.equal(r.validarPedido({ funil_id: 1, person_id: 9, visita: { codigo: '', data: '2026-12-11', hora: '09:00' } }), 'Visita com imóvel, data ou hora inválido')
})
