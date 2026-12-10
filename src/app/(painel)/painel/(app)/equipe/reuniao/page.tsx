import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getCorretorLogado } from '@/lib/painel/sessao'
import { getDb } from '@/lib/painel/db'
import { montarVisaoEquipe } from '@/lib/painel/equipe'
import { obterRelatorioGuardado } from '@/lib/painel/relatorio-equipe'
import { obterMetas } from '@/lib/painel/metas-e-modelo'
import { montarPauta } from '@/lib/painel/reuniao'
import { equipeGuardada, pautaJetimob } from '@/lib/painel/jetimob-equipe'
import { NaMeta, Variacao } from '@/components/painel/Variacao'
import BotaoImprimir from '@/components/painel/BotaoImprimir'
import { formatarData, formatarUsd } from '@/lib/painel/formato'

// Reunião da semana: uma página para abrir (ou imprimir) na reunião com a
// equipe. Números dos últimos 7 dias contra os 7 anteriores, metas, alertas
// e uma pauta sugerida. Somente leitura, só o gestor.
export default async function ReuniaoPage() {
  const corretor = (await getCorretorLogado())!
  if (corretor.papel !== 'gestor') notFound()
  const db = await getDb()
  const [visao, relatorio, metas, jetimob] = await Promise.all([montarVisaoEquipe(db), obterRelatorioGuardado(db), obterMetas(db), equipeGuardada(db)])
  const t = visao.totais
  // o retrato do Jetimob vem do que a tela da equipe já leu (guardado), para
  // a reunião abrir na hora
  const pauta = [...montarPauta(visao, metas), ...(jetimob ? pautaJetimob(jetimob) : [])]
  const ativos = visao.porCorretor.filter((r) => r.corretor.ativo)

  return (
    <>
      <div className="p-head">
        <div>
          <h1>Reunião da semana</h1>
          <p>Últimos 7 dias comparados aos 7 anteriores. Gerado em {formatarData(visao.geradoEm)}.</p>
        </div>
        <div className="p-row p-nao-imprimir" style={{ gap: 8, flexWrap: 'wrap' }}>
          <Link href="/painel/equipe" className="p-btn">Voltar para Equipe</Link>
          <BotaoImprimir />
        </div>
      </div>

      <div className="p-grid p-grid-4" style={{ marginBottom: 18 }} data-teste="reuniao-numeros">
        <div className="p-card p-stat">
          <small>Análises</small>
          <strong>{t.analisesSemana}</strong>
          <span>semana anterior: {t.analisesSemanaAnterior} <Variacao atual={t.analisesSemana} anterior={t.analisesSemanaAnterior} /></span>
        </div>
        <div className="p-card p-stat">
          <small>Clientes novos</small>
          <strong>{t.novosClientesSemana}</strong>
          <span>semana anterior: {t.novosClientesSemanaAnterior} <Variacao atual={t.novosClientesSemana} anterior={t.novosClientesSemanaAnterior} /></span>
        </div>
        <div className="p-card p-stat">
          <small>Clientes quentes</small>
          <strong>{t.quentes}</strong>
          <span>{t.clientes} na carteira da equipe</span>
        </div>
        <div className="p-card p-stat">
          <small>Lembretes atrasados</small>
          <strong style={{ color: t.lembretesAtrasados ? 'var(--p-danger)' : undefined }}>{t.lembretesAtrasados}</strong>
          <span>{t.lembretesHoje} para hoje</span>
        </div>
      </div>

      <section className="p-card" style={{ marginBottom: 16 }}>
        <div className="p-card-head"><h2>Pauta sugerida</h2><span className="p-small p-muted">montada a partir dos números</span></div>
        <ol style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 6 }} data-teste="reuniao-pauta">
          {pauta.map((item, i) => <li key={i}>{item}</li>)}
        </ol>
      </section>

      <section className="p-card" style={{ marginBottom: 16 }}>
        <div className="p-card-head">
          <h2>Por corretor</h2>
          <span className="p-small p-muted">{metas.analises_semana || metas.novos_clientes_semana ? 'valor / meta' : 'sem metas definidas (defina na tela Equipe)'}</span>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="p-table" data-teste="reuniao-corretores">
            <thead><tr><th>Corretor</th><th>Análises</th><th>Clientes novos</th><th>Quentes</th><th>Atendimento</th><th>Lembretes atrasados</th><th>I.A. (30 dias)</th></tr></thead>
            <tbody>
              {ativos.map((r) => (
                <tr key={r.corretor.id}>
                  <td><strong style={{ fontWeight: 500 }}>{r.corretor.nome}</strong></td>
                  <td data-rotulo="Análises"><NaMeta valor={r.analisesSemana} meta={metas.analises_semana} /> <Variacao atual={r.analisesSemana} anterior={r.analisesSemanaAnterior} /></td>
                  <td data-rotulo="Clientes novos"><NaMeta valor={r.novosClientesSemana} meta={metas.novos_clientes_semana} /> <Variacao atual={r.novosClientesSemana} anterior={r.novosClientesSemanaAnterior} /></td>
                  <td data-rotulo="Quentes">{r.quentes}{r.quentesParados ? <span className="p-small" style={{ color: 'var(--p-danger)' }}> · {r.quentesParados} parado(s)</span> : null}</td>
                  <td data-rotulo="Atendimento">{r.notaAtendimento ?? <span className="p-muted">sem dados</span>}</td>
                  <td data-rotulo="Lembretes atrasados" style={{ color: r.lembretesAtrasados ? 'var(--p-danger)' : undefined }}>{r.lembretesAtrasados}</td>
                  <td data-rotulo="I.A. (30 dias)" className="p-muted">{formatarUsd(r.custo30Usd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {visao.alertas.length > 0 && (
        <section className="p-card" style={{ marginBottom: 16 }}>
          <div className="p-card-head"><h2>Para resolver nesta semana</h2></div>
          <ul className="p-list">
            {visao.alertas.slice(0, 15).map((a, i) => (
              <li key={i} className="p-row" style={{ gap: 8 }}>
                <span className={`p-badge ${a.tipo === 'quente_parado' || a.tipo === 'lembrete_atrasado' ? 'p-badge-danger' : 'p-badge-warn'}`}>{a.corretor}</span>
                {a.cliente_id ? <Link href={`/painel/clientes/${a.cliente_id}`}>{a.texto}</Link> : <span>{a.texto}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="p-grid p-grid-2" style={{ alignItems: 'start' }}>
        <section className="p-card">
          <div className="p-card-head"><h2>O que mais falta perguntar</h2></div>
          {visao.faltou.length === 0 ? <p className="p-muted">Sem análises suficientes.</p> : (
            <ul className="p-bullets">{visao.faltou.slice(0, 5).map((f) => <li key={f.texto}>{f.texto} <span className="p-muted p-small">({f.vezes}x)</span></li>)}</ul>
          )}
        </section>
        <section className="p-card">
          <div className="p-card-head">
            <h2>Prioridades do relatório da I.A.</h2>
            {relatorio && <span className="p-small p-muted">de {formatarData(relatorio.gerado_em, false)}</span>}
          </div>
          {!relatorio ? <p className="p-muted">Nenhum relatório gerado. Gere na tela Equipe para trazer as prioridades para cá.</p> : (
            <ul className="p-bullets">{relatorio.relatorio.prioridades.map((p) => <li key={p}>{p}</li>)}</ul>
          )}
        </section>
      </div>
    </>
  )
}
