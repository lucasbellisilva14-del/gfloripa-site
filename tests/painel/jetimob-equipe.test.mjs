// Bloco G: funil real por corretor, origens dos leads, pauta da reunião e
// retorno sobre o imóvel.
import { test } from 'node:test'
import assert from 'node:assert/strict'

const eq = await import('../../src/lib/painel/jetimob-equipe.ts')
const im = await import('../../src/lib/painel/jetimob-imovel.ts')

const colunas = (linhas) => ({ columns: linhas.map(([nome, itens]) => ({ stepId: nome.length, name: nome, total: itens.length, items: itens.map(([id, resp]) => ({ opportunityId: id, responsible: resp })) })) })

test('agrupa o funil por corretor com paradas e sem atividade', () => {
  const venda = eq.lerColunas(colunas([['Qualificação', [[1, 'Murilo'], [2, 'Lucas']]], ['Visita', [[3, 'Murilo'], [4, null]]]]))
  assert.equal(venda.total, 4)
  const loc = eq.lerColunas(colunas([['Captação', [[5, 'Murilo']]]]))
  const linhas = eq.agruparPorCorretor([{ funil: 'Funil de Venda', itens: venda.itens }, { funil: 'Funil de Locação', itens: loc.itens }], new Set([1, 5]), new Set([3]))
  const murilo = linhas.find((l) => l.responsavel === 'Murilo')
  assert.deepEqual(murilo, { responsavel: 'Murilo', abertas: 3, paradas: 2, semAgendamento: 1, porEtapa: { 'Qualificação': 1, Visita: 1 } })
  assert.equal(linhas[0].responsavel, 'Murilo')
  assert.ok(linhas.some((l) => l.responsavel === 'Sem responsável'))
  assert.ok(eq.ehFunilDeVenda('Funil de Venda') && !eq.ehFunilDeVenda('Funil de Esteira de Vendas') && !eq.ehFunilDeVenda('Funil de Pós Venda'))
})

test('origens dos leads com conversão', () => {
  const o = eq.agruparOrigens([
    { source: 'Instagram', opportunityId: 1, status: 2 }, { source: { name: 'Instagram' }, status: 1 }, { origin: 'WhatsApp' }, {},
  ])
  assert.deepEqual(o[0], { origem: 'Instagram', leads: 2, viraramOportunidade: 1, naoResolvidos: 1 })
  assert.ok(o.some((x) => x.origem === 'Não informado'))
})

test('pauta da reunião a partir do Jetimob', () => {
  const itens = eq.pautaJetimob({
    atualizado_em: '', etapasVenda: [], funis: [], leadsNoPeriodo: 12, amostra: false, avisos: [],
    corretores: [
      { responsavel: 'Murilo', abertas: 30, paradas: 8, semAgendamento: 5, porEtapa: {} },
      { responsavel: 'Lucas', abertas: 10, paradas: 1, semAgendamento: 0, porEtapa: {} },
      { responsavel: 'Sem responsável', abertas: 4, paradas: 0, semAgendamento: 0, porEtapa: {} },
    ],
    origens: [{ origem: 'Instagram', leads: 10, viraramOportunidade: 4, naoResolvidos: 3 }, { origem: 'Site', leads: 6, viraramOportunidade: 1, naoResolvidos: 0 }],
  })
  const t = itens.join('\n')
  assert.match(t, /9 oportunidade\(s\) parada\(s\) e 5 sem próxima atividade\. Maior volume com Murilo/)
  assert.match(t, /4 oportunidade\(s\) aberta\(s\) sem responsável/)
  assert.match(t, /Origem que mais converte: Instagram \(4 de 10/)
  assert.ok(!/[–—]/.test(t))
})

test('retorno sobre o imóvel e id pelo código', () => {
  const r = { temperatura: { nivel: 'morno', nota: 45 }, fatos: { objecoes: ['achou a rua estreita'], preferencias: ['quer vista'], orcamento: 'até 900 mil' }, proximos_passos: ['Mostrar o C0398'] }
  const t = im.textoRetornoImovel(r, 'Mariana', '2026-12-08T12:00:00Z', 'Visita')
  assert.match(t, /^Visita com Mariana em 08\/12\/2026\. Interesse: morno \(45\/100\)\./)
  assert.match(t, /Objeções: achou a rua estreita\./)
  assert.match(t, /Próximo passo: Mostrar o C0398\./)
  assert.equal(im.idDoImovel([{ id: 9, code: 'C0412' }, { id: 7, code: 'C04120' }], 'c0412'), 9)
  assert.equal(im.idDoImovel([{ id: '12', codigo: '133-IMO' }], '133-imo'), 12)
  assert.equal(im.idDoImovel([], 'X'), null)
})
