import { type NextRequest } from 'next/server'
import { getDb } from '@/lib/painel/db'
import { exigirGestor } from '@/lib/painel/sessao'
import { normalizarMetas, salvarMetas } from '@/lib/painel/metas-e-modelo'

// Metas semanais por corretor (análises e clientes novos). Só o gestor.
export async function PATCH(request: NextRequest) {
  const auth = await exigirGestor()
  if ('erro' in auth) return auth.erro
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Corpo inválido' }, { status: 400 })
  }
  const metas = normalizarMetas(body)
  const db = await getDb()
  await salvarMetas(db, metas)
  return Response.json({ ok: true, metas })
}
