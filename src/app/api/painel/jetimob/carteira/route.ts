import { type NextRequest } from 'next/server'
import { exigirCorretor } from '@/lib/painel/sessao'
import { getDb } from '@/lib/painel/db'
import { ErroSemConexao } from '@/lib/painel/jetimob-mcp'
import { carteiraJetimob, clienteDoPainel } from '@/lib/painel/jetimob-carteira'

// Retrato da carteira do corretor no Jetimob (leads novos, oportunidades
// paradas ou sem próxima atividade, agenda), com os clientes do painel já
// casados. Guardado por alguns minutos; ?atualizar=1 força nova leitura.

export const maxDuration = 120

export async function GET(request: NextRequest) {
  const auth = await exigirCorretor()
  if ('erro' in auth) return auth.erro
  const db = await getDb()
  const forcar = request.nextUrl.searchParams.get('atualizar') === '1'
  try {
    const carteira = await carteiraJetimob(db, auth.corretor.id, forcar)
    if (!carteira) return Response.json({ conectado: false })
    const clientes = await db.listarClientes(auth.corretor.id)
    const vinculo = (item: { nome: string; telefone: string | null }) => clienteDoPainel(clientes, item)?.id ?? null
    return Response.json({
      conectado: true,
      carteira: {
        ...carteira,
        leadsNovos: carteira.leadsNovos.map((l) => ({ ...l, clienteId: vinculo(l) })),
        oportunidades: carteira.oportunidades.map((o) => ({ ...o, clienteId: vinculo(o) })),
        agenda: carteira.agenda.map((a) => ({ ...a, clienteId: a.pessoa ? vinculo({ nome: a.pessoa, telefone: null }) : null })),
      },
    })
  } catch (err) {
    if (err instanceof ErroSemConexao) return Response.json({ conectado: false })
    console.error('[painel] carteira do Jetimob', err)
    return Response.json({ error: (err as Error).message || 'Falha ao ler o Jetimob' }, { status: 502 })
  }
}
