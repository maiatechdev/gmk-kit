import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { arvore, escrever, gmk, ler, pasta } from './ajuda.mjs'
import { sha } from '../bin/fichas.mjs'

const CODEX = ['--ferramentas=codex', '--idioma=pt']

test('instalação limpa cria agentes, grafo, manifesto e o bloco de contexto', t => {
  const dir = pasta(t)
  const r = gmk([dir, ...CODEX])
  assert.equal(r.status, 0, r.erro)
  const skills = readdirSync(join(dir, '.agents', 'skills')).filter(n => n.startsWith('gmk-'))
  assert.equal(skills.length, 10)
  for (const n of skills) assert.ok(existsSync(join(dir, '.agents', 'skills', n, 'SKILL.md')))
  assert.ok(existsSync(join(dir, '.gmk', 'scripts', 'grafo.mjs')))
  assert.ok(existsSync(join(dir, '.gmk', 'knowledge', 'graph.json')))
  assert.equal(Object.keys(JSON.parse(ler(dir, '.gmk/manifesto.json')).fichas).length, 10)
  assert.equal(ler(dir, 'AGENTS.md').split('<!-- GMK:INÍCIO -->').length, 2)
})

test('reinstalar sem editar nada deixa todos os arquivos idênticos', t => {
  const dir = pasta(t)
  gmk([dir, ...CODEX])
  const antes = arvore(dir)
  const r = gmk([dir, ...CODEX])
  assert.equal(r.status, 0, r.erro)
  assert.deepEqual(arvore(dir), antes)
  assert.doesNotMatch(r.saida, /Mantive as fichas/)
})

test('reinstalar mantém a ficha editada, avisa e não cria cópia', t => {
  const dir = pasta(t)
  gmk([dir, ...CODEX])
  const arq = '.agents/skills/gmk-dev/SKILL.md'
  const editada = ler(dir, arq) + '\nRegra do meu projeto: sempre rodar o linter.\n'
  escrever(dir, arq, editada)
  const r = gmk([dir, ...CODEX])
  assert.equal(r.status, 0, r.erro)
  assert.equal(ler(dir, arq), editada)
  assert.match(r.saida, /Mantive as fichas que você editou: gmk-dev/)
  assert.match(r.saida, /--forcar/)
  assert.ok(!existsSync(join(dir, arq + '.bak')))
})

test('--forcar troca a ficha editada e guarda a sua em SKILL.md.bak', t => {
  const dir = pasta(t)
  gmk([dir, ...CODEX])
  const arq = '.agents/skills/gmk-dev/SKILL.md'
  const original = ler(dir, arq)
  const editada = original + '\nMinha linha.\n'
  escrever(dir, arq, editada)
  const r = gmk([dir, ...CODEX, '--forcar'])
  assert.equal(r.status, 0, r.erro)
  assert.equal(ler(dir, arq), original)
  assert.equal(ler(dir, arq + '.bak'), editada)
})

test('ficha antiga do kit (registrada no manifesto) é atualizada sem aviso', t => {
  const dir = pasta(t)
  gmk([dir, ...CODEX])
  const arq = '.agents/skills/gmk-qa/SKILL.md'
  const original = ler(dir, arq)
  // Simula uma versão anterior do kit: o texto antigo está registrado no manifesto.
  const antigo = original + '\n(texto de uma versão anterior)\n'
  escrever(dir, arq, antigo)
  
  const manifesto = JSON.parse(ler(dir, '.gmk/manifesto.json'))
  manifesto.fichas['gmk-qa'] = sha(antigo)
  escrever(dir, '.gmk/manifesto.json', JSON.stringify(manifesto))
  const r = gmk([dir, ...CODEX])
  assert.equal(ler(dir, arq), original)
  assert.doesNotMatch(r.saida, /Mantive as fichas/)
})

test('skill extra já existente no projeto é mantida', t => {
  const dir = pasta(t)
  escrever(dir, '.agents/skills/frontend-design/SKILL.md', 'minha versão\n')
  const r = gmk([dir, ...CODEX])
  assert.equal(r.status, 0, r.erro)
  assert.equal(ler(dir, '.agents/skills/frontend-design/SKILL.md'), 'minha versão\n')
})

test('nenhuma ficha instalada manda usar skill que não foi instalada sem dizer como obter', t => {
  const dir = pasta(t)
  gmk([dir, ...CODEX])
  for (const papel of ['dev', 'qa', 'ux']) {
    const texto = ler(dir, `.agents/skills/gmk-${papel}/SKILL.md`)
    for (const ausente of ['taste-skill', 'impeccable']) {
      if (texto.includes(ausente)) assert.match(texto, /instale pelo/i, `${papel} cita ${ausente} sem dizer como obter`)
    }
  }
  assert.ok(existsSync(join(dir, '.agents', 'skills', 'frontend-design', 'SKILL.md')))
})

