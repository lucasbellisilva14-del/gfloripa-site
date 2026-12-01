'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { NivelModelo } from '@/lib/painel/metas-e-modelo'
import { formatarUsd } from '@/lib/painel/formato'

type Props = {
  nivel: NivelModelo
  modelos: { padrao: string; economico: string }
  custo: { padrao: number; economico: number; base: number }
  custo30Usd: number
  analises30: number
}

// Escolha do modelo das análises do dia a dia, com o custo estimado de cada
// um calculado a partir das análises reais da equipe.
export default function ModeloIa(p: Props) {
  const router = useRouter()
  const [nivel, setNivel] = useState<NivelModelo>(p.nivel)
  const [salvando, setSalvando] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  async function escolher(n: NivelModelo) {
    if (n === nivel) return
    setSalvando(true)
    setMsg(null)
    try {
      const res = await fetch('/api/painel/ia/modelo', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nivel: n }) })
      if (res.ok) {
        setNivel(n)
        setMsg('Salvo. Vale para as próximas análises.')
        router.refresh()
      } else setMsg('Não foi possível salvar.')
    } finally {
      setSalvando(false)
    }
  }

  const opcoes: [NivelModelo, string, string, number][] = [
    ['padrao', 'Padrão', `${p.modelos.padrao}. Análise mais detalhada e criteriosa.`, p.custo.padrao],
    ['economico', 'Econômico', `${p.modelos.economico}. Cerca de 20 vezes mais barato por análise, um pouco menos detalhado.`, p.custo.economico],
  ]
  return (
    <div style={{ display: 'grid', gap: 10 }} data-teste="modelo-ia">
      <div className="p-grid p-grid-2">
        {opcoes.map(([n, titulo, desc, custo]) => (
          <button
            key={n}
            type="button"
            onClick={() => escolher(n)}
            disabled={salvando}
            className="p-card"
            aria-pressed={nivel === n}
            style={{ textAlign: 'left', cursor: 'pointer', padding: 14, borderColor: nivel === n ? 'var(--p-gold, #E8B23A)' : undefined, borderWidth: nivel === n ? 2 : undefined }}
          >
            <div className="p-row p-between">
              <strong style={{ fontWeight: 500 }}>{titulo}</strong>
              {nivel === n && <span className="p-badge p-badge-ok">em uso</span>}
            </div>
            <div className="p-small p-muted" style={{ margin: '4px 0 6px' }}>{desc}</div>
            <div className="p-small">≈ {formatarUsd(custo)} por análise</div>
          </button>
        ))}
      </div>
      <p className="p-small p-muted" style={{ margin: 0 }}>
        Últimos 30 dias: {p.analises30} análise(s), {formatarUsd(p.custo30Usd)} no total.
        {p.custo.base ? ` Estimativa feita com as ${p.custo.base} análises mais recentes.` : ' Estimativa com uma conversa típica (ainda sem análises reais).'} O relatório da equipe usa sempre o modelo padrão.
      </p>
      {msg && <span className="p-small p-muted">{msg}</span>}
    </div>
  )
}
