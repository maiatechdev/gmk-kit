// Protege arquivos sensíveis: barra ou pede confirmação antes de escrever neles.
// Só compara o caminho; nunca lê o conteúdo de nenhum arquivo do projeto, exceto a própria lista (.gmk/protecao.json).
// Se algo der errado aqui, não faz nada: o hook nunca trava a sessão.
import { readFileSync } from 'node:fs'
import { isAbsolute, relative, resolve, sep } from 'node:path'

// Barrados por padrão (o usuário pode liberar em .gmk/protecao.json).
const BLOQUEAR = [
  '.claude/settings.json', '.claude/settings.local.json', '.gmk/protecao.json', '.git/**',
  '.env', '.env.*', '**/.env', '**/.env.*', '**/*.pem', '**/*.key',
]
// Peças de exemplo que podem ser editadas.
const EXEMPLOS = ['.env.example', '.env.sample', '.env.template', '**/.env.example', '**/.env.sample', '**/.env.template']
// Pedem confirmação do usuário.
const PERGUNTAR = ['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'poetry.lock', 'Cargo.lock', 'composer.lock', 'Gemfile.lock', '**/package-lock.json', '**/yarn.lock', '**/pnpm-lock.yaml', '**/poetry.lock', '**/Cargo.lock', '**/composer.lock', '**/Gemfile.lock']

export function glob(g) {
  let r = ''
  for (let i = 0; i < g.length; i++) {
    const c = g[i]
    if (c === '*' && g[i + 1] === '*') { r += '.*'; i++; if (g[i + 1] === '/') i++ }
    else if (c === '*') r += '[^/]*'
    else if (c === '?') r += '[^/]'
    else r += c.replace(/[.+^${}()|[\]\\]/g, '\\$&')
  }
  return new RegExp('^' + r + '$', 'i')
}
const casa = (lista, rel) => lista.some(g => glob(g).test(rel))

// Decide o que fazer com um caminho relativo ao projeto: 'bloquear', 'perguntar' ou null.
export function decidir(rel, cfg = {}) {
  const usarPadrao = cfg.usarPadrao !== false
  const liberar = [...(Array.isArray(cfg.liberar) ? cfg.liberar : []), ...(usarPadrao ? EXEMPLOS : [])]
  const bloquear = [...(usarPadrao ? BLOQUEAR : []), ...(Array.isArray(cfg.proteger) ? cfg.proteger : [])]
  const perguntar = [...(usarPadrao ? PERGUNTAR : []), ...(Array.isArray(cfg.perguntar) ? cfg.perguntar : [])]
  // O arquivo da lista nunca pode ser liberado por ele mesmo.
  if (rel !== '.gmk/protecao.json' && casa(liberar, rel)) return null
  if (casa(bloquear, rel)) return 'bloquear'
  if (casa(perguntar, rel)) return 'perguntar'
  return null
}

function principal(entrada) {
  const dados = JSON.parse(entrada || '{}')
  const alvo = dados.tool_input?.file_path ?? dados.tool_input?.notebook_path
  if (typeof alvo !== 'string' || !alvo) return null
  const raiz = resolve(dados.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd())
  const abs = isAbsolute(alvo) ? resolve(alvo) : resolve(raiz, alvo)
  const rel = relative(raiz, abs).split(sep).join('/')
  if (!rel || rel.startsWith('..') || isAbsolute(rel)) return null // fora do projeto: não é com a gente
  let cfg = {}
  try { cfg = JSON.parse(readFileSync(resolve(raiz, '.gmk', 'protecao.json'), 'utf8')) } catch {}
  const d = decidir(rel, cfg)
  if (!d) return null
  const motivo = d === 'bloquear'
    ? `O GMK protege "${rel}" e não deixa o agente escrever nele. Se for mesmo necessário, o usuário libera editando .gmk/protecao.json (campo "liberar") ou faz a alteração à mão.`
    : `"${rel}" costuma ser gerado por uma ferramenta, não editado à mão. Confirme se é isso mesmo que você quer.`
  return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: d === 'bloquear' ? 'deny' : 'ask', permissionDecisionReason: motivo } }
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop())) {
  let entrada = ''
  process.stdin.on('data', d => (entrada += d)).on('end', () => {
    try {
      const saida = principal(entrada)
      if (saida) console.log(JSON.stringify(saida))
    } catch {}
  })
}
