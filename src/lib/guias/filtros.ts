import type { Property } from '@/lib/jetimob'

// Ajudantes para os filtros de "imóveis relacionados" de cada guia.
// Comparam sem acento e sem caixa, como a listagem faz.

const norm = (s: string | null | undefined) =>
  (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

export function emGaropaba(p: Property): boolean {
  return norm(p.endereco_cidade) === 'garopaba'
}

export function noBairro(p: Property, ...bairros: string[]): boolean {
  const b = norm(p.endereco_bairro)
  return emGaropaba(p) && bairros.some((x) => b === norm(x))
}

export function doTipo(p: Property, ...tipos: string[]): boolean {
  const t = `${norm(p.subtipo)} ${norm(p.tipo)}`
  return tipos.some((x) => t.includes(norm(x)))
}

export function aVenda(p: Property): boolean {
  const c = norm(p.contrato)
  return c.includes('compra') || c.includes('venda')
}
