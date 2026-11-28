import type { MetadataRoute } from 'next'
import { getAllProperties, getEmpreendimentos, type Property } from '@/lib/jetimob'
import { GUIAS } from '@/lib/guias'

const SITE_URL = 'https://www.nagamboaimoveis.com.br'

// Data de atualização vinda da Jetimob ("2026-09-29 18:15:36"); se não vier,
// usa a data do build.
function lastModified(property: Property): Date {
  if (property.data_atualizacao) {
    const parsed = new Date(property.data_atualizacao.replace(' ', 'T'))
    if (!Number.isNaN(parsed.getTime())) return parsed
  }
  return new Date()
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const fixas: MetadataRoute.Sitemap = [
    { url: SITE_URL, lastModified: new Date(), changeFrequency: 'daily', priority: 1 },
    { url: `${SITE_URL}/imoveis`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.9 },
    { url: `${SITE_URL}/sobre`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.5 },
    { url: `${SITE_URL}/empreendimentos`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.8 },
    { url: `${SITE_URL}/guias`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.6 },
    { url: `${SITE_URL}/anuncie-seu-imovel`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.6 },
  ]

  const guias: MetadataRoute.Sitemap = GUIAS.map((g) => ({
    url: `${SITE_URL}/guias/${g.slug}`,
    lastModified: new Date(`${g.atualizadoEm}T12:00:00-03:00`),
    changeFrequency: 'monthly',
    priority: 0.6,
  }))

  let properties: Property[] = []
  try {
    properties = await getAllProperties()
  } catch {
    properties = []
  }

  const imoveis: MetadataRoute.Sitemap = properties.map((p) => ({
    url: `${SITE_URL}/imovel/${p.codigo}`,
    lastModified: lastModified(p),
    changeFrequency: 'weekly',
    priority: 0.7,
  }))

  let empreendimentos: MetadataRoute.Sitemap = []
  try {
    empreendimentos = (await getEmpreendimentos()).map((c) => ({
      url: `${SITE_URL}/empreendimento/${c.codigo}`,
      lastModified: new Date(),
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    }))
  } catch {
    empreendimentos = []
  }

  return [...fixas, ...guias, ...empreendimentos, ...imoveis]
}
