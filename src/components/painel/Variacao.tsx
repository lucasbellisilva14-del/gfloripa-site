// Diferença em relação à semana anterior, em verde (subiu) ou vermelho (caiu).
export function Variacao({ atual, anterior }: { atual: number; anterior: number }) {
  const d = atual - anterior
  if (!d) return <span className="p-small p-muted" title="igual à semana anterior">(=)</span>
  return (
    <span className="p-small" title={`semana anterior: ${anterior}`} style={{ color: d > 0 ? 'var(--p-ok, #2e9e5b)' : 'var(--p-danger)' }}>
      ({d > 0 ? '+' : ''}{d})
    </span>
  )
}

// Valor com a meta ao lado; fica verde quando bateu.
export function NaMeta({ valor, meta }: { valor: number; meta: number | null }) {
  if (!meta) return <strong style={{ fontWeight: 500 }}>{valor}</strong>
  const bateu = valor >= meta
  return (
    <strong style={{ fontWeight: 500, color: bateu ? 'var(--p-ok, #2e9e5b)' : undefined }} title={bateu ? 'meta batida' : `faltam ${meta - valor}`}>
      {valor}/{meta}{bateu ? ' ✓' : ''}
    </strong>
  )
}
