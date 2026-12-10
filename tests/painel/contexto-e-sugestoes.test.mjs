// Bloco E: o que o CRM Jetimob entrega para a análise (linha do tempo,
// favoritos) e a sugestão de imóveis da carteira sem repetir o que já foi
// apresentado ao cliente.
import { test } from 'node:test'
import assert from 'node:assert/strict'

const ctx = await import('../../src/lib/painel/jetimob-contexto.ts')
const sug = await import('../../src/lib/painel/sugestao-imoveis.ts')
const { IMOVEIS_DEMO } = await import('../../src/lib/painel/demo.ts')

test('htmlParaTexto limpa as notas do Jetimob', () => {
  assert.equal(ctx.htmlParaTexto('<p>Cliente quer <b>3 quartos</b></p><p>Orçamento&nbsp;800 mil &amp; FGTS</p>'), 'Cliente quer 3 quartos\nOrçamento 800 mil & FGTS')
})

test('lerEventos: notas e atividades, com situação e imóveis', () => {
  const eventos = ctx.lerEventos({ items: [
    { isActivity: false, text: '<p>Gostou do C0412, achou caro.</p>', dateLabel: '05/12/2026', propertyCodes: ['C0412'] },
    { isActivity: true, subject: 'Ligar para confirmar visita', dateLabel: '06/12/2026', conclusionAt: null },
    { isActivity: true, subject: 'Visita', dateLabel: '01/12/2026', conclusionAt: '2026-12-01T15:00:00Z' },
    { isActivity: true, subject: 'Reunião', cancelReason: 'cliente desmarcou' },
    { isActivity: false, text: '' },
  ] })
  assert.equal(eventos.length, 4)
  assert.deepEqual(eventos.map((e) => e.situacao), [null, 'pendente', 'concluída', 'cancelada'])
  assert.deepEqual(eventos[0].imoveis, ['C0412'])
  assert.equal(eventos[1].data, '06/12/2026')
})

test('lerFavoritos aceita os formatos prováveis e tira repetidos', () => {
  assert.deepEqual(ctx.lerFavoritos({ items: [{ code: 'c0412' }, { codigo: 'T0624' }, { property: { code: 'C0412' } }, { id: 9 }] }), ['C0412', 'T0624'])
  assert.deepEqual(ctx.lerFavoritos(null), [])
})

test('linhasDoContexto monta o bloco do prompt sem travessão', () => {
  const linhas = ctx.linhasDoContexto({
    oportunidades: [{ id: 1, funil: 'Funil de Venda', etapa: 'Qualificação', parada: true, responsavel: 'Murilo' }],
    eventos: [{ data: '05/12/2026', atividade: true, texto: 'Ligar', situacao: 'pendente', imoveis: [] }],
    favoritos: ['C0412'],
  })
  const t = linhas.join('\n')
  assert.match(t, /Funil de Venda, etapa "Qualificação" \(marcada como PARADA no CRM\)/)
  assert.match(t, /favoritados para o cliente no CRM: C0412/)
  assert.match(t, /05\/12\/2026 Atividade pendente: Ligar/)
  assert.ok(!/[–—]/.test(t))
  assert.match(ctx.linhasDoContexto({ oportunidades: [], eventos: [], favoritos: [] })[0], /Sem oportunidade aberta/)
})

const fatos = (extra = {}) => ({
  orcamento: null, forma_pagamento: null, prazo: null, composicao_familiar: null, regiao_desejada: null, tipo_imovel: null,
  imoveis_citados: [], objecoes: [], preferencias: [], contato: { nome: null, telefone: null, email: null }, ...extra,
})

test('perfil do cliente a partir dos fatos', () => {
  const p = sug.perfilDoCliente('comprador', fatos({ orcamento: 'até 1,2 milhão', regiao_desejada: 'Gamboa ou Centro de Garopaba', tipo_imovel: 'casa com 3 quartos' }))
  assert.deepEqual(p, { contrato: 'venda', valorMax: 1200000, regioes: ['gamboa', 'centro'], tipos: ['casa'], dormitorios: 3 })
  assert.equal(sug.perfilDoCliente('locatario', fatos({ preferencias: ['temporada no réveillon'] })).contrato, 'temporada')
  assert.equal(sug.perfilDoCliente('locatario', fatos()).contrato, 'locacao')
})

test('sugere casas na Gamboa dentro do orçamento, sem repetir favoritos', () => {
  const perfil = sug.perfilDoCliente('comprador', fatos({ orcamento: 'até 1,4 milhão', regiao_desejada: 'Gamboa', tipo_imovel: 'casa 3 quartos' }))
  const todas = sug.sugerirImoveis(IMOVEIS_DEMO, perfil, [])
  assert.deepEqual(todas.map((s) => s.codigo).slice(0, 2).sort(), ['C0398', 'C0412'])
  assert.ok(todas.every((s) => s.codigo !== 'T0624' && s.codigo !== 'C0455'))
  const semFavorito = sug.sugerirImoveis(IMOVEIS_DEMO, perfil, ['c0412'])
  assert.ok(!semFavorito.some((s) => s.codigo === 'C0412'))
  assert.ok(semFavorito[0].motivos.some((m) => m.includes('região')))
})

test('orçamento corta imóveis caros; terreno não exige quartos', () => {
  const perfil = sug.perfilDoCliente('comprador', fatos({ orcamento: '300 mil', tipo_imovel: 'terreno' }))
  const r = sug.sugerirImoveis(IMOVEIS_DEMO, perfil, [])
  // T0624 custa 320 mil: até 10% acima entra, mas depois do que cabe no orçamento
  assert.deepEqual(r.map((s) => s.codigo), ['T0601', 'T0624'])
  assert.match(r[1].motivos[0], /acima do orçamento/)
  assert.deepEqual(sug.sugerirImoveis(IMOVEIS_DEMO, sug.perfilDoCliente('indefinido', fatos()), []), [])
})

test('mensagem de sugestão com links do site', () => {
  const m = sug.mensagemDeSugestao('Mariana Costa', [{ codigo: 'C0412', titulo: 'Casa com vista' }])
  assert.match(m, /^Oi, Mariana!/)
  assert.match(m, /https:\/\/www\.nagamboaimoveis\.com\.br\/imovel\/C0412/)
  assert.ok(!/[–—]/.test(m))
})
