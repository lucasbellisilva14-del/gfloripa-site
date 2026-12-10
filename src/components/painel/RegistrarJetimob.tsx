'use client'

import Link from 'next/link'
import { useState } from 'react'
import type { PassoRegistro, PlanoRegistro, TarefaPlano } from '@/lib/painel/jetimob-registro'

const TIPOS: [number, string][] = [
  [5, 'Mensagem'],
  [1, 'Ligar'],
  [4, 'Tarefa'],
  [6, 'Visita'],
]

// Botão "Registrar tudo no Jetimob" da análise. Primeiro mostra o plano
// (cadastro, funil, etapa, nota, tarefas, visita) para o corretor ajustar;
// só grava depois da confirmação, e mostra o resultado de cada passo.
export default function RegistrarJetimob({ analiseId }: { analiseId: string }) {
  const [plano, setPlano] = useState<PlanoRegistro | null>(null)
  const [estado, setEstado] = useState<'parado' | 'carregando' | 'gravando'>('parado')
  const [erro, setErro] = useState<{ texto: string; semConexao: boolean } | null>(null)
  const [passos, setPassos] = useState<PassoRegistro[] | null>(null)

  const [nome, setNome] = useState('')
  const [telefone, setTelefone] = useState('')
  const [origem, setOrigem] = useState('')
  const [funilId, setFunilId] = useState('')
  const [etapaId, setEtapaId] = useState('')
  const [valor, setValor] = useState('')
  const [nota, setNota] = useState('')
  const [tarefas, setTarefas] = useState<(TarefaPlano & { usar: boolean })[]>([])
  const [visita, setVisita] = useState<{ codigo: string; data: string; hora: string; usar: boolean } | null>(null)

  async function preparar() {
    setEstado('carregando')
    setErro(null)
    setPassos(null)
    try {
      const res = await fetch(`/api/painel/analises/${analiseId}/jetimob`)
      const d = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErro({ texto: d.error ?? 'Falha ao consultar o Jetimob', semConexao: Boolean(d.sem_conexao) })
        return
      }
      const p = d as PlanoRegistro
      setPlano(p)
      setNome(p.cliente.nome)
      setTelefone(p.cliente.telefone ?? '')
      setOrigem(p.origemSugerida ?? '')
      setFunilId(p.funilId ? String(p.funilId) : '')
      setEtapaId(p.etapaId ? String(p.etapaId) : '')
      setValor(p.valorMax ? String(p.valorMax) : '')
      setNota(p.nota)
      setTarefas(p.tarefas.map((t) => ({ ...t, usar: true })))
      setVisita(p.visita ? { ...p.visita, usar: true } : null)
    } finally {
      setEstado('parado')
    }
  }

  async function gravar() {
    if (!plano) return
    if (!confirm('Gravar no Jetimob o que está marcado? Isso cria registros reais no CRM.')) return
    setEstado('gravando')
    setErro(null)
    try {
      const corpo = {
        person_id: plano.pessoa?.id ?? null,
        cadastrar: plano.pessoa ? null : { nome, telefone, email: plano.cliente.email, origem_id: origem || null },
        funil_id: funilId,
        etapa_id: etapaId || null,
        valor_max: valor || null,
        nota,
        tarefas: tarefas.filter((t) => t.usar).map((t) => ({ titulo: t.titulo, data: t.data, hora: t.hora, tipo: t.tipo })),
        visita: visita?.usar ? { codigo: visita.codigo, data: visita.data, hora: visita.hora } : null,
      }
      const res = await fetch(`/api/painel/analises/${analiseId}/jetimob`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) setErro({ texto: d.error ?? 'Falha ao gravar no Jetimob', semConexao: Boolean(d.sem_conexao) })
      else {
        setPassos(d.passos as PassoRegistro[])
        setPlano(null)
      }
    } finally {
      setEstado('parado')
    }
  }

  const funil = plano?.funis.find((f) => String(f.id) === funilId) ?? null
  const existente = plano && funil ? plano.oportunidadesAbertas.find((o) => o.funil.id === funil.id) : null
  const ocupado = estado !== 'parado'

  return (
    <div className="p-card" style={{ marginTop: 12 }} data-teste="registrar-jetimob">
      <div className="p-row p-between" style={{ gap: 8, flexWrap: 'wrap' }}>
        <div>
          <strong style={{ fontWeight: 500 }}>Registrar tudo no Jetimob</strong>
          <div className="p-small p-muted">Cadastro, oportunidade no funil, etapa, nota, tarefas e visita. Você revisa antes de gravar.</div>
        </div>
        {!plano && (
          <button type="button" className="p-btn p-btn-sm p-btn-primary" onClick={preparar} disabled={ocupado}>
            {estado === 'carregando' ? 'Consultando o Jetimob...' : passos ? 'Preparar de novo' : 'Preparar registro'}
          </button>
        )}
      </div>

      {erro && (
        <div className="p-alert p-alert-warn" style={{ marginTop: 10 }}>
          {erro.texto} {erro.semConexao && <Link href="/painel/configuracoes">Abrir Configurações</Link>}
        </div>
      )}

      {passos && (
        <ul className="p-list" style={{ marginTop: 10 }} data-teste="registro-passos">
          {passos.map((p, i) => (
            <li key={i} className="p-row" style={{ gap: 8, alignItems: 'flex-start' }}>
              <span className={`p-badge ${p.ok ? 'p-badge-ok' : 'p-badge-danger'}`}>{p.ok ? 'ok' : 'falhou'}</span>
              <span><strong style={{ fontWeight: 500 }}>{p.passo}</strong> <span className="p-small p-muted">{p.detalhe}</span></span>
            </li>
          ))}
        </ul>
      )}

      {plano && (
        <div style={{ display: 'grid', gap: 14, marginTop: 12 }}>
          {plano.avisos.map((a) => <div key={a} className="p-alert p-alert-info">{a}</div>)}

          <div style={{ display: 'grid', gap: 6 }}>
            <strong style={{ fontWeight: 500 }}>1. Cliente</strong>
            {plano.pessoa ? (
              <span className="p-small">Já cadastrado no Jetimob: {plano.pessoa.nome} (#{plano.pessoa.id}).</span>
            ) : (
              <>
                <span className="p-small p-muted">Não existe no Jetimob. Vamos cadastrar:</span>
                <div className="p-row" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <input className="p-input" value={nome} onChange={(e) => setNome(e.target.value)} aria-label="Nome" placeholder="Nome" style={{ maxWidth: 240 }} />
                  <input className="p-input" value={telefone} onChange={(e) => setTelefone(e.target.value)} aria-label="Telefone" placeholder="Telefone com DDD" style={{ maxWidth: 180 }} />
                  {plano.origens.length > 0 && (
                    <select className="p-select" value={origem} onChange={(e) => setOrigem(e.target.value)} aria-label="Origem" style={{ maxWidth: 240 }}>
                      <option value="">Origem padrão</option>
                      {plano.origens.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
                    </select>
                  )}
                </div>
              </>
            )}
          </div>

          <div style={{ display: 'grid', gap: 6 }}>
            <strong style={{ fontWeight: 500 }}>2. Oportunidade e etapa</strong>
            <div className="p-row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <select className="p-select" value={funilId} onChange={(e) => { setFunilId(e.target.value); setEtapaId('') }} aria-label="Funil" style={{ maxWidth: 240 }}>
                {plano.funis.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
              </select>
              <select className="p-select" value={etapaId} onChange={(e) => setEtapaId(e.target.value)} aria-label="Etapa" style={{ maxWidth: 240 }}>
                <option value="">{existente ? 'Manter a etapa atual' : 'Primeira etapa do funil'}</option>
                {(funil?.etapas ?? []).map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
              </select>
              {!existente && (
                <input className="p-input" type="number" min={0} value={valor} onChange={(e) => setValor(e.target.value)} aria-label="Valor máximo" placeholder="Valor máximo (R$)" style={{ maxWidth: 180 }} />
              )}
            </div>
            <span className="p-small p-muted">
              {existente ? `Já existe oportunidade aberta neste funil (etapa ${existente.etapa.nome}); ela será usada.` : 'Será criada uma oportunidade neste funil, com você como responsável.'}
            </span>
          </div>

          <div style={{ display: 'grid', gap: 6 }}>
            <strong style={{ fontWeight: 500 }}>3. Nota</strong>
            <textarea className="p-textarea" rows={5} value={nota} onChange={(e) => setNota(e.target.value)} aria-label="Nota" />
          </div>

          <div style={{ display: 'grid', gap: 6 }}>
            <strong style={{ fontWeight: 500 }}>4. Tarefas na sua agenda</strong>
            {tarefas.length === 0 && <span className="p-small p-muted">A análise não trouxe lembretes futuros.</span>}
            {tarefas.map((t, i) => (
              <div key={i} className="p-row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <input type="checkbox" checked={t.usar} onChange={(e) => setTarefas(tarefas.map((x, j) => (j === i ? { ...x, usar: e.target.checked } : x)))} aria-label="Incluir tarefa" />
                <select className="p-select" value={t.tipo} onChange={(e) => setTarefas(tarefas.map((x, j) => (j === i ? { ...x, tipo: Number(e.target.value) as TarefaPlano['tipo'] } : x)))} aria-label="Tipo" style={{ maxWidth: 130 }}>
                  {TIPOS.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
                </select>
                <input className="p-input" type="date" value={t.data} onChange={(e) => setTarefas(tarefas.map((x, j) => (j === i ? { ...x, data: e.target.value } : x)))} aria-label="Data" style={{ maxWidth: 160 }} />
                <input className="p-input" type="time" value={t.hora} onChange={(e) => setTarefas(tarefas.map((x, j) => (j === i ? { ...x, hora: e.target.value } : x)))} aria-label="Hora" style={{ maxWidth: 110 }} />
                <input className="p-input" value={t.titulo} onChange={(e) => setTarefas(tarefas.map((x, j) => (j === i ? { ...x, titulo: e.target.value } : x)))} aria-label="Assunto" style={{ flex: '1 1 220px' }} />
              </div>
            ))}
          </div>

          {visita && (
            <div style={{ display: 'grid', gap: 6 }}>
              <strong style={{ fontWeight: 500 }}>5. Visita</strong>
              <div className="p-row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <input type="checkbox" checked={visita.usar} onChange={(e) => setVisita({ ...visita, usar: e.target.checked })} aria-label="Agendar visita" />
                <input className="p-input" value={visita.codigo} onChange={(e) => setVisita({ ...visita, codigo: e.target.value })} aria-label="Código do imóvel" style={{ maxWidth: 140 }} />
                <input className="p-input" type="date" value={visita.data} onChange={(e) => setVisita({ ...visita, data: e.target.value })} aria-label="Data da visita" style={{ maxWidth: 160 }} />
                <input className="p-input" type="time" value={visita.hora} onChange={(e) => setVisita({ ...visita, hora: e.target.value })} aria-label="Hora da visita" style={{ maxWidth: 110 }} />
              </div>
            </div>
          )}

          <div className="p-row" style={{ gap: 8 }}>
            <button type="button" className="p-btn p-btn-primary" onClick={gravar} disabled={ocupado || !funilId || (!plano.pessoa && !plano.podeCadastrar && !telefone)}>
              {estado === 'gravando' ? 'Gravando no Jetimob...' : 'Gravar no Jetimob'}
            </button>
            <button type="button" className="p-btn" onClick={() => setPlano(null)} disabled={ocupado}>Cancelar</button>
          </div>
        </div>
      )}
    </div>
  )
}
