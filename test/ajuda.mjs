// Apoio dos testes: pastas temporárias e chamadas ao instalador como um processo de verdade.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
export const INSTALADOR = join(RAIZ, 'bin', 'instalar.mjs')
export const GRAFO = join(RAIZ, 'plugins', 'gmk', 'scripts', 'grafo.mjs')

export function pasta(t) {
  const dir = mkdtempSync(join(tmpdir(), 'gmk-teste-'))
  t?.after?.(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

export function gmk(args, { cwd, input, env } = {}) {
  const r = spawnSync(process.execPath, [INSTALADOR, ...args], { cwd, input, encoding: 'utf8', env: { ...process.env, NO_COLOR: '1', GMK_SEM_NAVEGADOR: '1', ...env } })
  return { status: r.status, saida: r.stdout, erro: r.stderr }
}

// Todos os arquivos de uma pasta, com o hash do conteúdo.
export function arvore(raiz, base = raiz, saida = {}) {
  for (const nome of readdirSync(raiz)) {
    const caminho = join(raiz, nome)
    if (statSync(caminho).isDirectory()) arvore(caminho, base, saida)
    else saida[caminho.slice(base.length + 1).split('\\').join('/')] = createHash('sha256').update(readFileSync(caminho)).digest('hex')
  }
  return saida
}

export const escrever = (dir, arquivo, texto) => {
  mkdirSync(dirname(join(dir, arquivo)), { recursive: true })
  writeFileSync(join(dir, arquivo), texto)
}
export const ler = (dir, arquivo) => readFileSync(join(dir, arquivo), 'utf8')
