import Link from 'next/link'
import { after } from 'next/server'
import { limpezaAutomatica } from '@/lib/painel/limpeza'
import { getCorretorLogado } from '@/lib/painel/sessao'
import { getDb } from '@/lib/painel/db'
import { TemperaturaBadge, EstagioBadge, TipoBadge } from '@/components/painel/Badges'
import LembreteAcoes from '@/components/painel/LembreteAcoes'
import CarteiraJetimob from '@/components/painel/CarteiraJetimob'
import AssistenteCorretor from '@/components/painel/AssistenteCorretor'
import { whatsappMudo } from '@/lib/painel/whatsapp-situacao'
import type { EstadoWhatsapp } from '@/lib/painel/tipos'
import { classificarLembrete, formatarDataCurta, iniciais, tempoRelativo } from '@/lib/painel/formato'
import { ROTULO_TEMPERATURA, TEMPERATURAS, type ChatWhatsapp, type Cliente } from '@/lib/painel/tipos'

function isoDiasAtras(dias: number): string {
  const d = new Date()
  d.setDate(d.getDate() - dias)
  return d.toISOString()
}

// WhatsApp pareado mas sem entregar nada há mais de um dia (sessão
// dessincronizada): merece aviso na tela inicial, não só na do WhatsApp.
function whatsappParou(estado: EstadoWhatsapp | null, chats: ChatWhatsapp[]): boolean {
  if (!estado || estado.status !== 'conectado') return false
  const ultimaMensagem = chats.reduce<string | null>((m, c) => (c.ultima_mensagem_em && (!m || c.ultima_mensagem_em > m) ? c.ultima_mensagem_em : m), null)
  return whatsappMudo({ conectadoDesde: estado.diagnostico?.desde ?? null, ultimaVista: estado.diagnostico?.ultima_vista_em, ultimaMensagem, agoraMs: Date.now() })
}

function resumoDoDia(clientes: Cliente[], chats: ChatWhatsapp[]) {
  const tresDias = isoDiasAtras(3)
  const quentesParados = clientes
    .filter((c) => (c.temperatura === 'quente' || c.temperatura === 'muito_quente') && (!c.ultima_interacao || c.ultima_interacao < tresDias))
    .slice(0, 5)
  const ontem18 = new Date()
  ontem18.setDate(ontem18.getDate() - 1)
  ontem18.setHours(18, 0, 0, 0)
  const desde = ontem18.toISOString()
  const novidadesWhats = chats
    .filter((c) => c.total_mensagens > (c.mensagens_analisadas ?? 0) && c.ultima_mensagem_em && c.ultima_mensagem_em >= desde)
    .slice(0, 5)
  return { quentesParados, novidadesWhats }
}

