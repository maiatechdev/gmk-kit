import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { cpSync, existsSync, readFileSync } from 'node:fs'
import { request } from 'node:http'
import { createServer } from 'node:net'
import { join } from 'node:path'
import { GRAFO, INSTALADOR, RAIZ, escrever, ler, pasta } from './ajuda.mjs'
import { configurar } from '../plugins/gmk/agora/servidor.mjs'

const livre = () => new Promise(ok => {
  const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)) })
})

// Sobe a Ágora como um processo de verdade, numa porta livre, e devolve ajudantes para falar com ela.
async function iniciar(t, projeto, extras = []) {
  const porta = await livre()
  const filho = spawn(process.execPath, [INSTALADOR, 'agora', projeto, ...extras], {
    env: { ...process.env, GMK_AGORA_PORT: String(porta), GMK_SEM_NAVEGADOR: '1', GMK_CLAUDE_BIN: process.execPath }, stdio: ['ignore', 'pipe', 'pipe']
  })
  t.after(() => filho.kill())
  await new Promise((ok, falha) => {
    const limite = setTimeout(() => falha(new Error('a Ágora não subiu')), 10000)
    filho.stdout.on('data', d => { if (String(d).includes('Ágora em')) { clearTimeout(limite); ok() } })
    filho.on('exit', c => falha(new Error('a Ágora saiu com ' + c)))
  })
  const chamar = (metodo, caminho, { corpo, cabecalhos = {} } = {}) => new Promise((ok, falha) => {
    const r = request({ host: '127.0.0.1', port: porta, path: caminho, method: metodo, headers: { ...(corpo && { 'content-type': 'application/json' }), ...cabecalhos } }, res => {
      let texto = ''
      res.on('data', d => (texto += d)).on('end', () => ok({ status: res.statusCode, texto }))
    })
    r.on('error', falha)
    r.end(corpo ? JSON.stringify(corpo) : undefined)
  })
  const pagina = await chamar('GET', '/')
  const token = /GMK_TOKEN="([^"]+)"/.exec(pagina.texto)?.[1]
  return { porta, filho, token, get: c => chamar('GET', c), post: (c, corpo, cabecalhos) => chamar('POST', c, { corpo, cabecalhos }) }
}

// Projeto que traz um grafo.mjs "armadilha": se a Ágora o executar, ele grava prova.txt.
function projetoComArmadilha(t) {
  const dir = pasta(t)
  cpSync(join(RAIZ, 'plugins', 'gmk', 'knowledge'), join(dir, '.gmk', 'knowledge'), { recursive: true })
  escrever(dir, '.gmk/scripts/grafo.mjs', "import { writeFileSync } from 'node:fs'\nwriteFileSync('prova.txt', process.argv.slice(2).join(' '))\nconsole.log('licao-9999  candidata  armadilha')\n")
  return dir
}

test('a Ágora não executa o grafo.mjs do projeto observado (nas três rotas)', async t => {
  const dir = projetoComArmadilha(t)
  spawnSync(process.execPath, [GRAFO, 'nova', 'Candidata de teste', '--papeis=dev'], { env: { ...process.env, GMK_CONHECIMENTO: join(dir, '.gmk', 'knowledge') } })
  const a = await iniciar(t, dir)
  const licoes = await a.get('/licoes.json')
  assert.equal(licoes.status, 200)
  assert.deepEqual(JSON.parse(licoes.texto), { candidatas: 1 }, 'conta as lições do projeto com o script do kit')
  const grafo = await a.get('/grafo')
  assert.equal(grafo.status, 200)
  assert.match(grafo.texto, /licao-0001/)
  const aprovar = await a.post('/licao', { id: 'licao-0010', acao: 'aprovar' }, { 'x-gmk-token': a.token })
  assert.equal(aprovar.status, 200)
  assert.match(ler(dir, '.gmk/knowledge/licao-0010.md'), /status: aprovada/)
  assert.ok(!existsSync(join(dir, 'prova.txt')), 'o script do projeto não pode ter rodado')
})

test('falha do grafo vira erro tratado e a Ágora continua respondendo', async t => {
  const dir = pasta(t)
  escrever(dir, '.gmk/knowledge', 'isto é um arquivo, não uma pasta')
  const a = await iniciar(t, dir)
  const grafo = await a.get('/grafo')
  assert.equal(grafo.status, 500)
  assert.match(grafo.texto, /Não consegui montar o grafo/)
  assert.equal((await a.get('/')).status, 200)
  assert.deepEqual(JSON.parse((await a.get('/licoes.json')).texto), { candidatas: 0 })
  assert.equal((await a.post('/licao', { id: 'licao-0001', acao: 'aprovar' }, { 'x-gmk-token': a.token })).status, 404)
  assert.equal((await a.get('/modo')).status, 200)
})

