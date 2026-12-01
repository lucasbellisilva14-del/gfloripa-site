// Limpeza automática das conversas antigas (retenção), com o banco em memória.
import { test, before } from 'node:test'
import assert from 'node:assert/strict'

delete process.env.SUPABASE_URL
delete process.env.SUPABASE_SERVICE_ROLE_KEY

const l = await import('../../src/lib/painel/limpeza.ts')
const { getDb } = await import('../../src/lib/painel/db.ts')
const { montarHistorico } = await import('../../src/lib/painel/registrar-analise.ts')

const DIA = 86_400_000
let db, cliente, velha, nova
before(async () => {
  db = await getDb()
  cliente = await db.criarCliente({ corretor_id: 1001, nome: 'Cliente Retenção', telefone: '48 97777 0001', origem: 'teste' })
  velha = await db.criarConversa({ cliente_id: cliente.id, corretor_id: 1001, texto: 'conversa antiga', data_conversa: new Date().toISOString(), origem: 'colado', nome_arquivo: null })
  nova = await db.criarConversa({ cliente_id: cliente.id, corretor_id: 1001, texto: 'conversa recente', data_conversa: new Date().toISOString(), origem: 'colado', nome_arquivo: null })
  velha.criado_em = new Date(Date.now() - 200 * DIA).toISOString() // objeto do banco em memória
  await db.registrarMensagensWhatsapp(1001, [
    { wa_chat_id: '554897770001@s.whatsapp.net', wa_id: 'velha', direcao: 'entrada', autor: 'Cliente', texto: 'oi antigo', data: new Date(Date.now() - 200 * DIA).toISOString(), nome: 'Cliente Retenção' },
    { wa_chat_id: '554897770001@s.whatsapp.net', wa_id: 'nova', direcao: 'entrada', autor: 'Cliente', texto: 'oi novo', data: new Date().toISOString(), nome: 'Cliente Retenção' },
  ])
})

test('prazo: só 0, 90, 180 ou 365; começa desligada', async () => {
  assert.equal(l.normalizarRetencao('180'), 180)
  assert.equal(l.normalizarRetencao(30), 0)
  assert.equal(l.normalizarRetencao('x'), 0)
  assert.equal(await l.obterRetencaoDias(db), 0)
  assert.equal(await l.limpezaAutomatica(db), null, 'desligada não limpa')
  assert.equal((await db.obterConversa(velha.id)).texto, 'conversa antiga')
})

test('ligada: apaga o texto antigo e as mensagens antigas, uma vez por dia', async () => {
  await l.salvarRetencaoDias(db, 180)
  const r = await l.limpezaAutomatica(db)
  assert.equal(r.conversas, 1)
  assert.ok(r.mensagens >= 1)
  const apagada = await db.obterConversa(velha.id)
  assert.ok(apagada.texto.startsWith('[Texto apagado'), apagada.texto)
  assert.ok(!/[–—]/.test(apagada.texto), 'sem travessão nem meia-risca')
  assert.equal((await db.obterConversa(nova.id)).texto, 'conversa recente')
  const chats = await db.listarChatsWhatsapp(1001, true)
  const chat = chats.find((c) => c.wa_chat_id === '554897770001@s.whatsapp.net')
  const msgs = await db.listarMensagensDoChat(chat.id)
  assert.deepEqual(msgs.map((m) => m.wa_id), ['nova'])
  assert.equal(await l.limpezaAutomatica(db), null, 'no mesmo dia não roda de novo')
  const depois = await l.limpezaAutomatica(db, new Date(Date.now() + 2 * DIA))
  assert.equal(depois.conversas, 0, 'texto já apagado não conta de novo')
  assert.equal((await l.obterUltimaLimpeza(db)).conversas, 0)
})

test('histórico mandado à I.A. ignora conversas apagadas', async () => {
  const conversas = await db.listarConversasDoCliente(cliente.id)
  const h = montarHistorico(cliente, conversas, [])
  const texto = JSON.stringify(h)
  assert.ok(texto.includes('conversa recente'))
  assert.ok(!texto.includes('Texto apagado'))
})
