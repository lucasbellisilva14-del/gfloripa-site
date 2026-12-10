// Imóveis da carteira da imobiliária que combinam com o cliente, pelo que a
// I.A. já levantou (orçamento, região, tipo de imóvel, quartos) e pelo tipo
// do cliente. Não repete o que já está na mesa: imóveis de interesse da
// ficha e favoritos da oportunidade no Jetimob.
//
// Determinístico e sem custo de I.A.: roda a cada abertura da ficha.

import type { Property } from '@/lib/jetimob'
import { valorDoOrcamento } from './orcamento'
import type { AnaliseResultado, TipoCliente } from './tipos'

export type PerfilBusca = {
  contrato: 'venda' | 'locacao' | 'temporada' | null
  valorMax: number | null
  regioes: string[]
  tipos: string[]
  dormitorios: number | null
}

export type ImovelSugerido = {
  codigo: string
  titulo: string
  local: string
  valor: number | null
  contrato: string
  pontos: number
  motivos: string[]
  exclusivo: boolean
  foto: string | null
}

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

// Bairros e praias da região que mais aparecem nas conversas.
const LUGARES = [
  'gamboa', 'centro', 'ambrosio', 'siriu', 'ferrugem', 'silveira', 'barra', 'macacu', 'campo duna', 'pinguirito',
  'encantada', 'vigia', 'morrinhos', 'areias do macacu', 'palhocinha', 'capao', 'ouvidor', 'rosa', 'ibiraquera',
  'praia do rosa', 'mares de garopaba', 'paulo lopes', 'imbituba', 'garopaba',
]

const TIPOS: [RegExp, string][] = [
  [/\b(terreno|lote|loteamento)s?\b/, 'terreno'],
  [/\b(apartamento|apto|ape|cobertura|studio|flat)s?\b/, 'apartamento'],
  [/\b(casa|sobrado|residencia|chale|geminad[ao])s?\b/, 'casa'],
  [/\b(sala|loja|comercial|galpao|ponto)s?\b/, 'comercial'],
  [/\b(sitio|chacara|fazenda|area rural)s?\b/, 'rural'],
]

const NUMEROS: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5 }

export function perfilDoCliente(tipo: TipoCliente, fatos: AnaliseResultado['fatos'] | null): PerfilBusca {
  const textos = fatos ? [fatos.tipo_imovel, fatos.regiao_desejada, fatos.composicao_familiar, ...fatos.preferencias].filter(Boolean).join(' . ') : ''
  const t = semAcento(textos)
  const contrato =
    tipo === 'comprador'
      ? 'venda'
      : tipo === 'locatario'
        ? /temporada|diaria|ferias|reveillon|carnaval/.test(t)
          ? 'temporada'
          : 'locacao'
        : null
  const regiaoTexto = semAcento(fatos?.regiao_desejada ?? '')
  const regioes = LUGARES.filter((l) => regiaoTexto.includes(l))
  // "garopaba" sozinho é a cidade toda: só conta quando não há bairro
  const regioesFinais = regioes.length > 1 ? regioes.filter((r) => r !== 'garopaba') : regioes
  const tipos = [...new Set(TIPOS.filter(([re]) => re.test(semAcento(fatos?.tipo_imovel ?? '') || t)).map(([, n]) => n))]
  const m = t.match(/\b(\d|um|uma|dois|duas|tres|quatro|cinco)\s*(quartos?|dormitorios?|dorms?|suites?)\b/)
  const dormitorios = m ? (NUMEROS[m[1]] ?? Number(m[1])) : null
  return { contrato, valorMax: valorDoOrcamento(fatos?.orcamento ?? null), regioes: regioesFinais, tipos, dormitorios }
}

function categoria(p: Property): string {
  const t = semAcento(`${p.tipo} ${p.subtipo}`)
  for (const [re, nome] of TIPOS) if (re.test(t)) return nome
  return t
}

function contratoDe(p: Property): ('venda' | 'locacao' | 'temporada')[] {
  const c = semAcento(p.contrato)
  const saida: ('venda' | 'locacao' | 'temporada')[] = []
  if (c.includes('venda') || p.valor_venda) saida.push('venda')
  if (c.includes('loca') || p.valor_locacao) saida.push('locacao')
  if (c.includes('temporada') || p.valor_temporada) saida.push('temporada')
  return saida
}

