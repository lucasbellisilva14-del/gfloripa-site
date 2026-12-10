// Rótulos e enums do assistente, separados para a tela (cliente) não puxar
// o código de servidor.

export const URGENCIAS = ['agora', 'hoje', 'semana'] as const
export type Urgencia = (typeof URGENCIAS)[number]
export const ACOES = ['ligar', 'mensagem', 'visita', 'proposta', 'qualificar', 'reativar', 'registrar'] as const
export type Acao = (typeof ACOES)[number]

export const ROTULO_ACAO: Record<Acao, string> = {
  ligar: 'Ligar',
  mensagem: 'Mandar mensagem',
  visita: 'Marcar visita',
  proposta: 'Avançar proposta',
  qualificar: 'Qualificar',
  reativar: 'Reativar',
  registrar: 'Organizar no CRM',
}
