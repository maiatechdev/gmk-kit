import { test } from 'node:test'
import assert from 'node:assert/strict'
import { detectarStack } from '../bin/stack.mjs'
import { escrever, pasta } from './ajuda.mjs'

test('stack: dependência de verdade é detectada', t => {
  const dir = pasta(t)
  escrever(dir, 'package.json', JSON.stringify({ dependencies: { react: '^18' }, devDependencies: { vite: '^5', typescript: '^5' } }))
  const r = detectarStack(dir)
  assert.equal(r.etiqueta, 'node')
  assert.match(r.rotulo, /React/)
  assert.match(r.rotulo, /TypeScript/)
})

test('stack: react citado só num script não conta como dependência', t => {
  const dir = pasta(t)
  escrever(dir, 'package.json', JSON.stringify({ name: 'x', scripts: { lint: 'eslint react next' }, dependencies: { express: '^4' } }))
  const r = detectarStack(dir)
  assert.match(r.rotulo, /Express/)
  assert.doesNotMatch(r.rotulo, /React|Next/)
})

test('stack: package.json que não é JSON válido usa a busca por texto de reserva', t => {
  const dir = pasta(t)
  escrever(dir, 'package.json', '{ "dependencies": { "react": "^18" ')
  assert.match(detectarStack(dir).rotulo, /React/)
})

test('stack: pasta vazia não detecta nada', t => {
  assert.equal(detectarStack(pasta(t)), null)
})
