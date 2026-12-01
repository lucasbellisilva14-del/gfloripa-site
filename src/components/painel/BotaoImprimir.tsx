'use client'

export default function BotaoImprimir({ rotulo = 'Imprimir ou salvar PDF' }: { rotulo?: string }) {
  return (
    <button type="button" className="p-btn p-nao-imprimir" onClick={() => window.print()}>
      {rotulo}
    </button>
  )
}
