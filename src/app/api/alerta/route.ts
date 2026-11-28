import { createLead } from '@/lib/jetimob'
import { WHATSAPP_GERAL, lerCorpo, lerRastreio, limpar, validarContato } from '@/lib/lead-site'

// Alerta de imóveis: visitante da listagem quer receber novidades do perfil
// que buscou. Os filtros chegam já legíveis (ex.: "Tipo: Casa").
export async function POST(request: Request) {
  const body = await lerCorpo(request)
  if (!body) return Response.json({ error: 'Corpo inválido' }, { status: 400 })

  if (limpar(body.empresa)) return Response.json({ ok: true })

  const contato = validarContato(body)
  if (typeof contato === 'string') return Response.json({ error: contato }, { status: 400 })

  const filtros = Array.isArray(body.filtros)
    ? body.filtros.map((f) => limpar(f, 200)).filter(Boolean).slice(0, 20)
    : []

  const linhas = ['Quer receber novidades de imóveis com este perfil:']
  if (filtros.length) linhas.push(...filtros.map((f) => `- ${f}`))
  else linhas.push('- Sem filtros: qualquer imóvel novo')

  try {
    await createLead({
      full_name: contato.nome,
      email: contato.email,
      phone: contato.telefone,
      subject: 'Alerta de imóveis',
      message: linhas.join('\n'),
      ...lerRastreio(body),
    })
  } catch (err) {
    console.error('Erro ao criar lead de alerta na Jetimob:', err)
    return Response.json({ ok: false, whatsapp: WHATSAPP_GERAL }, { status: 207 })
  }

  return Response.json({ ok: true })
}
