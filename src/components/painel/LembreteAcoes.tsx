'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { StatusLembrete } from '@/lib/painel/tipos'

export default function LembreteAcoes({ id, status }: { id: string; status: StatusLembrete }) {
  const router = useRouter()
  const [ocupado, setOcupado] = useState(false)
  const [noJetimob, setNoJetimob] = useState<string | null>(null)
  async function mudar(novo: StatusLembrete) {
    setOcupado(true)
    const r = await fetch(`/api/painel/lembretes/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ status: novo }) })
    const d = await r.json().catch(() => ({}))
    setOcupado(false)
    // aviso discreto quando a atividade igual também foi concluída no Jetimob
    setNoJetimob(typeof d.jetimob === 'string' ? d.jetimob : null)
    router.refresh()
  }
  if (status === 'pendente') {
    return (
      <span className="p-row" style={{ gap: 6 }}>
        <button type="button" className="p-btn p-btn-sm p-btn-primary" disabled={ocupado} onClick={() => mudar('concluido')}>Concluir</button>
        <button type="button" className="p-btn p-btn-sm" disabled={ocupado} onClick={() => mudar('cancelado')}>Cancelar</button>
      </span>
    )
  }
  return (
    <span className="p-row" style={{ gap: 6 }}>
      {noJetimob && <span className="p-small p-muted" title={noJetimob}>também concluído no Jetimob</span>}
      <button type="button" className="p-btn p-btn-sm" disabled={ocupado} onClick={() => mudar('pendente')}>Reabrir</button>
    </span>
  )
}
