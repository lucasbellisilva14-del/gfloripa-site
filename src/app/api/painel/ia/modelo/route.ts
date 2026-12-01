import { type NextRequest } from 'next/server'
import { getDb } from '@/lib/painel/db'
import { exigirGestor } from '@/lib/painel/sessao'
import { idDoModelo, salvarNivelDoModelo } from '@/lib/painel/metas-e-modelo'

// Modelo da I.A. nas análises do dia a dia: padrão ou econômico. Só o gestor.
export async function PATCH(request: NextRequest) {
  const auth = await exigirGestor()
  if ('erro' in auth) return auth.erro
  let body: { nivel?: string }
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Corpo inválido' }, { status: 400 })
  }
  if (body.nivel !== 'padrao' && body.nivel !== 'economico') return Response.json({ error: 'Escolha padrão ou econômico' }, { status: 400 })
  const db = await getDb()
  await salvarNivelDoModelo(db, body.nivel)
  return Response.json({ ok: true, nivel: body.nivel, modelo: idDoModelo(body.nivel) })
}
