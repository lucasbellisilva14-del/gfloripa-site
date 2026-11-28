'use client'

import { useEffect, useState } from 'react'
import type { PropertyImage, PropertyTour, PropertyVideo } from '@/lib/jetimob'

type VideoNormalizado =
  | { tipo: 'youtube' | 'vimeo'; id: string; titulo: string }
  | { tipo: 'link'; url: string; titulo: string }

const YT_ID = /^[\w-]{11}$/

// O campo link da Jetimob traz o ID do YouTube; URLs completas também valem
export function normalizarVideo(v: PropertyVideo): VideoNormalizado | null {
  const link = (v.link ?? '').trim()
  // títulos do painel às vezes trazem travessão, proibido nos textos do site
  const titulo = (v.titulo ?? '').replace(/\s*[—–]\s*/g, ', ').trim()
  if (!link) return null
  if (YT_ID.test(link)) return { tipo: 'youtube', id: link, titulo }
  let url: URL
  try {
    url = new URL(link)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  const host = url.hostname.replace(/^www\.|^m\./, '')
  if (host === 'youtu.be') {
    const id = url.pathname.slice(1)
    if (YT_ID.test(id)) return { tipo: 'youtube', id, titulo }
  }
  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const id = url.searchParams.get('v') ?? url.pathname.match(/\/(?:embed|shorts|live)\/([\w-]{11})/)?.[1] ?? ''
    if (YT_ID.test(id)) return { tipo: 'youtube', id, titulo }
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const id = url.pathname.match(/(\d{6,})/)?.[1]
    if (id) return { tipo: 'vimeo', id, titulo }
  }
  return { tipo: 'link', url: url.toString(), titulo }
}

export function normalizarTours(t: PropertyTour[] | PropertyTour | null | undefined): string[] {
  if (!t) return []
  const lista = Array.isArray(t) ? t : [t]
  return lista
    .map((item) => (typeof item === 'string' ? item : item?.link || item?.url || ''))
    .map((s) => s.trim())
    .filter((s) => /^https?:\/\//i.test(s))
}

const tituloSecao: React.CSSProperties = { fontFamily: "'Marcellus',serif", fontSize: 24, marginBottom: 16 }

export default function MidiaImovel({
  videos,
  tour360,
  plantas,
  titulo,
}: {
  videos?: PropertyVideo[] | null
  tour360?: PropertyTour[] | PropertyTour | null
  plantas?: PropertyImage[] | null
  titulo: string
}) {
  const [planta, setPlanta] = useState<number | null>(null)
  const listaVideos = (videos ?? []).map(normalizarVideo).filter((v): v is VideoNormalizado => v !== null)
  const tours = normalizarTours(tour360)
  const listaPlantas = (plantas ?? []).filter((p) => p?.link)

  useEffect(() => {
    if (planta === null) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setPlanta(null)
      if (e.key === 'ArrowRight') setPlanta((i) => (i === null ? i : (i + 1) % listaPlantas.length))
      if (e.key === 'ArrowLeft') setPlanta((i) => (i === null ? i : (i - 1 + listaPlantas.length) % listaPlantas.length))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [planta, listaPlantas.length])

  if (!listaVideos.length && !tours.length && !listaPlantas.length) return null

  return (
    <div style={{ display: 'grid', gap: 36, marginTop: 36 }}>
      {listaVideos.length > 0 && (
        <div>
          <h2 style={tituloSecao}>{listaVideos.length > 1 ? 'Vídeos' : 'Vídeo'}</h2>
          <div style={{ display: 'grid', gap: 18 }}>
            {listaVideos.map((v, i) =>
              v.tipo === 'link' ? (
                <a
                  key={i}
                  href={v.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ display: 'flex', alignItems: 'center', gap: 12, background: '#10204A', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12, padding: '14px 18px', fontSize: 14.5 }}
                >
                  <span style={{ color: '#E8B23A', fontSize: 18 }}>▶</span>
                  {v.titulo || 'Assistir ao vídeo do imóvel'}
                </a>
              ) : (
                <div key={i} style={{ position: 'relative', width: '100%', aspectRatio: '16 / 9', borderRadius: 14, overflow: 'hidden', background: '#0B1738', border: '1px solid rgba(255,255,255,.08)' }}>
                  <iframe
                    src={v.tipo === 'youtube' ? `https://www.youtube-nocookie.com/embed/${v.id}?rel=0` : `https://player.vimeo.com/video/${v.id}`}
                    title={v.titulo || `Vídeo: ${titulo}`}
                    loading="lazy"
                    allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
                  />
                </div>
              )
            )}
          </div>
        </div>
      )}

      {tours.length > 0 && (
        <div>
          <h2 style={tituloSecao}>Tour virtual 360°</h2>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            {tours.map((url, i) => (
              <a
                key={url}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 10, background: '#E8B23A', color: '#0A1430', borderRadius: 40, padding: '13px 24px', fontSize: 14.5, fontWeight: 600 }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0A1430" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" />
                  <ellipse cx="12" cy="12" rx="9" ry="3.5" />
                </svg>
                {tours.length > 1 ? `Abrir tour 360° (${i + 1})` : 'Abrir tour 360°'}
              </a>
            ))}
          </div>
        </div>
      )}

      {listaPlantas.length > 0 && (
        <div>
          <h2 style={tituloSecao}>{listaPlantas.length > 1 ? 'Plantas' : 'Planta'}</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12 }}>
            {listaPlantas.map((p, i) => (
              <button
                key={p.link}
                onClick={() => setPlanta(i)}
                aria-label={`Ampliar planta ${i + 1}`}
                style={{ padding: 0, border: '1px solid rgba(255,255,255,.12)', borderRadius: 12, overflow: 'hidden', background: '#fff', cursor: 'zoom-in', aspectRatio: '4 / 3' }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.link_thumb || p.link} alt={p.titulo || `Planta ${i + 1} de ${titulo}`} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
              </button>
            ))}
          </div>
        </div>
      )}

      {planta !== null && listaPlantas[planta] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Planta ampliada"
          onClick={(e) => { if (e.target === e.currentTarget) setPlanta(null) }}
          style={{ position: 'fixed', inset: 0, zIndex: 220, background: 'rgba(5,10,26,.92)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '56px 14px 24px' }}
        >
          <button onClick={() => setPlanta(null)} aria-label="Fechar" style={{ position: 'absolute', top: 12, right: 14, width: 44, height: 44, background: 'rgba(255,255,255,.1)', border: 'none', borderRadius: '50%', color: '#fff', fontSize: 24, cursor: 'pointer' }}>×</button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={listaPlantas[planta].link} alt={`Planta ${planta + 1} de ${titulo}`} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', background: '#fff', borderRadius: 8 }} />
          {listaPlantas.length > 1 && (
            <>
              <button onClick={() => setPlanta((planta - 1 + listaPlantas.length) % listaPlantas.length)} aria-label="Planta anterior" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', width: 44, height: 44, borderRadius: '50%', border: 'none', background: 'rgba(10,20,48,.8)', color: '#fff', fontSize: 20, cursor: 'pointer' }}>‹</button>
              <button onClick={() => setPlanta((planta + 1) % listaPlantas.length)} aria-label="Próxima planta" style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', width: 44, height: 44, borderRadius: '50%', border: 'none', background: 'rgba(10,20,48,.8)', color: '#fff', fontSize: 20, cursor: 'pointer' }}>›</button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
