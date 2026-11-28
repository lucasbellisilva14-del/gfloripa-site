'use client'

import { useState } from 'react'
import { trackEvent } from '@/lib/gtag'

const inputStyle: React.CSSProperties = {
  width: '100%',
  background: '#0B1738',
  border: '1px solid rgba(255,255,255,.14)',
  borderRadius: 11,
  padding: '12px 14px',
  fontSize: 15,
  color: '#fff',
  outline: 'none',
  fontFamily: "'Jost',sans-serif",
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 11.5,
  letterSpacing: '.1em',
  textTransform: 'uppercase',
  color: 'rgba(255,255,255,.6)',
  marginBottom: 6,
}

function numero(s: string): number {
  const n = parseFloat(s.replace(/\s/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : NaN
}

function reais(v: number): string {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
}

// Parcelas estimadas. A taxa anual é convertida na mensal equivalente
// ((1 + a)^(1/12) - 1). Price: parcelas iguais. SAC: amortização constante,
// a primeira parcela é a maior e as seguintes caem mês a mês.
export function calcularParcelas(valorImovel: number, entradaPct: number, anos: number, taxaAnualPct: number) {
  const financiado = valorImovel * (1 - entradaPct / 100)
  const n = Math.round(anos * 12)
  const i = Math.pow(1 + taxaAnualPct / 100, 1 / 12) - 1
  if (financiado <= 0 || n <= 0) return { financiado: Math.max(0, financiado), price: 0, sacPrimeira: 0, sacUltima: 0 }
  const price = i === 0 ? financiado / n : (financiado * i) / (1 - Math.pow(1 + i, -n))
  const amortizacao = financiado / n
  const sacPrimeira = amortizacao + financiado * i
  const sacUltima = amortizacao + amortizacao * i
  return { financiado, price, sacPrimeira, sacUltima }
}

export default function SimuladorFinanciamento({ valor, codigo }: { valor: number; codigo: string }) {
  const [entrada, setEntrada] = useState('30')
  const [prazo, setPrazo] = useState('30')
  const [taxa, setTaxa] = useState('11,5')

  const entradaPct = numero(entrada)
  const anos = numero(prazo)
  const taxaPct = numero(taxa)

  let erro = ''
  if (!(entradaPct >= 0 && entradaPct < 100)) erro = 'A entrada deve ficar entre 0% e 99%.'
  else if (!(anos >= 1 && anos <= 35)) erro = 'O prazo deve ficar entre 1 e 35 anos.'
  else if (!(taxaPct >= 0 && taxaPct <= 30)) erro = 'Informe uma taxa de juros entre 0% e 30% ao ano.'

  const r = erro ? null : calcularParcelas(valor, entradaPct, anos, taxaPct)

  function falarComLais() {
    trackEvent('simulador_lais', { codigo })
    window.dispatchEvent(new Event('nagamboa:abrir-chat'))
  }

  return (
    <div style={{ background: '#10204A', border: '1px solid rgba(255,255,255,.08)', borderRadius: 16, padding: '26px 24px' }}>
      <h2 style={{ fontFamily: "'Marcellus',serif", fontSize: 24, marginBottom: 6 }}>Simule o financiamento</h2>
      <p style={{ fontSize: 13.5, color: 'rgba(255,255,255,.6)', marginBottom: 18 }}>Valor do imóvel: {reais(valor)}</p>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <div>
          <label htmlFor="sim-entrada" style={labelStyle}>Entrada (%)</label>
          <input id="sim-entrada" style={inputStyle} inputMode="decimal" value={entrada} onChange={(e) => setEntrada(e.target.value)} />
        </div>
        <div>
          <label htmlFor="sim-prazo" style={labelStyle}>Prazo (anos)</label>
          <input id="sim-prazo" style={inputStyle} inputMode="numeric" value={prazo} onChange={(e) => setPrazo(e.target.value)} />
        </div>
        <div style={{ gridColumn: '1 / -1' }}>
          <label htmlFor="sim-taxa" style={labelStyle}>Juros ao ano (%)</label>
          <input id="sim-taxa" style={inputStyle} inputMode="decimal" value={taxa} onChange={(e) => setTaxa(e.target.value)} />
        </div>
      </div>

      {erro && <div role="alert" style={{ fontSize: 13.5, color: '#F0A0A0', marginTop: 14 }}>{erro}</div>}

      {r && (
        <div style={{ marginTop: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 13.5, color: 'rgba(255,255,255,.65)', marginBottom: 6 }}>
            <span>Entrada</span>
            <span>{reais(valor - r.financiado)}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 13.5, color: 'rgba(255,255,255,.65)', marginBottom: 14 }}>
            <span>Valor financiado</span>
            <span>{reais(r.financiado)}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div style={{ background: '#0B1738', borderRadius: 12, padding: '14px 14px', border: '1px solid rgba(232,178,58,.35)' }}>
              <div style={{ fontSize: 11.5, letterSpacing: '.1em', textTransform: 'uppercase', color: 'rgba(255,255,255,.55)' }}>Tabela Price</div>
              <div style={{ fontFamily: "'Marcellus',serif", fontSize: 22, color: '#E8B23A', marginTop: 4 }}>{reais(r.price)}</div>
              <div style={{ fontSize: 12, color: 'rgba(255,255,255,.5)' }}>parcela fixa / mês</div>
            </div>
            <div style={{ background: '#0B1738', borderRadius: 12, padding: '14px 14px', border: '1px solid rgba(255,255,255,.1)' }}>
              <div style={{ fontSize: 11.5, letterSpacing: '.1em', textTransform: 'uppercase', color: 'rgba(255,255,255,.55)' }}>SAC</div>
              <div style={{ fontFamily: "'Marcellus',serif", fontSize: 22, color: '#fff', marginTop: 4 }}>{reais(r.sacPrimeira)}</div>
              <div style={{ fontSize: 12, color: 'rgba(255,255,255,.5)' }}>1ª parcela, cai até {reais(r.sacUltima)}</div>
            </div>
          </div>
        </div>
      )}

      <p style={{ fontSize: 12.5, lineHeight: 1.55, color: 'rgba(255,255,255,.5)', marginTop: 14 }}>
        Valores estimados, sem seguros e taxas. A taxa real depende do banco e do seu perfil de crédito.
      </p>

      <button
        type="button"
        onClick={falarComLais}
        style={{ marginTop: 16, width: '100%', background: '#E8B23A', color: '#0A1430', border: 'none', borderRadius: 12, padding: 14, fontSize: 14.5, fontWeight: 600, cursor: 'pointer', fontFamily: "'Jost',sans-serif" }}
      >
        Tirar dúvidas com a Laís
      </button>
    </div>
  )
}
