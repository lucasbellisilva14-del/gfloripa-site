'use client'

import Link from 'next/link'
import { useState } from 'react'
import type { BuscaJetimob } from '@/lib/painel/jetimob-acoes'

type Props = {
  clienteId: string
  notaSugerida: string
  tarefaSugerida: { assunto: string; data: string }
}

const TIPOS: [number, string][] = [
  [5, 'Mensagem'],
  [1, 'Ligar'],
  [4, 'Tarefa'],
  [6, 'Visita'],
]

// Card "Jetimob" da ficha: acha a pessoa e as oportunidades abertas no CRM
// e registra nota, cria tarefa ou muda a etapa. Nada é gravado sem clique e
// confirmação do corretor.
export default function JetimobCliente({ clienteId, notaSugerida, tarefaSugerida }: Props) {
  const [busca, setBusca] = useState<BuscaJetimob | null>(null)
  const [estado, setEstado] = useState<'parado' | 'buscando' | 'ocupado'>('parado')
  const [erro, setErro] = useState<{ texto: string; semConexao: boolean } | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  const [destinoNota, setDestinoNota] = useState('')
  const [nota, setNota] = useState(notaSugerida)
  const [tipo, setTipo] = useState(5)
  const [data, setData] = useState(tarefaSugerida.data)
  const [hora, setHora] = useState('09:00')
  const [assunto, setAssunto] = useState(tarefaSugerida.assunto)
  const [oportTarefa, setOportTarefa] = useState('')
  const [etapas, setEtapas] = useState<Record<number, string>>({})

  async function buscar() {
    setEstado('buscando')
    setErro(null)
    setMsg(null)
    try {
      const res = await fetch(`/api/painel/clientes/${clienteId}/jetimob`)
      const d = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErro({ texto: d.error ?? 'Falha ao consultar o Jetimob', semConexao: Boolean(d.sem_conexao) })
        return
      }
      const b = d as BuscaJetimob
      setBusca(b)
      setDestinoNota(b.oportunidades[0] ? `o:${b.oportunidades[0].id}` : b.pessoas[0] ? `p:${b.pessoas[0].id}` : '')
      setOportTarefa(b.oportunidades[0] ? String(b.oportunidades[0].id) : '')
      setEtapas(Object.fromEntries(b.oportunidades.map((o) => [o.id, String(o.etapa.id)])))
    } finally {
      setEstado('parado')
    }
  }

  async function enviar(corpo: Record<string, unknown>, pergunta: string) {
    if (!confirm(pergunta)) return
    setEstado('ocupado')
    setErro(null)
    setMsg(null)
    try {
      const res = await fetch(`/api/painel/clientes/${clienteId}/jetimob`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) })
      const d = await res.json().catch(() => ({}))
      if (res.ok) {
        if (corpo.acao === 'mover_etapa') await buscar()
        setMsg(d.mensagem ?? 'Feito.')
      } else setErro({ texto: d.error ?? 'Falha ao gravar no Jetimob', semConexao: Boolean(d.sem_conexao) })
    } finally {
      setEstado('parado')
    }
  }

  function registrarNota() {
    const [t, id] = destinoNota.split(':')
    if (!id) return
    enviar(t === 'o' ? { acao: 'nota_oportunidade', opportunity_id: id, texto: nota } : { acao: 'nota_pessoa', person_id: id, texto: nota }, 'Registrar esta nota no Jetimob?')
  }

  const ocupado = estado !== 'parado'
  return (
    <section className="p-card" data-teste="jetimob-cliente">
      <div className="p-card-head">
        <h2>Jetimob</h2>
        <button type="button" className="p-btn p-btn-sm" onClick={buscar} disabled={ocupado}>
          {estado === 'buscando' ? 'Buscando...' : busca ? 'Buscar de novo' : 'Buscar no Jetimob'}
        </button>
      </div>

      {!busca && !erro && <p className="p-small p-muted" style={{ margin: 0 }}>Acha este cliente no Jetimob para registrar a nota, criar tarefa na sua agenda e mudar a etapa do funil, sem sair do painel.</p>}
      {erro && (
        <div className="p-alert p-alert-warn" style={{ marginBottom: 10 }}>
          {erro.texto} {erro.semConexao && <Link href="/painel/configuracoes">Abrir Configurações</Link>}
        </div>
      )}
      {msg && <div className="p-alert p-alert-ok" style={{ marginBottom: 10 }}>{msg}</div>}

      {busca && (
        <div style={{ display: 'grid', gap: 14 }}>
          <div className="p-small">
            {busca.pessoas.length ? (
              <span>Pessoa: {busca.pessoas.map((p) => `${p.nome} (#${p.id})`).join(', ')}</span>
            ) : (
              <span className="p-muted">Nenhuma pessoa com este telefone ou nome no Jetimob.</span>
            )}
            <br />
            {busca.oportunidades.length ? (
              <span>Oportunidades abertas: {busca.oportunidades.map((o) => `${o.funil.nome}, ${o.etapa.nome}${o.parada ? ' (parada)' : ''}`).join(' · ')}</span>
            ) : (
              <span className="p-muted">Nenhuma oportunidade aberta encontrada.</span>
            )}
          </div>

          {(busca.pessoas.length > 0 || busca.oportunidades.length > 0) && (
            <div style={{ display: 'grid', gap: 6 }}>
              <strong style={{ fontWeight: 500 }}>Registrar nota</strong>
              <select className="p-select" value={destinoNota} onChange={(e) => setDestinoNota(e.target.value)} aria-label="Onde registrar a nota">
                {busca.oportunidades.map((o) => <option key={`o${o.id}`} value={`o:${o.id}`}>Oportunidade: {o.nome} ({o.funil.nome})</option>)}
                {busca.pessoas.map((p) => <option key={`p${p.id}`} value={`p:${p.id}`}>Pessoa: {p.nome}</option>)}
              </select>
              <textarea className="p-textarea" rows={5} value={nota} onChange={(e) => setNota(e.target.value)} aria-label="Texto da nota" />
              <div><button type="button" className="p-btn p-btn-sm p-btn-navy" onClick={registrarNota} disabled={ocupado || !nota.trim() || !destinoNota}>Registrar nota no Jetimob</button></div>
            </div>
          )}

          <div style={{ display: 'grid', gap: 6 }}>
            <strong style={{ fontWeight: 500 }}>Criar tarefa na sua agenda</strong>
            <div className="p-row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <select className="p-select" value={tipo} onChange={(e) => setTipo(Number(e.target.value))} aria-label="Tipo" style={{ maxWidth: 140 }}>
                {TIPOS.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
              </select>
              <input className="p-input" type="date" value={data} onChange={(e) => setData(e.target.value)} aria-label="Data" style={{ maxWidth: 170 }} />
              <input className="p-input" type="time" value={hora} onChange={(e) => setHora(e.target.value)} aria-label="Hora" style={{ maxWidth: 120 }} />
            </div>
            <input className="p-input" value={assunto} onChange={(e) => setAssunto(e.target.value)} placeholder="Assunto" aria-label="Assunto" />
            {busca.oportunidades.length > 0 && (
              <select className="p-select" value={oportTarefa} onChange={(e) => setOportTarefa(e.target.value)} aria-label="Vincular à oportunidade">
                <option value="">Sem vincular a oportunidade</option>
                {busca.oportunidades.map((o) => <option key={o.id} value={o.id}>Vincular: {o.nome} ({o.funil.nome})</option>)}
              </select>
            )}
            <div>
              <button
                type="button"
                className="p-btn p-btn-sm p-btn-navy"
                disabled={ocupado || !assunto.trim() || !data}
                onClick={() => enviar({ acao: 'tarefa', tipo, data, hora, assunto, opportunity_id: oportTarefa || null }, 'Criar esta tarefa na sua agenda do Jetimob?')}
              >
                Criar tarefa no Jetimob
              </button>
            </div>
          </div>

          {busca.oportunidades.map((o) => (
            <div key={o.id} style={{ display: 'grid', gap: 6 }}>
              <strong style={{ fontWeight: 500 }}>Etapa: {o.nome} ({o.funil.nome})</strong>
              <div className="p-row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <select className="p-select" value={etapas[o.id] ?? ''} onChange={(e) => setEtapas({ ...etapas, [o.id]: e.target.value })} aria-label="Nova etapa" style={{ maxWidth: 260 }}>
                  {o.etapas.map((s) => <option key={s.id} value={s.id}>{s.nome}{s.id === o.etapa.id ? ' (atual)' : ''}</option>)}
                </select>
                <button
                  type="button"
                  className="p-btn p-btn-sm p-btn-navy"
                  disabled={ocupado || !etapas[o.id] || etapas[o.id] === String(o.etapa.id)}
                  onClick={() => {
                    const destino = o.etapas.find((s) => String(s.id) === etapas[o.id])
                    enviar({ acao: 'mover_etapa', opportunity_id: o.id, etapa_id: etapas[o.id] }, `Mover "${o.nome}" para "${destino?.nome ?? ''}" no Jetimob?`)
                  }}
                >
                  Mudar etapa
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
