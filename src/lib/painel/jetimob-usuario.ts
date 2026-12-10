// Quem é o corretor do painel dentro do Jetimob. A conexão do Jetimob pode
// ter sido feita com outra conta (por exemplo a do administrador, que enxerga
// os leads de todos). Por isso os filtros nunca usam "eu" às cegas: o painel
// casa o corretor com um usuário do Jetimob (e-mail, depois nome) e filtra
// por esse usuário. "eu" só quando a conta conectada é a dele.

import type { PainelDb } from './db'

export type UsuarioBruto = { id: number; name: string; email?: string | null; admin?: boolean; isAdmin?: boolean; isCurrentUser?: boolean }
export type UsuarioJetimob = { id: number; nome: string; eu: boolean }
export type IdentidadeJetimob = { usuario: UsuarioJetimob | null; conectadoComo: string | null; em: string }

const chave = (corretorId: number) => `jetimob_usuario:${corretorId}`
const VALIDADE_MS = 12 * 3_600_000
const LIGACOES = new Set(['da', 'de', 'do', 'das', 'dos', 'e'])
const palavras = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter((p) => p.length >= 2 && !LIGACOES.has(p))

// Usuário do Jetimob que é o corretor: mesmo e-mail; senão, o único cujo
// nome contém todas as palavras do nome do painel ("Lucas" ou "Lucas Belli"
// casam com "Lucas Belli da Silva"; dois candidatos não casam ninguém).
export function casarUsuario(corretor: { nome: string; email: string | null }, usuarios: UsuarioBruto[]): UsuarioBruto | null {
  const email = corretor.email?.trim().toLowerCase()
  if (email) {
    const porEmail = usuarios.find((u) => u.email?.trim().toLowerCase() === email)
    if (porEmail) return porEmail
  }
  const meu = palavras(corretor.nome)
  if (!meu.length) return null
  const candidatos = usuarios.filter((u) => {
    const deles = new Set(palavras(u.name))
    return meu.every((p) => deles.has(p))
  })
  return candidatos.length === 1 ? candidatos[0] : null
}

export function resolverIdentidade(corretor: { nome: string; email: string | null }, me: UsuarioBruto | null, usuarios: UsuarioBruto[]): IdentidadeJetimob {
  const em = new Date().toISOString()
  const conectadoComo = me?.name ?? null
  const casado = casarUsuario(corretor, usuarios)
  if (casado) return { usuario: { id: casado.id, nome: casado.name, eu: casado.id === me?.id }, conectadoComo, em }
  // conta que não é de administrador só enxerga a si mesma: é a do corretor
  if (me && !(me.isAdmin ?? me.admin)) return { usuario: { id: me.id, nome: me.name, eu: true }, conectadoComo, em }
  return { usuario: null, conectadoComo, em }
}

export const filtroResponsavel = (u: UsuarioJetimob) => (u.eu ? 'eu' : String(u.id))
export const filtroLeads = (u: UsuarioJetimob) => (u.eu ? 'somente-eu' : String(u.id))

export function avisoIdentidade(id: IdentidadeJetimob, nomePainel: string): string | null {
  if (!id.usuario) {
    return `O Jetimob está conectado com a conta de ${id.conectadoComo ?? 'outra pessoa'} e não achei ${nomePainel} entre os usuários de lá (confira nome e e-mail na Equipe). Para não misturar carteiras, nada do Jetimob aparece até isso ser resolvido.`
  }
  if (!id.usuario.eu) return `Jetimob conectado com a conta de ${id.conectadoComo}; mostrando só o que é de ${id.usuario.nome}.`
  return null
}

export async function identidadeJetimob(db: PainelDb, corretorId: number, forcar = false): Promise<IdentidadeJetimob> {
  if (!forcar) {
    const bruto = await db.obterConfig(chave(corretorId)).catch(() => null)
    if (bruto) {
      try {
        const guardada = JSON.parse(bruto) as IdentidadeJetimob
        if (Date.now() - Date.parse(guardada.em) < VALIDADE_MS) return guardada
      } catch {
        // refaz abaixo
      }
    }
  }
  const corretor = await db.obterCorretor(corretorId)
  const { me, usuarios } = await lerUsuarios(db, corretorId)
  const id = resolverIdentidade({ nome: corretor?.nome ?? '', email: corretor?.email ?? null }, me, usuarios)
  if (me) await db.salvarConfig(chave(corretorId), JSON.stringify(id)).catch(() => undefined)
  return id
}

// Recursos jetimob://me e jetimob://usuarios; se o servidor recusar, as
// ferramentas: a agenda com "eu" diz quem está conectado e a lista de leads
// traz os responsáveis possíveis (sem e-mail; aí casa pelo nome).
async function lerUsuarios(db: PainelDb, corretorId: number): Promise<{ me: UsuarioBruto | null; usuarios: UsuarioBruto[] }> {
  const { lerRecursos, usarFerramentas } = await import('./jetimob-mcp')
  try {
    const [me, usuarios] = await lerRecursos(db, corretorId, ['jetimob://me', 'jetimob://usuarios'])
    if (me && Array.isArray(usuarios) && usuarios.length) return { me: me as UsuarioBruto, usuarios: usuarios as UsuarioBruto[] }
  } catch (err) {
    console.error('[painel] usuários do Jetimob (recursos)', err)
  }
  return usarFerramentas(db, corretorId, async (ferramenta) => {
    const lerJson = (t: string, e: unknown) => {
      if (e) return e
      try {
        return JSON.parse(t)
      } catch {
        return null
      }
    }
    const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
    const ra = await ferramenta('atividades_listar', { start: hoje, end: hoje, attributed_to: 'eu' })
    const pessoa = ((lerJson(ra.texto, ra.estruturado) as { persons?: { id: number; name: string }[] } | null)?.persons ?? [])[0]
    // sem saber se é administrador: trata como se fosse (sem par, nada aparece)
    const me: UsuarioBruto | null = pessoa ? { id: pessoa.id, name: pessoa.name, isAdmin: true } : null
    const rl = await ferramenta('leads_listar', { status: '1', page: 1 })
    const resp = ((lerJson(rl.texto, rl.estruturado) as { responsibles?: { id: number | string; name: string }[] } | null)?.responsibles ?? [])
    const usuarios: UsuarioBruto[] = resp
      .filter((r) => typeof r.id === 'number')
      .map((r) => ({ id: r.id as number, name: r.name.replace(/\s*\([^)]*\)\s*$/, '') }))
    if (me && !usuarios.some((x) => x.id === me.id)) usuarios.push(me)
    return { me, usuarios }
  })
}

// Responsável para criar algo no Jetimob em nome do corretor.
export async function responsavelParaCriar(db: PainelDb, corretorId: number): Promise<string> {
  const id = await identidadeJetimob(db, corretorId)
  if (!id.usuario) throw new Error(avisoIdentidade(id, 'você') ?? 'Não identifiquei você no Jetimob.')
  return filtroResponsavel(id.usuario)
}
