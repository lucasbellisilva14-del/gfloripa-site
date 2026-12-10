// Conexão do painel com o MCP oficial da Jetimob (https://mcp.jetimob.com/mcp).
//
// O MCP usa OAuth 2.1 com cadastro dinâmico de cliente e PKCE (o mesmo fluxo
// dos conectores do Claude e do ChatGPT). Cada corretor autoriza uma vez com
// o login dele na Jetimob; o painel guarda o token (com renovação) em
// painel_config, chave jetimob_mcp_token:<corretorId>. Nada disso vai às telas.
//
// Depois de conectado, o painel conversa com o MCP por JSON-RPC sobre HTTP
// (Streamable HTTP): initialize, tools/list e tools/call.

import type { PainelDb } from './db'

export const MCP_URL = (process.env.JETIMOB_MCP_URL ?? 'https://mcp.jetimob.com/mcp').replace(/\/$/, '')
const MCP_ORIGEM = new URL(MCP_URL).origin
// Versões do protocolo MCP, da mais nova para a mais antiga. Servidores novos
// às vezes recusam com erro 500 a versão que não conhecem; o painel tenta a
// seguinte. A que funcionou fica guardada em memória.
const VERSOES_PROTOCOLO = ['2025-06-18', '2025-03-26', '2024-11-05']
let versaoAceita: string | null = null
const TEMPO_LIMITE_MS = 20000

export type TokenJetimob = {
  access_token: string
  refresh_token: string | null
  expira_em: number | null // ms desde 1970
  conectado_em: string
}

export type ClienteOAuth = { client_id: string; redirect_uri: string }

export type FerramentaMcp = {
  name: string
  title?: string
  description?: string
  inputSchema?: unknown
  annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean; title?: string } & Record<string, unknown>
}

const chaveToken = (corretorId: number) => `jetimob_mcp_token:${corretorId}`
const chaveCliente = (redirectUri: string) => `jetimob_mcp_cliente:${redirectUri}`

// ---- PKCE ------------------------------------------------------------------

function b64url(bytes: Uint8Array): string {
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function gerarVerificador(): string {
  return b64url(crypto.getRandomValues(new Uint8Array(32)))
}

export async function desafioDe(verificador: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verificador))
  return b64url(new Uint8Array(hash))
}

// ---- metadados e cadastro do cliente ---------------------------------------

type Metadados = { authorization_endpoint: string; token_endpoint: string; registration_endpoint?: string }

async function metadados(): Promise<Metadados> {
  const res = await fetch(`${MCP_ORIGEM}/.well-known/oauth-authorization-server`, { cache: 'no-store' })
  if (!res.ok) throw new Error(`Jetimob MCP: metadados OAuth indisponíveis (${res.status})`)
  return res.json()
}

// Um cliente OAuth por endereço de retorno (o painel pode rodar em mais de um
// domínio). Cadastrado uma vez e guardado.
export async function clienteOAuth(db: PainelDb, redirectUri: string): Promise<ClienteOAuth> {
  const guardado = await db.obterConfig(chaveCliente(redirectUri))
  if (guardado) return JSON.parse(guardado) as ClienteOAuth
  const meta = await metadados()
  if (!meta.registration_endpoint) throw new Error('Jetimob MCP não aceita cadastro automático de cliente.')
  const res = await fetch(meta.registration_endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      client_name: 'Painel do Corretor Nagamboa',
      redirect_uris: [redirectUri],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    }),
  })
  if (!res.ok) throw new Error(`Jetimob MCP: cadastro do cliente recusado (${res.status}) ${(await res.text().catch(() => '')).slice(0, 200)}`)
  const corpo = (await res.json()) as { client_id?: string }
  if (!corpo.client_id) throw new Error('Jetimob MCP: cadastro sem client_id.')
  const cliente = { client_id: corpo.client_id, redirect_uri: redirectUri }
  await db.salvarConfig(chaveCliente(redirectUri), JSON.stringify(cliente))
  return cliente
}

