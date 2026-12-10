// Interpreta o que sabemos do serviço ponte e resume numa situação única para
// a tela, com a lista de verificações que explica o porquê. Puro e testável.
//
// Duas fontes, e a regra de precedência entre elas:
//   - o pulso gravado no banco (o serviço avisa a cada 60 s);
//   - a saúde direta, quando WHATSAPP_PONTE_URL está configurada.
// Pulso recente prova que o serviço está vivo mesmo que o endereço direto não
// responda: nesse caso o problema é o endereço, não o serviço, e a tela deve
// dizer isso em vez de esconder o QR atrás de um "fora do ar" falso.

import type { EstadoWhatsapp, StatusWhatsapp } from './tipos'
import type { SaudePonte } from './whatsapp-ponte'

export type Situacao =
  | 'conectado'
  | 'aguardando_qr'
  | 'conectando'
  | 'desconectado'
  | 'servico_fora' // nem o endereço direto responde nem há pulso recente
  | 'sem_noticias' // sem endereço direto e o pulso parou
  | 'nao_configurado'

export type Verificacao = {
  chave: 'servico' | 'direto' | 'pareado' | 'endereco' | 'vendo' | 'entregando'
  rotulo: string
  ok: boolean | null // null = não dá para saber ainda
  detalhe: string
}

export const ROTULO_SITUACAO: Record<Situacao, string> = {
  conectado: 'Conectado',
  aguardando_qr: 'Aguardando leitura do código',
  conectando: 'Conectando',
  desconectado: 'Desconectado',
  servico_fora: 'Serviço fora do ar',
  sem_noticias: 'Sem notícias do serviço',
  nao_configurado: 'Não configurado',
}

// O serviço manda um pulso a cada 60 s; com dois perdidos, consideramos caído.
export const LIMITE_SEM_PULSO_MS = 150_000

export type Entrada = {
  estado: EstadoWhatsapp | null
  saude: SaudePonte | null // null quando não há endereço direto configurado
  pontePronta: boolean
  agoraMs: number // 0 = ainda sem relógio (servidor e primeira renderização)
  origemPainel: string | null // origem desta página, para conferir o PAINEL_URL do serviço
  urlDireta?: string | null // WHATSAPP_PONTE_URL, só para aparecer na explicação
  // mensagem mais recente guardada no painel (de qualquer conversa): prova,
  // independente do serviço, de que o WhatsApp está entregando
  ultimaMensagemEm?: string | null
}

// Conectado e mudo por mais que isso: o WhatsApp parou de entregar (sessão
// dessincronizada). Aconteceu de 30/11 a 10/12/2026 com a tela dizendo "ok".
export const LIMITE_SILENCIO_MS = 24 * 60 * 60 * 1000

// Mais recente entre o que o serviço viu e o que o painel guardou.
export function ultimaAtividade(ultimaVista: string | null | undefined, ultimaMensagem: string | null | undefined): number | null {
  const ms = [ultimaVista, ultimaMensagem].map((v) => (v ? Date.parse(v) : NaN)).filter(Number.isFinite)
  return ms.length ? Math.max(...ms) : null
}

// true quando está pareado há mais de um dia e nada chega há mais de um dia.
export function whatsappMudo(e: { conectadoDesde: string | null; ultimaVista?: string | null; ultimaMensagem?: string | null; agoraMs: number }): boolean {
  if (!e.agoraMs) return false
  const ultima = ultimaAtividade(e.ultimaVista, e.ultimaMensagem)
  if (ultima === null) return false
  return e.agoraMs - ultima > LIMITE_SILENCIO_MS
}

export type Leitura = {
  situacao: Situacao
  verificacoes: Verificacao[]
  msSemPulso: number | null
  servicoVivo: boolean | null
  mostrarQr: boolean
  // O serviço responde, mas sem versão nem diagnóstico: é um build anterior a
  // 04/11/2026, ou seja, a hospedagem não reconstruiu depois dos últimos deploys.
  desatualizado: boolean
}

