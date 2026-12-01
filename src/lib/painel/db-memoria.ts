// Adaptador em memória (com persistência opcional em JSON) para rodar o
// painel sem Supabase. Carrega dados de demonstração na primeira execução.
// Em ambiente serverless o disco é somente leitura: a persistência falha em
// silêncio e os dados vivem só enquanto a instância estiver quente.

import { promises as fs } from 'node:fs'
import path from 'node:path'
import type { PainelDb, PatchEstadoWhatsapp } from './db'
import { LIMITE_LISTA_CHATS, agoraIso, novoId, normalizarTelefone, ordenarClientes } from './db'
import type { Analise, ChatWhatsapp, Cliente, Conversa, Corretor, EstadoWhatsapp, ImovelInteresse, Lembrete, MensagemWhatsapp } from './tipos'
import { MARCA_TEXTO_APAGADO } from './tipos'
import { corretoresDemo, dadosDemo } from './demo'

type CorretorLinha = Corretor & { senha_hash: string | null; whatsapp_token?: string | null }

type Estado = {
  corretores?: CorretorLinha[]
  clientes: Cliente[]
  conversas: Conversa[]
  analises: Analise[]
  lembretes: Lembrete[]
  imoveis_interesse: ImovelInteresse[]
  config: Record<string, string>
  whatsapp_estado?: EstadoWhatsapp[]
  whatsapp_sessao?: Record<string, unknown>
  whatsapp_chats?: ChatWhatsapp[]
  whatsapp_mensagens?: MensagemWhatsapp[]
}

const ARQUIVO = path.join(process.cwd(), '.painel-dados', 'dados.json')

async function carregar(): Promise<Estado> {
  try {
    const bruto = await fs.readFile(ARQUIVO, 'utf8')
    const estado = JSON.parse(bruto) as Estado
    if (Array.isArray(estado.clientes)) return { ...estado, config: estado.config ?? {} }
  } catch {
    // sem arquivo: usa a demonstração
  }
  return dadosDemo()
}

async function salvar(estado: Estado): Promise<void> {
  try {
    await fs.mkdir(path.dirname(ARQUIVO), { recursive: true })
    await fs.writeFile(ARQUIVO, JSON.stringify(estado, null, 2), 'utf8')
  } catch {
    // disco somente leitura (Vercel) ou sem permissão: segue só em memória
  }
}

// A lista pública nunca carrega o hash; só diz se há senha.
function semHash(l: CorretorLinha): Corretor {
  const { senha_hash, whatsapp_token, ...resto } = l
  return { ...resto, tem_senha: Boolean(senha_hash), tem_token_whatsapp: Boolean(whatsapp_token), whatsapp_ponte_url: l.whatsapp_ponte_url ?? null }
}