export async function urlDeAutorizacao(cliente: ClienteOAuth, estado: string, desafio: string): Promise<string> {
  const meta = await metadados()
  const u = new URL(meta.authorization_endpoint)
  u.searchParams.set('response_type', 'code')
  u.searchParams.set('client_id', cliente.client_id)
  u.searchParams.set('redirect_uri', cliente.redirect_uri)
  u.searchParams.set('state', estado)
  u.searchParams.set('code_challenge', desafio)
  u.searchParams.set('code_challenge_method', 'S256')
  u.searchParams.set('resource', MCP_URL)
  return u.toString()
}

type RespostaToken = { access_token?: string; refresh_token?: string; expires_in?: number; error?: string; error_description?: string }

async function pedirToken(corpo: Record<string, string>): Promise<RespostaToken> {
  const meta = await metadados()
  const res = await fetch(meta.token_endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body: new URLSearchParams({ ...corpo, resource: MCP_URL }).toString(),
  })
  const r = (await res.json().catch(() => ({}))) as RespostaToken
  if (!res.ok || !r.access_token) throw new Error(`Jetimob MCP: token recusado (${res.status}) ${r.error_description ?? r.error ?? ''}`.trim())
  return r
}

function paraGuardar(r: RespostaToken, anterior?: TokenJetimob | null): TokenJetimob {
  return {
    access_token: r.access_token!,
    refresh_token: r.refresh_token ?? anterior?.refresh_token ?? null,
    expira_em: r.expires_in ? Date.now() + r.expires_in * 1000 : null,
    conectado_em: anterior?.conectado_em ?? new Date().toISOString(),
  }
}

export async function trocarCodigo(db: PainelDb, corretorId: number, cliente: ClienteOAuth, codigo: string, verificador: string): Promise<void> {
  const r = await pedirToken({
    grant_type: 'authorization_code',
    code: codigo,
    redirect_uri: cliente.redirect_uri,
    client_id: cliente.client_id,
    code_verifier: verificador,
  })
  const token = paraGuardar(r)
  await db.salvarConfig(chaveToken(corretorId), JSON.stringify({ ...token, client_id: cliente.client_id }))
  // outra conta pode ter entrado: esquece quem era o usuário no Jetimob
  await db.salvarConfig(`jetimob_usuario:${corretorId}`, '').catch(() => undefined)
}

export async function desconectar(db: PainelDb, corretorId: number): Promise<void> {
  await db.salvarConfig(chaveToken(corretorId), '')
  await db.salvarConfig(`jetimob_usuario:${corretorId}`, '').catch(() => undefined)
}

type TokenGuardado = TokenJetimob & { client_id?: string }

async function tokenGuardado(db: PainelDb, corretorId: number): Promise<TokenGuardado | null> {
  const bruto = await db.obterConfig(chaveToken(corretorId))
  if (!bruto) return null
  try {
    const t = JSON.parse(bruto) as TokenGuardado
    return t.access_token ? t : null
  } catch {
    return null
  }
}

export async function estadoConexao(db: PainelDb, corretorId: number): Promise<{ conectado: boolean; desde: string | null }> {
  const t = await tokenGuardado(db, corretorId).catch(() => null)
  return { conectado: Boolean(t), desde: t?.conectado_em ?? null }
}

// Token válido, renovando quando faltar menos de um minuto.
async function tokenValido(db: PainelDb, corretorId: number): Promise<string> {
  const t = await tokenGuardado(db, corretorId)
  if (!t) throw new ErroSemConexao()
  if (t.expira_em && t.expira_em - Date.now() < 60_000 && t.refresh_token && t.client_id) {
    const r = await pedirToken({ grant_type: 'refresh_token', refresh_token: t.refresh_token, client_id: t.client_id })
    const novo = { ...paraGuardar(r, t), client_id: t.client_id }
    await db.salvarConfig(chaveToken(corretorId), JSON.stringify(novo))
    return novo.access_token
  }
  return t.access_token
}

