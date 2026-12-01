'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

type Opcao = { id: string; nome: string; telefone: string | null; sugerida: boolean }

// Junta outra ficha da mesma pessoa nesta. As sugeridas (mesmo telefone ou
// nome) aparecem primeiro.
export default function JuntarFichas({ clienteId, opcoes }: { clienteId: string; opcoes: Opcao[] }) {
  const router = useRouter()
  const [aberto, setAberto] = useState(opcoes.some((o) => o.sugerida))
  const [escolhida, setEscolhida] = useState(opcoes.find((o) => o.sugerida)?.id ?? '')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  if (!opcoes.length) return null

  async function juntar() {
    const o = opcoes.find((x) => x.id === escolhida)
    if (!o) return
    if (!window.confirm(`Juntar a ficha de ${o.nome} nesta? Conversas, análises, lembretes e imóveis passam para cá e a outra ficha deixa de existir.`)) return
    setEnviando(true)
    setErro(null)
    try {
      const res = await fetch(`/api/painel/clientes/${clienteId}/juntar`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ origem_id: o.id }),
      })
      const b = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErro(b.error ?? 'Não foi possível juntar')
        return
      }
      router.refresh()
    } finally {
      setEnviando(false)
    }
  }

  const sugeridas = opcoes.filter((o) => o.sugerida)
  return (
    <div className={sugeridas.length ? 'p-alert p-alert-warn' : ''} style={{ marginBottom: 16 }} data-teste="juntar-fichas">
      {sugeridas.length > 0 && (
        <p style={{ margin: '0 0 8px' }}>
          Parece haver outra ficha desta pessoa: <strong>{sugeridas.map((s) => s.nome).join(', ')}</strong>. Junte para manter o histórico num lugar só.
        </p>
      )}
      {!aberto ? (
        <button type="button" className="p-btn p-btn-sm p-btn-ghost" onClick={() => setAberto(true)}>Juntar com outra ficha</button>
      ) : (
        <div className="p-row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <select className="p-select" value={escolhida} onChange={(e) => setEscolhida(e.target.value)} style={{ maxWidth: 320 }} aria-label="Ficha para juntar nesta">
            <option value="">Escolha a ficha repetida</option>
            {opcoes.map((o) => (
              <option key={o.id} value={o.id}>{o.sugerida ? '★ ' : ''}{o.nome}{o.telefone ? ` (${o.telefone})` : ''}</option>
            ))}
          </select>
          <button type="button" className="p-btn p-btn-sm p-btn-primary" disabled={!escolhida || enviando} onClick={juntar}>{enviando ? 'Juntando...' : 'Juntar nesta ficha'}</button>
          <button type="button" className="p-btn p-btn-sm p-btn-ghost" onClick={() => setAberto(false)}>Cancelar</button>
        </div>
      )}
      {erro && <div className="p-alert p-alert-danger" style={{ marginTop: 8 }}>{erro}</div>}
    </div>
  )
}
