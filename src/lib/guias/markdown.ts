// Markdown mínimo dos guias, parseado com código próprio (sem dependências).
// Suporta: ## H2, ### H3, parágrafos, "- " lista, "1. " lista numerada,
// "> " destaque, e no texto [link](/url) e **negrito**.

export type Bloco =
  | { tipo: 'h2' | 'h3'; texto: string; id: string }
  | { tipo: 'p' | 'destaque'; texto: string }
  | { tipo: 'ul' | 'ol'; itens: string[] }

export function slugificar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function parseMarkdown(fonte: string): Bloco[] {
  const blocos: Bloco[] = []
  const ids = new Set<string>()
  const linhas = fonte.replace(/\r/g, '').split('\n')
  let paragrafo: string[] = []

  const fecharParagrafo = () => {
    if (paragrafo.length) blocos.push({ tipo: 'p', texto: paragrafo.join(' ') })
    paragrafo = []
  }
  const idUnico = (texto: string) => {
    const base = slugificar(texto)
    let id = base
    for (let n = 2; ids.has(id); n++) id = `${base}-${n}`
    ids.add(id)
    return id
  }

  for (const bruta of linhas) {
    const linha = bruta.trim()
    if (!linha) {
      fecharParagrafo()
      continue
    }
    const titulo = /^(#{2,3})\s+(.*)$/.exec(linha)
    if (titulo) {
      fecharParagrafo()
      const texto = titulo[2].trim()
      blocos.push({ tipo: titulo[1].length === 2 ? 'h2' : 'h3', texto, id: idUnico(texto) })
      continue
    }
    const ul = /^-\s+(.*)$/.exec(linha)
    const ol = /^\d+\.\s+(.*)$/.exec(linha)
    if (ul || ol) {
      fecharParagrafo()
      const tipo = ul ? 'ul' : 'ol'
      const item = (ul ?? ol)![1]
      const ultimo = blocos[blocos.length - 1]
      if (ultimo && ultimo.tipo === tipo) ultimo.itens.push(item)
      else blocos.push({ tipo, itens: [item] })
      continue
    }
    if (linha.startsWith('> ')) {
      fecharParagrafo()
      const ultimo = blocos[blocos.length - 1]
      if (ultimo && ultimo.tipo === 'destaque') ultimo.texto += ' ' + linha.slice(2)
      else blocos.push({ tipo: 'destaque', texto: linha.slice(2) })
      continue
    }
    paragrafo.push(linha)
  }
  fecharParagrafo()
  return blocos
}

export type Trecho = { tipo: 'texto' | 'negrito'; texto: string } | { tipo: 'link'; texto: string; href: string }

export function parseInline(texto: string): Trecho[] {
  const out: Trecho[] = []
  const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g
  let ultimo = 0
  for (let m = re.exec(texto); m; m = re.exec(texto)) {
    if (m.index > ultimo) out.push({ tipo: 'texto', texto: texto.slice(ultimo, m.index) })
    if (m[1] !== undefined) out.push({ tipo: 'negrito', texto: m[1] })
    else out.push({ tipo: 'link', texto: m[2], href: m[3] })
    ultimo = m.index + m[0].length
  }
  if (ultimo < texto.length) out.push({ tipo: 'texto', texto: texto.slice(ultimo) })
  return out
}

/** Texto sem marcação, para contagem de palavras e JSON-LD */
export function textoPuro(texto: string): string {
  return texto
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/^#{2,3}\s+|^-\s+|^\d+\.\s+|^>\s+/gm, '')
}

export function contarPalavras(texto: string): number {
  return textoPuro(texto).split(/\s+/).filter((p) => /[\p{L}\p{N}]/u.test(p)).length
}
