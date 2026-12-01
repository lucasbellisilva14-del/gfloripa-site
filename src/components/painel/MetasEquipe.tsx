'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { Metas } from '@/lib/painel/metas-e-modelo'

// Metas semanais por corretor. Em branco = sem meta.
export default function MetasEquipe({ metas }: { metas: Metas }) {
  const router = useRouter()
  const [analises, setAnalises] = useState(metas.analises_semana?.toString() ?? '')
  const [novos, setNovos] = useState(metas.novos_clientes_semana?.toString() ?? '')
  const [msg, setMsg] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  async function salvar(e: React.FormEvent) {
    e.preventDefault()
    setSalvando(true)
    setMsg(null)
    try {
      const res = await fetch('/api/painel/equipe/metas', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ analises_semana: analises, novos_clientes_semana: novos }),
      })
      setMsg(res.ok ? 'Metas salvas.' : 'Não foi possível salvar.')
      if (res.ok) router.refresh()
    } finally {
      setSalvando(false)
    }
  }

  return (
    <form onSubmit={salvar} className="p-row" style={{ gap: 10, flexWrap: 'wrap', alignItems: 'end' }} data-teste="metas-equipe">
      <div className="p-field">
        <label htmlFor="meta-analises">Análises por corretor na semana</label>
        <input id="meta-analises" className="p-input" type="number" min={0} max={999} value={analises} onChange={(e) => setAnalises(e.target.value)} placeholder="sem meta" style={{ maxWidth: 160 }} />
      </div>
      <div className="p-field">
        <label htmlFor="meta-novos">Clientes novos por corretor na semana</label>
        <input id="meta-novos" className="p-input" type="number" min={0} max={999} value={novos} onChange={(e) => setNovos(e.target.value)} placeholder="sem meta" style={{ maxWidth: 160 }} />
      </div>
      <button type="submit" className="p-btn" disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar metas'}</button>
      {msg && <span className="p-small p-muted">{msg}</span>}
    </form>
  )
}
