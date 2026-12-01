import { getDb } from '@/lib/painel/db'
import { exigirCorretor } from '@/lib/painel/sessao'
import { diagnosticar, ErroSemConexao } from '@/lib/painel/jetimob-mcp'

export const maxDuration = 120

// Testes de conexão com o MCP da Jetimob, com o token do corretor logado.
// O resultado mostra status e respostas da Jetimob; o token nunca aparece.
export async function POST() {
  const auth = await exigirCorretor()
  if ('erro' in auth) return auth.erro
  try {
    const db = await getDb()
    return Response.json(await diagnosticar(db, auth.corretor.id))
  } catch (err) {
    if (err instanceof ErroSemConexao) return Response.json({ error: err.message }, { status: 400 })
    return Response.json({ error: (err as Error).message }, { status: 502 })
  }
}
