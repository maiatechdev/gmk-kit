import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { GRAFO, RAIZ, escrever, ler, pasta } from './ajuda.mjs'

// Cada teste trabalha numa cópia das lições do kit, apontada por GMK_CONHECIMENTO.
function base(t) {
  const dir = pasta(t)
  cpSync(join(RAIZ, 'plugins', 'gmk', 'knowledge'), join(dir, 'k'), { recursive: true })
  return { dir, k: join(dir, 'k') }
}
const grafo = (k, ...args) => spawnSync(process.execPath, [GRAFO, ...args], { encoding: 'utf8', env: { ...process.env, GMK_CONHECIMENTO: k } })

test('listar mostra as lições aprovadas do kit', t => {
  const { k } = base(t)
  const r = grafo(k, 'listar')
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stdout.split('\n').filter(l => /aprovada/.test(l)).length, 9)
})

test('nova cria candidata válida, numera sem colisão e não sobrescreve', t => {
  const { k } = base(t)
  const a = grafo(k, 'nova', 'Primeira lição', '--papeis=dev,qa', '--stack=node', '--fazer=medir antes', '--verificar=teste')
  assert.equal(a.status, 0, a.stderr)
  assert.match(a.stdout, /licao-0010: candidata criada/)
  const b = grafo(k, 'nova', 'Segunda', '--papeis=dev')
  assert.match(b.stdout, /licao-0011/)
  const texto = readFileSync(join(k, 'licao-0010.md'), 'utf8')
  assert.match(texto, /^---\nid: licao-0010\ntipo: licao\nstatus: candidata\npapeis: \[dev, qa\]\nstack: \[node\]\norigem: proposta no projeto\n---\n# Primeira lição/)
  assert.match(texto, /\*\*Fazer:\*\* medir antes \*\*Verificar:\*\* teste/)
  // um arquivo de numeração mais alta, já existente, não é sobrescrito
  escrever(k, 'licao-0020.md', '---\nid: licao-0020\ntipo: licao\nstatus: aprovada\npapeis: [dev]\nstack: []\norigem: x\n---\n# Outra\n')
  assert.match(grafo(k, 'nova', 'Terceira', '--papeis=po').stdout, /licao-0021/)
  assert.equal(readFileSync(join(k, 'licao-0020.md'), 'utf8').includes('# Outra'), true)
})

test('nova recusa título vazio e papel inválido, sem criar arquivo', t => {
  const { k } = base(t)
  const antes = readdirSync(k).length
  assert.equal(grafo(k, 'nova', '--papeis=dev').status, 1)
  assert.equal(grafo(k, 'nova', 'Título', '--papeis=dev,fantasma').status, 1)
  assert.equal(grafo(k, 'nova', 'Título').status, 1)
  assert.equal(readdirSync(k).length, antes)
})

test('ciclo completo: criar, listar, aprovar e consultar', t => {
  const { k } = base(t)
  grafo(k, 'nova', 'Cobrir o caminho triste', '--papeis=qa', '--stack=node', '--fazer=testar o erro')
  assert.match(grafo(k, 'listar').stdout, /licao-0010\s+candidata\s+Cobrir o caminho triste/)
  assert.doesNotMatch(grafo(k, 'consultar', 'qa', 'node').stdout, /Cobrir o caminho triste/)
  assert.match(grafo(k, 'aprovar', 'licao-0010').stdout, /aprovada/)
  const c = grafo(k, 'consultar', 'qa', 'node').stdout
  assert.match(c, /Cobrir o caminho triste/)
  // a lição da stack pedida vem antes das gerais
  assert.ok(c.indexOf('[licao-0010]') < c.indexOf('[licao-0009]') || !c.includes('[licao-0009]'))
})

test('consultar avisa quantas lições ficaram de fora quando passam de dez', t => {
  const { k } = base(t)
  for (let i = 0; i < 6; i++) {
    grafo(k, 'nova', 'Lição extra ' + i, '--papeis=dev')
    grafo(k, 'aprovar', 'licao-' + String(10 + i).padStart(4, '0'))
  }
  const c = grafo(k, 'consultar', 'dev').stdout
  assert.match(c, /Mais \d+ lição/)
  assert.ok(c.indexOf('licao-0015') !== -1, 'as mais recentes entram')
})

test('lição com cabeçalho inválido é ignorada com aviso, sem derrubar o grafo', t => {
  const { k } = base(t)
  escrever(k, 'licao-0030.md', 'sem cabeçalho nenhum\n')
  const r = grafo(k, 'listar')
  assert.equal(r.status, 0)
  assert.match(r.stderr, /licao-0030\.md não tem cabeçalho válido/)
  assert.equal(r.stdout.split('\n').filter(l => /aprovada/.test(l)).length, 9)
})

test('aprovar lição inexistente falha com exit 1', t => {
  const { k } = base(t)
  assert.equal(grafo(k, 'aprovar', 'licao-9999').status, 1)
})

test('interface gera o HTML no caminho pedido', t => {
  const { dir, k } = base(t)
  const saida = join(dir, 'g.html')
  assert.equal(grafo(k, 'interface', saida).status, 0)
  assert.ok(existsSync(saida) && ler(dir, 'g.html').includes('licao-0001'))
})
