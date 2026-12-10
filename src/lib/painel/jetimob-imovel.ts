// Retorno sobre um imóvel (depois de visita ou conversa) gravado como nota
// na timeline do imóvel no Jetimob, para quem cuida do proprietário ver o
// que os interessados acharam. Pelo MCP com o login do corretor.

import type { PainelDb } from './db'
import { lerJson, textoParaHtml } from './jetimob-acoes'
import { usarFerramentas } from './jetimob-mcp'
import type { AnaliseResultado } from './tipos'
import { ROTULO_TEMPERATURA } from './tipos'

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

// Rascunho da nota a partir da análise; o corretor revisa antes de gravar.
export function textoRetornoImovel(r: AnaliseResultado, clienteNome: string, dataIso: string, origem: string | null): string {
  const data = `${dataIso.slice(8, 10)}/${dataIso.slice(5, 7)}/${dataIso.slice(0, 4)}`
  const como = origem && /visita/i.test(origem) ? 'Visita' : 'Conversa'
  const linhas = [`${como} com ${clienteNome} em ${data}. Interesse: ${ROTULO_TEMPERATURA[r.temperatura.nivel].toLowerCase()} (${r.temperatura.nota}/100).`]
  if (r.fatos.objecoes.length) linhas.push(`Objeções: ${r.fatos.objecoes.join('; ')}.`)
  if (r.fatos.preferencias.length) linhas.push(`O que pesa para o cliente: ${r.fatos.preferencias.join('; ')}.`)
  if (r.fatos.orcamento) linhas.push(`Orçamento: ${r.fatos.orcamento}.`)
  linhas.push(`Próximo passo: ${r.proximos_passos[0] ?? 'a definir'}.`)
  return linhas.join('\n').replace(/\.\./g, '.')
}

// Id interno do imóvel pelo código (o MCP grava nota só pelo id).
export function idDoImovel(itens: Record<string, unknown>[], codigo: string): number | null {
  const alvo = semAcento(codigo)
  const it = itens.find((i) => semAcento(String(i.code ?? i.codigo ?? '')) === alvo)
  const id = it?.id ?? it?.property_id
  return typeof id === 'number' ? id : typeof id === 'string' && /^\d+$/.test(id) ? Number(id) : null
}

export async function anotarImovel(db: PainelDb, corretorId: number, codigo: string, texto: string): Promise<void> {
  await usarFerramentas(db, corretorId, async (ferramenta) => {
    const r = await ferramenta('imoveis_listar', { codigo, per_page: 10 })
    if (r.erro) throw new Error(`Jetimob recusou a busca do imóvel: ${r.texto.slice(0, 200)}`)
    const id = idDoImovel((lerJson(r) as { items?: Record<string, unknown>[] } | null)?.items ?? [], codigo)
    if (!id) throw new Error(`Imóvel ${codigo} não encontrado no Jetimob.`)
    const n = await ferramenta('imoveis_adicionar_nota', { property_id: id, text: textoParaHtml(texto) })
    if (n.erro) throw new Error(`Jetimob recusou a nota: ${n.texto.slice(0, 200)}`)
  })
}
