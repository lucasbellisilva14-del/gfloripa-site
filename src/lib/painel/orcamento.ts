// Lê o teto do orçamento em reais de um texto livre ("até 800 mil",
// "R$ 1,2 milhão"). Módulo leve: usado no servidor e nas telas.

const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

// Valor máximo em reais a partir do orçamento escrito ("até 800 mil",
// "R$ 1,2 milhão", "750.000"). Sem número claro, null.
export function valorDoOrcamento(texto: string | null): number | null {
  if (!texto) return null
  const t = semAcento(texto).replace(/r\$\s*/g, '')
  const numeros = [...t.matchAll(/(\d+(?:[.,]\d+)*)\s*(milhoes|milhao|mi\b|mil|k\b)?/g)]
    .map((m) => {
      const bruto = m[1]
      const escala = m[2]
      let n: number
      if (escala) n = Number(bruto.replace(/\./g, '').replace(',', '.'))
      else n = Number(bruto.replace(/[.,](?=\d{3}(\D|$))/g, '').replace(',', '.'))
      if (!Number.isFinite(n)) return 0
      if (escala === 'mil' || escala === 'k') n *= 1_000
      else if (escala && escala.startsWith('mi')) n *= 1_000_000
      return n
    })
    .filter((n) => n >= 10_000)
  return numeros.length ? Math.round(Math.max(...numeros)) : null
}
