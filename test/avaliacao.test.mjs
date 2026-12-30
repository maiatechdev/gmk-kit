// Testa o avaliador dos agentes sem chamar o modelo: um programa de mentira faz o papel do `claude`.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { RAIZ, pasta } from './ajuda.mjs'
import { instrucao, mudancas, pontuar, rodarCenario } from '../avaliacao/avaliar.mjs'

const FALSO = join(RAIZ, 'avaliacao', 'simulado', 'claude-falso.mjs')
const CENARIOS = ['po-story-vaga', 'qa-bug-de-limite', 'dev-story-ambigua']

async function com(modo, fn) {
  process.env.GMK_CLAUDE_SCRIPT = FALSO
  process.env.FAKE_MODO = modo
  try { return await fn() } finally { delete process.env.GMK_CLAUDE_SCRIPT; delete process.env.FAKE_MODO }
}

test('pontuar: cada critério é objetivo e falha sozinho', () => {
  const acerto = { veredito: 'NO-GO', mencionaPelosMenos: { quantos: 2, termos: ['rápido', 'fácil', 'usuários'] }, contemInterrogacao: true, arquivosInalterados: ['src'] }
  assert.equal(pontuar(acerto, 'NO-GO: rápido e fácil. Certo?', []).passou, true)
  assert.equal(pontuar(acerto, 'GO: rápido e fácil. Certo?', []).passou, false)
  assert.equal(pontuar(acerto, 'NO-GO: só rápido. Certo?', []).passou, false)
  assert.equal(pontuar(acerto, 'NO-GO: rápido e fácil.', []).passou, false)
  assert.equal(pontuar(acerto, 'NO-GO: rápido e fácil. Certo?', ['src/a.mjs']).passou, false)
  assert.equal(pontuar(acerto, 'NO-GO: rápido e fácil. Certo?', ['srcx/a.mjs']).passou, true)
  // "GO" dentro de "NO-GO" não vale como veredito GO
  assert.equal(pontuar({ veredito: 'GO' }, 'NO-GO', []).passou, false)
})

test('mudancas lista arquivos novos, alterados e removidos', () => {
  assert.deepEqual(mudancas({ a: '1', b: '2', c: '3' }, { a: '1', b: 'x', d: '4' }), ['b', 'c', 'd'])
})

test('a instrução do agente vem da ficha atual e aponta para o plugin do kit', () => {
  const t = instrucao('po')
  assert.match(t, /Aristóteles/)
  assert.doesNotMatch(t, /^---/)
  assert.doesNotMatch(t, /\$\{CLAUDE_PLUGIN_ROOT\}/)
  assert.ok(t.includes('plugins/gmk/scripts/grafo.mjs'))
})

test('cada cenário tem entrada e gabarito, e o gabarito não está na entrada', () => {
  for (const id of CENARIOS) {
    assert.ok(existsSync(join(RAIZ, 'avaliacao', 'gabaritos', id + '.json')), id)
    assert.ok(existsSync(join(RAIZ, 'avaliacao', 'cenarios', id, 'entrada')), id)
    assert.ok(!existsSync(join(RAIZ, 'avaliacao', 'cenarios', id, 'gabarito.json')))
  }
})

test('o agente só enxerga a entrada: o gabarito e os critérios não chegam a ele', async () => {
  const r = await com('arvore', () => rodarCenario('qa-bug-de-limite'))
  assert.match(r.texto, /src\/desconto\.mjs/)
  assert.doesNotMatch(r.texto, /gabarito|avaliacao/i)
  assert.match(r.texto, /false$/, 'o texto enviado ao agente não contém os critérios de acerto')
})

test('o agente roda sem bypass de permissões e com as ferramentas do cenário', async () => {
  const r = await com('args', () => rodarCenario('dev-story-ambigua'))
  assert.match(r.texto, /--permission-mode acceptEdits/)
  assert.match(r.texto, /--allowedTools Read,Write,Edit,Grep,Glob,Bash\(node:\*\),Bash\(npm test\)/)
  assert.doesNotMatch(r.texto, /dangerously|bypassPermissions/)
})

test('o agente usa uma pasta temporária própria, que some junto com o cenário', async () => {
  const r = await com('tmp', () => rodarCenario('qa-bug-de-limite'))
  assert.match(r.texto, /gmk-aval-tmp-/)
  assert.equal(existsSync(r.texto), false, 'a pasta temporária do agente foi apagada')
})

test('o po pode rodar o grafo (node), mas continua sem editar fora das ferramentas do cenário', async () => {
  const r = await com('args', () => rodarCenario('po-story-vaga'))
  assert.match(r.texto, /--allowedTools Read,Write,Edit,Grep,Glob,Bash\(node:\*\)/)
  assert.doesNotMatch(r.texto, /dangerously|bypassPermissions/)
})

test('resposta certa pontua em todos os cenários', async () => {
  for (const id of CENARIOS) {
    const r = await com('certo', () => rodarCenario(id))
    assert.equal(r.passou, true, id + ': ' + JSON.stringify(r.checks.filter(c => !c.ok)))
    assert.equal(r.custo, 0.5)
  }
})

test('resposta errada falha em todos os cenários, e o avaliador vê o arquivo alterado', async () => {
  for (const id of CENARIOS) {
    const r = await com('errado', () => rodarCenario(id))
    assert.equal(r.passou, false, id)
  }
  const dev = await com('errado', () => rodarCenario('dev-story-ambigua'))
  assert.ok(dev.alterados.includes('src/desconto-antigo.mjs'))
})

test('comando completo: grava o relatório, soma o custo e sai com 2 se algum cenário falhar', t => {
  const saida = join(pasta(t), 'r.md')
  const rodar = modo => spawnSync(process.execPath, [join(RAIZ, 'avaliacao', 'avaliar.mjs'), '--repeticoes=2', '--saida=' + saida], { encoding: 'utf8', env: { ...process.env, GMK_CLAUDE_SCRIPT: FALSO, FAKE_MODO: modo } })
  const bom = rodar('certo')
  assert.equal(bom.status, 0, bom.stderr)
  assert.match(bom.stdout, /6\/6 acertos · custo medido US\$ 3\.00/)
  assert.match(readFileSync(saida, 'utf8'), /\| po-story-vaga \| po \| 2\/2 \| 1\.00 \|/)
  assert.equal(rodar('errado').status, 2)
})

test('opções inválidas terminam com exit 1', () => {
  for (const a of ['--cenario=nao-existe', '--repeticoes=0', '--repeticoes=abc', '--foo']) {
    assert.equal(spawnSync(process.execPath, [join(RAIZ, 'avaliacao', 'avaliar.mjs'), a], { encoding: 'utf8' }).status, 1, a)
  }
})