for (const [nome, args] of [
  ['opção desconhecida (erro de digitação)', ['--ferramenta=codex']],
  ['lista de ferramentas vazia', ['--ferramentas=,']],
  ['ferramentas sem valor', ['--ferramentas=']],
  ['ferramenta inexistente', ['--ferramentas=xyz']],
  ['--plugin inválido', ['--ferramentas=claude', '--plugin=xyz']],
  ['idioma inválido', ['--ferramentas=codex', '--idioma=xx']],
  ['opção booleana com valor', ['--ferramentas=codex', '--sim=1']]
]) {
  test(`recusa com exit 1 e não instala nada: ${nome}`, t => {
    const dir = pasta(t)
    const r = gmk([dir, ...args])
    assert.equal(r.status, 1)
    assert.ok(r.erro.length > 0 && !/at .*\.mjs:\d+/.test(r.erro), 'mensagem curta, sem pilha')
    assert.deepEqual(readdirSync(dir), [])
  })
}

test('recusa destino inexistente, destino que é arquivo e pasta demais', t => {
  const dir = pasta(t)
  assert.equal(gmk([join(dir, 'nao-existe'), ...CODEX]).status, 1)
  escrever(dir, 'arquivo.txt', 'x')
  const r = gmk([join(dir, 'arquivo.txt'), ...CODEX])
  assert.equal(r.status, 1)
  assert.match(r.erro, /não é uma pasta/)
  assert.equal(gmk([dir, join(dir, 'outra'), ...CODEX]).status, 1)
})

test('pasta com espaços no nome funciona', t => {
  const dir = join(pasta(t), 'meu projeto')
  escrever(dir, 'README.md', 'x')
  const r = gmk([dir, ...CODEX])
  assert.equal(r.status, 0, r.erro)
  assert.ok(existsSync(join(dir, '.agents', 'skills', 'gmk-dev', 'SKILL.md')))
})

test('modo antigo sem opções (não interativo) continua instalando os agentes', t => {
  const dir = pasta(t)
  const r = gmk([dir], { input: '' })
  assert.equal(r.status, 0, r.erro)
  assert.ok(existsSync(join(dir, '.agents', 'skills', 'gmk-dev', 'SKILL.md')))
})

test('bloco de contexto: arquivo CRLF muda só dentro do bloco', t => {
  const dir = pasta(t)
  const antes = '# Meu projeto\r\n\r\nRegras minhas.\r\nOutra linha.\r\n'
  escrever(dir, 'AGENTS.md', antes)
  assert.equal(gmk([dir, ...CODEX]).status, 0)
  const depois = ler(dir, 'AGENTS.md')
  assert.ok(depois.startsWith(antes))
  assert.equal(depois.replace(/\r\n/g, '').includes('\n'), false, 'nenhum LF solto: o arquivo inteiro segue em CRLF')
  // reinstalar troca o bloco sem tocar no resto
  assert.equal(gmk([dir, ...CODEX]).status, 0)
  assert.equal(ler(dir, 'AGENTS.md'), depois)
})

test('bloco de contexto: marcador órfão para a instalação com instrução e sem gravar nada', t => {
  const dir = pasta(t)
  const orfao = 'texto\n<!-- GMK:INÍCIO -->\nrestos antigos\n'
  escrever(dir, 'AGENTS.md', orfao)
  const r = gmk([dir, ...CODEX])
  assert.equal(r.status, 1)
  assert.match(r.erro, /marcador do GMK sem par/)
  assert.equal(ler(dir, 'AGENTS.md'), orfao)
  assert.ok(!existsSync(join(dir, '.agents')))
})

test('bloco de contexto: bloco duplicado vira um só e avisa', t => {
  const dir = pasta(t)
  gmk([dir, ...CODEX])
  const um = ler(dir, 'AGENTS.md')
  const bloco = um.slice(um.indexOf('<!-- GMK:INÍCIO -->'), um.indexOf('<!-- GMK:FIM -->') + '<!-- GMK:FIM -->'.length)
  escrever(dir, 'AGENTS.md', um + '\n\ntexto do usuário\n\n' + bloco + '\n')
  const r = gmk([dir, ...CODEX])
  assert.equal(r.status, 0, r.erro)
  assert.match(r.saida, /tinha 2 blocos/)
  const depois = ler(dir, 'AGENTS.md')
  assert.equal(depois.split('<!-- GMK:INÍCIO -->').length, 2)
  assert.match(depois, /texto do usuário/)
})

test('o conteúdo do usuário em CLAUDE.md e AGENTS.md é preservado', t => {
  const dir = pasta(t)
  escrever(dir, 'AGENTS.md', '# Regras do time\nUsar tabs.\n')
  assert.equal(gmk([dir, ...CODEX]).status, 0)
  assert.match(ler(dir, 'AGENTS.md'), /^# Regras do time\nUsar tabs\.\n/)
})

test('Claude Code com --plugin=manual instala as regras e imprime as instruções', t => {
  const dir = pasta(t)
  const r = gmk([dir, '--ferramentas=claude', '--idioma=pt', '--plugin=manual', '--regras'])
  assert.equal(r.status, 0, r.erro)
  assert.ok(statSync(join(dir, '.claude', 'rules')).isDirectory())
  assert.match(r.saida, /claude plugin install gmk@gmk-kit/)
  assert.ok(existsSync(join(dir, 'CLAUDE.md')))
})

test('o aviso das dependências pesadas aparece antes da instalação do plugin', t => {
  const dir = pasta(t)
  const r = gmk([dir, '--ferramentas=claude', '--idioma=pt', '--plugin=projeto'], { env: { PATH: '/nao-existe' } })
  assert.match(r.saida, /taste-skill tem mais de 100 MB/)
})
