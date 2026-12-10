'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { AtividadeJetimob, CarteiraJetimob as Carteira, LeadJetimob, OportunidadeCarteira } from '@/lib/painel/jetimob-carteira'

// Tela da manhã, parte do Jetimob: leads novos sem atendimento, oportunidades
// esquecidas no funil (paradas ou sem próxima atividade) e a agenda. Carrega
// depois da página para não atrasar o resto do painel.

type ComCliente<T> = T & { clienteId: string | null }
type Resposta =
  | { conectado: false }
  | { conectado: true; carteira: Omit<Carteira, 'leadsNovos' | 'oportunidades' | 'agenda'> & { leadsNovos: ComCliente<LeadJetimob>[]; oportunidades: ComCliente<OportunidadeCarteira>[]; agenda: ComCliente<AtividadeJetimob>[] } }

function diasDesde(iso: string | null, agora: number): number | null {
  if (!iso || !agora) return null
  const t = new Date(iso).getTime()
  return Number.isFinite(t) ? Math.max(0, Math.floor((agora - t) / 86_400_000)) : null
}

const dataCurta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

function Nome({ nome, clienteId }: { nome: string; clienteId: string | null }) {
  return clienteId ? <Link href={`/painel/clientes/${clienteId}`}>{nome}</Link> : <span>{nome}</span>
}

export default function CarteiraJetimob() {
  const [dados, setDados] = useState<Resposta | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(false)

  const [agora, setAgora] = useState(0)

  async function buscar(forcar: boolean): Promise<{ dados?: Resposta; erro?: string }> {
    try {
      const r = await fetch(`/api/painel/jetimob/carteira${forcar ? '?atualizar=1' : ''}`)
      const d = await r.json().catch(() => ({}))
      return r.ok ? { dados: d as Resposta } : { erro: d.error ?? 'Falha ao ler o Jetimob' }
    } catch {
      return { erro: 'Falha ao ler o Jetimob' }
    }
  }

  function aplicar(r: { dados?: Resposta; erro?: string }) {
    setErro(r.erro ?? null)
    if (r.dados) setDados(r.dados)
    setAgora(Date.now())
    setCarregando(false)
  }

  function carregar(forcar: boolean) {
    setCarregando(true)
    void buscar(forcar).then(aplicar)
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
      <section className="p-card" style={{ marginBottom: 18 }} data-teste="carteira-jetimob">
        <div className="p-card-head"><h2>Jetimob</h2></div>
        <p className="p-small p-muted" style={{ margin: 0 }}>
          Conecte o Jetimob em <Link href="/painel/configuracoes">Configurações</Link> para ver aqui os leads novos sem atendimento, as oportunidades esquecidas no funil e a sua agenda.
        </p>
      </section>
    )
  }

  const c = dados?.conectado ? dados.carteira : null
  const atrasadas = c?.agenda.filter((a) => a.situacao === 'atrasada') ?? []
  const hoje = c?.agenda.filter((a) => a.situacao === 'hoje') ?? []
  const proximas = c?.agenda.filter((a) => a.situacao === 'futura').slice(0, 4) ?? []
  const novosSemOportunidade = c?.leadsNovos.filter((l) => !l.virouOportunidade) ?? []
  const minutos = c && agora ? Math.max(0, Math.round((agora - new Date(c.atualizado_em).getTime()) / 60_000)) : null

  return (
    <section className="p-card" style={{ marginBottom: 18 }} data-teste="carteira-jetimob">
      <div className="p-card-head">
        <h2>No Jetimob</h2>
        <span className="p-row" style={{ gap: 8 }}>
          {minutos !== null && <span className="p-small p-muted">{minutos < 1 ? 'agora' : `há ${minutos} min`}</span>}
          <button type="button" className="p-btn p-btn-sm" onClick={() => carregar(true)} disabled={carregando}>{carregando ? 'Lendo...' : 'Atualizar'}</button>
        </span>
      </div>
      {erro && <p className="p-alert p-alert-danger">{erro}</p>}
      {!c && !erro && <p className="p-small p-muted" style={{ margin: 0 }}>Lendo sua carteira no Jetimob (leva alguns segundos na primeira vez)...</p>}
      {c && (
        <>
          <div className="p-grid p-grid-3" style={{ alignItems: 'start' }}>
            <div>
              <div className="p-label" style={{ marginBottom: 6 }}>Leads novos sem atendimento ({c.leadsNovos.length})</div>
              {c.leadsNovos.length === 0 ? <p className="p-small p-muted" style={{ margin: 0 }}>Nenhum lead pendente.</p> : (
                <ul className="p-bullets" style={{ margin: 0 }}>
                  {[...novosSemOportunidade, ...c.leadsNovos.filter((l) => l.virouOportunidade)].slice(0, 6).map((l) => (
                    <li key={String(l.id)}>
                      <Nome nome={l.nome} clienteId={l.clienteId} />
                      <span className="p-small p-muted"> {[l.origem, l.imovel, l.criadoEm ? `há ${diasDesde(l.criadoEm, agora)} dia(s)` : null].filter(Boolean).join(' · ')}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <div className="p-label" style={{ marginBottom: 6 }}>Esquecidas no funil ({c.oportunidades.length}{c.totalAbertas !== null ? ` de ${c.totalAbertas} abertas` : ''})</div>
              {c.oportunidades.length === 0 ? <p className="p-small p-muted" style={{ margin: 0 }}>Todas com próxima atividade e em movimento.</p> : (
                <ul className="p-bullets" style={{ margin: 0 }}>
                  {c.oportunidades.slice(0, 6).map((o) => {
                    const dias = diasDesde(o.naEtapaDesde, agora)
                    return (
                      <li key={o.id}>
                        <Nome nome={o.nome} clienteId={o.clienteId} />
                        <span className="p-small p-muted"> {o.etapa}{dias !== null ? ` há ${dias} dia(s)` : ''}</span>
                        <span className="p-small" style={{ color: 'var(--p-danger)' }}> {[o.parada ? 'parada' : null, o.semAgendamento ? 'sem próxima atividade' : null].filter(Boolean).join(', ')}</span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
            <div>
              <div className="p-label" style={{ marginBottom: 6 }}>Agenda {atrasadas.length > 0 && <span style={{ color: 'var(--p-danger)' }}>({atrasadas.length} atrasada{atrasadas.length > 1 ? 's' : ''})</span>}</div>
              {hoje.length + atrasadas.length + proximas.length === 0 ? <p className="p-small p-muted" style={{ margin: 0 }}>Nada marcado.</p> : (
                <ul className="p-bullets" style={{ margin: 0 }}>
                  {[...hoje, ...atrasadas.slice(0, 3), ...proximas].slice(0, 7).map((a) => (
                    <li key={a.id}>
                      <span className="p-small" style={{ color: a.situacao === 'atrasada' ? 'var(--p-danger)' : undefined }}>{a.situacao === 'hoje' ? `hoje ${a.hora ?? ''}` : `${dataCurta(a.data)} ${a.hora ?? ''}`}</span>{' '}
                      {a.tipo}{a.assunto ? `: ${a.assunto}` : ''}{a.pessoa ? <> com <Nome nome={a.pessoa} clienteId={a.clienteId} /></> : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          {c.avisos.length > 0 && <p className="p-small p-muted" style={{ marginBottom: 0 }}>{c.avisos.join(' ')}</p>}
        </>
      )}
    </section>
  )
}
