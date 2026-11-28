'use client'

import { useSyncExternalStore } from 'react'
import { alternarFavorito, assinarFavoritos, snapshotFavoritos } from '@/lib/favoritos'
import { trackEvent } from '@/lib/gtag'

// Coração de favoritar. variante "card": botão redondo sobre a foto do card;
// "pagina": botão com rótulo, ao lado do Compartilhar na página do imóvel.
export default function FavoritoBotao({ codigo, variante = 'card' }: { codigo: string; variante?: 'card' | 'pagina' }) {
  const bruto = useSyncExternalStore(assinarFavoritos, snapshotFavoritos, () => '[]')
  let favorito = false
  try {
    const lista = JSON.parse(bruto)
    favorito = Array.isArray(lista) && lista.includes(codigo)
  } catch {
    favorito = false
  }

  function clicar(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    const ficou = alternarFavorito(codigo)
    trackEvent(ficou ? 'favorito_adicionado' : 'favorito_removido', { codigo })
  }

  const coracao = (
    <svg width="20" height="20" viewBox="0 0 24 24" fill={favorito ? '#E8B23A' : 'none'} stroke={favorito ? '#E8B23A' : '#fff'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20.5s-7.5-4.6-9.3-9.2C1.5 8.1 3.6 4.5 7.2 4.5c2 0 3.6 1.1 4.8 2.8 1.2-1.7 2.8-2.8 4.8-2.8 3.6 0 5.7 3.6 4.5 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" />
    </svg>
  )

  const rotulo = favorito ? 'Remover dos favoritos' : 'Salvar nos favoritos'

  if (variante === 'pagina') {
    return (
      <button
        type="button"
        onClick={clicar}
        aria-pressed={favorito}
        aria-label={rotulo}
        style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, flex: 1, minHeight: 44, background: favorito ? 'rgba(232,178,58,.12)' : 'transparent', border: `1.5px solid ${favorito ? 'rgba(232,178,58,.6)' : 'rgba(255,255,255,.22)'}`, color: '#fff', borderRadius: 12, padding: '10px 14px', fontSize: 14, cursor: 'pointer', fontFamily: "'Jost',sans-serif" }}
      >
        {coracao}
        {favorito ? 'Salvo' : 'Salvar'}
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={clicar}
      aria-pressed={favorito}
      aria-label={rotulo}
      title={rotulo}
      className="pcard-fav"
      style={{ position: 'absolute', right: 12, top: 12, zIndex: 2, width: 44, height: 44, borderRadius: '50%', border: 'none', background: 'rgba(10,20,48,.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
    >
      {coracao}
    </button>
  )
}
