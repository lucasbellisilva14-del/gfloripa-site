import { type NextRequest } from 'next/server'
import { exigirCorretor } from '@/lib/painel/sessao'
import { getDb } from '@/lib/painel/db'
import { assistenteGuardado, assistenteVencido, criarTarefaJetimob, gerarAssistente, marcarFeito } from '@/lib/painel/assistente'

// Assistente do corretor: GET devolve o plano guardado (e se está vencido);
// POST { acao: 'gerar' } refaz, { acao: 'feito', ref, feito } marca um item,
// { acao: 'jetimob', ref } cria a tarefa sugerida na agenda do Jetimob.

export const maxDuration = 120

export async function GET() {
  const auth = await exigirCorretor()
  if ('erro' in auth) return auth.erro
  const db = await getDb()
  const plano = await assistenteGuardado(db, auth.corretor.id)
  return Response.json({ plano, vencido: assistenteVencido(plano) })
}

export async function POST(request: NextRequest) {
  const auth = await exigirCorretor()
  if ('erro' in auth) return auth.erro
  let body: { acao?: string; ref?: string; feito?: boolean }
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Corpo inválido' }, { status: 400 })
  }
  const db = await getDb()
  const id = auth.corretor.id
  try {
    if (body.acao === 'gerar') return Response.json({ plano: await gerarAssistente(db, auth.corretor), vencido: false })
    if (body.acao === 'feito' && body.ref) {
      const plano = await marcarFeito(db, id, body.ref, body.feito !== false)
      return plano ? Response.json({ plano, vencido: assistenteVencido(plano) }) : Response.json({ error: 'Plano não encontrado' }, { status: 404 })
    }
    if (body.acao === 'jetimob' && body.ref) {
      const plano = await assistenteGuardado(db, id)
      const p = plano?.prioridades.find((x) => x.ref === body.ref)
      if (!p) return Response.json({ error: 'Item não encontrado no plano' }, { status: 404 })
      return Response.json({ ok: true, tarefa: await criarTarefaJetimob(db, id, p) })
    }
    return Response.json({ error: 'Ação desconhecida' }, { status: 400 })
  } catch (err) {
    console.error('[painel] assistente', err)
    return Response.json({ error: (err as Error).message || 'Falha no assistente' }, { status: 502 })
  }
}