export default async function DashboardPage() {
  const corretor = (await getCorretorLogado())!
  const db = await getDb()
  // Limpeza diária das conversas antigas (se ligada), depois de responder.
  after(() => limpezaAutomatica(db).catch((err) => console.error('[painel] limpeza automática', err)))
  const [clientes, lembretesPendentes, analisesRecentes, chats] = await Promise.all([
    db.listarClientes(corretor.id),
    db.listarLembretes({ corretor_id: corretor.id, status: 'pendente' }),
    db.listarAnalisesRecentes(corretor.id, 5),
    db.listarChatsWhatsapp(corretor.id).catch(() => []),
  ])
  const estadoWhats = await db.obterEstadoWhatsapp(corretor.id).catch(() => null)
  const whatsMudo = whatsappParou(estadoWhats, chats)
  const analisesSemana = await db.contarAnalisesDesde(corretor.id, isoDiasAtras(7))

  const porTemperatura = Object.fromEntries(TEMPERATURAS.map((t) => [t, clientes.filter((c) => c.temperatura === t).length]))
  const atrasados = lembretesPendentes.filter((l) => classificarLembrete(l.data) === 'atrasado')
  const hoje = lembretesPendentes.filter((l) => classificarLembrete(l.data) === 'hoje')
  const proximos = lembretesPendentes.filter((l) => classificarLembrete(l.data) === 'futuro').slice(0, 5)
  const nomeCliente = (id: string | null) => clientes.find((c) => c.id === id)?.nome ?? null

  // Resumo do dia: o que pede ação primeiro. Quente parado = quente ou muito
  // quente sem interação há mais de 3 dias. WhatsApp = conversas com mensagens
  // ainda não analisadas que chegaram desde ontem às 18h.
  const { quentesParados, novidadesWhats } = resumoDoDia(clientes, chats)
  const temResumo = quentesParados.length > 0 || novidadesWhats.length > 0 || atrasados.length > 0 || hoje.length > 0

  const saudacao = (() => {
    const h = Number(new Intl.DateTimeFormat('pt-BR', { hour: 'numeric', hour12: false, timeZone: 'America/Sao_Paulo' }).format(new Date()))
    return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
  })()

  return (
    <>
      <div className="p-head">
        <div>
          <h1>{saudacao}, {corretor.nome.split(' ')[0]}</h1>
          <p>Sua carteira em um olhar: quem está quente, o que vence hoje e o que a I.A. já leu por você.</p>
        </div>
        <Link href="/painel/analisar" className="p-btn p-btn-primary">+ Analisar conversa</Link>
      </div>

      {whatsMudo && (
        <div className="p-alert p-alert-danger" style={{ marginBottom: 18 }} data-teste="whatsapp-mudo">
          O WhatsApp aparece conectado, mas não chega mensagem nova há mais de um dia. Abra a tela do <Link href="/painel/whatsapp">WhatsApp</Link> e use &quot;Parear de novo&quot;: as conversas dos últimos dias voltam com o pareamento.
        </div>
      )}

      {temResumo && (
        <section className="p-card" style={{ marginBottom: 18 }} data-teste="resumo-do-dia">
          <div className="p-card-head"><h2>Comece por aqui</h2><span className="p-small p-muted">o que pede ação hoje</span></div>
          <div className="p-grid p-grid-3" style={{ alignItems: 'start' }}>
            <div>
              <div className="p-label" style={{ marginBottom: 6 }}>Quentes sem contato há 3 dias</div>
              {quentesParados.length === 0 ? <p className="p-small p-muted" style={{ margin: 0 }}>Nenhum. Carteira em dia.</p> : (
                <ul className="p-bullets" style={{ margin: 0 }}>
                  {quentesParados.map((c) => (
                    <li key={c.id}><Link href={`/painel/clientes/${c.id}`}>{c.nome}</Link> <span className="p-small p-muted">({tempoRelativo(c.ultima_interacao)})</span></li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <div className="p-label" style={{ marginBottom: 6 }}>Lembretes</div>
              {atrasados.length + hoje.length === 0 ? <p className="p-small p-muted" style={{ margin: 0 }}>Nada para hoje.</p> : (
                <ul className="p-bullets" style={{ margin: 0 }}>
                  {[...atrasados, ...hoje].slice(0, 5).map((l) => (
                    <li key={l.id}>{l.titulo} <span className="p-small" style={{ color: classificarLembrete(l.data) === 'atrasado' ? 'var(--p-danger)' : undefined }}>({formatarDataCurta(l.data)})</span></li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <div className="p-label" style={{ marginBottom: 6 }}>WhatsApp desde ontem</div>
              {novidadesWhats.length === 0 ? <p className="p-small p-muted" style={{ margin: 0 }}>Sem conversas novas para analisar.</p> : (
                <ul className="p-bullets" style={{ margin: 0 }}>
                  {novidadesWhats.map((c) => (
                    <li key={c.id}><Link href="/painel/whatsapp">{c.nome || c.telefone || 'Sem nome'}</Link> <span className="p-small p-muted">({c.total_mensagens - (c.mensagens_analisadas ?? 0)} nova{c.total_mensagens - (c.mensagens_analisadas ?? 0) > 1 ? 's' : ''})</span></li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      )}

      <AssistenteCorretor />
      <CarteiraJetimob />

      <div className="p-grid p-grid-4" style={{ marginBottom: 18 }}>
        <div className="p-card p-stat">
          <small>Leads quentes</small>
          <strong>{porTemperatura.quente + porTemperatura.muito_quente}</strong>
          <span>{porTemperatura.muito_quente} muito quentes · {porTemperatura.quente} quentes</span>
        </div>
        <div className="p-card p-stat">
          <small>Mornos e frios</small>
          <strong>{porTemperatura.morno + porTemperatura.frio}</strong>
          <span>{porTemperatura.morno} mornos · {porTemperatura.frio} frios · {clientes.filter((c) => !c.temperatura).length} sem análise</span>
        </div>
        <div className="p-card p-stat">
          <small>Lembretes</small>
          <strong style={{ color: atrasados.length ? 'var(--p-danger)' : undefined }}>{hoje.length + atrasados.length}</strong>
          <span>{hoje.length} para hoje · {atrasados.length} atrasados</span>
        </div>
        <div className="p-card p-stat">
          <small>Análises na semana</small>
          <strong>{analisesSemana}</strong>
          <span>{clientes.length} clientes na carteira</span>
        </div>
      </div>

      <div className="p-grid p-grid-2" style={{ alignItems: 'start' }}>
        <section className="p-card">
          <div className="p-card-head">
            <h2>Clientes por temperatura</h2>
            <Link href="/painel/clientes" className="p-btn p-btn-sm">Ver todos</Link>
          </div>
          <table className="p-table">
            <thead><tr><th>Cliente</th><th>Temperatura</th><th>Estágio</th><th>Última interação</th></tr></thead>
            <tbody>
              {clientes.slice(0, 8).map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link href={`/painel/clientes/${c.id}`} className="p-row" style={{ gap: 10 }}>
                      <span className="p-avatar">{iniciais(c.nome)}</span>
                      <span>
                        <strong style={{ fontWeight: 500 }}>{c.nome}</strong>
                        <div className="p-small p-muted"><TipoBadge tipo={c.tipo} /></div>
                      </span>
                    </Link>
                  </td>
                  <td data-rotulo="Temperatura"><TemperaturaBadge nivel={c.temperatura} nota={c.nota_temperatura} /></td>
                  <td data-rotulo="Estágio"><EstagioBadge estagio={c.estagio} /></td>
                  <td data-rotulo="Última interação" className="p-muted">{tempoRelativo(c.ultima_interacao)}</td>
                </tr>
              ))}
              {clientes.length === 0 && <tr><td colSpan={4} className="p-muted" style={{ textAlign: 'center', padding: 20 }}>Nenhum cliente ainda. Analise a primeira conversa.</td></tr>}
            </tbody>
          </table>
        </section>

        <div style={{ display: 'grid', gap: 16 }}>
          <section className="p-card">
            <div className="p-card-head">
              <h2>Lembretes pendentes</h2>
              <Link href="/painel/lembretes" className="p-btn p-btn-sm">Ver todos</Link>
            </div>
            {[...atrasados, ...hoje, ...proximos].length === 0 ? (
              <p className="p-muted">Nada pendente. Bom sinal, ou hora de analisar uma conversa.</p>
            ) : (
              <ul className="p-list">
                {[...atrasados, ...hoje, ...proximos].map((l) => {
                  const classe = classificarLembrete(l.data)
                  return (
                    <li key={l.id} className="p-row p-between">
                      <div>
                        <div className="p-row" style={{ gap: 8 }}>
                          <span className={`p-badge ${classe === 'atrasado' ? 'p-badge-danger' : classe === 'hoje' ? 'p-badge-warn' : 'p-badge-neutro'}`}>{formatarDataCurta(l.data)}</span>
                          <strong style={{ fontWeight: 500 }}>{l.titulo}</strong>
                        </div>
                        {l.cliente_id && <div className="p-small p-muted"><Link href={`/painel/clientes/${l.cliente_id}`}>{nomeCliente(l.cliente_id)}</Link>{l.origem === 'ia' ? ' · detectado pela I.A.' : ''}</div>}
                      </div>
                      <LembreteAcoes id={l.id} status={l.status} />
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section className="p-card">
            <div className="p-card-head"><h2>Últimas análises</h2></div>
            {analisesRecentes.length === 0 ? (
              <p className="p-muted">Nenhuma análise ainda.</p>
            ) : (
              <ul className="p-list">
                {analisesRecentes.map((a) => (
                  <li key={a.id}>
                    <Link href={`/painel/analises/${a.id}`} className="p-row p-between">
                      <span><strong style={{ fontWeight: 500 }}>{nomeCliente(a.cliente_id) ?? 'Cliente'}</strong> <span className="p-muted p-small">· {tempoRelativo(a.criado_em)}</span></span>
                      <span className="p-row" style={{ gap: 6 }}>
                        <span className={`p-badge p-badge-${a.resultado.temperatura.nivel}`}>{ROTULO_TEMPERATURA[a.resultado.temperatura.nivel]} {a.resultado.temperatura.nota}</span>
                        {a.demo && <span className="p-badge p-badge-demo">demo</span>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  )
}
