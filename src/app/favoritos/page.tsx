import type { Metadata } from 'next'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import FavoritosLista from '@/components/FavoritosLista'
import { getAllProperties, type Property } from '@/lib/jetimob'
import { paraVitrine } from '@/lib/vitrine'

// Página pessoal (os favoritos vivem no navegador): fora do índice do Google
export const metadata: Metadata = {
  title: 'Meus favoritos | Nagamboa Imóveis',
  description: 'Os imóveis que você salvou no site da Nagamboa Imóveis.',
  alternates: { canonical: '/favoritos' },
  robots: { index: false, follow: true },
}

export default async function FavoritosPage() {
  let todos: Property[] = []
  let erro = false
  try {
    todos = (await getAllProperties()).map(paraVitrine)
  } catch {
    erro = true
  }

  return (
    <div style={{ background: '#0A1430', minHeight: '100vh', fontFamily: "'Jost',sans-serif", color: '#fff' }}>
      <Header />
      <div className="sect" style={{ padding: '40px 48px 80px' }}>
        <div style={{ maxWidth: 1300, margin: '0 auto' }}>
          <div style={{ fontSize: 11, letterSpacing: '.2em', textTransform: 'uppercase', color: '#E8B23A', marginBottom: 6 }}>Salvos neste aparelho</div>
          <h1 style={{ fontFamily: "'Marcellus',serif", fontSize: 32, marginBottom: 24 }}>Meus favoritos</h1>
          {erro ? (
            <p style={{ fontSize: 15, color: 'rgba(255,255,255,.65)' }}>
              Tivemos um problema ao conectar com nossa base de imóveis. Aguarde um instante e tente novamente.
            </p>
          ) : (
            <FavoritosLista todos={todos} />
          )}
        </div>
      </div>
      <Footer />
    </div>
  )
}
