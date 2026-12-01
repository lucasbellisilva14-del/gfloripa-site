import PadraoEditor from '@/components/painel/PadraoEditor'
import EquipeEditor from '@/components/painel/EquipeEditor'
import JetimobMcp from '@/components/painel/JetimobMcp'
import MinhaSenha from '@/components/painel/MinhaSenha'
import ModeloIa from '@/components/painel/ModeloIa'
import LimpezaDados from '@/components/painel/LimpezaDados'
import { obterRetencaoDias, obterUltimaLimpeza, type ResultadoLimpeza } from '@/lib/painel/limpeza'
import { custoPorAnalise, idDoModelo, modeloDasAnalises, nivelDoModelo, type NivelModelo } from '@/lib/painel/metas-e-modelo'
import { lerPadraoArquivo, obterPadraoAtendimento } from '@/lib/painel/padrao-atendimento'
import { getDb, supabaseConfigurado } from '@/lib/painel/db'
import { iaDisponivel } from '@/lib/painel/analise'
import { jetimobConfigurado } from '@/lib/painel/imoveis'
import { envioJetimobHabilitado } from '@/lib/painel/jetimob-escrita'
import { getCorretorLogado } from '@/lib/painel/sessao'
import { getCorretores } from '@/lib/jetimob'
import type { Corretor } from '@/lib/painel/tipos'

