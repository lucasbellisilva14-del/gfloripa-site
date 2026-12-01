'use client'

import { useCallback, useEffect, useState } from 'react'

type Ferramenta = { nome: string; titulo: string | null; descricao: string | null; somente_leitura: boolean | null; parametros: unknown }
type Estado = { conectado: boolean; desde: string | null; ferramentas: Ferramenta[]; erro?: string }
type Teste = { nome: string; status: number | null; tipo: string | null; cabecalhos: Record<string, string>; corpo: string }
type Diagnostico = { token?: { expira_em: string | null; tamanho: number }; testes?: Teste[]; error?: string }

// Conexão do corretor logado com o MCP da Jetimob. Lista as ferramentas que
// a Jetimob libera para a conta dele: é a base para os botões de nota,
// tarefa e o que mais o MCP permitir.
export default function JetimobMcp({ resultado, detalhe }: { resultado: string | null; detalhe: string | null }) {
  const [estado, setEstado] = useState<Estado | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [aberta, setAberta] = useState<string | null>(null)
  const [diag, setDiag] = useState<Diagnostico | null>(null)
  const [diagnosticando, setDiagnosticando] = useState(false)

  async function diagnosticar() {
    setDiagnosticando(true)
    try {
      const res = await fetch('/api/painel/jetimob/mcp/diagnostico', { method: 'POST' })
      setDiag((await res.json()) as Diagnostico)
    } catch {
      setDiag({ error: 'Não consegui rodar o diagnóstico.' })
    } finally {
      setDiagnosticando(false)
    }
  }

  const buscar = useCallback(async (): Promise<Estado> => {
    try {
      const res = await fetch('/api/painel/jetimob/mcp', { cache: 'no-store' })
      return (await res.json()) as Estado
    } catch {
      return { conectado: false, desde: null, ferramentas: [], erro: 'Não consegui consultar a conexão.' }
    }
  }, [])

  // primeira leitura: o estado só muda quando a resposta chega
  useEffect(() => {
    let vivo = true
    buscar().then((e) => {
      if (!vivo) return
      setEstado(e)
      setCarregando(false)
    })
    return () => {
      vivo = false
    }
  }, [buscar])

  async function carregar() {
    setCarregando(true)
    setEstado(await buscar())
    setCarregando(false)
  }

  async function desconectar() {
    if (!window.confirm('Desconectar o Jetimob deste usuário?')) return
    await fetch('/api/painel/jetimob/mcp', { method: 'DELETE' })
    await carregar()
  }

  const escrita = estado?.ferramentas.filter((f) => f.somente_leitura === false) ?? []

  return (
    <div style={{ display: 'grid', gap: 12 }} data-teste="jetimob-mcp">
      {resultado === 'ok' && <div className="p-alert p-alert-info">Jetimob conectado.</div>}
      {resultado === 'erro' && <div className="p-alert p-alert-danger">Não foi possível conectar: {detalhe ?? 'erro desconhecido'}</div>}
      {carregando && !estado ? (
        <p className="p-muted">Consultando a conexão...</p>
      ) : !estado?.conectado ? (
        <div className="p-row p-between" style={{ flexWrap: 'wrap', gap: 10 }}>
          <p className="p-small p-muted" style={{ margin: 0, maxWidth: 560 }}>
            Conecte com o seu login da Jetimob para o painel registrar notas, tarefas e o andamento do lead direto no CRM, no seu nome. A autorização é feita uma vez, na própria Jetimob.
            {estado?.erro ? ` ${estado.erro}` : ''}
          </p>
          <a className="p-btn p-btn-primary" href="/api/painel/jetimob/mcp/conectar">Conectar Jetimob</a>
        </div>
      ) : (
        <>
          <div className="p-row p-between" style={{ flexWrap: 'wrap', gap: 10 }}>
            <span className="p-row" style={{ gap: 8 }}>
              <span className="p-badge p-badge-ok">conectado</span>
              <span className="p-small p-muted">{estado.ferramentas.length} ferramenta(s) liberada(s){escrita.length ? `, ${escrita.length} de escrita` : ''}</span>
            </span>
            <span className="p-row" style={{ gap: 6 }}>
              <button type="button" className="p-btn p-btn-sm" onClick={carregar} disabled={carregando}>Atualizar</button>
              <button type="button" className="p-btn p-btn-sm" onClick={diagnosticar} disabled={diagnosticando}>{diagnosticando ? 'Diagnosticando...' : 'Diagnosticar'}</button>
              <button type="button" className="p-btn p-btn-sm p-btn-ghost" onClick={desconectar}>Desconectar</button>
            </span>
          </div>
          {estado.erro && <div className="p-alert p-alert-warn">{estado.erro}</div>}
          {diag && (
            <div className="p-card" style={{ padding: 12 }} data-teste="jetimob-diagnostico">
              <div className="p-label" style={{ marginBottom: 6 }}>Diagnóstico da conexão (mande um print para o suporte)</div>
              {diag.error ? <div className="p-alert p-alert-danger">{diag.error}</div> : (
                <>
                  <div className="p-small p-muted" style={{ marginBottom: 6 }}>Token: {diag.token?.tamanho} caracteres, expira {diag.token?.expira_em ?? 'sem data'}</div>
                  <div style={{ overflowX: 'auto' }}>
                    <table className="p-table">
                      <thead><tr><th>Teste</th><th>Status</th><th>Resposta</th></tr></thead>
                      <tbody>
                        {(diag.testes ?? []).map((t) => (
                          <tr key={t.nome}>
                            <td>{t.nome}</td>
                            <td><strong style={{ fontWeight: 500 }}>{t.status ?? 'falhou'}</strong></td>
                            <td><code className="p-small" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>{[t.tipo, ...Object.entries(t.cabecalhos).filter(([k]) => k !== 'content-type').map(([k, v]) => `${k}: ${v}`), t.corpo].filter(Boolean).join(' | ')}</code></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}
          <ul className="p-list" data-teste="jetimob-ferramentas">
            {estado.ferramentas.map((f) => (
              <li key={f.nome}>
                <button type="button" onClick={() => setAberta(aberta === f.nome ? null : f.nome)} style={{ all: 'unset', cursor: 'pointer', display: 'block', width: '100%' }}>
                  <span className="p-row" style={{ gap: 8 }}>
                    <code>{f.nome}</code>
                    {f.somente_leitura === true && <span className="p-badge p-badge-neutro">consulta</span>}
                    {f.somente_leitura === false && <span className="p-badge p-badge-warn">escrita</span>}
                  </span>
                  {(f.titulo || f.descricao) && <div className="p-small p-muted">{f.titulo ? `${f.titulo}. ` : ''}{f.descricao}</div>}
                </button>
                {aberta === f.nome && <pre className="p-pre p-mono p-small" style={{ marginTop: 8, maxHeight: 260, overflow: 'auto' }}>{JSON.stringify(f.parametros, null, 2)}</pre>}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