export async function criarDbMemoria(): Promise<PainelDb> {
  const estado = await carregar()
  // arquivo de antes do login individual: ganha a equipe inicial
  if (!estado.corretores?.length) estado.corretores = corretoresDemo()
  const persistir = () => salvar(estado)

  const db: PainelDb = {
    modo: 'memoria',

    async listarCorretores() {
      return (estado.corretores ?? []).map(semHash).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    },
    async obterCorretor(id) {
      const l = (estado.corretores ?? []).find((c) => c.id === id)
      return l ? semHash(l) : null
    },
    async obterCorretorPorUsuario(usuario) {
      const u = usuario.trim().toLowerCase()
      const l = (estado.corretores ?? []).find((c) => c.usuario === u)
      return l ? { ...semHash(l), senha_hash: l.senha_hash } : null
    },
    async criarCorretor(input) {
      estado.corretores = estado.corretores ?? []
      const maior = estado.corretores.reduce((m, c) => (c.id < 1_000_000 ? Math.max(m, c.id) : m), 1000)
      const agora = agoraIso()
      const linha: CorretorLinha = {
        id: input.id ?? maior + 1,
        usuario: input.usuario.trim().toLowerCase(),
        nome: input.nome.trim(),
        email: input.email ?? null,
        papel: input.papel ?? 'corretor',
        jetimob_id: input.jetimob_id ?? null,
        ativo: true,
        tem_senha: Boolean(input.senha_hash),
        senha_hash: input.senha_hash,
        tem_token_whatsapp: false,
        whatsapp_token: null,
        whatsapp_ponte_url: null,
        criado_em: agora,
        atualizado_em: agora,
      }
      estado.corretores.push(linha)
      await persistir()
      return semHash(linha)
    },
    async atualizarCorretor(id, patch) {
      const l = (estado.corretores ?? []).find((c) => c.id === id)
      if (!l) return null
      Object.assign(l, patch, { atualizado_em: agoraIso() })
      await persistir()
      return semHash(l)
    },
    async obterCorretorPorTokenWhatsapp(token) {
      const l = (estado.corretores ?? []).find((c) => c.whatsapp_token && c.whatsapp_token === token)
      return l ? semHash(l) : null
    },
    async obterPonteDoCorretor(id) {
      const l = (estado.corretores ?? []).find((c) => c.id === id)
      return { token: l?.whatsapp_token ?? null, url: l?.whatsapp_ponte_url?.trim().replace(/\/$/, '') || null }
    },

    async listarClientes(corretorId) {
      return ordenarClientes(estado.clientes.filter((c) => !corretorId || c.corretor_id === corretorId))
    },
    async obterCliente(id) {
      return estado.clientes.find((c) => c.id === id) ?? null
    },
    async buscarClientePorTelefone(telefone, corretorId) {
      const t = normalizarTelefone(telefone)
      if (!t) return null
      return estado.clientes.find((c) => c.corretor_id === corretorId && normalizarTelefone(c.telefone) === t) ?? null
    },
    async buscarClientePorNome(nome, corretorId) {
      const n = nome.trim().toLowerCase()
      if (!n) return null
      return estado.clientes.find((c) => c.corretor_id === corretorId && c.nome.trim().toLowerCase() === n) ?? null
    },
    async criarCliente(input) {
      const agora = agoraIso()
      const cliente: Cliente = {
        id: novoId(),
        corretor_id: input.corretor_id,
        nome: input.nome.trim() || 'Cliente sem nome',
        telefone: input.telefone ?? null,
        email: input.email ?? null,
        tipo: input.tipo ?? 'indefinido',
        tipo_origem: input.tipo_origem ?? 'ia',
        origem: input.origem ?? null,
        temperatura: null,
        nota_temperatura: null,
        estagio: null,
        resumo: null,
        ultima_interacao: null,
        criado_em: agora,
        atualizado_em: agora,
      }
      estado.clientes.push(cliente)
      await persistir()
      return cliente
    },
    async atualizarCliente(id, patch) {
      const c = estado.clientes.find((x) => x.id === id)
      if (!c) return null
      Object.assign(c, patch, { atualizado_em: agoraIso() })
      await persistir()
      return c
    },

    async criarConversa(input) {
      const conversa: Conversa = {
        id: novoId(),
        cliente_id: input.cliente_id,
        corretor_id: input.corretor_id,
        texto: input.texto,
        data_conversa: input.data_conversa,
        origem: input.origem,
        nome_arquivo: input.nome_arquivo ?? null,
        criado_em: agoraIso(),
      }
      estado.conversas.push(conversa)
      await persistir()
      return conversa
    },
    async obterConversa(id) {
      return estado.conversas.find((c) => c.id === id) ?? null
    },
    async mesclarClientes(origemId, destinoId, patchDestino) {
      const destino = estado.clientes.find((c) => c.id === destinoId)
      if (!destino || !estado.clientes.some((c) => c.id === origemId)) return null
      for (const c of estado.conversas) if (c.cliente_id === origemId) c.cliente_id = destinoId
      for (const a of estado.analises) if (a.cliente_id === origemId) a.cliente_id = destinoId
      for (const l of estado.lembretes) if (l.cliente_id === origemId) l.cliente_id = destinoId
      for (const ch of estado.whatsapp_chats ?? []) if (ch.cliente_id === origemId) ch.cliente_id = destinoId
      const jaTem = new Set(estado.imoveis_interesse.filter((i) => i.cliente_id === destinoId).map((i) => i.codigo_imovel))
      estado.imoveis_interesse = estado.imoveis_interesse.filter((i) => !(i.cliente_id === origemId && jaTem.has(i.codigo_imovel)))
      for (const i of estado.imoveis_interesse) if (i.cliente_id === origemId) i.cliente_id = destinoId
      estado.clientes = estado.clientes.filter((c) => c.id !== origemId)
      Object.assign(destino, patchDestino, { atualizado_em: agoraIso() })
      await persistir()
      return destino
    },
    async limparDadosAntigos(antesIso, marcador) {
      let conversas = 0
      for (const c of estado.conversas) {
        if (c.criado_em < antesIso && !c.texto.startsWith(MARCA_TEXTO_APAGADO)) {
          c.texto = marcador
          conversas++
        }
      }
      const todas = estado.whatsapp_mensagens ?? []
      const ficam = todas.filter((m) => m.data >= antesIso)
      estado.whatsapp_mensagens = ficam
      const mensagens = todas.length - ficam.length
      if (conversas || mensagens) await persistir()
      return { conversas, mensagens }
    },
    async listarConversasDoCliente(clienteId) {
      return estado.conversas
        .filter((c) => c.cliente_id === clienteId)
        .sort((a, b) => b.data_conversa.localeCompare(a.data_conversa))
    },

    async criarAnalise(input) {
      const analise: Analise = { id: novoId(), criado_em: agoraIso(), ...input }
      estado.analises.push(analise)
      await persistir()
      return analise
    },
    async obterAnalise(id) {
      return estado.analises.find((a) => a.id === id) ?? null
    },
    async listarAnalisesDoCliente(clienteId) {
      return estado.analises.filter((a) => a.cliente_id === clienteId).sort((a, b) => b.criado_em.localeCompare(a.criado_em))
    },
    async listarAnalisesRecentes(corretorId, limite) {
      return estado.analises
        .filter((a) => !corretorId || a.corretor_id === corretorId)
        .sort((a, b) => b.criado_em.localeCompare(a.criado_em))
        .slice(0, limite)
    },
    async contarAnalisesDesde(corretorId, desdeIso) {
      return estado.analises.filter((a) => (!corretorId || a.corretor_id === corretorId) && a.criado_em >= desdeIso).length
    },

    async criarLembrete(input) {
      const agora = agoraIso()
      const lembrete: Lembrete = {
        id: novoId(),
        cliente_id: input.cliente_id ?? null,
        corretor_id: input.corretor_id,
        titulo: input.titulo,
        descricao: input.descricao ?? null,
        data: input.data,
        status: 'pendente',
        origem: input.origem,
        analise_id: input.analise_id ?? null,
        criado_em: agora,
        atualizado_em: agora,
      }
      estado.lembretes.push(lembrete)
      await persistir()
      return lembrete
    },
    async listarLembretes(filtro) {
      return estado.lembretes
        .filter(
          (l) =>
            (!filtro.corretor_id || l.corretor_id === filtro.corretor_id) &&
            (!filtro.cliente_id || l.cliente_id === filtro.cliente_id) &&
            (!filtro.status || l.status === filtro.status)
        )
        .sort((a, b) => a.data.localeCompare(b.data))
    },
    async atualizarLembrete(id, patch) {
      const l = estado.lembretes.find((x) => x.id === id)
      if (!l) return null
      Object.assign(l, patch, { atualizado_em: agoraIso() })
      await persistir()
      return l
    },

    async adicionarImovelInteresse(clienteId, codigo, origem) {
      const existente = estado.imoveis_interesse.find((i) => i.cliente_id === clienteId && i.codigo_imovel === codigo)
      if (existente) return existente
      const item: ImovelInteresse = { id: novoId(), cliente_id: clienteId, codigo_imovel: codigo, origem, criado_em: agoraIso() }
      estado.imoveis_interesse.push(item)
      await persistir()
      return item
    },
    async listarImoveisInteresse(clienteId) {
      return estado.imoveis_interesse.filter((i) => i.cliente_id === clienteId)
    },

    async obterConfig(chave) {
      return estado.config[chave] ?? null
    },
    async salvarConfig(chave, valor) {
      estado.config[chave] = valor
      await persistir()
    },

    // --- ponte do WhatsApp ---
    async obterEstadoWhatsapp(corretorId) {
      return (estado.whatsapp_estado ?? []).find((e) => e.corretor_id === corretorId) ?? null
    },
    async salvarEstadoWhatsapp(corretorId, patch: PatchEstadoWhatsapp) {
      estado.whatsapp_estado = estado.whatsapp_estado ?? []
      let atual = estado.whatsapp_estado.find((e) => e.corretor_id === corretorId)
      if (!atual) {
        atual = {
          corretor_id: corretorId,
          status: 'desconectado',
          qr: null,
          numero: null,
          detalhe: null,
          comando: null,
          comando_em: null,
          diagnostico: null,
          atualizado_em: agoraIso(),
        }
        estado.whatsapp_estado.push(atual)
      }
      Object.assign(atual, patch, { atualizado_em: agoraIso() })
      await persistir()
      return atual
    },
    async obterSessaoWhatsapp(corretorId) {
      return (estado.whatsapp_sessao ?? {})[String(corretorId)] ?? null
    },
    async salvarSessaoWhatsapp(corretorId, dados) {
      estado.whatsapp_sessao = estado.whatsapp_sessao ?? {}
      estado.whatsapp_sessao[String(corretorId)] = dados
      await persistir()
    },
    async apagarSessaoWhatsapp(corretorId) {
      if (estado.whatsapp_sessao) delete estado.whatsapp_sessao[String(corretorId)]
      await persistir()
    },
    async registrarMensagensWhatsapp(corretorId, mensagens, opcoes = {}) {
      estado.whatsapp_chats = estado.whatsapp_chats ?? []
      estado.whatsapp_mensagens = estado.whatsapp_mensagens ?? []
      const meuNome = opcoes.meuNome?.trim() || null
      let novas = 0
      for (const m of mensagens) {
        // nome vindo de mensagem minha é o meu nome, não o do contato
        const nomeValido = m.nome && m.nome !== meuNome && m.direcao === 'entrada' ? m.nome : null
        let chat = estado.whatsapp_chats.find((c) => c.corretor_id === corretorId && c.wa_chat_id === m.wa_chat_id)
        if (!chat) {
          chat = {
            id: novoId(),
            corretor_id: corretorId,
            wa_chat_id: m.wa_chat_id,
            nome: nomeValido,
            telefone: normalizarTelefone(m.wa_chat_id.split('@')[0]),
            cliente_id: null,
            total_mensagens: 0,
            ultima_mensagem_em: null,
            ultimo_texto: null,
            arquivado: false,
            analisado_em: null,
            mensagens_analisadas: 0,
            criado_em: agoraIso(),
          }
          estado.whatsapp_chats.push(chat)
        }
        // arquivada = ignorada: contato pessoal não ocupa banco nem análise
        if (chat.arquivado) continue
        if (estado.whatsapp_mensagens.some((x) => x.chat_id === chat!.id && x.wa_id === m.wa_id)) continue
        estado.whatsapp_mensagens.push({
          id: novoId(),
          chat_id: chat.id,
          corretor_id: corretorId,
          wa_id: m.wa_id,
          direcao: m.direcao,
          autor: m.autor,
          texto: m.texto,
          data: m.data,
          criado_em: agoraIso(),
        })
        novas++
        chat.total_mensagens++
        if (!chat.ultima_mensagem_em || m.data > chat.ultima_mensagem_em) {
          chat.ultima_mensagem_em = m.data
          chat.ultimo_texto = m.texto.slice(0, 160)
        }
        // conserta conversa batizada com o meu nome por engano
        if (meuNome && chat.nome === meuNome) chat.nome = null
        if (nomeValido && !chat.nome) chat.nome = nomeValido
      }
      if (novas) await persistir()
      return novas
    },
    async renomearChatsWhatsapp(corretorId, contatos, meuNome) {
      let n = 0
      for (const c of contatos) {
        const nome = c.nome?.trim()
        if (!nome || (meuNome && nome === meuNome.trim())) continue
        const chat = (estado.whatsapp_chats ?? []).find((x) => x.corretor_id === corretorId && x.wa_chat_id === c.wa_chat_id)
        if (!chat || chat.nome === nome) continue
        chat.nome = nome
        n++
      }
      if (n) await persistir()
      return n
    },
    async listarChatsWhatsapp(corretorId, incluirArquivados = false) {
      return (estado.whatsapp_chats ?? [])
        .filter((c) => c.corretor_id === corretorId && (incluirArquivados || !c.arquivado))
        .sort((a, b) => (b.ultima_mensagem_em ?? '').localeCompare(a.ultima_mensagem_em ?? ''))
        .slice(0, LIMITE_LISTA_CHATS)
    },
    async obterChatWhatsapp(id) {
      return (estado.whatsapp_chats ?? []).find((c) => c.id === id) ?? null
    },
    async listarMensagensDoChat(chatId, limite = 500) {
      return (estado.whatsapp_mensagens ?? [])
        .filter((m) => m.chat_id === chatId)
        .sort((a, b) => a.data.localeCompare(b.data))
        .slice(-limite)
    },
    async atualizarChatWhatsapp(id, patch) {
      const c = (estado.whatsapp_chats ?? []).find((x) => x.id === id)
      if (!c) return null
      Object.assign(c, patch)
      await persistir()
      return c
    },
    async definirComandoWhatsapp(corretorId, comando) {
      estado.whatsapp_estado = estado.whatsapp_estado ?? []
      let e = estado.whatsapp_estado.find((x) => x.corretor_id === corretorId)
      if (!e) {
        // linha criada sem pulso: atualizado_em antigo, para não passar por sinal de vida
        e = {
          corretor_id: corretorId,
          status: 'desconectado',
          qr: null,
          numero: null,
          detalhe: null,
          comando: null,
          comando_em: null,
          diagnostico: null,
          atualizado_em: new Date(0).toISOString(),
        }
        estado.whatsapp_estado.push(e)
      }
      e.comando = comando
      e.comando_em = comando ? agoraIso() : null
      await persistir()
    },
    async consumirComandoWhatsapp(corretorId) {
      const e = (estado.whatsapp_estado ?? []).find((x) => x.corretor_id === corretorId)
      if (!e?.comando) return null
      const c = e.comando
      e.comando = null
      e.comando_em = null
      await persistir()
      return c
    },
  }
  return db
}
