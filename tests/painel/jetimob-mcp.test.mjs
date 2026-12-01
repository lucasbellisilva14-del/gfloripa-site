// Cliente MCP da Jetimob contra um servidor falso: versão de protocolo
// recusada com 500, resposta em SSE e servidor sem initialize.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'

delete process.env.SUPABASE_URL
delete process.env.SUPABASE_SERVICE_ROLE_KEY

let modo = 'recusa-versao-nova'
const vistos = []
const servidor = http.createServer((req, res) => {
  let corpo = ''
  req.on('data', (d) => (corpo += d))
  req.on('end', () => {
    const msg = JSON.parse(corpo || '{}')
    vistos.push({ metodo: msg.method, versao: req.headers['mcp-protocol-version'], auth: req.headers.authorization })
    if (req.headers.authorization !== 'Bearer token-ok') return res.writeHead(401).end()
    if (msg.method === 'notifications/initialized') return res.writeHead(202).end()
    if (msg.method === 'initialize') {
      if (modo === 'sem-initialize') return res.writeHead(500).end('Internal Server Error')
      if (modo === 'recusa-versao-nova' && msg.params.protocolVersion === '2025-06-18') return res.writeHead(500).end('Internal Server Error')
      res.writeHead(200, { 'content-type': 'application/json', 'mcp-session-id': 'sessao-1' })
      return res.end(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result: { protocolVersion: msg.params.protocolVersion, capabilities: { tools: {} } } }))
    }
    if (msg.method === 'tools/list') {
      const corpoResp = JSON.stringify({ jsonrpc: '2.0', id: msg.id, result: { tools: [{ name: 'criar_anotacao', description: 'Cria anotação no lead', annotations: { readOnlyHint: false } }, { name: 'buscar_leads', annotations: { readOnlyHint: true } }] } })
      res.writeHead(200, { 'content-type': 'text/event-stream' })
      return res.end(`event: message\ndata: ${corpoResp}\n\n`)
    }
    res.writeHead(400).end()
  })
})

let db, listarFerramentas
before(async () => {
  await new Promise((r) => servidor.listen(0, r))
  process.env.JETIMOB_MCP_URL = `http://127.0.0.1:${servidor.address().port}/mcp`
  ;({ listarFerramentas } = await import('../../src/lib/painel/jetimob-mcp.ts'))
  const { getDb } = await import('../../src/lib/painel/db.ts')
  db = await getDb()
  await db.salvarConfig('jetimob_mcp_token:77723', JSON.stringify({ access_token: 'token-ok', refresh_token: null, expira_em: null, conectado_em: new Date().toISOString() }))
})
after(() => servidor.close())

test('versão recusada com 500: tenta a seguinte e lista as ferramentas (SSE)', async () => {
  modo = 'recusa-versao-nova'
  vistos.length = 0
  const f = await listarFerramentas(db, 77723)
  assert.deepEqual(f.map((x) => x.name), ['criar_anotacao', 'buscar_leads'])
  const inits = vistos.filter((v) => v.metodo === 'initialize').map((v) => v.versao)
  assert.deepEqual(inits, ['2025-06-18', '2025-03-26'])
  assert.equal(vistos.find((v) => v.metodo === 'tools/list').versao, '2025-03-26')
})

test('servidor sem initialize: segue direto para tools/list', async () => {
  modo = 'sem-initialize'
  const f = await listarFerramentas(db, 77723)
  assert.equal(f.length, 2)
})

test('sem token guardado: pede para conectar', async () => {
  await assert.rejects(() => listarFerramentas(db, 1001), /Conecte o Jetimob/)
})

test('diagnóstico testa as variações e nunca devolve o token', async () => {
  const { diagnosticar } = await import('../../src/lib/painel/jetimob-mcp.ts')
  modo = 'sem-initialize'
  const d = await diagnosticar(db, 77723)
  assert.ok(d.testes.length >= 7)
  assert.equal(d.testes.find((t) => t.nome.startsWith('initialize 2025-06-18')).status, 500)
  assert.equal(d.testes.find((t) => t.nome === 'tools/list direto').status, 200)
  assert.equal(d.testes.find((t) => t.nome.includes('sem token')).status, 401)
  assert.ok(!JSON.stringify(d).includes('token-ok'))
})
