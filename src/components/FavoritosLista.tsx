'use client'

import { useMemo, useSyncExternalStore } from 'react'
import Link from 'next/link'
import PropertyCard from '@/components/PropertyCard'
import { assinarFavoritos, snapshotFavoritos } from '@/lib/favoritos'
import type { Property } from '@/lib/jetimob'

// null no servidor e na hidratação: evita piscar "nenhum favorito" antes de
// ler o localStorage
const SEM_LEITURA = '__servidor__'

export default function FavoritosLista({ todos }: { todos: Property[] }) {
  const bruto = useSyncExternalStore(assinarFavoritos, snapshotFavoritos, () => SEM_LEITURA)

  const { favoritos, indisponiveis } = useMemo(() => {
    if (bruto === SEM_LEITURA) return { favoritos: null, indisponiveis: 0 }
    let codigos: string[] = []
    try {
      const lista = JSON.parse(bruto)
      codigos = Array.isArray(lista) ? lista.filter((c): c is string => typeof c === 'string') : []
    } catch {
      codigos = []
    }
    const porCodigo = new Map(todos.map((p) => [p.codigo, p]))
    const encontrados = codigos.map((c) => porCodigo.get(c)).filter((p): p is Property => !!p)
    return { favoritos: encontrados, indisponiveis: codigos.length - encontrados.length }
  }, [bruto, todos])

  if (favoritos === null) {
    return <div style={{ fontSize: 14, color: 'rgba(255,255,255,.55)' }}>Carregando seus favoritos…</div>
  }

  if (favoritos.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '40px 0' }}>
        <div style={{ fontSize: 40, color: '#E8B23A', marginBottom: 14 }} aria-hidden="true">♡</div>
        <h2 style={{ fontFamily: "'Marcellus',serif", fontSize: 24, marginBottom: 10 }}>Nenhum favorito ainda</h2>
        <p style={{ fontSize: 15, color: 'rgba(255,255,255,.62)', maxWidth: 440, margin: '0 auto 22px', lineHeight: 1.6 }}>
          Toque no coração dos imóveis que você gostar para encontrá-los aqui depois.
          {indisponiveis > 0 &&
            (indisponiveis === 1
              ? ' Um imóvel salvo não está mais disponível.'
              : ` ${indisponiveis} imóveis salvos não estão mais disponíveis.`)}
        </p>
        <Link href="/imoveis" style={{ display: 'inline-block', background: '#E8B23A', color: '#0A1430', borderRadius: 40, padding: '13px 26px', fontSize: 14, fontWeight: 600 }}>
          Ver imóveis
        </Link>
      </div>
    )
  }

  return (
    <>
      <div style={{ fontSize: 13.5, color: 'rgba(255,255,255,.6)', marginBottom: 18 }}>
        {favoritos.length} {favoritos.length === 1 ? 'imóvel salvo' : 'imóveis salvos'}
        {indisponiveis > 0 && ` · ${indisponiveis} ${indisponiveis === 1 ? 'não está mais disponível' : 'não estão mais disponíveis'}`}
      </div>
      <div className="bento" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 20 }}>
        {favoritos.map((p) => (
          <PropertyCard key={p.codigo} property={p} />
        ))}
      </div>
    </>
  )
}
