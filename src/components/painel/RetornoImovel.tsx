'use client'

import { useState } from 'react'
import Link from 'next/link'

// Retorno do cliente sobre um imóvel citado, gravado como nota na timeline
// do imóvel no Jetimob (para quem cuida do proprietário).
export default function RetornoImovel({ analiseId, codigos, textoSugerido }: { analiseId: string; codigos: string[]; textoSugerido: string }) {
  const [codigo, setCodigo] = useState(codigos[0] ?? '')
  const [texto, setTexto] = useState(textoSugerido)
  const [estado, setEstado] = useState<'parado' | 'enviando'>('parado')
  const [msg, setMsg] = useState<{ ok: boolean; texto: string; semConexao?: boolean } | null>(null)

  async function gravar() {
    if (!window.confirm(`Gravar esta nota na timeline do imóvel ${codigo} no Jetimob?`)) return
    setEstado('enviando')
    setMsg(null)
    try {
      const r = await fetch(`/api/painel/analises/${analiseId}/imovel`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ codigo, texto }) })
      const d = await r.json().catch(() => ({}))
      setMsg(r.ok ? { ok: true, texto: `Nota gravada no imóvel ${codigo}.` } : { ok: false, texto: d.error ?? 'Falha ao gravar', semConexao: Boolean(d.sem_conexao) })
    } finally {
      setEstado('parado')
    }
  }

  return (
    <section className="p-card" style={{ marginTop: 16 }} data-teste="retorno-imovel">
      <div className="p-card-head"><h3>Retorno sobre o imóvel</h3></div>
      <p className="p-small p-muted" style={{ marginTop: 0 }}>Vira nota na timeline do imóvel no Jetimob, para quem cuida do proprietário saber o que os interessados acharam.</p>
      <div className="p-row" style={{ gap: 8, marginBottom: 8 }}>
        {codigos.length > 1 ? (
          <select className="p-select" value={codigo} onChange={(e) => setCodigo(e.target.value)} aria-label="Imóvel" style={{ maxWidth: 200 }}>
            {codigos.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        ) : <strong style={{ fontWeight: 500 }}>{codigo}</strong>}
      </div>
      <textarea className="p-textarea" rows={5} value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Retorno" />
      <div className="p-row" style={{ gap: 8, marginTop: 8 }}>
        <button type="button" className="p-btn p-btn-sm p-btn-primary" onClick={gravar} disabled={estado === 'enviando' || !texto.trim() || !codigo}>{estado === 'enviando' ? 'Gravando...' : 'Gravar no imóvel'}</button>
        {msg && <span className={`p-small`} style={{ color: msg.ok ? 'var(--p-ok, #1d7a46)' : 'var(--p-danger)' }}>{msg.texto}{msg.semConexao && <> <Link href="/painel/configuracoes">Conectar</Link></>}</span>}
      </div>
    </section>
  )
}
