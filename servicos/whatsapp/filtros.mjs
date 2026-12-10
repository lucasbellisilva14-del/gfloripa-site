// Regras de filtragem da ponte, separadas do index.mjs para poderem ser
// testadas sem abrir conexão com o WhatsApp.

// Janela de tempo aceita na captura. Serve de freio: ao conectar, o WhatsApp
// pode despejar um lote de mensagens acumuladas, e não queremos arrastar
// meses de conversa para dentro do painel de uma vez.
export const JANELA_DIAS_PADRAO = 7

// Conversa de pessoa. Em vez de aceitar apenas @s.whatsapp.net, recusamos o
// que sabemos não servir: o WhatsApp vem migrando o endereçamento de conversas
// individuais e uma lista de permitidos fecharia a porta para o formato novo.
export function ehConversaDePessoa(jid) {
  if (typeof jid !== 'string' || !jid.includes('@')) return false
  if (jid.endsWith('@g.us')) return false // grupo
  if (jid.endsWith('@newsletter')) return false // canal
  if (jid.includes('broadcast')) return false // status e lista de transmissão
  if (jid.endsWith('@bot')) return false // conversa com a Meta AI
  return true
}

// Teto de texto por mensagem. A análise não precisa de mais que isso, e um
// texto colado enorme (contrato, lista de imóveis) não deve viajar inteiro.
export const MAX_TEXTO = 4000

// Os dois tipos que interessam:
//   notify  mensagem que chega com o serviço no ar
//   append  mensagem que você enviou do celular, ou que ficou na fila
//           enquanto o serviço estava fora do ar
// Descartar 'append' era o que fazia a ponte ignorar as respostas do corretor.
export function tipoAceito(tipo) {
  return tipo === 'notify' || tipo === 'append'
}

// Carimbo de tempo em milissegundos; o WhatsApp manda em segundos e às vezes
// como Long da biblioteca de protocolo.
export function carimboParaMs(valor) {
  const n = Number(valor ?? 0)
  if (!Number.isFinite(n) || n <= 0) return null
  return n * 1000
}

export function dentroDaJanela(ms, janelaDias = JANELA_DIAS_PADRAO, agora = Date.now()) {
  if (ms === null) return true // sem carimbo: aceita e usa a hora de agora
  if (ms > agora + 24 * 60 * 60 * 1000) return false // relógio absurdo, à frente
  return agora - ms <= janelaDias * 24 * 60 * 60 * 1000
}

// Só texto interessa à análise. Mídia vira uma marcação curta para a conversa
// não ficar com buracos sem explicação.
export function textoDaMensagem(m) {
  const c = m?.message
  if (!c) return null
  if (c.conversation) return c.conversation
  if (c.extendedTextMessage?.text) return c.extendedTextMessage.text
  if (c.imageMessage) return c.imageMessage.caption ? `[foto] ${c.imageMessage.caption}` : '[foto]'
  if (c.videoMessage) return c.videoMessage.caption ? `[vídeo] ${c.videoMessage.caption}` : '[vídeo]'
  if (c.audioMessage) return '[áudio]'
  if (c.documentMessage) return `[documento${c.documentMessage.fileName ? ': ' + c.documentMessage.fileName : ''}]`
  if (c.locationMessage) return '[localização]'
  if (c.contactMessage) return '[contato]'
  if (c.stickerMessage) return '[figurinha]'
  if (c.reactionMessage) return null
  if (c.protocolMessage) return null // apagar, editar, sincronização
  return null
}

// Converte a mensagem crua no formato que o painel espera, ou devolve o
// motivo da recusa, para a ponte poder registrar por que ignorou algo.
// Nome da conversa: a agenda do contato vale acima de tudo; sem ela, o
// pushName só serve quando a mensagem é da outra pessoa. Em mensagem enviada
// por mim, pushName é o MEU nome, e usá-lo batizava a conversa com o nome do
// corretor.
export function nomeDaConversa(m, nomeContato) {
  if (nomeContato) return nomeContato
  if (m?.key?.fromMe) return null
  return m?.pushName ?? null
}

// Endereço da conversa pelo número de telefone sempre que possível. Desde a
// Baileys 7 o WhatsApp pode identificar a pessoa por um id oculto (@lid) em
// vez do número; o número vem em remoteJidAlt. Sem trocar, a mesma pessoa
// viraria duas conversas no painel, uma delas sem telefone.
export function semAparelho(jid) {
  // "5548999990000:12@s.whatsapp.net" -> "5548999990000@s.whatsapp.net"
  if (typeof jid !== 'string') return jid
  const [usuario, dominio] = jid.split('@')
  return dominio ? `${usuario.split(':')[0]}@${dominio}` : jid
}

export function chatDaMensagem(key) {
  const jid = key?.remoteJid
  const alt = key?.remoteJidAlt
  if (typeof jid === 'string' && jid.endsWith('@lid') && typeof alt === 'string' && alt.endsWith('@s.whatsapp.net')) return semAparelho(alt)
  return jid
}

export function prepararMensagem(m, { janelaDias = JANELA_DIAS_PADRAO, agora = Date.now(), nomeContato = null } = {}) {
  const jid = chatDaMensagem(m?.key)
  if (!ehConversaDePessoa(jid)) return { recusa: 'nao e conversa de pessoa' }
  const bruto = textoDaMensagem(m)
  if (!bruto) return { recusa: 'sem texto' }
  const texto = bruto.length > MAX_TEXTO ? `${bruto.slice(0, MAX_TEXTO)} [...]` : bruto
  const ms = carimboParaMs(m.messageTimestamp)
  if (!dentroDaJanela(ms, janelaDias, agora)) return { recusa: 'fora da janela de dias' }
  if (!m.key?.id) return { recusa: 'sem id' }
  return {
    mensagem: {
      wa_chat_id: jid,
      wa_id: m.key.id,
      direcao: m.key.fromMe ? 'saida' : 'entrada',
      nome: nomeDaConversa(m, nomeContato),
      autor: m.key.fromMe ? null : (m.pushName ?? null),
      texto,
      data: new Date(ms ?? agora).toISOString(),
    },
  }
}

// Conexão aberta e muda: vale reconectar quando passou o limite sem nenhuma
// mensagem (contando desde a conexão), em horário comercial (9h às 20h de
// Brasília, quando silêncio longo não é normal) e sem outra reconexão por
// silêncio dentro do mesmo limite, para não entrar em ciclo.
export function silencioSuspeito({ agoraMs, conectadoEmMs, ultimaVistaMs, ultimaReconexaoMs, silencioMs, hora }) {
  if (!conectadoEmMs || !silencioMs) return false
  if (hora < 9 || hora > 20) return false
  const referencia = Math.max(ultimaVistaMs || 0, conectadoEmMs)
  if (agoraMs - referencia < silencioMs) return false
  return agoraMs - (ultimaReconexaoMs || 0) >= silencioMs
}