export default async function ConfiguracoesPage({ searchParams }: { searchParams: Promise<{ jetimob?: string; detalhe?: string }> }) {
  const { jetimob: resultadoJetimob, detalhe: detalheJetimob } = await searchParams
  const corretor = (await getCorretorLogado())!
  const [padrao, arquivo, db] = await Promise.all([obterPadraoAtendimento(), lerPadraoArquivo(), getDb()])
  const gestor = corretor.papel === 'gestor'

  // Equipe (só gestor). Se a tabela ainda não existe no Supabase, avisa em
  // vez de quebrar a página.
  let equipe: Corretor[] | null = null
  let erroEquipe: string | null = null
  let jetimob: { id: number; nome: string }[] = []
  if (gestor) {
    try {
      equipe = await db.listarCorretores()
    } catch (err) {
      erroEquipe = (err as Error).message
    }
    if (jetimobConfigurado()) {
      jetimob = await getCorretores()
        .then((lista) => lista.map((c) => ({ id: c.id, nome: c.nome ?? `Corretor ${c.id}` })))
        .catch(() => [])
    }
  }

  // Modelo das análises e custo estimado (cartão só do gestor).
  let ia: { nivel: NivelModelo; custo: ReturnType<typeof custoPorAnalise>; custo30Usd: number; analises30: number } | null = null
  if (gestor) {
    const [nivel, recentes] = await Promise.all([nivelDoModelo(db), db.listarAnalisesRecentes(null, 500).catch(() => [])])
    const no30 = ultimos30Dias(recentes)
    ia = { nivel, custo: custoPorAnalise(recentes), custo30Usd: no30.reduce((s, a) => s + (a.custo_usd || 0), 0), analises30: no30.length }
  }
  const modeloAtual = await modeloDasAnalises(db)
  const retencao: { dias: number; ultima: ResultadoLimpeza | null } | null = gestor
    ? { dias: await obterRetencaoDias(db), ultima: await obterUltimaLimpeza(db) }
    : null

  const itens: [string, boolean, string][] = [
    ['I.A. (ANTHROPIC_API_KEY)', iaDisponivel(), iaDisponivel() ? `modelo ${modeloAtual}` : 'análise devolve exemplo fixo'],
    ['Banco (SUPABASE_URL + SERVICE_ROLE_KEY)', supabaseConfigurado(), db.modo === 'supabase' ? 'Postgres do Supabase' : 'memória / dados de demonstração'],
    ['Jetimob leitura (JETIMOB_API_KEY)', jetimobConfigurado(), jetimobConfigurado() ? 'imóveis reais do corretor' : 'imóveis de exemplo'],
    ['Jetimob escrita (PAINEL_JETIMOB_ENVIO=1)', envioJetimobHabilitado(), envioJetimobHabilitado() ? 'botão "Enviar para o Jetimob" ativo' : 'só texto para copiar'],
    ['Senha mestra (PAINEL_SENHA)', Boolean(process.env.PAINEL_SENHA), process.env.PAINEL_SENHA ? 'configurada' : 'modo demo (senha "demo")'],
  ]
  return (
    <>
      <div className="p-head">
        <div>
          <h1>Configurações</h1>
          <p>Sua senha, a equipe, o padrão de atendimento que treina a I.A. e o estado das integrações.</p>
        </div>
      </div>
      <section className="p-card" style={{ marginBottom: 16 }}>
        <div className="p-card-head"><h2>Minha senha</h2><span className="p-small p-muted">{corretor.nome}{corretor.usuario ? ` (@${corretor.usuario})` : ''}</span></div>
        <MinhaSenha />
      </section>
      {gestor && (
        <section className="p-card" style={{ marginBottom: 16 }}>
          <div className="p-card-head"><h2>Equipe</h2><span className="p-small p-muted">Logins dos corretores</span></div>
          {equipe ? (
            <EquipeEditor corretores={equipe} meuId={corretor.id} jetimob={jetimob} />
          ) : (
            <div className="p-alert p-alert-warn">
              A tabela de corretores ainda não existe no banco. Aplique <code>supabase/migrations/20261106120000_painel_corretores.sql</code> no SQL Editor do Supabase e recarregue. Detalhe: {erroEquipe}
            </div>
          )}
        </section>
      )}
      {gestor && ia && (
        <section className="p-card" style={{ marginBottom: 16 }}>
          <div className="p-card-head"><h2>I.A. das análises</h2><span className="p-small p-muted">vale para toda a equipe</span></div>
          <ModeloIa nivel={ia.nivel} modelos={{ padrao: idDoModelo('padrao'), economico: idDoModelo('economico') }} custo={ia.custo} custo30Usd={ia.custo30Usd} analises30={ia.analises30} />
        </section>
      )}
      {retencao && (
        <section className="p-card" style={{ marginBottom: 16 }}>
          <div className="p-card-head"><h2>Limpeza de conversas antigas</h2><span className="p-small p-muted">vale para toda a equipe</span></div>
          <LimpezaDados dias={retencao.dias} ultima={retencao.ultima} />
        </section>
      )}
      <section className="p-card" style={{ marginBottom: 16 }}>
        <div className="p-card-head"><h2>Jetimob (CRM)</h2><span className="p-small p-muted">conexão do seu usuário</span></div>
        <JetimobMcp resultado={resultadoJetimob ?? null} detalhe={detalheJetimob ?? null} />
      </section>
      <section className="p-card" style={{ marginBottom: 16 }}>
        <div className="p-card-head"><h2>Integrações</h2><span className="p-small p-muted">{corretor.papel === 'gestor' ? 'Gestor' : 'Corretor'}: {corretor.nome} (#{corretor.id})</span></div>
        <ul className="p-list">
          {itens.map(([nome, ok, detalhe]) => (
            <li key={nome} className="p-row p-between">
              <span>{nome}</span>
              <span className="p-row"><span className="p-small p-muted">{detalhe}</span><span className={`p-badge ${ok ? 'p-badge-ok' : 'p-badge-warn'}`}>{ok ? 'ativo' : 'demo'}</span></span>
            </li>
          ))}
        </ul>
      </section>
      <section className="p-card">
        <div className="p-card-head"><h2>Padrão de atendimento (treinamento da I.A.)</h2></div>
        <PadraoEditor textoInicial={padrao.texto} origemInicial={padrao.origem} arquivo={arquivo} />
      </section>
    </>
  )
}

// Análises dos últimos 30 dias (fora do componente: usa o relógio).
function ultimos30Dias<T extends { criado_em: string }>(lista: T[]): T[] {
  const mesIso = new Date(Date.now() - 30 * 86_400_000).toISOString()
  return lista.filter((a) => a.criado_em >= mesIso)
}
