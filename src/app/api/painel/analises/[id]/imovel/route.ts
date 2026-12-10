import { type NextRequest } from 'next/server'
import { exigirCorretor } from '@/lib/painel/sessao'
import { getDb } from '@/lib/painel/db'
import { ErroSemConexao } from '@/lib/painel/jetimob-mcp'
import { anotarImovel } from '@/lib/painel/jetimob-imovel'

// Grava o retorno do cliente sobre um imóvel como nota na timeline do imóvel
// no Jetimob. Só o corretor dono da análise; o clique é a confirmação.

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await exigirCorretor()
  if ('erro' in auth) return auth.erro
  const { id } = await params
  const db = await getDb()
  const analise = await db.obterAnalise(id)
  if (!analise || analise.corretor_id !== auth.corretor.id) return Response.json({ error: 'Análise não encontrada' }, { status: 404 })
  let b: { codigo?: unknown; texto?: unknown }
  try {
    b = await request.json()
  } catch {
    return Response.json({ error: 'Corpo inválido' }, { status: 400 })
  }
  const codigo = typeof b.codigo === 'string' ? b.codigo.trim() : ''
  const texto = typeof b.texto === 'string' ? b.texto.trim() : ''
  if (!codigo || !texto) return Response.json({ error: 'Informe o imóvel e o texto' }, { status: 400 })
  if (texto.length > 4000) return Response.json({ error: 'Texto longo demais' }, { status: 400 })
  try {
    await anotarImovel(db, auth.corretor.id, codigo, texto)
    return Response.json({ ok: true })
  } catch (err) {
    if (err instanceof ErroSemConexao) return Response.json({ error: err.message, sem_conexao: true }, { status: 409 })
    return Response.json({ error: (err as Error).message || 'Falha ao falar com o Jetimob' }, { status: 502 })
  }
}
