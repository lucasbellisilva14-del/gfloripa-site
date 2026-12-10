import { unstable_cache } from 'next/cache'

export type PropertyImage = {
  link: string
  link_thumb: string
  titulo: string
}

// Vídeo do anúncio (v6). Na prática, link é o ID do YouTube (ex.:
// "dTfL5jXCkTw"); por tolerância aceitamos também URL do YouTube ou Vimeo.
export type PropertyVideo = {
  link: string
  titulo?: string | null
  descricao?: string | null
}

// Tour 360 (v6). Nenhum imóvel o tinha preenchido em 11/2026, então o
// formato exato não foi confirmado: aceitamos lista de { link } ou de URLs.
export type PropertyTour = string | { link?: string | null; url?: string | null; titulo?: string | null }

export type Property = {
  codigo: string
  titulo_anuncio: string
  observacoes: string
  contrato: string
  tipo: string
  subtipo: string
  dormitorios: number
  suites: number
  banheiros: number
  garagens: number
  area_total: number | null
  area_privativa: number | null
  area_util: number | null
  terreno_total: string | null
  medida_terreno_total: string | null
  financiavel: number | null
  medida: string
  valor_venda: number | null
  valor_locacao: number | null
  valor_temporada: number | null
  valor_venda_visivel: boolean
  valor_locacao_visivel: boolean
  destaque: string
  latitude: number | null
  longitude: number | null
  endereco_bairro: string
  endereco_cidade: string
  endereco_estado: string
  endereco_logradouro: string
  endereco_cep: string
  imagens: PropertyImage[]
  status: string
  id_corretor: number | null
  exclusividade?: boolean | null
  // calculado no servidor da listagem: unidade de lançamento ou na planta
  lancamento?: boolean
  id_condominio?: number | null
  condominio_nome?: string | null
  data_cadastro?: string | null
  data_atualizacao?: string | null
  meta_title?: string | null
  meta_description?: string | null
  videos?: PropertyVideo[] | null
  tour360?: PropertyTour[] | PropertyTour | null
  plantas?: PropertyImage[] | null
}

export type Condominio = {
  codigo: number
  id_condominio: number
  nome: string
  tipo: string | null
  situacao: string | null
  lancamento: boolean
  fechado: boolean | null
  entrega_mes: number | string | null
  entrega_ano: number | string | null
  endereco_bairro: string | null
  endereco_cidade: string | null
  endereco_estado: string | null
  total_imoveis_disponiveis: number | null
  imagens: { link: string; titulo: string }[] | null
  observacoes: string | null
  infraestruturas: string | null
  construtora: string | null
  incorporadora: string | null
}

export type Corretor = {
  id: number
  nome: string
  creci: string
  cargo: string
  email: string
  telefone: string | null
  telefone_whatsapp: boolean | null
  telefone2: string | null
  telefone2_whatsapp: boolean | null
  avatar: string | null
}

export type PropertiesResponse = {
  total: number
  page: number
  pageSize: number
  totalPages: number
  data: Property[]
}

const API_URL = process.env.JETIMOB_API_URL
const API_KEY = process.env.JETIMOB_API_KEY

function buildUrl(path: string): string {
  return `${API_URL}/${API_KEY}${path}`
}

// Instalação só do painel (Railway, SOMENTE_PAINEL=1): o build compila o site
// inteiro, mas ninguém acessa o site por lá. Durante o build, as páginas
// estáticas (home, sitemap) buscariam todos os imóveis na Jetimob, e no
// ambiente de build do Railway essa chamada não responde a tempo e derruba
// o build. Nesse caso o build segue com listas vazias; em execução (o
// painel, Meus imóveis, imóveis de interesse) a Jetimob é consultada normal.
function semJetimobNoBuild(): boolean {
  return process.env.SOMENTE_PAINEL === '1' && process.env.NEXT_PHASE === 'phase-production-build'
}

export async function getProperties(params?: {
  page?: number
  pageSize?: number
  start?: number
}): Promise<PropertiesResponse> {
  const url = new URL(buildUrl('/imoveis'))
  url.searchParams.set('v', '6')
  if (params?.page !== undefined) url.searchParams.set('page', String(params.page))
  if (params?.pageSize !== undefined) url.searchParams.set('pageSize', String(params.pageSize))
  if (params?.start !== undefined) url.searchParams.set('start', String(params.start))

  const res = await fetch(url.toString(), { next: { revalidate: 60 } })
  if (!res.ok) throw new Error(`Jetimob API error: ${res.status}`)
  return res.json()
}

