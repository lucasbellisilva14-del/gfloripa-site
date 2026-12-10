// Quem é o corretor dentro do Jetimob. Caso real (10/12/2026): o Jetimob do
// painel do Lucas estava conectado com a conta do Murilo (administrador) e o
// filtro "somente eu" trouxe para o Lucas o lead Augusto Martins, do Murilo.
import { test } from 'node:test'
import assert from 'node:assert/strict'

const u = await import('../../src/lib/painel/jetimob-usuario.ts')

// usuários reais do Jetimob da imobiliária (formato de jetimob://usuarios)
const usuarios = [
  { id: 71664, name: 'Dara Maiara', email: 'contato@gfloripa.com.br', admin: true },
  { id: 62186, name: 'Edmilson de Araujo', email: 'edmilson@gfloripa.com.br', admin: false },
  { id: 146121, name: 'Julia Souza', email: 'juliasouza@gfloripa.com.br', admin: true },
  { id: 62184, name: 'Juliana de Lima', email: 'juliana@gfloripa.com.br', admin: false },
  { id: 77723, name: 'Lucas Belli da Silva', email: 'lucas@gfloripa.com.br', admin: false },
  { id: 61012, name: 'Murilo Narciso da Silva', email: 'murilo@exemplo.com', admin: true },
]
const murilo = { id: 61012, name: 'Murilo Narciso da Silva', isAdmin: true }

test('casa o corretor pelo e-mail e, sem ele, pelo nome', () => {
  assert.equal(u.casarUsuario({ nome: 'Qualquer', email: 'LUCAS@gfloripa.com.br' }, usuarios).id, 77723)
  assert.equal(u.casarUsuario({ nome: 'Lucas', email: null }, usuarios).id, 77723)
  assert.equal(u.casarUsuario({ nome: 'Lucas Belli', email: null }, usuarios).id, 77723)
  assert.equal(u.casarUsuario({ nome: 'Julia', email: null }, usuarios).id, 146121, 'Julia não casa com Juliana')
  assert.equal(u.casarUsuario({ nome: 'Silva', email: null }, usuarios), null, 'dois candidatos: ninguém')
  assert.equal(u.casarUsuario({ nome: 'Gestor', email: null }, usuarios), null)
})

test('painel do Lucas conectado com a conta do Murilo filtra pelo Lucas', () => {
  const id = u.resolverIdentidade({ nome: 'Lucas', email: null }, murilo, usuarios)
  assert.deepEqual(id.usuario, { id: 77723, nome: 'Lucas Belli da Silva', eu: false })
  assert.equal(u.filtroLeads(id.usuario), '77723')
  assert.equal(u.filtroResponsavel(id.usuario), '77723')
  assert.match(u.avisoIdentidade(id, 'Lucas'), /conta de Murilo Narciso da Silva; mostrando só o que é de Lucas Belli da Silva/)
})

test('conta própria usa "eu"; admin sem par não mostra nada', () => {
  const proprio = u.resolverIdentidade({ nome: 'Murilo', email: null }, murilo, usuarios)
  assert.equal(proprio.usuario.eu, true)
  assert.equal(u.filtroLeads(proprio.usuario), 'somente-eu')
  assert.equal(u.avisoIdentidade(proprio, 'Murilo'), null)
  const semPar = u.resolverIdentidade({ nome: 'Gestor', email: null }, murilo, usuarios)
  assert.equal(semPar.usuario, null)
  assert.match(u.avisoIdentidade(semPar, 'Gestor'), /nada do Jetimob aparece/)
  // conta comum (não admin) só enxerga a si mesma
  const comum = u.resolverIdentidade({ nome: 'Fulano', email: null }, { id: 62186, name: 'Edmilson de Araujo', isAdmin: false }, usuarios)
  assert.deepEqual(comum.usuario, { id: 62186, nome: 'Edmilson de Araujo', eu: true })
})