export class ErroSemConexao extends Error {
  constructor() {
    super('Conecte o Jetimob em Configurações para usar esta função.')
  }
}

// ---- JSON-RPC sobre HTTP -----------------------------------------------------

// A resposta pode vir como JSON puro ou como fluxo SSE com um evento "message".
async function lerResposta(res: Response): Promise<{ result?: unknown; error?: { message?: string } }> {
  const tipo = res.headers.get('content-type') ?? ''
  const texto = await res.text()
  if (tipo.includes('text/event-stream')) {
    const dados = texto
      .split('\n')
      .filter((l) => l.startsWith('data:'))
      .map((l) => l.slice(5).trim())
      .filter(Boolean)
    for (let i = dados.length - 1; i >= 0; i--) {
      try {
        const j = JSON.parse(dados[i])
        if (j && ('result' in j || 'error' in j)) return j
      } catch {
        // linha que não é JSON: segue
      }
    }
    throw new Error('Jetimob MCP: resposta sem resultado')
  }
  return JSON.parse(texto)
}

class ErroHttpMcp extends Error {
  status: number
  constructor(metodo: string, status: number, corpo: string) {
    super(`Jetimob MCP ${metodo}: HTTP ${status}${corpo ? ` ${corpo.slice(0, 200)}` : ''}`)
    this.status = status
  }
}

async function rpc(token: string, metodo: string, params: unknown, sessao: string | null, versao: string | null): Promise<{ resultado: unknown; sessao: string | null }> {
  const controle = new AbortController()
  const timer = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS)
  try {
    const res = await fetch(MCP_URL, {
      method: 'POST',
      signal: controle.signal,
      cache: 'no-store',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        authorization: `Bearer ${token}`,
        ...(versao ? { 'mcp-protocol-version': versao } : {}),
        ...(sessao ? { 'mcp-session-id': sessao } : {}),
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method: metodo, params }),
    })
    if (res.status === 401) throw new ErroSemConexao()
    if (!res.ok) {
      const corpo = await res.text().catch(() => '')
      // registro completo para diagnóstico nos logs do servidor (sem o token)
      console.error(`Jetimob MCP ${metodo} (versão ${versao ?? 'nenhuma'}): HTTP ${res.status}`, JSON.stringify(Object.fromEntries(res.headers)), corpo.slice(0, 2000))
      throw new ErroHttpMcp(metodo, res.status, corpo)
    }
    const novaSessao = res.headers.get('mcp-session-id') ?? sessao
    const r = await lerResposta(res)
    if (r.error) throw new Error(`Jetimob MCP ${metodo}: ${r.error.message ?? 'erro'}`)
    return { resultado: r.result, sessao: novaSessao }
  } finally {
    clearTimeout(timer)
  }
}

async function notificar(token: string, sessao: string | null, versao: string | null): Promise<void> {
  await fetch(MCP_URL, {
    method: 'POST',
    cache: 'no-store',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      authorization: `Bearer ${token}`,
      ...(versao ? { 'mcp-protocol-version': versao } : {}),
      ...(sessao ? { 'mcp-session-id': sessao } : {}),
    },
    body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
  }).catch(() => {})
}

// Abre uma sessão MCP e roda a função. Tenta as versões do protocolo em
// ordem; se o servidor recusar todas no initialize, segue sem sessão (alguns
// servidores sem estado respondem tools/list direto).
async function comSessao<T>(db: PainelDb, corretorId: number, fn: (chamar: (metodo: string, params: unknown) => Promise<unknown>) => Promise<T>): Promise<T> {
  const token = await tokenValido(db, corretorId)
  let sessao: string | null = null
  let versao: string | null = null
  let ultimoErro: unknown = null
  const tentativas = versaoAceita ? [versaoAceita, ...VERSOES_PROTOCOLO.filter((v) => v !== versaoAceita)] : VERSOES_PROTOCOLO
  for (const v of tentativas) {
    try {
      const inicio = await rpc(token, 'initialize', { protocolVersion: v, capabilities: {}, clientInfo: { name: 'painel-nagamboa', version: '1.0' } }, null, v)
      const combinada = (inicio.resultado as { protocolVersion?: string } | null)?.protocolVersion
      versao = combinada ?? v
      versaoAceita = v
      sessao = inicio.sessao
      break
    } catch (err) {
      if (err instanceof ErroSemConexao) throw err
      ultimoErro = err
    }
  }
  if (versao) await notificar(token, sessao, versao)
  const chamar = async (metodo: string, params: unknown) => {
    const r = await rpc(token, metodo, params, sessao, versao)
    sessao = r.sessao
    return r.resultado
  }
  try {
    return await fn(chamar)
  } catch (err) {
    // sem initialize aceito e sem resposta direta: mostra o erro original
    if (!versao && ultimoErro && !(err instanceof ErroSemConexao)) throw ultimoErro
    throw err
  }
}

