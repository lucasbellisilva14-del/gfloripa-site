// Regras puras sobre fichas de cliente: fichas repetidas da mesma pessoa e
// como combinar duas fichas numa só. Separado do banco para ser testável.

import { normalizarTelefone, type PatchCliente } from './db'
import type { Cliente } from './tipos'

const normal = (s: string | null | undefined) =>
  (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, ' ')

// Grupos de fichas que parecem a mesma pessoa: mesmo telefone (sem DDI e sem
// máscara) ou mesmo nome completo (sem acento). Ignora "Cliente sem nome".
export function fichasRepetidas(clientes: Cliente[]): Cliente[][] {
  const grupos = new Map<string, Cliente[]>()
  const juntar = (chave: string, c: Cliente) => {
    const g = grupos.get(chave) ?? []
    if (!g.some((x) => x.id === c.id)) g.push(c)
    grupos.set(chave, g)
  }
  for (const c of clientes) {
    const tel = normalizarTelefone(c.telefone)
    if (tel && tel.length >= 8) juntar(`tel:${tel.slice(-8)}`, c)
    const nome = normal(c.nome)
    if (nome && nome !== 'cliente sem nome' && nome.includes(' ')) juntar(`nome:${nome}`, c)
  }
  // une grupos que compartilham alguma ficha
  const vistos = new Set<string>()
  const saida: Cliente[][] = []
  for (const g of grupos.values()) {
    if (g.length < 2) continue
    const chave = g.map((c) => c.id).sort().join('|')
    if (vistos.has(chave)) continue
    vistos.add(chave)
    saida.push(g)
  }
  return saida
}

// O que a ficha que fica (destino) herda da que sai (origem): campos vazios
// são preenchidos, e o estado comercial (temperatura, estágio, resumo) vem de
// quem teve a interação mais recente.
export function combinarFichas(destino: Cliente, origem: Cliente): PatchCliente {
  const patch: PatchCliente = {}
  if (!destino.telefone && origem.telefone) patch.telefone = origem.telefone
  if (!destino.email && origem.email) patch.email = origem.email
  if (destino.nome === 'Cliente sem nome' && origem.nome !== 'Cliente sem nome') patch.nome = origem.nome
  if (destino.tipo_origem !== 'manual' && origem.tipo_origem === 'manual') {
    patch.tipo = origem.tipo
    patch.tipo_origem = 'manual'
  } else if (destino.tipo === 'indefinido' && origem.tipo !== 'indefinido') {
    patch.tipo = origem.tipo
  }
  const maisRecente = (origem.ultima_interacao ?? '') > (destino.ultima_interacao ?? '')
  if (maisRecente) {
    patch.temperatura = origem.temperatura
    patch.nota_temperatura = origem.nota_temperatura
    patch.estagio = origem.estagio
    patch.resumo = origem.resumo
    patch.ultima_interacao = origem.ultima_interacao
  }
  if (!destino.origem && origem.origem) patch.origem = origem.origem
  return patch
}
