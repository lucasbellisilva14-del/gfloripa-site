import { type NextRequest } from 'next/server'
import { exigirCorretor } from '@/lib/painel/sessao'
import { getDb } from '@/lib/painel/db'
import { ErroSemConexao } from '@/lib/painel/jetimob-mcp'
import { executarRegistro, prepararPlano, validarPedido } from '@/lib/painel/jetimob-registro'

// "Registrar tudo no Jetimob" de uma análise. GET monta o plano (nada é
// gravado); POST executa o que o corretor confirmou. Só o dono da análise.

async function daAnalise(params: Promise<{ id: string }>) {
  const auth = await exigirCorretor()
  if ('erro' in auth) return { erro: auth.erro }
  const { id } = await params
  const db = await getDb()
  const analise = await db.obterAnalise(id)
  if (!analise || analise.corretor_id !== auth.corretor.id) return { erro: Response.json({ error: 'Análise não encontrada' }, { status: 404 }) }
  const cliente = await db.obterCliente(analise.cliente_id)
  if (!cliente) return { erro: Response.json({ error: 'Cliente não encontrado' }, { status: 404 }) }
  return { db, analise, cliente, corretor: auth.corretor }
}

function erroJetimob(err: unknown) {
  if (err instanceof ErroSemConexao) return Response.json({ error: err.message, sem_conexao: true }, { status: 409 })
  console.error('[painel] registrar no Jetimob', err)
  return Response.json({ error: (err as Error).message || 'Falha ao falar com o Jetimob' }, { status: 502 })
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const a = await daAnalise(params)
  if ('erro' in a) return a.erro
  try {
    return Response.json(await prepararPlano(a.db, a.corretor.id, a.analise, a.cliente))
  } catch (err) {
    return erroJetimob(err)
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const a = await daAnalise(params)
  if ('erro' in a) return a.erro
  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Corpo inválido' }, { status: 400 })
  }
  const pedido = validarPedido(body)
  if (typeof pedido === 'string') return Response.json({ error: pedido }, { status: 400 })
  try {
    const passos = await executarRegistro(a.db, { id: a.corretor.id, email: a.corretor.email ?? null }, pedido, { telefoneCliente: a.cliente.telefone, nomeCliente: a.cliente.nome })
    return Response.json({ ok: passos.every((p) => p.ok), passos })
  } catch (err) {
    return erroJetimob(err)
  }
}
