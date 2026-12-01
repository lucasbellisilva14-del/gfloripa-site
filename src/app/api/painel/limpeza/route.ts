import { type NextRequest } from 'next/server'
import { getDb } from '@/lib/painel/db'
import { exigirGestor } from '@/lib/painel/sessao'
import { limparAgora, normalizarRetencao, obterRetencaoDias, salvarRetencaoDias } from '@/lib/painel/limpeza'

// Prazo da limpeza automática (PATCH {dias}) e limpeza imediata (POST).
// Só o gestor.
export async function PATCH(request: NextRequest) {
  const auth = await exigirGestor()
  if ('erro' in auth) return auth.erro
  let body: { dias?: unknown }
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Corpo inválido' }, { status: 400 })
  }
  const dias = normalizarRetencao(body.dias)
  const db = await getDb()
  await salvarRetencaoDias(db, dias)
  return Response.json({ ok: true, dias })
}

export async function POST() {
  const auth = await exigirGestor()
  if ('erro' in auth) return auth.erro
  const db = await getDb()
  const dias = await obterRetencaoDias(db)
  if (!dias) return Response.json({ error: 'Escolha um prazo antes de limpar' }, { status: 400 })
  const resultado = await limparAgora(db, dias)
  return Response.json({ ok: true, resultado })
}
