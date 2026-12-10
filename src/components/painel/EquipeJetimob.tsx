'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { EquipeJetimob as Equipe } from '@/lib/painel/jetimob-equipe'

// Funil real de cada corretor no Jetimob e origens dos leads, para o gestor.
// Carrega depois da página: a leitura completa leva alguns segundos.

type Resposta = { conectado: false } | { conectado: true; equipe: Equipe }

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '')

async function buscar(forcar: boolean): Promise<{ dados?: Resposta; erro?: string }> {
  try {
    const r = await fetch(`/api/painel/equipe/jetimob${forcar ? '?atualizar=1' : ''}`)
    const d = await r.json().catch(() => ({}))
    return r.ok ? { dados: d as Resposta } : { erro: d.error ?? 'Falha ao ler o Jetimob' }
  } catch {
    return { erro: 'Falha ao ler o Jetimob' }
  }
}

export default function EquipeJetimob() {
  const [dados, setDados] = useState<Resposta | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(false)

  function aplicar(r: { dados?: Resposta; erro?: string }) {
    setErro(r.erro ?? null)
    if (r.dados) setDados(r.dados)
    setCarregando(false)
  }

  useEffect(() => {
    let vivo = true
    buscar(false).then((r) => vivo && aplicar(r))
    return () => {
      vivo = false
    }
  }, [])

  if (dados && !dados.conectado) {
    return (
      <section className="p-card" style={{ marginBottom: 16 }} data-teste="equipe-jetimob">
        <div className="p-card-head"><h2>Funil no Jetimob</h2></div>
        <p className="p-small p-muted" style={{ margin: 0 }}>Conecte o seu Jetimob em <Link href="/painel/configuracoes">Configurações</Link> para ver o funil real de cada corretor e de onde vêm os leads.</p>
      </section>
    )
  }

  const e = dados?.conectado ? dados.equipe : null
  const etapas = e ? e.etapasVenda.filter((et) => e.corretores.some((c) => c.porEtapa[et])) : []

  return (
    <section className="p-card" style={{ marginBottom: 16 }} data-teste="equipe-jetimob">
      <div className="p-card-head">
        <h2>Funil no Jetimob</h2>
        <span className="p-row" style={{ gap: 8 }}>
          {e && <span className="p-small p-muted">lido em {new Date(e.atualizado_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' })}</span>}
          <button type="button" className="p-btn p-btn-sm" disabled={carregando} onClick={() => { setCarregando(true); void buscar(true).then(aplicar) }}>{carregando ? 'Lendo...' : 'Atualizar'}</button>
        </span>
      </div>
      {erro && <p className="p-alert p-alert-danger">{erro}</p>}
      {!e && !erro && <p className="p-small p-muted" style={{ margin: 0 }}>Lendo os funis da imobiliária no Jetimob (pode levar até um minuto na primeira vez)...</p>}
      {e && (
        <>
          <p className="p-small p-muted" style={{ marginTop: 0 }}>
            {e.funis.map((f) => `${f.nome}: ${f.abertas}`).join(' · ')}
            {e.amostra ? ' · listas grandes: números por corretor são uma amostra' : ''}
          </p>
          <div style={{ overflowX: 'auto' }}>
            <table className="p-table">
              <thead>
                <tr>
                  <th>Corretor</th>
                  <th>Abertas</th>
                  <th>Paradas</th>
                  <th>Sem próxima atividade</th>
                  {etapas.map((et) => <th key={et}>{et}</th>)}
                </tr>
              </thead>
              <tbody>
                {e.corretores.map((c) => (
                  <tr key={c.responsavel}>
                    <td>{c.responsavel}</td>
                    <td>{c.abertas}</td>
                    <td style={{ color: c.paradas ? 'var(--p-danger)' : undefined }}>{c.paradas} <span className="p-small p-muted">{pct(c.paradas, c.abertas)}</span></td>
                    <td style={{ color: c.semAgendamento ? 'var(--p-danger)' : undefined }}>{c.semAgendamento} <span className="p-small p-muted">{pct(c.semAgendamento, c.abertas)}</span></td>
                    {etapas.map((et) => <td key={et}>{c.porEtapa[et] ?? ''}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3 style={{ marginTop: 18 }}>De onde vêm os leads (30 dias, {e.leadsNoPeriodo})</h3>
          {e.origens.length === 0 ? <p className="p-small p-muted">Nenhum lead no período.</p> : (
            <div style={{ overflowX: 'auto' }}>
              <table className="p-table">
                <thead><tr><th>Origem</th><th>Leads</th><th>Viraram oportunidade</th><th>Não resolvidos</th></tr></thead>
                <tbody>
                  {e.origens.map((o) => (
                    <tr key={o.origem}>
                      <td>{o.origem}</td>
                      <td>{o.leads}</td>
                      <td>{o.viraramOportunidade} <span className="p-small p-muted">{pct(o.viraramOportunidade, o.leads)}</span></td>
                      <td style={{ color: o.naoResolvidos ? 'var(--p-danger)' : undefined }}>{o.naoResolvidos}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {e.avisos.length > 0 && <p className="p-small p-muted" style={{ marginBottom: 0 }}>{e.avisos.join(' ')}</p>}
        </>
      )}
    </section>
  )
}