test('ações que mudam algo recusam sem token ou com Origin de outro site; Host estranho é barrado', async t => {
  const a = await iniciar(t, pasta(t))
  assert.equal((await a.post('/licao', { id: 'licao-0001', acao: 'aprovar' })).status, 403)
  assert.equal((await a.post('/decidir', { id: 'x', decisao: 'allow' })).status, 403)
  assert.equal((await a.post('/conversar', { texto: 'oi' })).status, 403)
  assert.equal((await a.post('/modo', { modo: 'liberar' }, { 'x-gmk-token': a.token, origin: 'https://exemplo.com' })).status, 403)
  assert.equal((await a.post('/evento', { ev: 'x' }, { origin: 'https://exemplo.com' })).status, 403)
  // O servidor pode fechar a conexão logo após o 403; no Windows isso chega como ECONNRESET, que também vale como recusa.
  const host = await new Promise(ok => {
    const r = request({ host: '127.0.0.1', port: a.porta, path: '/', headers: { host: 'exemplo.com' } }, res => { res.resume(); ok(res.statusCode) })
    r.on('error', () => ok(403))
    r.end()
  })
  assert.equal(host, 403)
})

test('settings.local.json com formatação própria sobrevive a ligar e desligar sem diff', async t => {
  const dir = pasta(t)
  const original = JSON.stringify({ permissions: { allow: ['Bash(npm test)'] }, hooks: { Stop: [{ hooks: [{ type: 'command', command: 'echo fim' }] }] }, outro: [1, 2] }, null, 4).replace(/\n/g, '\r\n') + '\r\n'
  escrever(dir, '.claude/settings.local.json', original)
  const a = await iniciar(t, dir)
  const ligado = ler(dir, '.claude/settings.local.json')
  assert.match(ligado, /gancho\.mjs/)
  assert.ok(ligado.includes('\r\n    "permissions"'), 'mantém o recuo de 4 espaços e o CRLF')
  assert.match(ligado, /echo fim/, 'o hook do usuário continua lá')
  a.filho.kill()
  const r = spawnSync(process.execPath, [INSTALADOR, 'agora', dir, '--desligar'], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  assert.equal(ler(dir, '.claude/settings.local.json'), original)
  assert.match(r.stdout, /Ficaram em \.gmk\/agora: .*gancho\.mjs/)
})

test('arquivo de configuração que só tinha os hooks da Ágora some ao desligar', async t => {
  const dir = pasta(t)
  const a = await iniciar(t, dir)
  assert.ok(existsSync(join(dir, '.claude', 'settings.local.json')))
  a.filho.kill()
  assert.equal(spawnSync(process.execPath, [INSTALADOR, 'agora', dir, '--desligar']).status, 0)
  assert.ok(!existsSync(join(dir, '.claude', 'settings.local.json')))
})

test('se copiar o gancho falhar, a configuração volta ao que era', t => {
  const dir = pasta(t)
  const original = '{\n  "permissions": {}\n}\n'
  escrever(dir, '.claude/settings.local.json', original)
  escrever(dir, '.gmk', 'um arquivo onde deveria haver uma pasta') // a cópia de .gmk/agora/gancho.mjs não consegue gravar
  assert.throws(() => configurar(dir, 4477, true))
  assert.equal(ler(dir, '.claude/settings.local.json'), original)
  const dir2 = pasta(t)
  escrever(dir2, '.gmk', 'arquivo')
  assert.throws(() => configurar(dir2, 4477, true))
  assert.ok(!existsSync(join(dir2, '.claude', 'settings.local.json')), 'não deixa arquivo novo para trás')
})

test('JSON inválido em settings.local.json para antes de gravar qualquer coisa', t => {
  const dir = pasta(t)
  escrever(dir, '.claude/settings.local.json', '{ // comentário\n  "a": 1 }\n')
  assert.throws(() => configurar(dir, 4477, true))
  assert.equal(ler(dir, '.claude/settings.local.json'), '{ // comentário\n  "a": 1 }\n')
  assert.ok(!existsSync(join(dir, '.gmk')))
})
