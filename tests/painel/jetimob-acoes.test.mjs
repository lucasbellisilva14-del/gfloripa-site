// Ações no Jetimob pela ficha: casar oportunidades com o cliente, telefone
// no formato da Jetimob, validação do que vem da tela e texto da nota.
import { test } from 'node:test'
import assert from 'node:assert/strict'

const j = await import('../../src/lib/painel/jetimob-acoes.ts')

const funil = { id: 10, name: 'Funil de Venda', contract: 'Venda', steps: [{ id: 1, name: 'Novo lead' }, { id: 2, name: 'Visita' }, { id: 3, name: 'Negociação' }] }
const colunas = [
  { stepId: 1, name: 'Novo lead', items: [{ opportunityId: 100, name: 'Mariana', phone: '(48) 99911-0001', responsible: 'Murilo', isStagnant: true }] },
  { stepId: 2, name: 'Visita', items: [{ opportunityId: 200, name: 'Mariana Souza', phone: '(47) 98888-7777', responsible: 'Murilo', isStagnant: false }] },
  { stepId: 3, name: 'Negociação', items: [] },
]

test('telefoneE164 põe o DDI do Brasil e recusa número curto', () => {
  assert.equal(j.telefoneE164('(48) 99911-0001'), '+5548999110001')
  assert.equal(j.telefoneE164('+55 48 99911-0001'), '+5548999110001')
  assert.equal(j.telefoneE164('5548999110001'), '+5548999110001')
  assert.equal(j.telefoneE164('9911-0001'), null)
  assert.equal(j.telefoneE164(null), null)
})

test('mesmoTelefone ignora DDI, DDD e o nono dígito pelo final', () => {
  assert.ok(j.mesmoTelefone('+55 48 99911-0001', '(48) 99911-0001'))
  assert.ok(j.mesmoTelefone('48 9911-0001', '5548999110001'))
  assert.ok(!j.mesmoTelefone('(48) 99911-0001', '(48) 99911-0002'))
  assert.ok(!j.mesmoTelefone('123', '123'))
})

test('oportunidades do cliente: pelo telefone, com as etapas do funil', () => {
  const r = j.oportunidadesDoCliente(funil, colunas, { nome: 'Mariana Costa', telefone: '+55 48 99911-0001' })
  assert.equal(r.length, 1)
  assert.equal(r[0].id, 100)
  assert.deepEqual(r[0].etapa, { id: 1, nome: 'Novo lead' })
  assert.equal(r[0].etapas.length, 3)
  assert.equal(r[0].funil.nome, 'Funil de Venda')
  assert.equal(r[0].parada, true)
})

test('sem telefone, casa só nome igual (sem acento e caixa)', () => {
  assert.deepEqual(j.oportunidadesDoCliente(funil, colunas, { nome: 'mariana souza', telefone: null }).map((o) => o.id), [200])
  assert.equal(j.oportunidadesDoCliente(funil, colunas, { nome: 'Mariana', telefone: null }).length, 1)
  assert.equal(j.oportunidadesDoCliente(funil, colunas, { nome: 'Outra Pessoa', telefone: null }).length, 0)
})

test('validarAcao aceita só o que a tela pode mandar', () => {
  assert.deepEqual(j.validarAcao({ acao: 'nota_pessoa', person_id: '7', texto: ' oi ' }), { acao: 'nota_pessoa', person_id: 7, texto: 'oi' })
  assert.equal(j.validarAcao({ acao: 'nota_pessoa', person_id: 7, texto: '  ' }), 'Escreva a nota')
  assert.equal(j.validarAcao({ acao: 'nota_oportunidade', texto: 'x' }), 'Escolha a oportunidade')
  const t = j.validarAcao({ acao: 'tarefa', tipo: 5, data: '2026-12-11', hora: '09:00', assunto: 'Ligar', opportunity_id: '' })
  assert.equal(t.opportunity_id, null)
  assert.equal(j.validarAcao({ acao: 'tarefa', tipo: 9, data: '2026-12-11', hora: '09:00', assunto: 'x' }), 'Tipo de tarefa inválido')
  assert.equal(j.validarAcao({ acao: 'tarefa', tipo: 1, data: '11/12/2026', hora: '09:00', assunto: 'x' }), 'Data inválida')
  assert.deepEqual(j.validarAcao({ acao: 'mover_etapa', opportunity_id: 5, etapa_id: '3' }), { acao: 'mover_etapa', opportunity_id: 5, etapa_id: 3 })
  assert.equal(j.validarAcao({ acao: 'apagar' }), 'Ação desconhecida')
})

