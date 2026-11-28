// Favoritos do visitante: códigos de imóveis em localStorage. Tudo em
// try/catch porque o armazenamento pode estar bloqueado (aba anônima do
// Safari, cota cheia); nesse caso o coração só não persiste.

const CHAVE = 'nagamboa:favoritos'
export const EVENTO_FAVORITOS = 'nagamboa:favoritos'

export function lerFavoritos(): string[] {
  try {
    const bruto = window.localStorage.getItem(CHAVE)
    const lista = bruto ? JSON.parse(bruto) : []
    return Array.isArray(lista) ? lista.filter((c): c is string => typeof c === 'string') : []
  } catch {
    return []
  }
}

function gravar(lista: string[]) {
  try {
    window.localStorage.setItem(CHAVE, JSON.stringify(lista))
  } catch {
    // sem armazenamento disponível
  }
  // avisa os outros corações da página (o evento storage só vale entre abas)
  window.dispatchEvent(new Event(EVENTO_FAVORITOS))
}

// Alterna o código e devolve se ficou favoritado
export function alternarFavorito(codigo: string): boolean {
  const atual = lerFavoritos()
  const ficou = !atual.includes(codigo)
  gravar(ficou ? [codigo, ...atual] : atual.filter((c) => c !== codigo))
  return ficou
}

// Assinatura para useSyncExternalStore: mudanças nesta aba e em outras abas
export function assinarFavoritos(aoMudar: () => void): () => void {
  window.addEventListener(EVENTO_FAVORITOS, aoMudar)
  window.addEventListener('storage', aoMudar)
  return () => {
    window.removeEventListener(EVENTO_FAVORITOS, aoMudar)
    window.removeEventListener('storage', aoMudar)
  }
}

// Snapshot estável (string) para useSyncExternalStore não re-renderizar à toa
export function snapshotFavoritos(): string {
  try {
    return window.localStorage.getItem(CHAVE) ?? '[]'
  } catch {
    return '[]'
  }
}
