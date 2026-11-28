// Nota do Perfil da Empresa no Google. Nada aqui é inventado: os números vêm
// das variáveis de ambiente, copiados do perfil real. Sem as três variáveis
// (ou com valor inválido), o bloco não aparece.
//   NEXT_PUBLIC_GOOGLE_RATING=4.9
//   NEXT_PUBLIC_GOOGLE_REVIEWS_COUNT=87
//   NEXT_PUBLIC_GOOGLE_PROFILE_URL=https://g.page/r/...

function lerAvaliacao() {
  const nota = parseFloat((process.env.NEXT_PUBLIC_GOOGLE_RATING ?? '').replace(',', '.'))
  const total = parseInt((process.env.NEXT_PUBLIC_GOOGLE_REVIEWS_COUNT ?? '').replace(/\D/g, ''), 10)
  const url = (process.env.NEXT_PUBLIC_GOOGLE_PROFILE_URL ?? '').trim()
  if (!(nota > 0 && nota <= 5) || !(total > 0) || !/^https:\/\//i.test(url)) return null
  return { nota, total, url }
}

function Estrela({ preenchimento, id }: { preenchimento: number; id: string }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <linearGradient id={id}>
          <stop offset={`${preenchimento * 100}%`} stopColor="#E8B23A" />
          <stop offset={`${preenchimento * 100}%`} stopColor="rgba(255,255,255,.18)" />
        </linearGradient>
      </defs>
      <path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z" fill={`url(#${id})`} />
    </svg>
  )
}

export default function GoogleReviews({ fundo = '#0A1430' }: { fundo?: string }) {
  const avaliacao = lerAvaliacao()
  if (!avaliacao) return null
  const { nota, total, url } = avaliacao
  const notaTexto = nota.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

  return (
    <section className="sect" style={{ padding: '10px 48px 56px', background: fundo }}>
      <div
        className="cta-band"
        style={{ maxWidth: 900, margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24, background: '#10204A', border: '1px solid rgba(255,255,255,.08)', borderRadius: 16, padding: '24px 28px' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
          <div style={{ fontFamily: "'Marcellus',serif", fontSize: 44, color: '#E8B23A', lineHeight: 1 }}>{notaTexto}</div>
          <div>
            <div style={{ display: 'flex', gap: 2 }} role="img" aria-label={`Nota ${notaTexto} de 5 no Google`}>
              {[0, 1, 2, 3, 4].map((i) => (
                <Estrela key={i} id={`gr-estrela-${i}`} preenchimento={Math.max(0, Math.min(1, nota - i))} />
              ))}
            </div>
            <div style={{ fontSize: 14, color: 'rgba(255,255,255,.65)', marginTop: 4 }}>
              {total.toLocaleString('pt-BR')} {total === 1 ? 'avaliação' : 'avaliações'} no Google
            </div>
          </div>
        </div>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          style={{ display: 'inline-block', border: '1.5px solid rgba(232,178,58,.6)', color: '#E8B23A', borderRadius: 40, padding: '12px 22px', fontSize: 14, whiteSpace: 'nowrap' }}
        >
          Ver avaliações no Google
        </a>
      </div>
    </section>
  )
}
