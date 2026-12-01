import { NextResponse, type NextRequest } from 'next/server'
import { getDb } from '@/lib/painel/db'
import { exigirCorretor } from '@/lib/painel/sessao'
import { clienteOAuth, trocarCodigo } from '@/lib/painel/jetimob-mcp'

const COOKIE_OAUTH = 'jetimob_oauth'

// Volta do login da Jetimob: confere o estado, troca o código pelo token e
// guarda para o corretor logado.
export async function GET(request: NextRequest) {
  const auth = await exigirCorretor()
  if ('erro' in auth) return auth.erro
  const origem = `${request.headers.get('x-forwarded-proto') ?? request.nextUrl.protocol.replace(':', '')}://${request.headers.get('host')}`
  const destino = new URL('/painel/configuracoes', origem)
  const p = request.nextUrl.searchParams
  let guardado: { verificador?: string; estado?: string; redirectUri?: string } = {}
  try {
    guardado = JSON.parse(request.cookies.get(COOKIE_OAUTH)?.value ?? '{}')
  } catch {
    guardado = {}
  }
  const falhar = (motivo: string) => {
    destino.searchParams.set('jetimob', 'erro')
    destino.searchParams.set('detalhe', motivo.slice(0, 200))
    const res = NextResponse.redirect(destino)
    res.cookies.delete({ name: COOKIE_OAUTH, path: '/api/painel/jetimob/mcp' })
    return res
  }
  if (p.get('error')) return falhar(`A Jetimob recusou a autorização: ${p.get('error_description') ?? p.get('error')}`)
  const codigo = p.get('code')
  if (!codigo || !guardado.verificador || !guardado.redirectUri) return falhar('Sessão de conexão expirada. Tente conectar de novo.')
  if (p.get('state') !== guardado.estado) return falhar('Estado da conexão não confere. Tente conectar de novo.')
  try {
    const db = await getDb()
    const cliente = await clienteOAuth(db, guardado.redirectUri)
    await trocarCodigo(db, auth.corretor.id, cliente, codigo, guardado.verificador)
  } catch (err) {
    return falhar((err as Error).message)
  }
  destino.searchParams.set('jetimob', 'ok')
  const res = NextResponse.redirect(destino)
  res.cookies.delete({ name: COOKIE_OAUTH, path: '/api/painel/jetimob/mcp' })
  return res
}
