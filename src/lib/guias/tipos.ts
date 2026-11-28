import type { Property } from '@/lib/jetimob'

export type Pergunta = { pergunta: string; resposta: string }

export type Guia = {
  slug: string
  /** H1 da página */
  titulo: string
  /** <title> da página, até ~60 caracteres, com a palavra-chave principal */
  tituloSeo: string
  /** meta description, ~150 caracteres */
  descricao: string
  /** texto curto do card no índice /guias */
  resumo: string
  categoria: 'Garopaba' | 'Compra e documentação' | 'Investimento' | 'Financiamento'
  palavrasChave: string[]
  publicadoEm: string // AAAA-MM-DD
  atualizadoEm: string // AAAA-MM-DD
  imagem: string
  /** Corpo em markdown simples: ## H2, ### H3, - lista, 1. lista, > destaque, [link](/url), **negrito** */
  corpo: string
  faq: Pergunta[]
  /** slugs de outros guias sugeridos ao final */
  relacionados: string[]
  /** aviso de conteúdo informativo (guias financeiros e jurídicos) */
  avisoProfissional?: boolean
  imoveis: {
    titulo: string
    filtro: (p: Property) => boolean
    /** listagem filtrada correspondente */
    link: string
    linkTexto: string
  }
  /** complemento do botão "Falar com a Laís sobre ..." */
  assuntoLais: string
}
