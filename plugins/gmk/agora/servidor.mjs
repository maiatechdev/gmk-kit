// Servidor local da Ágora e ligação dos hooks no projeto.
import { createServer } from 'node:http'
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const aqui = dirname(fileURLToPath(import.meta.url))
const EVENTOS = ['SessionStart', 'UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'PostToolUseFailure',
  'PermissionRequest', 'SubagentStart', 'SubagentStop', 'Stop', 'SessionEnd']
const TOOL = ['PreToolUse', 'PostToolUse', 'PostToolUseFailure', 'PermissionRequest']

// Liga ou desliga os hooks em .claude/settings.local.json, sem tocar nos hooks que já existem.
export function configurar(projeto, porta, ligar) {
  const arquivo = join(projeto, '.claude', 'settings.local.json')
  if (!ligar && !existsSync(arquivo)) return arquivo
  // JSON inválido gera erro aqui, antes de qualquer escrita.
  const cfg = existsSync(arquivo) ? JSON.parse(readFileSync(arquivo, 'utf8')) : {}
  const hooks = (cfg.hooks ??= {})
  const nosso = h => h.args?.[0]?.endsWith('/.gmk/agora/gancho.mjs')
  for (const evento of EVENTOS) {
    const resto = (hooks[evento] ?? [])
      .map(g => ({ ...g, hooks: (g.hooks ?? []).filter(h => !nosso(h)) }))
      .filter(g => g.hooks.length)
    if (ligar) resto.push({
      ...(TOOL.includes(evento) && { matcher: '*' }),
      hooks: [{ type: 'command', command: 'node', args: ['${CLAUDE_PROJECT_DIR}/.gmk/agora/gancho.mjs', String(porta)], async: true, timeout: 5 }]
    })
    if (resto.length) hooks[evento] = resto
    else delete hooks[evento]
  }
  if (!Object.keys(hooks).length) delete cfg.hooks
  if (ligar) cpSync(join(aqui, 'gancho.mjs'), join(projeto, '.gmk', 'agora', 'gancho.mjs'), { recursive: true })
  mkdirSync(dirname(arquivo), { recursive: true })
  writeFileSync(arquivo, JSON.stringify(cfg, null, 2) + '\n')
  return arquivo
}

export function servir(porta) {
  const historico = []
  const ouvintes = new Set()
  const inicio = Date.now()
  let n = 0
  const servidor = createServer((req, res) => {
    // Só atende o próprio computador; o Host barra páginas externas que apontem para cá.
    const real = servidor.address().port
    if (![`127.0.0.1:${real}`, `localhost:${real}`].includes(req.headers.host)) return res.writeHead(403).end()
    const rota = req.url.split('?')[0]
    if (req.method === 'GET' && rota === '/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
      return res.end(readFileSync(join(aqui, 'agora.html')))
    }
    if (req.method === 'GET' && rota === '/eventos') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' })
      res.write(': ok\n\n')
      for (const linha of historico) res.write(linha)
      ouvintes.add(res)
      return req.on('close', () => ouvintes.delete(res))
    }
    if (req.method === 'POST' && rota === '/evento') {
      // Navegadores sempre mandam Origin em POST: recusar impede eventos forjados por sites.
      if (req.headers.origin || !req.headers['content-type']?.startsWith('application/json')) return res.writeHead(403).end()
      const partes = []
      let total = 0
      req.on('data', d => { total += d.length; if (total > 65536) req.destroy(); else partes.push(d) })
      return req.on('end', () => {
        try {
          const evento = JSON.parse(Buffer.concat(partes).toString('utf8'))
          const linha = `data: ${JSON.stringify({ ...evento, n: ++n, inicio, hora: Date.now() })}\n\n`
          historico.push(linha)
          if (historico.length > 500) historico.shift()
          for (const o of ouvintes) o.write(linha)
          res.writeHead(204).end()
        } catch { res.writeHead(400).end() }
      })
    }
    res.writeHead(404).end()
  })
  servidor.listen(porta, '127.0.0.1')
  return servidor
}

export function agora(args) {
  const porta = Number(process.env.GMK_AGORA_PORT) || 4477
  const desligar = args.includes('--desligar')
  const projeto = resolve(args.find(a => !a.startsWith('-')) ?? '.')
  if (!existsSync(projeto)) { console.error('Pasta não encontrada: ' + projeto); process.exit(1) }
  if (desligar) {
    console.log('Ágora desligada: hooks removidos de ' + configurar(projeto, porta, false))
    return
  }
  const servidor = servir(porta)
  servidor.on('error', e => {
    console.error(e.code === 'EADDRINUSE' ? `A porta ${porta} está ocupada. A Ágora já está aberta? Outra porta: GMK_AGORA_PORT.` : e.message)
    process.exit(1)
  })
  servidor.on('listening', () => {
    try { configurar(projeto, porta, true) }
    catch (e) { console.error('Não alterei .claude/settings.local.json: ' + e.message); process.exit(1) }
    console.log(`Ágora em http://127.0.0.1:${porta}
Observando: ${projeto}
Abra uma sessão nova do Claude Code nessa pasta.
Ctrl+C fecha a Ágora. Para remover os hooks: gmk-kit agora --desligar`)
  })
}
