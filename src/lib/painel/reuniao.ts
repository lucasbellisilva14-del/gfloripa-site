// Pauta da reunião semanal, montada a partir dos números da equipe. Sem
// I.A.: regras simples e previsíveis, para o gestor bater o olho e conduzir.

import type { VisaoEquipe } from './equipe'
import type { Metas } from './metas-e-modelo'

const variacao = (atual: number, anterior: number) => {
  const d = atual - anterior
  return d === 0 ? 'igual à semana anterior' : `${d > 0 ? '+' : ''}${d} em relação à semana anterior`
}

export function montarPauta(visao: VisaoEquipe, metas: Metas): string[] {
  const t = visao.totais
  const ativos = visao.porCorretor.filter((r) => r.corretor.ativo)
  const itens: string[] = []

  itens.push(`Números da semana: ${t.analisesSemana} análise(s) (${variacao(t.analisesSemana, t.analisesSemanaAnterior)}) e ${t.novosClientesSemana} cliente(s) novo(s) (${variacao(t.novosClientesSemana, t.novosClientesSemanaAnterior)}).`)

  if (metas.analises_semana || metas.novos_clientes_semana) {
    const bateram = ativos.filter((r) =>
      (!metas.analises_semana || r.analisesSemana >= metas.analises_semana) &&
      (!metas.novos_clientes_semana || r.novosClientesSemana >= metas.novos_clientes_semana)
    )
    itens.push(bateram.length
      ? `Metas batidas por ${bateram.map((r) => r.corretor.nome).join(', ')}. Reconhecer na frente da equipe.`
      : 'Ninguém bateu as metas da semana. Entender o que travou e ajustar a meta, se for o caso.')
  }

  const quentesParados = ativos.filter((r) => r.quentesParados > 0)
  if (quentesParados.length) {
    itens.push(`Clientes quentes parados há mais de 3 dias: ${quentesParados.map((r) => `${r.corretor.nome} (${r.quentesParados})`).join(', ')}. Definir o próximo passo de cada um ainda hoje.`)
  }

  const atrasados = ativos.filter((r) => r.lembretesAtrasados > 0)
  if (atrasados.length) {
    itens.push(`Lembretes atrasados: ${atrasados.map((r) => `${r.corretor.nome} (${r.lembretesAtrasados})`).join(', ')}. Fazer ou remarcar.`)
  }

  const semAnalise = ativos.filter((r) => r.analisesSemana === 0)
  if (semAnalise.length) {
    itens.push(`Sem nenhuma análise na semana: ${semAnalise.map((r) => r.corretor.nome).join(', ')}. Combinar de registrar os atendimentos no painel.`)
  }

  const comNota = ativos.filter((r) => r.notaAtendimento !== null).sort((a, b) => (b.notaAtendimento ?? 0) - (a.notaAtendimento ?? 0))
  if (comNota.length >= 2) {
    const melhor = comNota[0]
    itens.push(`Melhor nota de atendimento: ${melhor.corretor.nome} (${melhor.notaAtendimento}). Pedir para contar um atendimento que deu certo.`)
  }

  if (visao.faltou.length) {
    itens.push(`Treino rápido: o que mais falta perguntar aos clientes é "${visao.faltou[0].texto}".`)
  }

  itens.push('Combinar o foco de cada corretor para a próxima semana.')
  return itens
}
