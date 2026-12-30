import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { escrever, gmk, ler, pasta } from './ajuda.mjs'

const CODEX = ['--ferramentas=codex', '--idioma=pt']
const INI = '<!-- GMK:INÍCIO -->'
const FIM = '<!-- GMK:FIM -->'

function instalado(t) {
  const dir = pasta(t)
  assert.equal(gmk([dir, ...CODEX]).status, 0)
  return dir
}

test('sem --sim só mostra o que removeria e não apaga nada', t => {
  const dir = instalado(t)
  const r = gmk(['desinstalar', dir], { input: '' })
  assert.equal(r.status, 0, r.erro)
  assert.match(r.saida, /Rode de novo com --sim/)
  assert.ok(existsSync(join(dir, '.agents', 'skills', 'gmk-dev', 'SKILL.md')))
})

test('--sim remove o que é do kit e mantém lições, ficha editada e skill própria gmk-', t => {
  const dir = instalado(t)
  escrever(dir, '.agents/skills/gmk-dev/SKILL.md', ler(dir, '.agents/skills/gmk-dev/SKILL.md') + '\nminha edição\n')
  escrever(dir, '.agents/skills/gmk-minha/SKILL.md', '---\nname: gmk-minha\ndescription: "minha"\n---\nminha skill\n')
  escrever(dir, '.gmk/uso.jsonl', '{"papel":"dev"}\n')
  const seco = gmk(['desinstalar', dir], { input: '' })
  // a simulação nomeia as duas no "vai manter" e não as conta como removidas
  assert.match(seco.saida, /gmk-dev \(foi alterado por você\)/)
  assert.match(seco.saida, /gmk-minha \(é sua, não é do kit\)/)
  assert.match(seco.saida, /11 agentes e skills/) // 9 fichas + 2 extras (startup-founder e frontend-design)
  const r = gmk(['desinstalar', dir, '--sim'])
  assert.equal(r.status, 0, r.erro)
  assert.match(ler(dir, '.agents/skills/gmk-dev/SKILL.md'), /minha edição/)
  assert.ok(existsSync(join(dir, '.agents', 'skills', 'gmk-minha', 'SKILL.md')))
  assert.ok(!existsSync(join(dir, '.agents', 'skills', 'gmk-po')))
  assert.ok(!existsSync(join(dir, '.agents', 'skills', 'gmk-qa')))
  assert.ok(!existsSync(join(dir, '.gmk', 'scripts')))
  assert.ok(!existsSync(join(dir, '.gmk', 'uso.jsonl')))
  assert.ok(!existsSync(join(dir, '.gmk', 'manifesto.json')))
  assert.ok(existsSync(join(dir, '.gmk', 'knowledge', 'graph.json')))
  assert.ok(!existsSync(join(dir, 'AGENTS.md')), 'o arquivo só tinha o bloco do kit')
})

test('--tudo apaga também as lições', t => {
  const dir = instalado(t)
  assert.equal(gmk(['desinstalar', dir, '--sim', '--tudo']).status, 0)
  assert.ok(!existsSync(join(dir, '.gmk')))
})

test('o resto do AGENTS.md do usuário fica, com o fim de linha dele', t => {
  const dir = pasta(t)
  const meu = '# Regras\r\nUsar tabs.\r\n'
  escrever(dir, 'AGENTS.md', meu)
  gmk([dir, ...CODEX])
  assert.equal(gmk(['desinstalar', dir, '--sim']).status, 0)
  assert.equal(ler(dir, 'AGENTS.md'), meu)
})

test('bloco duplicado: os dois saem', t => {
  const dir = pasta(t)
  escrever(dir, 'AGENTS.md', `# Meu\n\n${INI}\num\n${FIM}\n\nmeio\n\n${INI}\ndois\n${FIM}\n\nfim\n`)
  assert.equal(gmk(['desinstalar', dir, '--sim']).status, 0)
  assert.equal(ler(dir, 'AGENTS.md'), '# Meu\n\nmeio\n\nfim\n')
})

test('marcador órfão não é tocado e é citado em "Vai manter"', t => {
  const dir = pasta(t)
  const orfao = `# Meu\n${INI}\nrestos\n`
  escrever(dir, 'AGENTS.md', orfao)
  const r = gmk(['desinstalar', dir, '--sim'])
  assert.equal(r.status, 0, r.erro)
  assert.equal(ler(dir, 'AGENTS.md'), orfao)
  assert.match(r.saida, /AGENTS\.md \(tem um marcador do GMK sem par/)
})

test('regra editada é mantida e a igual ao modelo sai', t => {
  const dir = pasta(t)
  assert.equal(gmk([dir, '--ferramentas=claude', '--idioma=pt', '--plugin=manual', '--regras']).status, 0)
  const regras = readdirSync(join(dir, '.claude', 'rules'))
  assert.ok(regras.length >= 2)
  escrever(dir, '.claude/rules/' + regras[0], 'editada\n')
  assert.equal(gmk(['desinstalar', dir, '--sim']).status, 0)
  assert.deepEqual(readdirSync(join(dir, '.claude', 'rules')), [regras[0]])
})

test('uma segunda desinstalação não encontra nada', t => {
  const dir = instalado(t)
  gmk(['desinstalar', dir, '--sim', '--tudo'])
  const r = gmk(['desinstalar', dir, '--sim'])
  assert.equal(r.status, 0, r.erro)
  assert.match(r.saida, /Não encontrei nada/)
})

test('opção desconhecida e destino inválido na desinstalação dão exit 1 sem apagar', t => {
  const dir = instalado(t)
  assert.equal(gmk(['desinstalar', dir, '--simm']).status, 1)
  assert.equal(gmk(['desinstalar', join(dir, 'nao-existe'), '--sim']).status, 1)
  assert.ok(existsSync(join(dir, '.agents', 'skills', 'gmk-dev', 'SKILL.md')))
})
