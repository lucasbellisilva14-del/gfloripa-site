import Link from 'next/link'
import type { CSSProperties, ReactNode } from 'react'
import { parseInline, type Bloco } from '@/lib/guias/markdown'

const corTexto = 'rgba(255,255,255,.82)'

const estilos: Record<string, CSSProperties> = {
  p: { fontSize: 17.5, lineHeight: 1.8, color: corTexto, fontWeight: 300, margin: '0 0 22px' },
  h2: { fontFamily: "'Marcellus',serif", fontSize: 30, lineHeight: 1.25, color: '#fff', margin: '48px 0 18px', scrollMarginTop: 96 },
  h3: { fontFamily: "'Marcellus',serif", fontSize: 22, lineHeight: 1.3, color: '#E8B23A', margin: '32px 0 12px', scrollMarginTop: 96 },
  lista: { margin: '0 0 24px', paddingLeft: 22, display: 'flex', flexDirection: 'column', gap: 10 },
  item: { fontSize: 17, lineHeight: 1.7, color: corTexto, fontWeight: 300, paddingLeft: 4 },
  destaque: {
    margin: '8px 0 28px', padding: '18px 22px', borderLeft: '3px solid #E8B23A', background: '#10204A',
    borderRadius: '0 12px 12px 0', fontSize: 16.5, lineHeight: 1.7, color: 'rgba(255,255,255,.88)',
  },
  link: { color: '#E8B23A', textDecoration: 'underline', textUnderlineOffset: 3, textDecorationColor: 'rgba(232,178,58,.45)' },
}

export function Inline({ texto }: { texto: string }) {
  return (
    <>
      {parseInline(texto).map((t, i): ReactNode => {
        if (t.tipo === 'negrito') return <strong key={i} style={{ fontWeight: 500, color: '#fff' }}>{t.texto}</strong>
        if (t.tipo === 'link') {
          return t.href.startsWith('/') ? (
            <Link key={i} href={t.href} style={estilos.link}>{t.texto}</Link>
          ) : (
            <a key={i} href={t.href} style={estilos.link} target="_blank" rel="noopener noreferrer">{t.texto}</a>
          )
        }
        return <span key={i}>{t.texto}</span>
      })}
    </>
  )
}

export default function Prosa({ blocos }: { blocos: Bloco[] }) {
  return (
    <div>
      {blocos.map((b, i) => {
        switch (b.tipo) {
          case 'h2':
            return <h2 key={i} id={b.id} style={estilos.h2}>{b.texto}</h2>
          case 'h3':
            return <h3 key={i} id={b.id} style={estilos.h3}>{b.texto}</h3>
          case 'p':
            return <p key={i} style={estilos.p}><Inline texto={b.texto} /></p>
          case 'destaque':
            return <aside key={i} style={estilos.destaque}><Inline texto={b.texto} /></aside>
          case 'ul':
          case 'ol': {
            const Tag = b.tipo
            return (
              <Tag key={i} style={{ ...estilos.lista, listStyle: b.tipo === 'ul' ? 'disc' : 'decimal' }}>
                {b.itens.map((it, j) => (
                  <li key={j} style={estilos.item}><Inline texto={it} /></li>
                ))}
              </Tag>
            )
          }
        }
      })}
    </div>
  )
}
