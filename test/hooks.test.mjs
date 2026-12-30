import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { RAIZ, pasta } from './ajuda.mjs'

const SCRIPTS = join(RAIZ, 'plugins', 'gmk', 'scripts')
const rodar = (script, entrada, cwd) => spawnSync(process.execPath, [join(SCRIPTS, script)], { input: entrada, encoding: 'utf8', cwd })
const comando = c => JSON.stringify({ tool_name: 'Bash', tool_input: { command: c } })

test('guarda-push: entrada inválida ou vazia sai 0, sem pilha e sem decisão', () => {
  for (const entrada of ['isto não é json', '', '{', 'null']) {
    const r = rodar('guarda-push.mjs', entrada)
    assert.equal(r.status, 0, `entrada ${JSON.stringify(entrada)}`)
    assert.equal(r.stdout, '')
    assert.equal(r.stderr, '')
  }
})

test('guarda-push: git push pede confirmação e git status libera', () => {
  const ask = JSON.parse(rodar('guarda-push.mjs', comando('git push origin main')).stdout)
  assert.equal(ask.hookSpecificOutput.permissionDecision, 'ask')
  assert.equal(rodar('guarda-push.mjs', comando('gh pr create --fill')).stdout.includes('"ask"'), true)
  assert.equal(rodar('guarda-push.mjs', comando('git status')).stdout, '')
})

test('protecao: escrita em .env é negada, arquivo comum passa, entrada inválida sai 0', t => {
  const dir = pasta(t)
  const dados = ferramenta => JSON.stringify({ cwd: dir, tool_name: 'Write', tool_input: ferramenta })
  const negado = JSON.parse(rodar('protecao.mjs', dados({ file_path: join(dir, '.env') }), dir).stdout)
  assert.equal(negado.hookSpecificOutput.permissionDecision, 'deny')
  assert.equal(rodar('protecao.mjs', dados({ file_path: join(dir, 'src', 'app.js') }), dir).stdout, '')
  const cat = JSON.parse(rodar('protecao.mjs', JSON.stringify({ cwd: dir, tool_input: { command: 'cat .env' } }), dir).stdout)
  assert.equal(cat.hookSpecificOutput.permissionDecision, 'deny')
  const ruim = rodar('protecao.mjs', 'não é json', dir)
  assert.equal(ruim.status, 0)
  assert.equal(ruim.stderr, '')
})
