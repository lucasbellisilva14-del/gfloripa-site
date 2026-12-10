'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { Assistente, Prioridade } from '@/lib/painel/assistente'
import { ROTULO_ACAO, type Urgencia } from '@/lib/painel/assistente-rotulos'

// Assistente do corretor na tela inicial: resumo da carteira, foco do dia e a
// lista do que fazer primeiro, com motivo, mensagem pronta e atalhos (ficha,
// WhatsApp, lembrete, tarefa no Jetimob, feito). O plano é refeito sozinho na
// primeira abertura do dia; "Atualizar" refaz na hora.

type Resposta = { plano: Assistente | null; vencido: boolean }

// reaproveita as cores das temperaturas (já com tema escuro)
const URGENCIA: Record<Urgencia, { classe: string; rotulo: string }> = {
  agora: { classe: 'p-badge-muito_quente', rotulo: 'Agora' },
  hoje: { classe: 'p-badge-morno', rotulo: 'Hoje' },
  semana: { classe: 'p-badge-frio', rotulo: 'Esta semana' },
}

async function chamar(corpo?: Record<string, unknown>): Promise<{ dados?: Resposta & { tarefa?: string }; erro?: string }> {
  try {
    const r = await fetch('/api/painel/assistente', corpo ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) } : undefined)
    const d = await r.json().catch(() => ({}))
    return r.ok ? { dados: d } : { erro: d.error ?? 'Falha no assistente' }
  } catch {
    return { erro: 'Falha no assistente' }
  }
}

const soDigitos = (t: string | null) => (t ?? '').replace(/\D/g, '')
const linkWhats = (tel: string | null, msg: string | null) => {
  let n = soDigitos(tel)
  if (!n) return null
  if (n.length <= 11) n = `55${n}`
  return `https://wa.me/${n}${msg ? `?text=${encodeURIComponent(msg)}` : ''}`
}

function Item({ p, feito, comJetimob, aoMudar }: { p: Prioridade; feito: boolean; comJetimob: boolean; aoMudar: (r: Resposta) => void }) {
  const [aviso, setAviso] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const u = URGENCIA[p.urgencia]
  const whats = linkWhats(p.telefone, p.mensagem)

  async function copiar() {
    if (!p.mensagem) return
    await navigator.clipboard?.writeText(p.mensagem).catch(() => undefined)
    setAviso('Mensagem copiada.')
  }

  async function lembrete() {
    setOcupado(true)
    const dias = p.tarefa?.em_dias ?? 0
    const d = new Date(Date.now() + dias * 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
    const r = await fetch('/api/painel/lembretes', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ titulo: p.tarefa?.titulo || `${ROTULO_ACAO[p.acao]}: ${p.nome}`, data: `${d}T09:00`, descricao: p.motivo, cliente_id: p.clienteId ?? undefined, origem: 'ia' }),
    }).catch(() => null)
    const j = r ? await r.json().catch(() => ({})) : {}
    setAviso(r?.ok ? (j.duplicado ? 'Esse lembrete já existia.' : 'Lembrete criado.') : j.error ?? 'Falha ao criar o lembrete.')
    setOcupado(false)
  }

  async function jetimob() {
    setOcupado(true)
    const r = await chamar({ acao: 'jetimob', ref: p.ref })
    setAviso(r.erro ?? `Tarefa criada no Jetimob: ${r.dados?.tarefa}`)
    setOcupado(false)
  }

  async function marcar() {
    setOcupado(true)
    const r = await chamar({ acao: 'feito', ref: p.ref, feito: !feito })
    if (r.dados) aoMudar(r.dados)
    else setAviso(r.erro ?? null)
    setOcupado(false)
  }

  return (
    <li data-teste="assistente-item" style={{ listStyle: 'none', padding: '12px 0', borderTop: '1px solid var(--p-borda, #e5e7eb)', opacity: feito ? 0.5 : 1 }}>
      <div className="p-row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <span className={`p-badge ${u.classe}`}>{u.rotulo}</span>
        <strong style={{ textDecoration: feito ? 'line-through' : undefined }}>
          {p.clienteId ? <Link href={`/painel/clientes/${p.clienteId}`}>{p.nome}</Link> : p.nome}
        </strong>
        <span className="p-small p-muted">{ROTULO_ACAO[p.acao]}{p.ref.startsWith('l:') ? ' · lead do Jetimob' : p.ref.startsWith('o:') ? ' · oportunidade do Jetimob' : ''}</span>
      </div>
      <p className="p-small" style={{ margin: '6px 0' }}>{p.motivo}</p>
      {p.mensagem && (
        <blockquote className="p-small" style={{ margin: '6px 0', padding: '8px 12px', borderLeft: '3px solid #E8B23A', background: 'rgba(232,178,58,0.08)', borderRadius: 6 }}>
          {p.mensagem}
        </blockquote>
      )}
      {!feito && (
        <div className="p-row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {p.mensagem && <button type="button" className="p-btn p-btn-sm" onClick={copiar}>Copiar mensagem</button>}
          {whats && <a className="p-btn p-btn-sm" href={whats} target="_blank" rel="noreferrer">Abrir WhatsApp</a>}
          <button type="button" className="p-btn p-btn-sm" onClick={lembrete} disabled={ocupado}>Criar lembrete</button>
          {comJetimob && <button type="button" className="p-btn p-btn-sm" onClick={jetimob} disabled={ocupado}>Tarefa no Jetimob</button>}
          <button type="button" className="p-btn p-btn-sm" onClick={marcar} disabled={ocupado} data-teste="assistente-feito">Feito</button>
        </div>
      )}
      {feito && <button type="button" className="p-btn p-btn-sm" onClick={marcar} disabled={ocupado}>Desfazer</button>}
      {aviso && <p className="p-small p-muted" style={{ margin: '6px 0 0' }}>{aviso}</p>}
    </li>
  )
}

