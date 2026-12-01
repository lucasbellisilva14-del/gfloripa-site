// Resumo do cliente vinculado a cada conversa do WhatsApp, para a lista
// mostrar temperatura e a próxima mensagem sugerida sem abrir a análise.

import type { PainelDb } from './db'
import type { ChatWhatsapp, Cliente } from './tipos'

export type ResumoChat = {
  nome: string
  temperatura: string | null
  nota: number | null
  estagio: string | null
  proxima: string | null // próxima mensagem curta da última análise do cliente
}

export async function resumirChats(db: PainelDb, corretorId: number, chats: ChatWhatsapp[], clientes: Cliente[]): Promise<Record<string, ResumoChat>> {
  const porId = new Map(clientes.map((c) => [c.id, c]))
  const vinculados = new Set(chats.map((c) => c.cliente_id).filter(Boolean))
  const proximaPorCliente = new Map<string, string>()
  if (vinculados.size) {
    // a mais recente de cada cliente; a lista já vem da mais nova para a mais antiga
    for (const a of await db.listarAnalisesRecentes(corretorId, 400)) {
      if (!vinculados.has(a.cliente_id) || proximaPorCliente.has(a.cliente_id)) continue
      const curta = a.resultado?.proxima_mensagem?.curta?.trim()
      if (curta) proximaPorCliente.set(a.cliente_id, curta)
    }
  }
  const resumo: Record<string, ResumoChat> = {}
  for (const ch of chats) {
    const c = ch.cliente_id ? porId.get(ch.cliente_id) : undefined
    if (c) resumo[ch.id] = { nome: c.nome, temperatura: c.temperatura, nota: c.nota_temperatura, estagio: c.estagio, proxima: proximaPorCliente.get(c.id) ?? null }
  }
  return resumo
}
