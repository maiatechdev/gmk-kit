// Protege arquivos sensíveis: barra ou pede confirmação antes de escrever neles, seja pelas ferramentas de edição
// ou por comando de terminal que cite o caminho. É uma barreira contra descuido: um script que monte o caminho
// por conta própria passa. Só compara nomes de caminho; nunca lê o conteúdo de nenhum arquivo do projeto,
// exceto a própria lista (.gmk/protecao.json).
// Se algo der errado aqui, não faz nada: o hook nunca trava a sessão.
import { readFileSync } from 'node:fs'
import { isAbsolute, relative, resolve, sep } from 'node:path'

// Barrados por padrão (o usuário pode liberar em .gmk/protecao.json).
const BLOQUEAR = [
  '.claude/settings.json', '.claude/settings.local.json', '.gmk/protecao.json', '.git', '.git/**',
  '.env', '.env.*', '**/.env', '**/.env.*', '**/*.pem', '**/*.key',
]
// Peças de exemplo que podem ser editadas.
const EXEMPLOS = ['.env.example', '.env.sample', '.env.template', '**/.env.example', '**/.env.sample', '**/.env.template']
// Pedem confirmação do usuário.
const PERGUNTAR = ['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'poetry.lock', 'Cargo.lock', 'composer.lock', 'Gemfile.lock', '**/package-lock.json', '**/yarn.lock', '**/pnpm-lock.yaml', '**/poetry.lock', '**/Cargo.lock', '**/composer.lock', '**/Gemfile.lock']

// Segredos: também barrados para leitura em comando de terminal.
const SEGREDOS = ['.env', '.env.*', '**/.env', '**/.env.*', '**/*.pem', '**/*.key']
const ESCRITA = /(^|[\s;|&(])(tee|cp|mv|rm|del|erase|rd|rmdir|ren|rename|touch|truncate|ni|new-item|set-content|sc|add-content|ac|out-file|copy-item|cpi|copy|move-item|mi|move|remove-item|ri|clear-content|rename-item|rni|dd|install|ln|chmod|chown|icacls|attrib)(\s|$)|\bsed\s+(-[a-z]*i|--in-place)|\bperl\s+-[a-z]*i|\bgit\s+(checkout|restore|reset|clean|rm|mv)\b/i
const LEITURA = /(^|[\s;|&(])(cat|type|head|tail|less|more|bat|grep|egrep|rg|sed|awk|get-content|gc|select-string|sls|findstr|xxd|od|strings|base64|curl)(\s|$)/i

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

// Procura, num comando de terminal, caminhos protegidos que estão sendo escritos (ou segredos lidos).
export function decidirComando(comando, raiz, cfg = {}) {
  const limpo = comando.replace(/\\/g, '/')
  const verifica = (t) => {
    if (!t) return null
    if (process.platform === 'win32' && /^\/[a-z]\//i.test(t)) t = t[1].toUpperCase() + ':' + t.slice(2)
    const abs = isAbsolute(t) ? resolve(t) : resolve(raiz, t)
    const rel = relative(raiz, abs).split(sep).join('/')
    if (!rel || rel.startsWith('..') || isAbsolute(rel)) return null
    const d = decidir(rel, cfg)
    return d ? { d, rel } : null
  }
  let melhor = null
  const guarda = (r) => { if (r && (!melhor || (r.d === 'bloquear' && melhor.d !== 'bloquear'))) melhor = r }
  // 1) Redirecionamento (> e >>): vale só o destino, para "2>/dev/null" não contar.
  for (const m of limpo.matchAll(/\d*>>?\|?\s*['"]?([^\s;|&<>()'"`]+)/g)) guarda(verifica(m[1]))
  // 2) Comando que escreve (cp, mv, rm, tee, Set-Content...) ou lê segredo (cat, type...): vale qualquer caminho citado.
  const escreve = ESCRITA.test(comando)
  const le = LEITURA.test(comando)
  if (escreve || le) {
    for (const t of limpo.split(/[\s;|&<>()'"`=,]+/)) {
      const r = verifica(t)
      if (!r) continue
      if (r.d === 'bloquear' && (escreve || casa(SEGREDOS, r.rel))) guarda(r)
      else if (r.d === 'perguntar' && escreve) guarda(r)
    }
  }
  return melhor
}

function principal(entrada) {
  const dados = JSON.parse(entrada || '{}')
  const raiz = resolve(dados.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd())
  let cfg = {}
  try { cfg = JSON.parse(readFileSync(resolve(raiz, '.gmk', 'protecao.json'), 'utf8')) } catch {}
  let d = null, rel = '', porComando = false
  const comando = dados.tool_input?.command
  const alvo = dados.tool_input?.file_path ?? dados.tool_input?.notebook_path
  if (typeof comando === 'string' && comando) {
    const r = decidirComando(comando, raiz, cfg)
    if (r) { d = r.d; rel = r.rel; porComando = true }
  } else if (typeof alvo === 'string' && alvo) {
    const abs = isAbsolute(alvo) ? resolve(alvo) : resolve(raiz, alvo)
    rel = relative(raiz, abs).split(sep).join('/')
    if (!rel || rel.startsWith('..') || isAbsolute(rel)) return null // fora do projeto: não é com a gente
    d = decidir(rel, cfg)
  }
  if (!d) return null
  const motivo = d === 'bloquear'
    ? `O GMK protege "${rel}" e não deixa o agente ${porComando ? 'escrever nele nem ler segredos por comando' : 'escrever nele'}. Se for mesmo necessário, o usuário libera editando .gmk/protecao.json (campo "liberar") ou faz a alteração à mão.`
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
