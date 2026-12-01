'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

type Reconhecedor = {
  lang: string
  continuous: boolean
  interimResults: boolean
  start: () => void
  stop: () => void
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
}

function criarReconhecedor(): Reconhecedor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { SpeechRecognition?: new () => Reconhecedor; webkitSpeechRecognition?: new () => Reconhecedor }
  const Classe = w.SpeechRecognition ?? w.webkitSpeechRecognition
  return Classe ? new Classe() : null
}

const TIPOS = [
  ['visita', 'Visita'],
  ['ligacao', 'Ligação'],
  ['reuniao', 'Reunião'],
] as const

// Registro rápido depois de uma visita ou ligação: o corretor fala (ditado do
// navegador, sem custo) ou digita, e o relato vira uma conversa analisada na
// ficha, com temperatura e lembretes atualizados.
export default function RegistrarVisita({ clienteId, clienteNome }: { clienteId: string; clienteNome: string }) {
  const router = useRouter()
  const [aberto, setAberto] = useState(false)
  const [tipo, setTipo] = useState<(typeof TIPOS)[number][0]>('visita')
  const [texto, setTexto] = useState('')
  const [ouvindo, setOuvindo] = useState(false)
  const [suportaVoz, setSuportaVoz] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const rec = useRef<Reconhecedor | null>(null)

  useEffect(() => {
    const r = criarReconhecedor()
    if (!r) return
    r.lang = 'pt-BR'
    r.continuous = true
    r.interimResults = false
    r.onresult = (e) => {
      let novo = ''
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) novo += e.results[i][0].transcript
      if (novo.trim()) setTexto((t) => (t ? `${t.trimEnd()} ${novo.trim()}` : novo.trim()))
    }
    r.onend = () => setOuvindo(false)
    r.onerror = (e) => {
      setOuvindo(false)
      if (e.error === 'not-allowed') setErro('O navegador bloqueou o microfone. Libere nas permissões do site ou digite o relato.')
    }
    rec.current = r
    // eslint-disable-next-line react-hooks/set-state-in-effect -- detecção do recurso do navegador, uma vez
    setSuportaVoz(true)
    return () => r.stop()
  }, [])

  function alternarVoz() {
    if (!rec.current) return
    setErro(null)
    if (ouvindo) {
      rec.current.stop()
      return
    }
    try {
      rec.current.start()
      setOuvindo(true)
    } catch {
      setOuvindo(false)
    }
  }

  async function registrar(e: React.FormEvent) {
    e.preventDefault()
    if (!texto.trim()) return
    rec.current?.stop()
    setEnviando(true)
    setErro(null)
    const rotulo = TIPOS.find(([v]) => v === tipo)?.[1] ?? 'Visita'
    const hoje = new Date().toISOString().slice(0, 10)
    const form = new FormData()
    form.set('texto', `[Relato do corretor depois de ${rotulo.toLowerCase()} com ${clienteNome} em ${hoje}. Não é um diálogo: é o resumo do que aconteceu.]\n\n${texto.trim()}`)
    form.set('cliente_id', clienteId)
    form.set('data_conversa', hoje)
    form.set('origem', rotulo)
    try {
      const res = await fetch('/api/painel/analisar', { method: 'POST', body: form })
      const b = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErro(b.error ?? 'Não foi possível registrar')
        return
      }
      setTexto('')
      setAberto(false)
      if (b.analise?.id) router.push(`/painel/analises/${b.analise.id}`)
      else router.refresh()
    } finally {
      setEnviando(false)
    }
  }

  if (!aberto) {
    return (
      <button type="button" className="p-btn" onClick={() => setAberto(true)} data-teste="registrar-visita">
        Registrar visita ou ligação
      </button>
    )
  }

  return (
    <form onSubmit={registrar} className="p-card" style={{ display: 'grid', gap: 10, flex: '1 1 100%' }}>
      <div className="p-row p-between" style={{ gap: 8, flexWrap: 'wrap' }}>
        <strong style={{ fontWeight: 500 }}>Como foi?</strong>
        <div className="p-row" style={{ gap: 6 }}>
          {TIPOS.map(([v, r]) => (
            <button key={v} type="button" className={`p-btn p-btn-sm ${tipo === v ? 'p-btn-primary' : 'p-btn-ghost'}`} onClick={() => setTipo(v)}>{r}</button>
          ))}
        </div>
      </div>
      <textarea
        id="relato-visita"
        className="p-textarea"
        rows={5}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder="Ex.: Visitamos a casa C0412 com a Mariana e o Ricardo. Gostaram da vista, acharam a cozinha pequena. Vão conversar e me dão retorno até sexta. Querem ver outra opção com 3 suítes."
        aria-label="Relato"
      />
      <div className="p-row p-between" style={{ gap: 8, flexWrap: 'wrap' }}>
        {suportaVoz ? (
          <button type="button" className={`p-btn p-btn-sm ${ouvindo ? 'p-btn-primary' : ''}`} onClick={alternarVoz}>
            {ouvindo ? 'Ouvindo... toque para parar' : 'Falar em vez de digitar'}
          </button>
        ) : (
          <span className="p-small p-muted">Para ditar por voz, use o teclado do celular (ícone do microfone).</span>
        )}
        <div className="p-row" style={{ gap: 6 }}>
          <button type="button" className="p-btn p-btn-sm p-btn-ghost" onClick={() => setAberto(false)}>Cancelar</button>
          <button type="submit" className="p-btn p-btn-sm p-btn-primary" disabled={enviando || !texto.trim()}>{enviando ? 'Analisando...' : 'Registrar e analisar'}</button>
        </div>
      </div>
      {erro && <div className="p-alert p-alert-danger">{erro}</div>}
    </form>
  )
}
