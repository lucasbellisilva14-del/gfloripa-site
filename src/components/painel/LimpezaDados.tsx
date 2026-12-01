'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { ResultadoLimpeza } from '@/lib/painel/limpeza'

const OPCOES: [number, string][] = [
  [0, 'Desligada'],
  [90, '90 dias'],
  [180, '180 dias'],
  [365, '1 ano'],
]

const quando = (iso: string) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

// Prazo de guarda das conversas brutas, com a última limpeza feita.
export default function LimpezaDados({ dias, ultima }: { dias: number; ultima: ResultadoLimpeza | null }) {
  const router = useRouter()
  const [atual, setAtual] = useState(dias)
  const [ocupado, setOcupado] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  async function escolher(n: number) {
    if (n === atual) return
    if (n && !confirm(`Conversas com mais de ${n} dias terão o texto apagado de vez (as análises ficam). Confirmar?`)) return
    setOcupado(true)
    setMsg(null)
    try {
      const res = await fetch('/api/painel/limpeza', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ dias: n }) })
      if (res.ok) {
        setAtual(n)
        setMsg(n ? 'Salvo. A limpeza roda sozinha uma vez por dia.' : 'Limpeza automática desligada.')
        router.refresh()
      } else setMsg('Não foi possível salvar.')
    } finally {
      setOcupado(false)
    }
  }

  async function limpar() {
    setOcupado(true)
    setMsg(null)
    try {
      const res = await fetch('/api/painel/limpeza', { method: 'POST' })
      const d = await res.json().catch(() => ({}))
      setMsg(res.ok ? `Pronto: ${d.resultado.conversas} conversa(s) e ${d.resultado.mensagens} mensagem(ns) do WhatsApp apagadas.` : d.error ?? 'Não foi possível limpar.')
      if (res.ok) router.refresh()
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div style={{ display: 'grid', gap: 10 }} data-teste="limpeza-dados">
      <p className="p-small p-muted" style={{ margin: 0 }}>
        Apaga o texto bruto das conversas e as mensagens do WhatsApp mais antigas que o prazo. Fichas, análises (resumo, temperatura, próximos passos) e lembretes ficam. Menos dado pessoal guardado (LGPD) e banco mais leve. Não dá para desfazer.
      </p>
      <div className="p-row" style={{ gap: 8, flexWrap: 'wrap' }} role="group" aria-label="Prazo de guarda">
        {OPCOES.map(([n, rotulo]) => (
          <button key={n} type="button" className={`p-btn p-btn-sm${atual === n ? ' p-btn-primary' : ''}`} aria-pressed={atual === n} disabled={ocupado} onClick={() => escolher(n)}>
            {rotulo}
          </button>
        ))}
        {atual > 0 && <button type="button" className="p-btn p-btn-sm p-btn-ghost" disabled={ocupado} onClick={limpar}>Limpar agora</button>}
      </div>
      <span className="p-small p-muted">
        {ultima ? `Última limpeza: ${quando(ultima.em)}, ${ultima.conversas} conversa(s) e ${ultima.mensagens} mensagem(ns).` : 'Nenhuma limpeza feita ainda.'}
      </span>
      {msg && <span className="p-small">{msg}</span>}
    </div>
  )
}