function valorPara(p: Property, contrato: PerfilBusca['contrato']): number | null {
  if (contrato === 'locacao') return p.valor_locacao
  if (contrato === 'temporada') return p.valor_temporada
  return p.valor_venda ?? p.valor_locacao ?? p.valor_temporada
}

const formatarReais = (v: number) => `R$ ${Math.round(v).toLocaleString('pt-BR')}`

export function pontuar(p: Property, perfil: PerfilBusca): { pontos: number; motivos: string[] } | null {
  const motivos: string[] = []
  let pontos = 0
  if (perfil.contrato && !contratoDe(p).includes(perfil.contrato)) return null
  const valor = valorPara(p, perfil.contrato)
  if (perfil.valorMax && valor) {
    // até 10% acima do orçamento ainda entra (negociação), mas pontua menos
    if (valor > perfil.valorMax * 1.1) return null
    const razao = valor / perfil.valorMax
    if (razao > 1) {
      pontos += 10
      motivos.push(`${Math.round((razao - 1) * 100)}% acima do orçamento`)
    } else if (razao >= 0.6) {
      pontos += 35
      motivos.push(`dentro do orçamento (${formatarReais(perfil.valorMax)})`)
    } else {
      pontos += 15
      motivos.push('bem abaixo do orçamento')
    }
  }
  if (perfil.tipos.length) {
    if (perfil.tipos.includes(categoria(p))) {
      pontos += 25
      motivos.push(`é ${categoria(p)}`)
    } else return null
  }
  if (perfil.regioes.length) {
    const local = semAcento(`${p.endereco_bairro} ${p.endereco_cidade} ${p.titulo_anuncio} ${p.condominio_nome ?? ''}`)
    const lugar = perfil.regioes.find((r) => local.includes(r))
    if (lugar) {
      pontos += 25
      motivos.push(`na região pedida (${p.endereco_bairro || p.endereco_cidade})`)
    } else pontos -= 30
  }
  if (perfil.dormitorios && categoria(p) !== 'terreno') {
    if (p.dormitorios >= perfil.dormitorios) {
      pontos += 15
      motivos.push(`${p.dormitorios} dormitório(s)`)
    } else pontos -= 15
  }
  if (p.exclusividade) {
    pontos += 5
    motivos.push('exclusivo da Nagamboa')
  }
  if (!motivos.length) return null
  return { pontos, motivos }
}

export function sugerirImoveis(imoveis: Property[], perfil: PerfilBusca, excluir: Iterable<string>, limite = 6): ImovelSugerido[] {
  const fora = new Set([...excluir].map((c) => c.toUpperCase()))
  // sem nenhum critério, não há o que sugerir com honestidade
  if (!perfil.valorMax && !perfil.tipos.length && !perfil.regioes.length && !perfil.dormitorios) return []
  const saida: ImovelSugerido[] = []
  for (const p of imoveis) {
    if (fora.has(p.codigo.toUpperCase())) continue
    const r = pontuar(p, perfil)
    if (!r || r.pontos < 30) continue
    saida.push({
      codigo: p.codigo,
      titulo: p.titulo_anuncio,
      local: [p.endereco_bairro, p.endereco_cidade].filter(Boolean).join(', '),
      valor: valorPara(p, perfil.contrato),
      contrato: p.contrato,
      pontos: r.pontos,
      motivos: r.motivos,
      exclusivo: Boolean(p.exclusividade),
      foto: p.imagens?.[0]?.link_thumb ?? p.imagens?.[0]?.link ?? null,
    })
  }
  return saida.sort((a, b) => b.pontos - a.pontos || Number(b.exclusivo) - Number(a.exclusivo)).slice(0, limite)
}

// Mensagem pronta para mandar no WhatsApp com os imóveis escolhidos.
export function mensagemDeSugestao(nomeCliente: string, imoveis: { codigo: string; titulo: string }[], site = 'https://www.nagamboaimoveis.com.br'): string {
  const primeiro = nomeCliente.trim().split(/\s+/)[0]
  const saudacao = primeiro && !/^cliente$/i.test(primeiro) ? `Oi, ${primeiro}!` : 'Oi!'
  const lista = imoveis.map((i) => `${i.titulo}\n${site}/imovel/${i.codigo}`).join('\n\n')
  return `${saudacao} Separei ${imoveis.length === 1 ? 'uma opção que combina' : 'algumas opções que combinam'} com o que você me contou:\n\n${lista}\n\nQuer que eu agende uma visita ou te mande mais detalhes ${imoveis.length === 1 ? 'dele' : 'de algum deles'}?`
}
