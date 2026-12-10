// Adaptador Supabase via PostgREST (REST), sem SDK: o projeto evita
// dependências novas e a API REST cobre tudo que o painel precisa.
// Usa a service role key: esta camada só roda no servidor, atrás do login.

import type { PainelDb, PatchEstadoWhatsapp } from './db'
import { LIMITE_LISTA_CHATS, normalizarTelefone, ordenarClientes } from './db'
import type { Analise, ChatWhatsapp, Cliente, ComandoWhatsapp, Conversa, Corretor, EstadoWhatsapp, ImovelInteresse, Lembrete, MensagemRecebida, MensagemWhatsapp } from './tipos'
import { MARCA_TEXTO_APAGADO } from './tipos'

type Linha = Record<string, unknown>

function cabecalhos(extra?: Record<string, string>): Record<string, string> {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? ''
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    ...extra,
  }
}

async function rest<T>(
  tabela: string,
  init: RequestInit & { query?: string; retorno?: boolean; prefer?: string } = {}
): Promise<T> {
  const base = (process.env.SUPABASE_URL ?? '').replace(/\/$/, '')
  const url = `${base}/rest/v1/${tabela}${init.query ? `?${init.query}` : ''}`
  const prefer = init.prefer ?? (init.retorno === false ? 'return=minimal' : 'return=representation')
  const res = await fetch(url, {
    ...init,
    headers: cabecalhos({ Prefer: prefer }),
    cache: 'no-store',
  })
  if (!res.ok) {
    throw new Error(`Supabase ${init.method ?? 'GET'} ${tabela}: ${res.status} ${await res.text().catch(() => '')}`)
  }
  if (res.status === 204 || init.retorno === false) return undefined as T
  return (await res.json()) as T
}

const q = (v: string | number) => encodeURIComponent(String(v))

function paraAnalise(l: Linha): Analise {
  return {
    ...(l as unknown as Analise),
    resultado: typeof l.resultado === 'string' ? JSON.parse(l.resultado) : (l.resultado as Analise['resultado']),
    custo_usd: Number(l.custo_usd ?? 0),
  }
}

type CorretorLinha = Omit<Corretor, 'tem_senha' | 'tem_token_whatsapp'> & { senha_hash: string | null; whatsapp_token: string | null }

const COLUNAS_CORRETOR = 'id,usuario,nome,email,papel,jetimob_id,ativo,whatsapp_ponte_url,criado_em,atualizado_em'

function paraCorretor(l: CorretorLinha): Corretor {
  const { senha_hash, whatsapp_token, ...resto } = l
  return { ...resto, tem_senha: Boolean(senha_hash), tem_token_whatsapp: Boolean(whatsapp_token), whatsapp_ponte_url: l.whatsapp_ponte_url ?? null }
}

