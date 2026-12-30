// Coerência entre os textos dos agentes, dos comandos e das regras que o instalador copia.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { RAIZ, gmk, ler, pasta } from './ajuda.mjs'

const PLUGIN = join(RAIZ, 'plugins', 'gmk')
const lerPlugin = (...p) => readFileSync(join(PLUGIN, ...p), 'utf8')

test('o limite de voltas entre dev e qa é 2 em todo lugar', () => {
  assert.match(lerPlugin('agents', 'qa.md'), /2 voltas/)
  assert.match(lerPlugin('commands', 'ciclo.md'), /2 voltas/)
  assert.match(lerPlugin('regras', 'gmk-stories.md'), /2 voltas/)
  for (const pasta of ['agents', 'commands', 'regras']) {
    for (const f of readdirSync(join(PLUGIN, pasta))) assert.doesNotMatch(lerPlugin(pasta, f), /\b(5|cinco) ciclos/i, `${pasta}/${f}`)
  }
})

test('a regra das stories diz o mesmo que as fichas do dev e do qa sobre o que cada um edita', () => {
  const regra = lerPlugin('regras', 'gmk-stories.md')
  for (const parte of ['Dev Agent Record', 'Change Log', 'QA Results']) assert.ok(regra.includes(parte), parte)
  // o que o dev.md e o qa.md dizem que editam tem de estar na regra
  assert.match(lerPlugin('agents', 'dev.md'), /edita só status, caixas, `Dev Agent Record` e `Change Log`/)
  assert.match(lerPlugin('agents', 'qa.md'), /Escreve só gate, `QA Results`, status, `Change Log`/)
  assert.doesNotMatch(regra, /marca só as caixas/)
})

test('a cópia da regra feita pelo instalador é igual ao modelo do plugin', t => {
  const dir = pasta(t)
  assert.equal(gmk([dir, '--ferramentas=claude', '--idioma=pt', '--plugin=manual', '--regras']).status, 0)
  assert.equal(ler(dir, '.claude/rules/gmk-stories.md').replace(/\r\n/g, '\n'), lerPlugin('regras', 'gmk-stories.md').replace(/\r\n/g, '\n'))
})

test('as fichas instaladas para outras ferramentas não trazem o limite antigo', t => {
  const dir = pasta(t)
  assert.equal(gmk([dir, '--ferramentas=codex', '--idioma=pt']).status, 0)
  assert.doesNotMatch(ler(dir, '.agents/skills/gmk-qa/SKILL.md'), /5 ciclos/)
  assert.match(ler(dir, '.agents/skills/gmk-qa/SKILL.md'), /2 voltas/)
})