// Versão enxuta do imóvel para listagens: só os campos que os cards e
// filtros usam, com apenas a primeira foto. A resposta completa da Jetimob
// (~5 MB) estoura o limite de 2 MB do data cache do Next; a enxuta cabe.
function slimProperty(p: Property): Property {
  return {
    ...p,
    observacoes: (p.observacoes ?? '').slice(0, 300),
    imagens: p.imagens?.length ? [p.imagens[0]] : [],
    // mídia só é usada na página do imóvel, que busca o detalhe completo
    videos: undefined,
    tour360: undefined,
    plantas: undefined,
  }
}

async function fetchAllProperties(): Promise<Property[]> {
  const first = await getProperties({ page: 1, pageSize: 500 })
  const all = [...(first.data ?? [])]
  let page = first.page
  while (all.length < first.total && page < first.totalPages) {
    page += 1
    const next = await getProperties({ page, pageSize: 500 })
    if (!next.data?.length) break
    all.push(...next.data)
  }
  return all.map(slimProperty)
}

// Cache em memória (lambda quente / dev) por cima do data cache do Next.
let memCache: { data: Property[]; at: number } | null = null
const MEM_TTL_MS = 10 * 60 * 1000

const getAllPropertiesCached = unstable_cache(fetchAllProperties, ['jetimob-all-properties-v2'], {
  revalidate: 600,
})

export async function getAllProperties(): Promise<Property[]> {
  // fora do cache: o vazio do build não pode ficar guardado para a execução
  if (semJetimobNoBuild()) return []
  if (memCache && Date.now() - memCache.at < MEM_TTL_MS) return memCache.data
  const data = await getAllPropertiesCached()
  memCache = { data, at: Date.now() }
  return data
}

export async function getActivePropertyIds(): Promise<string[]> {
  if (semJetimobNoBuild()) return []
  const res = await fetch(buildUrl('/imoveis-ativos'), { next: { revalidate: 60 } })
  if (!res.ok) throw new Error(`Jetimob API error: ${res.status}`)
  return res.json()
}

