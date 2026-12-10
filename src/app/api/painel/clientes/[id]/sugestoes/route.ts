import { type NextRequest } from 'next/server'
import { exigirCorretor } from '@/lib/painel/sessao'
import { getDb } from '@/lib/painel/db'
import { imoveisDaImobiliaria } from '@/lib/painel/imoveis'
import { favoritosNoJetimob } from '@/lib/painel/jetimob-contexto'
import { mensagemDeSugestao, perfilDoCliente, sugerirImoveis } from '@/lib/painel/sugestao-imoveis'

// Imóveis da carteira que combinam com o cliente, sem repetir os de
// interesse da ficha nem os favoritos da oportunidade no Jetimob (quando o
// corretor conectou o Jetimob). Só o corretor dono da ficha.

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await exigirCorretor()
  if ('erro' in auth) return auth.erro
  const { id } = await params
  const db = await getDb()
  const cliente = await db.obterCliente(id)
  if (!cliente || cliente.corretor_id !== auth.corretor.id) return Response.json({ error: 'Cliente não encontrado' }, { status: 404 })

  const [analises, interesses, carteira, favoritos] = await Promise.all([
    db.listarAnalisesDoCliente(id),
    db.listarImoveisInteresse(id),
    imoveisDaImobiliaria(),
    favoritosNoJetimob(db, auth.corretor.id, { nome: cliente.nome, telefone: cliente.telefone, email: cliente.email }).catch(() => null),
  ])
  const fatos = analises[0]?.resultado.fatos ?? null
  const perfil = perfilDoCliente(cliente.tipo, fatos)
  const citados = fatos?.imoveis_citados ?? []
  const excluir = [...interesses.map((i) => i.codigo_imovel), ...citados, ...(favoritos ?? [])]
  const sugestoes = sugerirImoveis(carteira.imoveis, perfil, excluir)
  return Response.json({
    perfil,
    sugestoes,
    favoritos,
    jaNaMesa: excluir.length,
    demo: carteira.demo,
    mensagem: sugestoes.length ? mensagemDeSugestao(cliente.nome, sugestoes.slice(0, 3)) : null,
  })
}
