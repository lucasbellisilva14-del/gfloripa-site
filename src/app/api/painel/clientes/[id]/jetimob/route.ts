import { type NextRequest } from 'next/server'
import { exigirCorretor } from '@/lib/painel/sessao'
import { getDb } from '@/lib/painel/db'
import { ErroSemConexao } from '@/lib/painel/jetimob-mcp'
import { buscarNoJetimob, executarAcao, validarAcao } from '@/lib/painel/jetimob-acoes'

// Jetimob da ficha do cliente, com o login do próprio corretor no MCP.
// GET: acha a pessoa e as oportunidades abertas. POST: nota, tarefa ou etapa.
// Só o corretor dono da ficha.

async function fichaDoCorretor(params: Promise<{ id: string }>) {
  const auth = await exigirCorretor()
  if ('erro' in auth) return { erro: auth.erro }
  const { id } = await params
  const db = await getDb()
  const cliente = await db.obterCliente(id)
  if (!cliente || cliente.corretor_id !== auth.corretor.id) return { erro: Response.json({ error: 'Cliente não encontrado' }, { status: 404 }) }
  return { db, cliente, corretor: auth.corretor }
}

function respostaDeErro(err: unknown) {
  if (err instanceof ErroSemConexao) return Response.json({ error: err.message, sem_conexao: true }, { status: 409 })
  console.error('[painel] Jetimob da ficha', err)
  return Response.json({ error: (err as Error).message || 'Falha ao falar com o Jetimob' }, { status: 502 })
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const f = await fichaDoCorretor(params)
  if ('erro' in f) return f.erro
  try {
    const r = await buscarNoJetimob(f.db, f.corretor.id, { nome: f.cliente.nome, telefone: f.cliente.telefone, email: f.cliente.email })
    return Response.json(r)
  } catch (err) {
    return respostaDeErro(err)
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const f = await fichaDoCorretor(params)
  if ('erro' in f) return f.erro
  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Corpo inválido' }, { status: 400 })
  }
  const acao = validarAcao(body)
  if (typeof acao === 'string') return Response.json({ error: acao }, { status: 400 })
  try {
    const mensagem = await executarAcao(f.db, f.corretor.id, acao)
    return Response.json({ ok: true, mensagem })
  } catch (err) {
    return respostaDeErro(err)
  }
}