// `revalidate`: segundos de cache da resposta. A página do imóvel usa 600
// (mesmo prazo do cache da página); chat, lead e painel seguem com 60.
export async function getProperty(code: string, revalidate = 60): Promise<Property | null> {
  // v=6 traz campos ausentes na versão antiga (terreno_total, medida_terreno_total)
  // e embrulha o imóvel em { data: {...} }
  const res = await fetch(buildUrl(`/imoveis/codigo/${code}?v=6`), { next: { revalidate } })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Jetimob API error: ${res.status}`)
  const body = await res.json()
  const property = body?.data ?? body
  return property && property.codigo ? property : null
}

const getCondominiosCached = unstable_cache(
  async (): Promise<Condominio[]> => {
    const res = await fetch(buildUrl('/condominios?v=6&pageSize=500'))
    if (!res.ok) throw new Error(`Jetimob API error: ${res.status}`)
    const body = await res.json()
    return body?.data ?? body ?? []
  },
  ['jetimob-condominios-v2'],
  { revalidate: 600 }
)

export async function getCondominios(): Promise<Condominio[]> {
  if (semJetimobNoBuild()) return [] // fora do cache, ver getAllProperties
  return getCondominiosCached()
}

// Empreendimentos para a vitrine: em lançamento, na planta ou em construção,
// com unidades disponíveis. Lançamentos e "na planta" primeiro.
export async function getEmpreendimentos(): Promise<Condominio[]> {
  const todos = await getCondominios()
  return todos
    .filter(
      (c) =>
        (c.total_imoveis_disponiveis ?? 0) > 0 &&
        (c.lancamento || c.situacao === 'Em construção' || c.situacao === 'Na planta')
    )
    .sort((a, b) => ordem(a) - ordem(b) || recencia(b) - recencia(a))
}

// Ordenação da vitrine: carro-chefe primeiro, depois Garopaba, depois as
// cidades vizinhas; as mais distantes ficam por último mas permanecem na
// lista. Dentro de cada grupo, os cadastrados mais recentemente primeiro.
const CARRO_CHEFE_ID = 386780 // Loteamento Mares de Garopaba

function ordem(c: Condominio): number {
  if (c.codigo === CARRO_CHEFE_ID || c.id_condominio === CARRO_CHEFE_ID) return 0
  const cidade = (c.endereco_cidade ?? '').toLowerCase()
  if (cidade.includes('garopaba')) return 1
  if (cidade.includes('paulo lopes') || cidade.includes('imbituba')) return 2
  return 3
}

function recencia(c: Condominio & { data_cadastro?: string | null }): number {
  const d = new Date(String(c.data_cadastro ?? '').replace(' ', 'T'))
  return Number.isNaN(d.getTime()) ? 0 : d.getTime()
}

function normalizar(s: string | null | undefined): string {
  return (s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

// Unidades de um empreendimento: usa o vínculo do painel (id_condominio /
// condominio_nome) e completa com heurística, já que a maioria dos anúncios
// não é vinculada ao condomínio no cadastro: nome completo citado no anúncio,
// ou núcleo do nome citado em anúncio do mesmo bairro.
export async function getUnidadesDoEmpreendimento(c: Condominio): Promise<Property[]> {
  const todas = await getAllProperties()
  const nome = normalizar(c.nome)
  let nucleo = nome
  for (const pref of ['loteamento ', 'residencial ', 'condominio ']) {
    if (nucleo.startsWith(pref)) nucleo = nucleo.slice(pref.length)
  }
  const bairro = normalizar(c.endereco_bairro)
  return todas.filter((p) => {
    if (p.id_condominio && p.id_condominio === c.id_condominio) return true
    if (p.condominio_nome && normalizar(p.condominio_nome) === nome) return true
    const texto = `${normalizar(p.titulo_anuncio)} ${normalizar(p.observacoes)}`
    if (texto.includes(nome)) return true
    if (nucleo.length >= 6 && bairro && texto.includes(nucleo) && normalizar(p.endereco_bairro) === bairro) return true
    return false
  })
}

export async function getCondominioByCodigo(codigo: string): Promise<Condominio | null> {
  const todos = await getCondominios()
  return todos.find((c) => String(c.codigo) === codigo || String(c.id_condominio) === codigo) ?? null
}

const getCorretoresCached = unstable_cache(
  async (): Promise<Corretor[]> => {
    const res = await fetch(buildUrl('/corretores'))
    if (!res.ok) throw new Error(`Jetimob API error: ${res.status}`)
    return res.json()
  },
  // chave nova: descarta a lista vazia que o build de 25/11 deixou em cache
  ['jetimob-corretores-v2'],
  { revalidate: 3600 }
)

export async function getCorretores(): Promise<Corretor[]> {
  if (semJetimobNoBuild()) return [] // fora do cache, ver getAllProperties
  return getCorretoresCached()
}

export async function getCorretorById(id: number | null): Promise<Corretor | null> {
  if (!id) return null
  const corretores = await getCorretores()
  return corretores.find((c) => c.id === id) ?? null
}

// Número de WhatsApp do corretor (só dígitos, com DDI), ou null se não tiver.
export function getCorretorWhatsapp(c: Corretor | null): string | null {
  if (!c) return null
  if (c.telefone && c.telefone_whatsapp) return c.telefone.replace(/\D/g, '')
  if (c.telefone2 && c.telefone2_whatsapp) return c.telefone2.replace(/\D/g, '')
  return null
}

export type LeadInput = {
  full_name: string
  email: string
  phone: string
  message?: string
  property_code?: string
  responsible?: string
  subject?: string
  url?: string
  gclid?: string
  utm_source?: string
  utm_medium?: string
  utm_campaign?: string
  // origem e fonte próprias (o painel usa a origem do atendimento, não a do site)
  origem_id?: string
  source?: string
}

// Cria um lead no CRM Jetimob (POST /leads/{PUBLIC_KEY}, multipart/form-data).
export async function createLead(input: LeadInput): Promise<void> {
  const publicKey = process.env.JETIMOB_PUBLIC_KEY
  const privateKey = process.env.JETIMOB_PRIVATE_KEY
  if (!publicKey || !privateKey) throw new Error('Chaves de lead da Jetimob não configuradas')

  const form = new FormData()
  form.set('full_name', input.full_name)
  form.set('email', input.email)
  // só dígitos, sem DDI: evita variantes do mesmo número no contato do CRM
  form.set('phone', input.phone.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''))
  form.set('source', input.source ?? 'Site Nagamboa')
  // Origem oficial do painel (app.jetimob.com/origens); sem ela o lead fica sem origem no CRM
  const origemId = input.origem_id ?? process.env.JETIMOB_LEAD_ORIGEM_ID
  if (origemId) form.set('prospecting_supply_id', origemId)
  if (input.message) form.set('message', input.message)
  if (input.property_code) form.set('property_code', input.property_code)
  if (input.responsible) form.set('responsible', input.responsible)
  if (input.subject) form.set('subject', input.subject)
  if (input.url) form.set('url', input.url)
  if (input.gclid) form.set('gclid', input.gclid)
  if (input.utm_source) form.set('utm_source', input.utm_source)
  if (input.utm_medium) form.set('utm_medium', input.utm_medium)
  if (input.utm_campaign) form.set('utm_campaign', input.utm_campaign)

  const res = await fetch(`https://api.jetimob.com/leads/${publicKey}`, {
    method: 'POST',
    headers: { 'Authorization-Key': privateKey },
    body: form,
  })
  if (!res.ok) throw new Error(`Jetimob lead error: ${res.status} ${await res.text().catch(() => '')}`)
}

export function formatPrice(value: number | null): string {
  if (!value) return 'Consulte'
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
}

export function getMainImage(property: Property): string {
  return property.imagens?.[0]?.link_thumb || property.imagens?.[0]?.link || ''
}
