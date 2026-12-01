import { NextResponse, type NextRequest } from 'next/server'
import { getDb } from '@/lib/painel/db'
import { exigirCorretor } from '@/lib/painel/sessao'
import { clienteOAuth, desafioDe, gerarVerificador, urlDeAutorizacao } from '@/lib/painel/jetimob-mcp'

export const COOKIE_OAUTH = 'jetimob_oauth'

// Início da conexão com o MCP da Jetimob: guarda o verificador PKCE e o
// estado num cookie curto e manda o corretor ao login da Jetimob.
export async function GET(request: NextRequest) {
  const auth = await exigirCorretor()
  if ('erro' in auth) return auth.erro
  const origem = `${request.headers.get('x-forwarded-proto') ?? request.nextUrl.protocol.replace(':', '')}://${request.headers.get('host')}`
  const redirectUri = `${origem}/api/painel/jetimob/mcp/retorno`
  try {
    const db = await getDb()
    const cliente = await clienteOAuth(db, redirectUri)
    const verificador = gerarVerificador()
    const estado = gerarVerificador()
    const destino = await urlDeAutorizacao(cliente, estado, await desafioDe(verificador))
    const res = NextResponse.redirect(destino)
    res.cookies.set(COOKIE_OAUTH, JSON.stringify({ verificador, estado, redirectUri }), {
      httpOnly: true,
      sameSite: 'lax',
      secure: origem.startsWith('https'),
      path: '/api/painel/jetimob/mcp',
      maxAge: 600,
    })
    return res
  } catch (err) {
    const url = new URL('/painel/configuracoes', origem)
    url.searchParams.set('jetimob', 'erro')
    url.searchParams.set('detalhe', (err as Error).message.slice(0, 200))
    return NextResponse.redirect(url)
  }
}
