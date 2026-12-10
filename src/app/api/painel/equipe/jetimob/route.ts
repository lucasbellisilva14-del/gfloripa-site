import { type NextRequest } from 'next/server'
import { exigirGestor } from '@/lib/painel/sessao'
import { getDb } from '@/lib/painel/db'
import { ErroSemConexao } from '@/lib/painel/jetimob-mcp'
import { equipeJetimob } from '@/lib/painel/jetimob-equipe'

// Funil real por corretor e origens dos leads, pelo Jetimob do gestor.
// Guardado por uma hora; ?atualizar=1 força nova leitura.

export const maxDuration = 300

export async function GET(request: NextRequest) {
  const auth = await exigirGestor()
  if ('erro' in auth) return auth.erro
  const db = await getDb()
  try {
    const equipe = await equipeJetimob(db, auth.corretor.id, request.nextUrl.searchParams.get('atualizar') === '1')
    return Response.json(equipe ? { conectado: true, equipe } : { conectado: false })
  } catch (err) {
    if (err instanceof ErroSemConexao) return Response.json({ conectado: false })
    console.error('[painel] equipe no Jetimob', err)
    return Response.json({ error: (err as Error).message || 'Falha ao ler o Jetimob' }, { status: 502 })
  }
}