export async function listarFerramentas(db: PainelDb, corretorId: number): Promise<FerramentaMcp[]> {
  return comSessao(db, corretorId, async (chamar) => {
    const todas: FerramentaMcp[] = []
    let cursor: string | undefined
    for (let pagina = 0; pagina < 10; pagina++) {
      const r = (await chamar('tools/list', cursor ? { cursor } : {})) as { tools?: FerramentaMcp[]; nextCursor?: string }
      todas.push(...(r.tools ?? []))
      if (!r.nextCursor) break
      cursor = r.nextCursor
    }
    return todas
  })
}

export type ResultadoFerramenta = { texto: string; erro: boolean; estruturado: unknown }

export async function chamarFerramenta(db: PainelDb, corretorId: number, nome: string, argumentos: Record<string, unknown>): Promise<ResultadoFerramenta> {
  return comSessao(db, corretorId, async (chamar) => {
    const r = (await chamar('tools/call', { name: nome, arguments: argumentos })) as {
      content?: { type: string; text?: string }[]
      isError?: boolean
      structuredContent?: unknown
    }
    const texto = (r.content ?? []).filter((c) => c.type === 'text' && c.text).map((c) => c.text).join('\n')
    return { texto, erro: Boolean(r.isError), estruturado: r.structuredContent ?? null }
  })
}

// ---- diagnóstico -------------------------------------------------------------
// Testa variações do pedido ao MCP com o token do corretor e devolve o que a
// Jetimob respondeu em cada uma (status, cabeçalhos úteis, começo do corpo).
// O token nunca entra no resultado.

export type TesteMcp = { nome: string; status: number | null; tipo: string | null; cabecalhos: Record<string, string>; corpo: string }