export default function AssistenteCorretor() {
  const [dados, setDados] = useState<Resposta | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [gerando, setGerando] = useState(false)
  const [verFeitos, setVerFeitos] = useState(false)

  function gerar() {
    setGerando(true)
    setErro(null)
    void chamar({ acao: 'gerar' }).then((r) => {
      if (r.dados) setDados(r.dados)
      setErro(r.erro ?? null)
      setGerando(false)
    })
  }

  useEffect(() => {
    let vivo = true
    chamar().then(async (r) => {
      if (!vivo) return
      if (r.erro) return setErro(r.erro)
      setDados(r.dados!)
      // primeira abertura do dia: refaz o plano sozinho
      if (r.dados!.vencido) {
        setGerando(true)
        const g = await chamar({ acao: 'gerar' })
        if (!vivo) return
        if (g.dados) setDados(g.dados)
        setErro(g.erro ?? null)
        setGerando(false)
      }
    })
    return () => {
      vivo = false
    }
  }, [])

  const a = dados?.plano ?? null
  const feitos = new Set(a?.feitos ?? [])
  const pendentes = a?.prioridades.filter((p) => !feitos.has(p.ref)) ?? []
  const concluidos = a?.prioridades.filter((p) => feitos.has(p.ref)) ?? []
  const quando = a ? new Date(a.gerado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : null

  return (
    <section className="p-card" style={{ marginBottom: 18 }} data-teste="assistente">
      <div className="p-card-head">
        <h2>Assistente do dia</h2>
        <span className="p-row" style={{ gap: 8 }}>
          {quando && <span className="p-small p-muted">{a?.modo === 'ia' ? 'I.A.' : 'regras'} · {quando}</span>}
          <button type="button" className="p-btn p-btn-sm" onClick={gerar} disabled={gerando}>{gerando ? 'Analisando a carteira...' : 'Atualizar'}</button>
        </span>
      </div>
      {erro && <p className="p-alert p-alert-danger">{erro}</p>}
      {!a && !erro && (
        <p className="p-small p-muted" style={{ margin: 0 }}>
          {gerando ? 'Lendo seus clientes, conversas, lembretes e o Jetimob para montar as prioridades de hoje (leva até um minuto)...' : 'Carregando...'}
        </p>
      )}
      {a && (
        <>
          {a.aviso && <p className="p-small p-muted" style={{ marginTop: 0 }}>{a.aviso}</p>}
          <p style={{ marginTop: 0 }} data-teste="assistente-resumo">{a.resumo}</p>
          {a.foco.length > 0 && (
            <>
              <div className="p-label" style={{ marginBottom: 6 }}>Foco do dia</div>
              <ol className="p-small" style={{ marginTop: 0, paddingLeft: 20 }}>
                {a.foco.map((f, i) => <li key={i}>{f}</li>)}
              </ol>
            </>
          )}
          <div className="p-label" style={{ marginBottom: 0 }}>Prioridades ({pendentes.length})</div>
          {pendentes.length === 0 && <p className="p-small p-muted">Tudo feito por aqui.</p>}
          <ul style={{ margin: 0, padding: 0 }}>
            {pendentes.map((p) => <Item key={p.ref} p={p} feito={false} comJetimob={a.base.comJetimob} aoMudar={setDados} />)}
          </ul>
          {concluidos.length > 0 && (
            <>
              <button type="button" className="p-btn p-btn-sm" style={{ marginTop: 8 }} onClick={() => setVerFeitos((v) => !v)}>
                {verFeitos ? 'Esconder' : 'Ver'} feitos ({concluidos.length})
              </button>
              {verFeitos && (
                <ul style={{ margin: 0, padding: 0 }}>
                  {concluidos.map((p) => <Item key={p.ref} p={p} feito comJetimob={a.base.comJetimob} aoMudar={setDados} />)}
                </ul>
              )}
            </>
          )}
          {(a.riscos.length > 0 || a.oportunidades.length > 0) && (
            <div className="p-grid p-grid-2" style={{ marginTop: 12, alignItems: 'start' }}>
              {a.riscos.length > 0 && (
                <div>
                  <div className="p-label" style={{ marginBottom: 6, color: 'var(--p-danger)' }}>Riscos</div>
                  <ul className="p-bullets p-small" style={{ margin: 0 }}>{a.riscos.map((r, i) => <li key={i}>{r}</li>)}</ul>
                </div>
              )}
              {a.oportunidades.length > 0 && (
                <div>
                  <div className="p-label" style={{ marginBottom: 6 }}>Oportunidades</div>
                  <ul className="p-bullets p-small" style={{ margin: 0 }}>{a.oportunidades.map((r, i) => <li key={i}>{r}</li>)}</ul>
                </div>
              )}
            </div>
          )}
          <p className="p-small p-muted" style={{ marginBottom: 0 }}>
            Base: {a.base.clientes} cliente(s) no painel{a.base.comJetimob ? `, ${a.base.leads} lead(s) novo(s) e ${a.base.oportunidades} oportunidade(s) esquecida(s) no Jetimob` : ', Jetimob não conectado'}
            {a.custo_usd > 0 ? ` · custo US$ ${a.custo_usd.toFixed(3)}` : ''}
          </p>
        </>
      )}
    </section>
  )
}
