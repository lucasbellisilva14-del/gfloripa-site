// Bloco F: retrato da carteira no Jetimob (agenda, leads, oportunidades
// esquecidas) e a ponte entre lembretes do painel e atividades do Jetimob.
import { test } from 'node:test'
import assert from 'node:assert/strict'

const c = await import('../../src/lib/painel/jetimob-carteira.ts')

// formato real de atividades_listar (dados trocados)
const agendaBruta = { items: [
  { id: 1, type: 'Mensagem', subject: 'Rever interesse', date: '02/12/2026', time: '16:00', status: 'Atrasada', done: false, personName: 'Nacho', personId: 10, opportunityId: 100 },
  { id: 2, type: 'Mensagem', subject: 'Rever interesse', date: '10/12/2026', time: '16:00', status: 'Para hoje', done: false, personName: 'Sinara', personId: 11, opportunityId: 101 },
  { id: 3, type: 'Visita', subject: 'Visita ao C0412', date: '12/12/2026', time: '15:00', status: 'Futura', done: false, personName: 'Mariana Costa', personId: 12, opportunityId: 102 },
  { id: 4, type: 'Mensagem', subject: '', date: '01/12/2026', time: '16:00', status: 'Concluída', done: true, personName: 'Fernando', personId: 13, opportunityId: 103 },
], hasNextPage: false }

test('datas e situação das atividades', () => {
  assert.equal(c.dataBrParaIso('02/12/2026'), '2026-12-02')
  assert.equal(c.dataBrParaIso('2026-12-02T10:00:00Z'), '2026-12-02')
  assert.equal(c.somarDias('2026-12-30', 3), '2027-01-02')
  const a = c.lerAtividades(agendaBruta, '2026-12-10')
  assert.deepEqual(a.map((x) => x.situacao), ['atrasada', 'hoje', 'futura', 'concluida'])
  assert.equal(a[2].data, '2026-12-12')
  assert.equal(a[2].pessoa, 'Mariana Costa')
})

test('leads em formatos prováveis', () => {
  const l = c.lerLeads({ items: [
    { id: 5, name: 'Ana', phone: '+5548999990000', source: { name: 'Instagram' }, propertyCode: 'C0412', createdAt: '2026-12-09T10:00:00Z' },
    { inboxId: 'x9', fullName: 'Beto', phones: ['48 98888-0000'], emails: ['b@x.com'], opportunityId: 77 },
  ] })
  assert.deepEqual(l.map((x) => [x.id, x.nome, x.telefone, x.origem, x.imovel, x.virouOportunidade]), [
    [5, 'Ana', '+5548999990000', 'Instagram', 'C0412', false],
    ['x9', 'Beto', '48 98888-0000', null, null, true],
  ])
})

test('oportunidades paradas e sem agendamento se juntam', () => {
  const bruto = (ids) => ({ columns: [{ stepId: 1, name: 'Qualificação', total: ids.length, items: ids.map((id) => ({ opportunityId: id, name: `Op ${id}`, phone: null, inStepSince: `2026-1${id}-01` })) }] })
  const paradas = c.lerOportunidades('Funil de Venda', bruto([1, 2]), { parada: true })
  const semAg = c.lerOportunidades('Funil de Venda', bruto([2, 3]), { semAgendamento: true })
  const j = c.juntarOportunidades([paradas, semAg])
  assert.equal(j.length, 3)
  assert.equal(j[0].id, 2)
  assert.ok(j[0].parada && j[0].semAgendamento)
  assert.equal(c.totalDasColunas(bruto([1, 2, 3])), 3)
})

test('lembrete casa com a atividade do mesmo dia pelo assunto ou pelo nome e hora', () => {
  const agenda = c.lerAtividades(agendaBruta, '2026-12-10')
  // 15:00 em São Paulo = 18:00 UTC
  assert.equal(c.atividadeDoLembrete({ titulo: 'Visita ao C0412', data: '2026-12-12T18:00:00.000Z' }, agenda)?.id, 3)
  assert.equal(c.atividadeDoLembrete({ titulo: 'Mostrar a casa', data: '2026-12-12T18:00:00.000Z' }, agenda, 'Mariana Souza')?.id, 3)
  assert.equal(c.atividadeDoLembrete({ titulo: 'Mostrar a casa', data: '2026-12-12T18:00:00.000Z' }, agenda, 'Pedro'), null)
  assert.equal(c.atividadeDoLembrete({ titulo: 'Visita ao C0412', data: '2026-12-13T18:00:00.000Z' }, agenda), null)
  assert.ok(c.mesmoAssunto('Ligar para confirmar visita', 'ligar para confirmar a visita') === false)
  assert.ok(c.mesmoAssunto('Rever interesse', 'rever  interesse'))
})

test('cliente do painel pelo telefone ou nome', () => {
  const clientes = [{ id: 'a', nome: 'Mariana Costa', telefone: '(48) 99911-0001' }, { id: 'b', nome: 'Sinara', telefone: null }]
  assert.equal(c.clienteDoPainel(clientes, { nome: 'Mari', telefone: '+5548999110001' })?.id, 'a')
  assert.equal(c.clienteDoPainel(clientes, { nome: 'sinara', telefone: null })?.id, 'b')
  assert.equal(c.clienteDoPainel(clientes, { nome: 'Zé', telefone: null }), null)
})

test('retrato vence depois de 15 minutos', () => {
  const agora = Date.parse('2026-12-10T12:00:00Z')
  assert.equal(c.carteiraVencida(null, agora), true)
  const dono = { id: 77723, nome: 'Lucas Belli da Silva' }
  assert.equal(c.carteiraVencida({ atualizado_em: '2026-12-10T11:50:00Z', responsavel: dono }, agora), false)
  assert.equal(c.carteiraVencida({ atualizado_em: '2026-12-10T11:40:00Z', responsavel: dono }, agora), true)
  // retrato de antes da identificação do usuário (podia ser de outra conta) é refeito
  assert.equal(c.carteiraVencida({ atualizado_em: '2026-12-10T11:50:00Z' }, agora), true)
})