export function situacaoWhatsapp(e: Entrada): Leitura {
  if (!e.pontePronta) {
    return { situacao: 'nao_configurado', verificacoes: [], msSemPulso: null, servicoVivo: null, mostrarQr: false, desatualizado: false }
  }

  const statusInformado: StatusWhatsapp = e.estado?.status ?? 'desconectado'
  const relogioDesconhecido = !e.agoraMs
  const atualizadoMs = e.estado?.atualizado_em ? Date.parse(e.estado.atualizado_em) : NaN
  const msSemPulso = !relogioDesconhecido && Number.isFinite(atualizadoMs) ? Math.max(0, e.agoraMs - atualizadoMs) : null
  const pulsoRecente = msSemPulso !== null && msSemPulso <= LIMITE_SEM_PULSO_MS
  const diretoResponde = e.saude?.alcancavel === true
  const diretoFalhou = e.saude !== null && e.saude.alcancavel === false

  // Vivo se qualquer uma das fontes prova; morto só se nenhuma prova.
  let servicoVivo: boolean | null
  if (diretoResponde || pulsoRecente) servicoVivo = true
  else if (relogioDesconhecido && !diretoFalhou) servicoVivo = null
  else if (msSemPulso === null && !diretoFalhou) servicoVivo = null
  else servicoVivo = false

  let situacao: Situacao
  if (servicoVivo === false) situacao = diretoFalhou ? 'servico_fora' : 'sem_noticias'
  else if (diretoResponde && e.saude!.conectado) situacao = 'conectado'
  else if (diretoResponde && statusInformado === 'conectado') situacao = 'conectando' // o banco está atrasado em relação ao serviço
  else situacao = statusInformado

  const d = e.estado?.diagnostico ?? null
  const pareado = situacao === 'conectado'
  // Versão antiga: o serviço novo sempre informa versão no /saude e manda
  // diagnóstico em todo pulso. Sem nenhum dos dois, com o serviço vivo, a
  // hospedagem está servindo um build anterior.
  const desatualizado =
    servicoVivo === true && ((diretoResponde && !e.saude!.versao) || (!diretoResponde && pulsoRecente && !d?.versao))
  const mostrarQr = situacao === 'aguardando_qr' && Boolean(e.estado?.qr)
  const apontaParaCa = d?.painel_url && e.origemPainel ? normalizar(d.painel_url) === normalizar(e.origemPainel) : null
  const conectadoHaMs = pareado && d?.desde && !relogioDesconhecido ? e.agoraMs - Date.parse(d.desde) : 0
  const ultima = ultimaAtividade(d?.ultima_vista_em, e.ultimaMensagemEm)
  const mudo = pareado && !relogioDesconhecido && whatsappMudo({ conectadoDesde: d?.desde ?? null, ultimaVista: d?.ultima_vista_em, ultimaMensagem: e.ultimaMensagemEm, agoraMs: e.agoraMs })
  const ultimaRecente = Boolean(e.ultimaMensagemEm) && !relogioDesconhecido && !mudo

  const verificacoes: Verificacao[] = [
    {
      chave: 'servico',
      rotulo: 'Serviço no ar',
      ok: desatualizado ? false : servicoVivo,
      detalhe:
        servicoVivo === null
          ? 'Ainda sem notícia do serviço.'
          : desatualizado
            ? 'Responde, mas numa versão antiga, sem número de versão nem diagnóstico. A hospedagem não reconstruiu o serviço depois dos últimos deploys: no Railway, confira se a última implantação é de hoje e, se não for, use Redeploy e veja o registro do build.'
            : servicoVivo
              ? `${diretoResponde ? 'Respondendo agora' : `Último sinal há ${minutos(msSemPulso ?? 0)}`}${(e.saude?.versao ?? d?.versao) ? `, versão ${e.saude?.versao ?? d?.versao}` : ''}${d?.desde ? `, no ar desde ${horaCurta(d.desde)}` : ''}.`
            : msSemPulso !== null
              ? `Último sinal há ${minutos(msSemPulso)}; ele avisa a cada minuto.${e.saude?.erro ? ` Endereço direto: ${e.saude.erro}.` : ''}`
              : e.saude?.erro
                ? `Não respondeu: ${e.saude.erro}.`
                : 'Não respondeu.',
    },
  ]

  if (e.saude !== null) {
    verificacoes.push({
      chave: 'direto',
      rotulo: 'Endereço direto do serviço',
      ok: diretoResponde,
      detalhe: diretoResponde
        ? `${e.urlDireta ?? 'WHATSAPP_PONTE_URL'} responde; os botões agem na hora.`
        : `${e.urlDireta ?? 'WHATSAPP_PONTE_URL'} não respondeu (${e.saude!.erro ?? 'sem resposta'}). ${
            servicoVivo
              ? 'O serviço está vivo pela outra via, então os botões funcionam pela fila, com até 5 segundos de atraso. Confira no Railway se o domínio foi gerado para o serviço certo e para a porta em que ele escuta.'
              : 'Confira se o serviço está no ar na hospedagem.'
          }`,
    })
  }

  verificacoes.push(
    {
      chave: 'pareado',
      rotulo: 'Pareado com o WhatsApp',
      ok: servicoVivo === false ? null : pareado,
      detalhe: pareado
        ? `Número ${e.estado?.numero ?? e.saude?.numero ?? 'conectado'}.`
        : situacao === 'aguardando_qr'
          ? 'Leia o código QR com o celular.'
          : situacao === 'conectando'
            ? 'Conectando agora.'
            : servicoVivo === false
              ? 'Depende do serviço voltar.'
              : 'Sem sessão ativa. Use "Parear de novo" para gerar o código.',
    },
    {
      chave: 'endereco',
      rotulo: 'Apontando para este painel',
      ok: apontaParaCa,
      detalhe:
        apontaParaCa === null
          ? 'Sem informação ainda.'
          : apontaParaCa
            ? d!.painel_url!
            : `Está mandando para ${d!.painel_url}, e esta tela é ${e.origemPainel}. Corrija PAINEL_URL no serviço.`,
    },
    {
      chave: 'vendo',
      rotulo: 'Vendo mensagens',
      ok: !pareado ? null : mudo ? false : d && (d.nao_decifradas ?? 0) >= 5 && d.aceitas === 0 ? false : d && d.vistas > 0 ? true : ultimaRecente ? true : conectadoHaMs > 2 * 60_000 ? false : null,
      detalhe: mudo
        ? `Conectado, mas nenhuma mensagem chega há ${minutos(e.agoraMs - ultima!)} (última em ${horaCurta(new Date(ultima!).toISOString())}). O WhatsApp parou de entregar para este aparelho: use "Parear de novo" e leia o QR. As conversas dos últimos dias voltam com o pareamento.`
        : !d
          ? 'Sem diagnóstico ainda.'
          : d.vistas > 0
            ? `${d.vistas} recebida(s) da biblioteca, ${d.aceitas} aceita(s)${d.ultima_vista_em ? `, última às ${horaCurta(d.ultima_vista_em)}` : ''}.${d.historico ? ` ${d.historico} recuperada(s) do histórico ao parear.` : ''}${d.nao_decifradas ? ` ${d.nao_decifradas} chegaram ilegíveis: se crescer, pareie de novo.` : ''}`
            : ultimaRecente
              ? `Nada novo desde que o serviço subiu; a última mensagem no painel é de ${horaCurta(e.ultimaMensagemEm!)}.`
              : pareado
                ? 'Nenhuma mensagem chegou ao serviço desde que ele subiu. Mande um teste pelo celular.'
                : 'Depende do pareamento.',
    },
    {
      chave: 'entregando',
      rotulo: 'Entregando ao painel',
      ok: !d || d.aceitas === 0 ? null : d.falhas_envio === 0 || d.enviadas > 0,
      detalhe: !d
        ? 'Sem diagnóstico ainda.'
        : d.falhas_envio > 0
          ? `${d.enviadas} entregue(s), ${d.falhas_envio} falha(s). ${d.ultimo_erro ? `Último erro: ${d.ultimo_erro}` : ''}`
          : d.enviadas > 0
            ? `${d.enviadas} mensagem(ns) entregue(s) ao painel.`
            : 'Nada para entregar ainda.',
    }
  )

  return { situacao, verificacoes, msSemPulso, servicoVivo, mostrarQr, desatualizado }
}

function normalizar(u: string): string {
  return u.trim().toLowerCase().replace(/\/+$/, '').replace(/^https?:\/\//, '')
}

function minutos(ms: number): string {
  const m = Math.round(ms / 60000)
  if (m < 1) return 'menos de um minuto'
  if (m === 1) return '1 minuto'
  if (m < 120) return `${m} minutos`
  const h = Math.round(m / 60)
  if (h < 48) return `${h} horas`
  return `${Math.round(h / 24)} dias`
}

function horaCurta(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }).format(d)
}