test('nota vira HTML escapado com parágrafos e quebras', () => {
  assert.equal(j.textoParaHtml('Linha 1\nLinha 2\n\n<b>R$ 500 & mais</b>'), '<p>Linha 1<br>Linha 2</p><p>&lt;b&gt;R$ 500 &amp; mais&lt;/b&gt;</p>')
})

// Caso real (10/12/2026): o WhatsApp entregou 4899427868 (sem o 9) e o
// Jetimob guarda +5548999427868. A busca exata não achava, o painel criava
// lead duplicado e depois não localizava o cadastro.
const anderson = { id: 9860050, name: 'Anderson', emails: ['anderson.xoeller@gmail.com'], phones: ['+5548999427868'] }
const homonimo = { id: 6920179, name: 'Anderson', emails: [], phones: ['+5548988330797'] }
function jetimobFalso(pessoas) {
  const chamadas = []
  const ferramenta = async (nome, args) => {
    chamadas.push(args)
    let itens = []
    if (args.phone) itens = pessoas.filter((p) => p.phones.includes(args.phone))
    else if (args.search) itens = pessoas.filter((p) => p.phones.some((t) => t.includes(args.search)))
    else if (args.email) itens = pessoas.filter((p) => p.emails.includes(args.email))
    else if (args.name) itens = pessoas.filter((p) => p.name.toLowerCase().includes(args.name.toLowerCase()))
    return { texto: '', erro: false, estruturado: { items: itens } }
  }
  return { ferramenta, chamadas }
}

test('telefone brasileiro canônico: põe o nono dígito que o WhatsApp tira', () => {
  assert.equal(j.telefoneBr('554899427868'), '48999427868')
  assert.equal(j.telefoneBr('4899427868'), '48999427868')
  assert.equal(j.telefoneBr('(48) 3355-1234'), '4833551234', 'fixo fica como está')
  assert.equal(j.telefoneE164('4899427868'), '+5548999427868')
  assert.deepEqual(j.variantesE164('4899427868'), ['+5548999427868', '+554899427868'])
  assert.ok(j.mesmoTelefone('4899427868', '(48) 99942-7868'))
  assert.ok(!j.mesmoTelefone('(48) 99942-7868', '(11) 99942-7868'), 'DDD diferente não é o mesmo número')
})

test('acha a pessoa mesmo com o telefone sem o 9 e ignora homônimos', async () => {
  const { ferramenta, chamadas } = jetimobFalso([anderson, homonimo])
  const achadas = await j.acharPessoas(ferramenta, { nome: 'Anderson', telefone: '4899427868', email: null })
  assert.deepEqual(achadas.map((p) => p.id), [9860050])
  assert.equal(chamadas[0].phone, '+5548999427868')
})

test('com telefone, nome igual não basta', async () => {
  const { ferramenta } = jetimobFalso([homonimo])
  const achadas = await j.acharPessoas(ferramenta, { nome: 'Anderson', telefone: '4899427868', email: null })
  assert.deepEqual(achadas, [])
})

test('pessoa pela oportunidade (formato real de oportunidades_obter)', () => {
  assert.equal(j.idDaPessoaNaOportunidade({ opportunity: { id: 4357399, person_id: 9860050 } }), 9860050)
  assert.equal(j.idDaPessoaNaOportunidade({}), null)
})
