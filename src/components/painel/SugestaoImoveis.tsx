'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import CopiarBotao from './CopiarBotao'
import { mensagemDeSugestao, type ImovelSugerido, type PerfilBusca } from '@/lib/painel/sugestao-imoveis'

// Imóveis da carteira que combinam com o cliente, sem repetir o que já foi
// apresentado (interesse da ficha e favoritos do Jetimob). O corretor marca
// quais quer mandar e copia a mensagem pronta.

type Resposta = { perfil: PerfilBusca; sugestoes: ImovelSugerido[]; favoritos: string[] | null; jaNaMesa: number; demo: boolean }

const reais = (v: number) => `R$ ${Math.round(v).toLocaleString('pt-BR')}`

function descreverPerfil(p: PerfilBusca): string {
  const partes: string[] = []
  if (p.contrato) partes.push(p.contrato === 'venda' ? 'compra' : p.contrato === 'locacao' ? 'locação anual' : 'temporada')
  if (p.tipos.length) partes.push(p.tipos.join(' ou '))
  if (p.regioes.length) partes.push(p.regioes.join(', '))
  if (p.dormitorios) partes.push(`${p.dormitorios}+ dormitórios`)
  if (p.valorMax) partes.push(`até ${reais(p.valorMax)}`)
  return partes.join(' · ')
}

export default function SugestaoImoveis({ clienteId, clienteNome }: { clienteId: string; clienteNome: string }) {
  const [dados, setDados] = useState<Resposta | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [marcados, setMarcados] = useState<Set<string>>(new Set())

  useEffect(() => {
    let vivo = true
    fetch(`/api/painel/clientes/${clienteId}/sugestoes`)
      .then(async (r) => {
        const d = await r.json().catch(() => ({}))
        if (!vivo) return
        if (!r.ok) return setErro(d.error ?? 'Não consegui montar as sugestões')
        setDados(d as Resposta)
        setMarcados(new Set((d as Resposta).sugestoes.slice(0, 3).map((s) => s.codigo)))
      })
      .catch(() => vivo && setErro('Não consegui montar as sugestões'))
    return () => {
      vivo = false
    }
  }, [clienteId])

  const escolhidos = useMemo(() => (dados?.sugestoes ?? []).filter((s) => marcados.has(s.codigo)), [dados, marcados])
  const mensagem = escolhidos.length ? mensagemDeSugestao(clienteNome, escolhidos) : ''

  function alternar(codigo: string) {
    const novo = new Set(marcados)
    if (novo.has(codigo)) novo.delete(codigo)
    else novo.add(codigo)
    setMarcados(novo)
  }

  return (
    <section className="p-card" data-teste="sugestao-imoveis">
      <div className="p-card-head"><h2>Imóveis para sugerir</h2></div>
      {erro && <p className="p-muted">{erro}</p>}
      {!erro && !dados && <p className="p-muted">Procurando na carteira...</p>}
      {dados && (
        <>
          <p className="p-small p-muted" style={{ marginTop: 0 }}>
            {descreverPerfil(dados.perfil) ? `Perfil: ${descreverPerfil(dados.perfil)}.` : 'Ainda não há orçamento, região ou tipo de imóvel levantados.'}
            {dados.favoritos ? ` Sem repetir ${dados.favoritos.length} favorito(s) do Jetimob.` : ''}
            {dados.demo ? ' Carteira de demonstração.' : ''}
          </p>
          {dados.sugestoes.length === 0 ? (
            <p className="p-muted">Nenhum imóvel novo combina com o perfil. Analise uma conversa com orçamento, região ou tipo de imóvel para sugerir.</p>
          ) : (
            <>
              <ul className="p-list">
                {dados.sugestoes.map((s) => (
                  <li key={s.codigo} className="p-row p-between" style={{ alignItems: 'flex-start', gap: 10 }}>
                    <label className="p-row" style={{ gap: 10, alignItems: 'flex-start', cursor: 'pointer', flex: 1 }}>
                      <input type="checkbox" checked={marcados.has(s.codigo)} onChange={() => alternar(s.codigo)} aria-label={`Incluir ${s.codigo}`} style={{ marginTop: 4 }} />
                      <div>
                        <strong style={{ fontWeight: 500 }}>{s.codigo}</strong>
                        {s.exclusivo && <span className="p-badge p-badge-quente" style={{ marginLeft: 6 }}>exclusivo</span>}
                        <span> · {s.titulo}</span>
                        <div className="p-small p-muted">{[s.local, s.valor ? reais(s.valor) : null].filter(Boolean).join(' · ')}</div>
                        <div className="p-small">{s.motivos.join(', ')}</div>
                      </div>
                    </label>
                    <Link href={`/imovel/${s.codigo}`} target="_blank" className="p-btn p-btn-sm">Ver</Link>
                  </li>
                ))}
              </ul>
              {mensagem && (
                <>
                  <hr className="p-divider" />
                  <p className="p-small p-muted" style={{ marginTop: 0 }}>Mensagem pronta com os marcados:</p>
                  <pre className="p-small" style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', margin: '0 0 8px' }}>{mensagem}</pre>
                  <CopiarBotao texto={mensagem} rotulo="Copiar mensagem" />
                </>
              )}
            </>
          )}
        </>
      )}
    </section>
  )
}
