import { getDb } from '@/lib/painel/db'
import { exigirCorretor } from '@/lib/painel/sessao'
import { desconectar, ErroSemConexao, estadoConexao, listarFerramentas } from '@/lib/painel/jetimob-mcp'

// Estado da conexão do corretor logado com o MCP da Jetimob e, se conectado,
// as ferramentas que o MCP libera para ele.
export async function GET() {
  const auth = await exigirCorretor()
  if ('erro' in auth) return auth.erro
  const db = await getDb()
  const estado = await estadoConexao(db, auth.corretor.id)
  if (!estado.conectado) return Response.json({ ...estado, ferramentas: [] })
  try {
    const ferramentas = await listarFerramentas(db, auth.corretor.id)
    return Response.json({
      ...estado,
      ferramentas: ferramentas.map((f) => ({
        nome: f.name,
        titulo: f.title ?? f.annotations?.title ?? null,
        descricao: f.description ?? null,
        somente_leitura: f.annotations?.readOnlyHint ?? null,
        parametros: f.inputSchema ?? null,
      })),
    })
  } catch (err) {
    if (err instanceof ErroSemConexao) return Response.json({ conectado: false, desde: null, ferramentas: [], erro: 'A autorização expirou. Conecte de novo.' })
    return Response.json({ ...estado, ferramentas: [], erro: (err as Error).message }, { status: 502 })
  }
}

export async function DELETE() {
  const auth = await exigirCorretor()
  if ('erro' in auth) return auth.erro
  const db = await getDb()
  await desconectar(db, auth.corretor.id)
  return Response.json({ ok: true })
}
