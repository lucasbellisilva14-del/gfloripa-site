import { type NextRequest } from 'next/server'
import { exigirCorretor } from '@/lib/painel/sessao'
import { getDb } from '@/lib/painel/db'
import type { StatusLembrete } from '@/lib/painel/tipos'
import { concluirNoJetimob } from '@/lib/painel/jetimob-carteira'

// Atualiza status (concluir, cancelar, reabrir) de um lembrete.
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await exigirCorretor()
  if ('erro' in auth) return auth.erro
  const { id } = await params
  let body: { status?: string }
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Corpo inválido' }, { status: 400 })
  }
  const status = body.status as StatusLembrete
  if (!['pendente', 'concluido', 'cancelado'].includes(status)) {
    return Response.json({ error: 'Status inválido' }, { status: 400 })
  }
  const db = await getDb()
  const existente = (await db.listarLembretes({ corretor_id: auth.corretor.id })).find((l) => l.id === id)
  if (!existente) return Response.json({ error: 'Lembrete não encontrado' }, { status: 404 })
  const lembrete = await db.atualizarLembrete(id, { status })
  // concluir aqui conclui a atividade igual no Jetimob (mesmo dia e assunto),
  // com prazo curto: falha ou demora não atrapalham o lembrete
  let jetimob: string | null = null
  if (status === 'concluido' && existente.status === 'pendente') {
    const cliente = existente.cliente_id ? await db.obterCliente(existente.cliente_id).catch(() => null) : null
    jetimob = await Promise.race([
      concluirNoJetimob(db, auth.corretor.id, existente, cliente?.nome ?? null).catch(() => null),
      new Promise<null>((r) => setTimeout(() => r(null), 8000)),
    ])
  }
  return Response.json({ ok: true, lembrete, jetimob })
}
