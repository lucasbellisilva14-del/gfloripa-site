import { type NextRequest } from 'next/server'
import { exigirCorretor } from '@/lib/painel/sessao'
import { getDb } from '@/lib/painel/db'
import { combinarFichas } from '@/lib/painel/fichas'

// Junta outra ficha (origem_id) nesta (id). As duas precisam ser do corretor
// logado. A origem deixa de existir; tudo dela passa para esta.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await exigirCorretor()
  if ('erro' in auth) return auth.erro
  const { id } = await params
  let body: { origem_id?: string }
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Corpo inválido' }, { status: 400 })
  }
  if (!body.origem_id || body.origem_id === id) return Response.json({ error: 'Escolha outra ficha para juntar' }, { status: 400 })
  const db = await getDb()
  const [destino, origem] = await Promise.all([db.obterCliente(id), db.obterCliente(body.origem_id)])
  if (!destino || destino.corretor_id !== auth.corretor.id || !origem || origem.corretor_id !== auth.corretor.id) {
    return Response.json({ error: 'Ficha não encontrada' }, { status: 404 })
  }
  const cliente = await db.mesclarClientes(origem.id, destino.id, combinarFichas(destino, origem))
  return Response.json({ ok: true, cliente })
}
