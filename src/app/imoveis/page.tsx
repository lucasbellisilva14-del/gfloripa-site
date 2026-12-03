import type { Metadata } from 'next'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import ImoveisBrowser from '@/components/ImoveisBrowser'
import { getAllProperties, getEmpreendimentos, getUnidadesDoEmpreendimento, type Property } from '@/lib/jetimob'
import { paraVitrine } from '@/lib/vitrine'

export const metadata: Metadata = {
  title: 'Imóveis à venda e aluguel em Garopaba e Praia da Gamboa | Nagamboa Imóveis',
  description:
    'Casas, apartamentos e terrenos à venda, para alugar e temporada em Garopaba, Praia da Gamboa e região. Filtre por cidade, bairro, tipo e preço.',
  alternates: { canonical: 'https://www.nagamboaimoveis.com.br/imoveis' },
}

export default async function ImoveisPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>
}) {
  const params = await searchParams

  let todos: Property[] = []
  let error = false
  try {
    const brutos = await getAllProperties()
    // Lançamento = unidade de um empreendimento da vitrine de lançamentos ou
    // imóvel na planta. "Em construção" sozinho não basta: muitos são obras
    // avulsas (ex. comercial de um proprietário), não lançamentos.
    const lancamentos = new Set<string>()
    for (const p of brutos) if ((p.status ?? '').toLowerCase() === 'na planta') lancamentos.add(p.codigo)
    try {
      const emps = await getEmpreendimentos()
      const unidades = await Promise.all(emps.map((c) => getUnidadesDoEmpreendimento(c).catch(() => [])))
      for (const lista of unidades) for (const u of lista) lancamentos.add(u.codigo)
    } catch {
      // sem a lista de empreendimentos, fica só o "na planta"
    }
    todos = brutos.map((p) => ({ ...paraVitrine(p), lancamento: lancamentos.has(p.codigo) }))
  } catch {
    error = true
  }

  return (
    <div style={{ background: '#0A1430', minHeight: '100vh', fontFamily: "'Jost',sans-serif", color: '#fff' }}>
      <Header />
      {error ? (
        <div className="sect" style={{ padding: '80px 48px', textAlign: 'center' }}>
          <h1 style={{ fontFamily: "'Marcellus',serif", fontSize: 28, marginBottom: 12 }}>Não foi possível carregar os imóveis</h1>
          <p style={{ fontSize: 15, color: 'rgba(255,255,255,.65)' }}>
            Tivemos um problema ao conectar com nossa base de imóveis. Aguarde um instante e tente novamente.
          </p>
        </div>
      ) : (
        <ImoveisBrowser todos={todos} initial={params} />
      )}
      <Footer />
    </div>
  )
}
