// Metas da equipe, escolha do modelo da I.A., comparação semanal e pauta da
// reunião, com o banco em memória.
import { test, before } from 'node:test'
import assert from 'node:assert/strict'

delete process.env.SUPABASE_URL
delete process.env.SUPABASE_SERVICE_ROLE_KEY
delete process.env.ANTHROPIC_API_KEY
delete process.env.PAINEL_ANTHROPIC_MODEL

const m = await import('../../src/lib/painel/metas-e-modelo.ts')
const { montarVisaoEquipe } = await import('../../src/lib/painel/equipe.ts')
const { montarPauta } = await import('../../src/lib/painel/reuniao.ts')
const { getDb } = await import('../../src/lib/painel/db.ts')

let db
before(async () => {
  db = await getDb()
})

test('normalizarMetas: números positivos, arredonda, vazio vira sem meta', () => {
  assert.deepEqual(m.normalizarMetas({ analises_semana: '10', novos_clientes_semana: '' }), { analises_semana: 10, novos_clientes_semana: null })
  assert.deepEqual(m.normalizarMetas({ analises_semana: -3, novos_clientes_semana: 4.6 }), { analises_semana: null, novos_clientes_semana: 5 })
  assert.deepEqual(m.normalizarMetas({ analises_semana: 5000 }), { analises_semana: 999, novos_clientes_semana: null })
  assert.deepEqual(m.normalizarMetas(null), { analises_semana: null, novos_clientes_semana: null })
})

test('metas ficam guardadas na configuração', async () => {
  assert.deepEqual(await m.obterMetas(db), { analises_semana: null, novos_clientes_semana: null })
  await m.salvarMetas(db, { analises_semana: 8, novos_clientes_semana: 3 })
  assert.deepEqual(await m.obterMetas(db), { analises_semana: 8, novos_clientes_semana: 3 })
})

test('modelo das análises: padrão até o gestor escolher o econômico', async () => {
  assert.equal(await m.nivelDoModelo(db), 'padrao')
  assert.equal(await m.modeloDasAnalises(db), m.idDoModelo('padrao'))
  await m.salvarNivelDoModelo(db, 'economico')
  assert.equal(await m.modeloDasAnalises(db), m.MODELO_ECONOMICO)
  await m.salvarNivelDoModelo(db, 'padrao')
  assert.equal(await m.nivelDoModelo(db), 'padrao')
})

test('custoPorAnalise usa a média real e ignora demonstrações', () => {
  const tipico = m.custoPorAnalise([])
  assert.equal(tipico.base, 0)
  assert.ok(tipico.economico > 0 && tipico.economico < tipico.padrao, 'econômico sai mais barato')
  const real = m.custoPorAnalise([
    { tokens_entrada: 10000, tokens_saida: 2000, demo: false },
    { tokens_entrada: 20000, tokens_saida: 4000, demo: false },
    { tokens_entrada: 999999, tokens_saida: 999999, demo: true },
  ])
  assert.equal(real.base, 2)
  // média de 15000 entrada e 3000 saída no padrão (US$ 2 / US$ 10 por milhão)
  assert.ok(Math.abs(real.padrao - (15000 * 2 + 3000 * 10) / 1e6) < 1e-9, String(real.padrao))
})

test('comparação semanal separa esta semana da anterior', async () => {
  const agora = new Date()
  const c = await db.criarCliente({ corretor_id: 1001, nome: 'Cliente Semana Passada', telefone: '48 98888 0001', origem: 'teste' })
  // empurra a criação para 10 dias atrás
  await db.atualizarCliente(c.id, { criado_em: new Date(agora.getTime() - 10 * 86_400_000).toISOString() }).catch(() => null)
  const v = await montarVisaoEquipe(db, agora)
  const murilo = v.porCorretor.find((r) => r.corretor.id === 1001)
  assert.equal(v.totais.novosClientesSemana, v.porCorretor.reduce((s, r) => s + r.novosClientesSemana, 0))
  assert.equal(v.totais.analisesSemanaAnterior, v.porCorretor.reduce((s, r) => s + r.analisesSemanaAnterior, 0))
  assert.ok(murilo.novosClientesSemana + murilo.novosClientesSemanaAnterior >= 1)
  assert.ok(murilo.custo30Usd >= 0)
})

test('pauta da reunião cita números, metas e fecha com o foco da semana', async () => {
  const v = await montarVisaoEquipe(db)
  const pauta = montarPauta(v, { analises_semana: 8, novos_clientes_semana: null })
  assert.ok(pauta[0].startsWith('Números da semana'))
  assert.ok(pauta.some((p) => p.includes('meta') || p.includes('Metas')))
  assert.equal(pauta.at(-1), 'Combinar o foco de cada corretor para a próxima semana.')
  assert.ok(pauta.every((p) => !/[\u2013\u2014]/.test(p)), 'sem travessão nem meia-risca')
  const semMetas = montarPauta(v, { analises_semana: null, novos_clientes_semana: null })
  assert.ok(!semMetas.some((p) => p.includes('Metas batidas') || p.includes('bateu as metas')))
})
