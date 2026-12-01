// Fichas repetidas da mesma pessoa e junção de duas fichas numa só.
import { test, before } from 'node:test'
import assert from 'node:assert/strict'

delete process.env.SUPABASE_URL
delete process.env.SUPABASE_SERVICE_ROLE_KEY

const { fichasRepetidas, combinarFichas } = await import('../../src/lib/painel/fichas.ts')
const { getDb } = await import('../../src/lib/painel/db.ts')
const { resumirChats } = await import('../../src/lib/painel/whatsapp-resumo.ts')

const base = { corretor_id: 1, email: null, tipo: 'indefinido', tipo_origem: 'ia', origem: null, temperatura: null, nota_temperatura: null, estagio: null, resumo: null, ultima_interacao: null, criado_em: '', atualizado_em: '' }
const c = (id, nome, telefone, extra = {}) => ({ ...base, id, nome, telefone, ...extra })

test('repetidas: mesmo telefone em formatos diferentes ou mesmo nome completo', () => {
  const g = fichasRepetidas([
    c('a', 'Mariana Costa', '(54) 99911-0001'),
    c('b', 'Mari', '+55 54 99911-0001'),
    c('d', 'João Pedro Almeida', null),
    c('e', 'Joao Pedro  Almeida', '48 9999-0000'),
    c('f', 'Cliente sem nome', null),
    c('g', 'Cliente sem nome', null),
    c('h', 'Beatriz', null),
    c('i', 'Beatriz', null),
  ])
  const ids = g.map((x) => x.map((y) => y.id).sort().join(','))
  assert.ok(ids.includes('a,b'), 'telefone com e sem DDI')
  assert.ok(ids.includes('d,e'), 'nome sem acento e com espaço a mais')
  assert.ok(!ids.some((x) => x.includes('f')), '"Cliente sem nome" não conta')
  assert.ok(!ids.some((x) => x.includes('h')), 'só primeiro nome não basta')
})

test('combinar: preenche o que falta e herda o estado de quem falou por último', () => {
  const destino = c('d', 'Cliente sem nome', null, { temperatura: 'morno', nota_temperatura: 50, ultima_interacao: '2026-11-01T10:00:00Z' })
  const origem = c('o', 'Mariana Costa', '54999110001', { email: 'm@x.com', tipo: 'comprador', tipo_origem: 'manual', temperatura: 'quente', nota_temperatura: 80, estagio: 'proposta', ultima_interacao: '2026-11-20T10:00:00Z' })
  const p = combinarFichas(destino, origem)
  assert.equal(p.nome, 'Mariana Costa')
  assert.equal(p.telefone, '54999110001')
  assert.equal(p.email, 'm@x.com')
  assert.equal(p.tipo, 'comprador')
  assert.equal(p.tipo_origem, 'manual')
  assert.equal(p.temperatura, 'quente')
  assert.equal(p.estagio, 'proposta')
  const ao_contrario = combinarFichas(origem, destino)
  assert.equal(ao_contrario.temperatura, undefined, 'origem mais antiga não sobrescreve o estado')
  assert.equal(ao_contrario.nome, undefined)
})

let db
before(async () => {
  db = await getDb()
})

test('banco em memória: junta conversas, análises, lembretes, imóveis e WhatsApp e apaga a origem', async () => {
  const destino = await db.criarCliente({ corretor_id: 501, nome: 'Fulano Destino', telefone: '48 91111-0001', origem: 'teste' })
  const origem = await db.criarCliente({ corretor_id: 501, nome: 'Fulano Origem', telefone: null, origem: 'teste' })
  const conv = await db.criarConversa({ cliente_id: origem.id, corretor_id: 501, texto: 'oi', data_conversa: '2026-11-20', origem: 'colado' })
  await db.criarLembrete({ cliente_id: origem.id, corretor_id: 501, titulo: 'ligar', descricao: null, data: '2026-12-02T10:00:00Z', origem: 'manual', analise_id: null })
  await db.adicionarImovelInteresse(origem.id, 'C0412', 'ia')
  await db.adicionarImovelInteresse(origem.id, 'T0624', 'ia')
  await db.adicionarImovelInteresse(destino.id, 'C0412', 'manual')
  const final = await db.mesclarClientes(origem.id, destino.id, combinarFichas(destino, origem))
  assert.equal(final.id, destino.id)
  assert.equal(await db.obterCliente(origem.id), null, 'origem apagada')
  assert.equal((await db.listarConversasDoCliente(destino.id)).some((x) => x.id === conv.id), true)
  assert.equal((await db.listarLembretes({ cliente_id: destino.id })).length, 1)
  const codigos = (await db.listarImoveisInteresse(destino.id)).map((i) => i.codigo_imovel).sort()
  assert.deepEqual(codigos, ['C0412', 'T0624'], 'sem imóvel repetido')
})

test('resumo dos chats traz a próxima mensagem da análise mais recente do cliente', async () => {
  const clientes = await db.listarClientes()
  const comAnalise = (await db.listarAnalisesRecentes(null, 50))[0]
  if (!comAnalise) return
  const cli = clientes.find((x) => x.id === comAnalise.cliente_id)
  const chat = { id: 'chat-x', cliente_id: cli.id }
  const r = await resumirChats(db, cli.corretor_id, [chat, { id: 'chat-sem', cliente_id: null }], clientes)
  assert.equal(r['chat-x'].proxima, comAnalise.resultado.proxima_mensagem.curta)
  assert.equal(r['chat-sem'], undefined)
})
