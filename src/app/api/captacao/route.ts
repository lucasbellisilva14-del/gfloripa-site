import { createLead } from '@/lib/jetimob'
import { WHATSAPP_GERAL, lerCorpo, lerRastreio, limpar, validarContato } from '@/lib/lead-site'

// Proprietário quer anunciar o imóvel com a Nagamboa (/anuncie-seu-imovel)
export async function POST(request: Request) {
  const body = await lerCorpo(request)
  if (!body) return Response.json({ error: 'Corpo inválido' }, { status: 400 })

  // Campo invisível para robôs: humano nunca preenche
  if (limpar(body.empresa)) return Response.json({ ok: true })

  const contato = validarContato(body)
  if (typeof contato === 'string') return Response.json({ error: contato }, { status: 400 })

  const tipo = limpar(body.tipo, 60)
  const local = limpar(body.local, 160)
  const valor = limpar(body.valor, 60)
  const mensagem = limpar(body.mensagem, 1500)
  if (!tipo || !local) {
    return Response.json({ error: 'Informe o tipo do imóvel e a cidade ou bairro' }, { status: 400 })
  }

  const linhas = [
    'Proprietário quer anunciar o imóvel com a Nagamboa.',
    `Tipo do imóvel: ${tipo}`,
    `Cidade / bairro: ${local}`,
    `Valor pretendido: ${valor || 'não informado'}`,
  ]
  if (mensagem) linhas.push(`Mensagem: ${mensagem}`)

  try {
    await createLead({
      full_name: contato.nome,
      email: contato.email,
      phone: contato.telefone,
      subject: 'Captação: proprietário quer anunciar',
      message: linhas.join('\n'),
      ...lerRastreio(body),
    })
  } catch (err) {
    console.error('Erro ao criar lead de captação na Jetimob:', err)
    // O formulário oferece o WhatsApp para o contato não se perder
    return Response.json({ ok: false, whatsapp: WHATSAPP_GERAL }, { status: 207 })
  }

  return Response.json({ ok: true })
}