export async function diagnosticar(db: PainelDb, corretorId: number): Promise<{ token: { expira_em: string | null; tamanho: number }; testes: TesteMcp[] }> {
  const t = await tokenGuardado(db, corretorId)
  if (!t) throw new ErroSemConexao()
  const token = await tokenValido(db, corretorId)
  const init = (v: string) => ({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: v, capabilities: {}, clientInfo: { name: 'painel-nagamboa', version: '1.0' } } })
  const lista = { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }
  const variacoes: { nome: string; metodo: 'GET' | 'POST'; corpo?: unknown; accept: string; extra?: Record<string, string>; semToken?: boolean }[] = [
    { nome: 'initialize 2025-06-18', metodo: 'POST', corpo: init('2025-06-18'), accept: 'application/json, text/event-stream', extra: { 'mcp-protocol-version': '2025-06-18' } },
    { nome: 'initialize 2025-03-26 sem cabeçalho de versão', metodo: 'POST', corpo: init('2025-03-26'), accept: 'application/json, text/event-stream' },
    { nome: 'initialize 2024-11-05', metodo: 'POST', corpo: init('2024-11-05'), accept: 'application/json, text/event-stream' },
    { nome: 'initialize aceitando só JSON', metodo: 'POST', corpo: init('2025-03-26'), accept: 'application/json' },
    { nome: 'initialize aceitando só SSE', metodo: 'POST', corpo: init('2025-03-26'), accept: 'text/event-stream' },
    { nome: 'tools/list direto', metodo: 'POST', corpo: lista, accept: 'application/json, text/event-stream' },
    { nome: 'GET (fluxo SSE)', metodo: 'GET', accept: 'text/event-stream' },
    { nome: 'initialize sem token (controle)', metodo: 'POST', corpo: init('2025-03-26'), accept: 'application/json, text/event-stream', semToken: true },
  ]
  const interessa = ['content-type', 'mcp-session-id', 'www-authenticate', 'x-request-id', 'server', 'retry-after']
  const testes: TesteMcp[] = []
  for (const v of variacoes) {
    const controle = new AbortController()
    const timer = setTimeout(() => controle.abort(), 10000)
    try {
      const res = await fetch(MCP_URL, {
        method: v.metodo,
        signal: controle.signal,
        cache: 'no-store',
        headers: {
          accept: v.accept,
          ...(v.corpo ? { 'content-type': 'application/json' } : {}),
          ...(v.semToken ? {} : { authorization: `Bearer ${token}` }),
          ...(v.extra ?? {}),
        },
        body: v.corpo ? JSON.stringify(v.corpo) : undefined,
      })
      let corpo = ''
      if (v.metodo === 'GET') {
        // fluxo SSE pode não terminar: lê só o começo
        const leitor = res.body?.getReader()
        const r = leitor ? await Promise.race([leitor.read(), new Promise<{ value?: Uint8Array }>((ok) => setTimeout(() => ok({}), 2000))]) : {}
        corpo = r.value ? new TextDecoder().decode(r.value) : ''
        leitor?.cancel().catch(() => {})
      } else {
        corpo = await res.text().catch(() => '')
      }
      const cabecalhos: Record<string, string> = {}
      for (const h of interessa) {
        const valor = res.headers.get(h)
        if (valor) cabecalhos[h] = valor.slice(0, 200)
      }
      testes.push({ nome: v.nome, status: res.status, tipo: res.headers.get('content-type'), cabecalhos, corpo: corpo.replaceAll(token, '[token]').slice(0, 600) })
    } catch (err) {
      testes.push({ nome: v.nome, status: null, tipo: null, cabecalhos: {}, corpo: err instanceof Error ? (err.name === 'AbortError' ? 'sem resposta em 10 s' : err.message) : 'erro' })
    } finally {
      clearTimeout(timer)
    }
  }
  return { token: { expira_em: t.expira_em ? new Date(t.expira_em).toISOString() : null, tamanho: token.length }, testes }
}

// Várias ferramentas numa sessão só (uma conexão para a busca inteira).
export async function usarFerramentas<T>(
  db: PainelDb,
  corretorId: number,
  fn: (ferramenta: (nome: string, argumentos: Record<string, unknown>) => Promise<ResultadoFerramenta>) => Promise<T>
): Promise<T> {
  return comSessao(db, corretorId, (chamar) =>
    fn(async (nome, argumentos) => {
      const r = (await chamar('tools/call', { name: nome, arguments: argumentos })) as {
        content?: { type: string; text?: string }[]
        isError?: boolean
        structuredContent?: unknown
      }
      const texto = (r.content ?? []).filter((c) => c.type === 'text' && c.text).map((c) => c.text).join('\n')
      return { texto, erro: Boolean(r.isError), estruturado: r.structuredContent ?? null }
    })
  )
}

// Lê recursos do MCP (jetimob://me, jetimob://usuarios) numa sessão só.
export async function lerRecursos(db: PainelDb, corretorId: number, uris: string[]): Promise<unknown[]> {
  return comSessao(db, corretorId, async (chamar) => {
    const saida: unknown[] = []
    for (const uri of uris) {
      const r = (await chamar('resources/read', { uri })) as { contents?: { text?: string }[] } | null
      const texto = r?.contents?.[0]?.text ?? ''
      try {
        saida.push(texto ? JSON.parse(texto) : null)
      } catch {
        saida.push(null)
      }
    }
    return saida
  })
}