export function criarDbSupabase(): PainelDb {
  return {
    modo: 'supabase',

    async listarCorretores() {
      const linhas = await rest<CorretorLinha[]>('corretores', { query: `select=${COLUNAS_CORRETOR},senha_hash,whatsapp_token&order=nome.asc` })
      return linhas.map(paraCorretor)
    },
    async obterCorretorPorTokenWhatsapp(token) {
      const linhas = await rest<CorretorLinha[]>('corretores', {
        query: `select=${COLUNAS_CORRETOR},senha_hash,whatsapp_token&whatsapp_token=eq.${q(token)}&limit=1`,
      })
      return linhas[0] ? paraCorretor(linhas[0]) : null
    },
    async obterPonteDoCorretor(id) {
      const linhas = await rest<{ whatsapp_token: string | null; whatsapp_ponte_url: string | null }[]>('corretores', {
        query: `select=whatsapp_token,whatsapp_ponte_url&id=eq.${q(id)}&limit=1`,
      })
      return { token: linhas[0]?.whatsapp_token ?? null, url: linhas[0]?.whatsapp_ponte_url?.trim().replace(/\/$/, '') || null }
    },
    async obterCorretor(id) {
      const linhas = await rest<CorretorLinha[]>('corretores', { query: `select=${COLUNAS_CORRETOR},senha_hash,whatsapp_token&id=eq.${q(id)}&limit=1` })
      return linhas[0] ? paraCorretor(linhas[0]) : null
    },
    async obterCorretorPorUsuario(usuario) {
      const linhas = await rest<CorretorLinha[]>('corretores', {
        query: `select=${COLUNAS_CORRETOR},senha_hash,whatsapp_token&usuario=eq.${q(usuario.trim().toLowerCase())}&limit=1`,
      })
      return linhas[0] ? { ...paraCorretor(linhas[0]), senha_hash: linhas[0].senha_hash } : null
    },
    async criarCorretor(input) {
      let id = input.id
      if (!id) {
        // ids internos a partir de 1001; o gestor padrão (id do Jetimob) fica fora da conta
        const topo = await rest<{ id: number }[]>('corretores', { query: 'select=id&id=lt.1000000&order=id.desc&limit=1' })
        id = Math.max(1000, topo[0]?.id ?? 0) + 1
      }
      const linhas = await rest<CorretorLinha[]>('corretores', {
        method: 'POST',
        body: JSON.stringify({
          id,
          usuario: input.usuario.trim().toLowerCase(),
          nome: input.nome.trim(),
          email: input.email ?? null,
          papel: input.papel ?? 'corretor',
          jetimob_id: input.jetimob_id ?? null,
          senha_hash: input.senha_hash,
        }),
      })
      return paraCorretor(linhas[0])
    },
    async atualizarCorretor(id, patch) {
      const linhas = await rest<CorretorLinha[]>('corretores', {
        method: 'PATCH',
        query: `id=eq.${q(id)}`,
        body: JSON.stringify({ ...patch, atualizado_em: new Date().toISOString() }),
      })
      return linhas[0] ? paraCorretor(linhas[0]) : null
    },

    async listarClientes(corretorId) {
      const filtro = corretorId ? `&corretor_id=eq.${q(corretorId)}` : ''
      const linhas = await rest<Cliente[]>('clientes', { query: `select=*${filtro}&order=atualizado_em.desc` })
      return ordenarClientes(linhas)
    },
    async obterCliente(id) {
      const linhas = await rest<Cliente[]>('clientes', { query: `select=*&id=eq.${q(id)}&limit=1` })
      return linhas[0] ?? null
    },
    async buscarClientePorTelefone(telefone, corretorId) {
      const t = normalizarTelefone(telefone)
      if (!t) return null
      const linhas = await rest<Cliente[]>('clientes', {
        query: `select=*&corretor_id=eq.${q(corretorId)}&telefone_normalizado=eq.${q(t)}&limit=1`,
      })
      return linhas[0] ?? null
    },
    async buscarClientePorNome(nome, corretorId) {
      const n = nome.trim()
      if (!n) return null
      const linhas = await rest<Cliente[]>('clientes', {
        query: `select=*&corretor_id=eq.${q(corretorId)}&nome=ilike.${q(n)}&limit=1`,
      })
      return linhas[0] ?? null
    },
    async criarCliente(input) {
      const linhas = await rest<Cliente[]>('clientes', {
        method: 'POST',
        body: JSON.stringify({
          corretor_id: input.corretor_id,
          nome: input.nome.trim() || 'Cliente sem nome',
          telefone: input.telefone ?? null,
          telefone_normalizado: normalizarTelefone(input.telefone),
          email: input.email ?? null,
          tipo: input.tipo ?? 'indefinido',
          tipo_origem: input.tipo_origem ?? 'ia',
          origem: input.origem ?? null,
        }),
      })
      return linhas[0]
    },
    async limparDadosAntigos(antesIso, marcador) {
      const conversas = await rest<{ id: string }[]>('conversas', {
        method: 'PATCH',
        query: `select=id&criado_em=lt.${q(antesIso)}&texto=not.like.${q(`${MARCA_TEXTO_APAGADO}*`)}`,
        body: JSON.stringify({ texto: marcador }),
      })
      const mensagens = await rest<{ id: string }[]>('whatsapp_mensagens', {
        method: 'DELETE',
        query: `select=id&data=lt.${q(antesIso)}`,
      })
      return { conversas: conversas.length, mensagens: mensagens.length }
    },
    async mesclarClientes(origemId, destinoId, patchDestino) {
      const destinoExiste = await rest<{ id: string }[]>('clientes', { query: `select=id&id=eq.${q(destinoId)}&limit=1` })
      if (!destinoExiste.length) return null
      const mover = JSON.stringify({ cliente_id: destinoId })
      for (const tabela of ['conversas', 'analises', 'lembretes', 'whatsapp_chats']) {
        await rest(tabela, { method: 'PATCH', query: `cliente_id=eq.${q(origemId)}`, retorno: false, body: mover })
      }
      // imóveis de interesse têm unicidade (cliente, código): apaga os repetidos antes de mover
      const doDestino = await rest<{ codigo_imovel: string }[]>('imoveis_interesse', { query: `select=codigo_imovel&cliente_id=eq.${q(destinoId)}` })
      for (const { codigo_imovel } of doDestino) {
        await rest('imoveis_interesse', { method: 'DELETE', query: `cliente_id=eq.${q(origemId)}&codigo_imovel=eq.${q(codigo_imovel)}`, retorno: false })
      }
      await rest('imoveis_interesse', { method: 'PATCH', query: `cliente_id=eq.${q(origemId)}`, retorno: false, body: mover })
      await rest('clientes', { method: 'DELETE', query: `id=eq.${q(origemId)}`, retorno: false })
      return this.atualizarCliente(destinoId, patchDestino)
    },
    async atualizarCliente(id, patch) {
      const corpo: Linha = { ...patch, atualizado_em: new Date().toISOString() }
      if ('telefone' in patch) corpo.telefone_normalizado = normalizarTelefone(patch.telefone)
      const linhas = await rest<Cliente[]>('clientes', { method: 'PATCH', query: `id=eq.${q(id)}`, body: JSON.stringify(corpo) })
      return linhas[0] ?? null
    },

    async criarConversa(input) {
      const linhas = await rest<Conversa[]>('conversas', { method: 'POST', body: JSON.stringify({ ...input, nome_arquivo: input.nome_arquivo ?? null }) })
      return linhas[0]
    },
    async obterConversa(id) {
      const linhas = await rest<Conversa[]>('conversas', { query: `select=*&id=eq.${q(id)}&limit=1` })
      return linhas[0] ?? null
    },
    async listarConversasDoCliente(clienteId) {
      return rest<Conversa[]>('conversas', { query: `select=*&cliente_id=eq.${q(clienteId)}&order=data_conversa.desc` })
    },

    async criarAnalise(input) {
      const linhas = await rest<Linha[]>('analises', { method: 'POST', body: JSON.stringify(input) })
      return paraAnalise(linhas[0])
    },
    async obterAnalise(id) {
      const linhas = await rest<Linha[]>('analises', { query: `select=*&id=eq.${q(id)}&limit=1` })
      return linhas[0] ? paraAnalise(linhas[0]) : null
    },
    async listarAnalisesDoCliente(clienteId) {
      const linhas = await rest<Linha[]>('analises', { query: `select=*&cliente_id=eq.${q(clienteId)}&order=criado_em.desc` })
      return linhas.map(paraAnalise)
    },
    async listarAnalisesRecentes(corretorId, limite) {
      const filtro = corretorId ? `&corretor_id=eq.${q(corretorId)}` : ''
      const linhas = await rest<Linha[]>('analises', {
        query: `select=*${filtro}&order=criado_em.desc&limit=${q(limite)}`,
      })
      return linhas.map(paraAnalise)
    },
    async contarAnalisesDesde(corretorId, desdeIso) {
      const filtro = corretorId ? `&corretor_id=eq.${q(corretorId)}` : ''
      const linhas = await rest<{ id: string }[]>('analises', {
        query: `select=id${filtro}&criado_em=gte.${q(desdeIso)}`,
      })
      return linhas.length
    },

    async criarLembrete(input) {
      const linhas = await rest<Lembrete[]>('lembretes', {
        method: 'POST',
        body: JSON.stringify({ ...input, cliente_id: input.cliente_id ?? null, descricao: input.descricao ?? null, analise_id: input.analise_id ?? null, status: 'pendente' }),
      })
      return linhas[0]
    },
    async listarLembretes(filtro) {
      const partes = ['select=*']
      if (filtro.corretor_id) partes.push(`corretor_id=eq.${q(filtro.corretor_id)}`)
      if (filtro.cliente_id) partes.push(`cliente_id=eq.${q(filtro.cliente_id)}`)
      if (filtro.status) partes.push(`status=eq.${q(filtro.status)}`)
      partes.push('order=data.asc')
      return rest<Lembrete[]>('lembretes', { query: partes.join('&') })
    },
    async atualizarLembrete(id, patch) {
      const linhas = await rest<Lembrete[]>('lembretes', {
        method: 'PATCH',
        query: `id=eq.${q(id)}`,
        body: JSON.stringify({ ...patch, atualizado_em: new Date().toISOString() }),
      })
      return linhas[0] ?? null
    },

    async adicionarImovelInteresse(clienteId, codigo, origem) {
      const existentes = await rest<ImovelInteresse[]>('imoveis_interesse', {
        query: `select=*&cliente_id=eq.${q(clienteId)}&codigo_imovel=eq.${q(codigo)}&limit=1`,
      })
      if (existentes[0]) return existentes[0]
      const linhas = await rest<ImovelInteresse[]>('imoveis_interesse', {
        method: 'POST',
        body: JSON.stringify({ cliente_id: clienteId, codigo_imovel: codigo, origem }),
      })
      return linhas[0]
    },
    async listarImoveisInteresse(clienteId) {
      return rest<ImovelInteresse[]>('imoveis_interesse', { query: `select=*&cliente_id=eq.${q(clienteId)}&order=criado_em.desc` })
    },

    async obterConfig(chave) {
      const linhas = await rest<{ valor: string }[]>('painel_config', { query: `select=valor&chave=eq.${q(chave)}&limit=1` })
      return linhas[0]?.valor ?? null
    },
    async salvarConfig(chave, valor, corretor) {
      // upsert pela chave primária
      await fetch(`${(process.env.SUPABASE_URL ?? '').replace(/\/$/, '')}/rest/v1/painel_config`, {
        method: 'POST',
        headers: cabecalhos({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
        body: JSON.stringify({ chave, valor, atualizado_por: corretor?.id ?? null, atualizado_em: new Date().toISOString() }),
      }).then((res) => {
        if (!res.ok) throw new Error(`Supabase upsert painel_config: ${res.status}`)
      })
    },

    // --- ponte do WhatsApp ---
    async obterEstadoWhatsapp(corretorId) {
      const linhas = await rest<EstadoWhatsapp[]>('whatsapp_estado', {
        query: `select=*&corretor_id=eq.${q(corretorId)}&limit=1`,
      })
      return linhas[0] ?? null
    },
    async salvarEstadoWhatsapp(corretorId, patch: PatchEstadoWhatsapp) {
      const atual = await this.obterEstadoWhatsapp(corretorId)
      const corpo = {
        corretor_id: corretorId,
        status: patch.status ?? atual?.status ?? 'desconectado',
        qr: patch.qr !== undefined ? patch.qr : (atual?.qr ?? null),
        numero: patch.numero !== undefined ? patch.numero : (atual?.numero ?? null),
        detalhe: patch.detalhe !== undefined ? patch.detalhe : (atual?.detalhe ?? null),
        diagnostico: patch.diagnostico !== undefined ? patch.diagnostico : (atual?.diagnostico ?? null),
        // comando não entra no upsert do estado: tem rotas próprias
        comando: atual?.comando ?? null,
        comando_em: atual?.comando_em ?? null,
        atualizado_em: new Date().toISOString(),
      }
      const linhas = await rest<EstadoWhatsapp[]>('whatsapp_estado', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=representation',
        body: JSON.stringify(corpo),
      })
      return linhas[0] ?? (corpo as EstadoWhatsapp)
    },
    async obterSessaoWhatsapp(corretorId) {
      const linhas = await rest<{ dados: unknown }[]>('whatsapp_sessao', {
        query: `select=dados&corretor_id=eq.${q(corretorId)}&limit=1`,
      })
      return linhas[0]?.dados ?? null
    },
    async salvarSessaoWhatsapp(corretorId, dados) {
      await rest('whatsapp_sessao', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=minimal',
        retorno: false,
        body: JSON.stringify({ corretor_id: corretorId, dados, atualizado_em: new Date().toISOString() }),
      })
    },
    async apagarSessaoWhatsapp(corretorId) {
      await rest('whatsapp_sessao', { method: 'DELETE', query: `corretor_id=eq.${q(corretorId)}`, retorno: false })
    },
    async registrarMensagensWhatsapp(corretorId, mensagens, opcoes = {}) {
      const meuNome = opcoes.meuNome?.trim() || null
      // nome válido para batizar a conversa: só de mensagem da outra pessoa
      const nomeValido = (m: MensagemRecebida) => (m.nome && m.nome !== meuNome && m.direcao === 'entrada' ? m.nome : null)
      const porChat = new Map<string, MensagemRecebida[]>()
      for (const m of mensagens) {
        const lista = porChat.get(m.wa_chat_id) ?? []
        lista.push(m)
        porChat.set(m.wa_chat_id, lista)
      }
      let novas = 0
      for (const [waChatId, lista] of porChat) {
        const achados = await rest<ChatWhatsapp[]>('whatsapp_chats', {
          query: `select=*&corretor_id=eq.${q(corretorId)}&wa_chat_id=eq.${q(waChatId)}&limit=1`,
        })
        let chat = achados[0]
        if (!chat) {
          const criados = await rest<ChatWhatsapp[]>('whatsapp_chats', {
            method: 'POST',
            body: JSON.stringify({
              corretor_id: corretorId,
              wa_chat_id: waChatId,
              nome: lista.map(nomeValido).find(Boolean) ?? null,
              telefone: normalizarTelefone(waChatId.split('@')[0]),
            }),
          })
          chat = criados[0]
        }
        if (!chat) continue
        // arquivada = ignorada: contato pessoal não ocupa banco nem análise
        if (chat.arquivado) continue
        // ignore-duplicates: mensagem repetida (mesmo wa_id) não é inserida de novo
        const inseridas = await rest<MensagemWhatsapp[]>('whatsapp_mensagens', {
          method: 'POST',
          query: 'on_conflict=chat_id,wa_id',
          prefer: 'resolution=ignore-duplicates,return=representation',
          body: JSON.stringify(
            lista.map((m) => ({
              chat_id: chat.id,
              corretor_id: corretorId,
              wa_id: m.wa_id,
              direcao: m.direcao,
              autor: m.autor,
              texto: m.texto,
              data: m.data,
            }))
          ),
        })
        // conserta conversa batizada com o meu nome por engano, mesmo sem mensagem nova
        const nomeAtual = meuNome && chat.nome === meuNome ? null : chat.nome
        const nomeNovo = nomeAtual ?? lista.map(nomeValido).find(Boolean) ?? null
        if (!inseridas.length) {
          if (nomeNovo !== chat.nome) {
            await rest('whatsapp_chats', { method: 'PATCH', query: `id=eq.${q(chat.id)}`, retorno: false, body: JSON.stringify({ nome: nomeNovo }) })
          }
          continue
        }
        novas += inseridas.length
        const maisRecente = inseridas.reduce((a, b) => (a.data > b.data ? a : b))
        const nome = nomeNovo
        await rest('whatsapp_chats', {
          method: 'PATCH',
          query: `id=eq.${q(chat.id)}`,
          retorno: false,
          // mensagem antiga (histórico recuperado ao parear) não troca a prévia
          body: JSON.stringify({
            total_mensagens: chat.total_mensagens + inseridas.length,
            ...(!chat.ultima_mensagem_em || maisRecente.data > chat.ultima_mensagem_em
              ? { ultima_mensagem_em: maisRecente.data, ultimo_texto: maisRecente.texto.slice(0, 160) }
              : {}),
            nome,
          }),
        })
      }
      return novas
    },
    async renomearChatsWhatsapp(corretorId, contatos, meuNome) {
      let n = 0
      for (const c of contatos) {
        const nome = c.nome?.trim()
        if (!nome || (meuNome && nome === meuNome.trim())) continue
        const linhas = await rest<{ id: string }[]>('whatsapp_chats', {
          method: 'PATCH',
          query: `corretor_id=eq.${q(corretorId)}&wa_chat_id=eq.${q(c.wa_chat_id)}&nome=neq.${q(nome)}`,
          body: JSON.stringify({ nome }),
        })
        n += linhas.length
      }
      return n
    },
    async listarChatsWhatsapp(corretorId, incluirArquivados = false) {
      const filtro = incluirArquivados ? '' : '&arquivado=is.false'
      return rest<ChatWhatsapp[]>('whatsapp_chats', {
        query: `select=*&corretor_id=eq.${q(corretorId)}${filtro}&order=ultima_mensagem_em.desc.nullslast&limit=${LIMITE_LISTA_CHATS}`,
      })
    },
    async obterChatWhatsapp(id) {
      const linhas = await rest<ChatWhatsapp[]>('whatsapp_chats', { query: `select=*&id=eq.${q(id)}&limit=1` })
      return linhas[0] ?? null
    },
    async listarMensagensDoChat(chatId, limite = 500) {
      return rest<MensagemWhatsapp[]>('whatsapp_mensagens', {
        query: `select=*&chat_id=eq.${q(chatId)}&order=data.asc&limit=${q(limite)}`,
      })
    },
    async atualizarChatWhatsapp(id, patch) {
      const linhas = await rest<ChatWhatsapp[]>('whatsapp_chats', {
        method: 'PATCH',
        query: `id=eq.${q(id)}`,
        body: JSON.stringify(patch),
      })
      return linhas[0] ?? null
    },
    async definirComandoWhatsapp(corretorId, comando) {
      // garante a linha sem tocar em atualizado_em (que é o pulso do serviço):
      // insere só se não existir, com data antiga para não valer como sinal de vida
      await rest('whatsapp_estado', {
        method: 'POST',
        prefer: 'resolution=ignore-duplicates,return=minimal',
        retorno: false,
        body: JSON.stringify({ corretor_id: corretorId, status: 'desconectado', atualizado_em: new Date(0).toISOString() }),
      })
      await rest('whatsapp_estado', {
        method: 'PATCH',
        query: `corretor_id=eq.${q(corretorId)}`,
        retorno: false,
        body: JSON.stringify({ comando, comando_em: comando ? new Date().toISOString() : null }),
      })
    },
    async consumirComandoWhatsapp(corretorId) {
      // lê e limpa na mesma operação: só limpa se ainda for o mesmo comando,
      // então duas instâncias do serviço não executam o mesmo pedido
      const linhas = await rest<{ comando: ComandoWhatsapp | null }[]>('whatsapp_estado', {
        query: `select=comando&corretor_id=eq.${q(corretorId)}&limit=1`,
      })
      const comando = linhas[0]?.comando ?? null
      if (!comando) return null
      const limpas = await rest<{ corretor_id: number }[]>('whatsapp_estado', {
        method: 'PATCH',
        query: `corretor_id=eq.${q(corretorId)}&comando=eq.${q(comando)}`,
        body: JSON.stringify({ comando: null, comando_em: null }),
      })
      return limpas.length ? comando : null
    },
  }
}
