import { test } from 'node:test'
import assert from 'node:assert/strict'
import { escrever, gmk, ler, pasta } from './ajuda.mjs'

// O assistente só pergunta em terminal de verdade; aqui se confere o que dá para testar sem um.

test('com NO_COLOR e sem terminal a saída não tem códigos de cor', t => {
  const r = gmk([pasta(t), '--ferramentas=codex', '--idioma=pt'], { env: { COLUMNS: '40' } })
  assert.equal(r.status, 0, r.erro)
  assert.doesNotMatch(r.saida, /\x1b\[/)
})

test('o modo de trabalho no contexto diz a qual modo dos agentes ele corresponde', t => {
  for (const [modo, agente] of [['assistido', 'plano'], ['equilibrado', 'interativo'], ['autonomo', 'autônomo']]) {
    const dir = pasta(t)
    assert.equal(gmk([dir, '--ferramentas=codex', '--idioma=pt', '--modo=' + modo]).status, 0)
    assert.match(ler(dir, 'AGENTS.md'), new RegExp('corresponde a `' + agente + '`'))
  }
})
