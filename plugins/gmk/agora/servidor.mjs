// Servidor local da Ágora e ligação dos hooks no projeto.
import { execFile, execFileSync, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { createServer } from 'node:http'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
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

export function servir(porta, { projeto = process.cwd(), editar = false } = {}) {
  const historico = []
  const ouvintes = new Set()
  const inicio = Date.now()
  const token = randomBytes(16).toString('hex')
  let n = 0
  let filho = null
  let sessao = null

  const emitir = evento => {
    const linha = `data: ${JSON.stringify({ ...evento, n: ++n, inicio, hora: Date.now() })}\n\n`
    historico.push(linha)
    if (historico.length > 500) historico.shift()
    for (const o of ouvintes) o.write(linha)
  }
  const chat = (de, texto) => emitir({ ev: 'Chat', de, texto })
  const ocupado = ocupado => emitir({ ev: 'Chat', de: 'estado', ocupado })

  // Conversa: roda o Claude Code sem tela (claude -p) na pasta observada e continua a mesma sessão.
  // O texto vai pela entrada padrão, nunca na linha de comando.
  function conversar(texto) {
    const args = ['-p', '--output-format', 'stream-json', '--verbose']
    if (sessao) args.push('--resume', sessao)
    if (editar) args.push('--permission-mode', 'acceptEdits')
    const bin = process.env.GMK_CLAUDE_BIN || 'claude'
    const win = process.platform === 'win32'
    const c = win
      ? spawn([bin, ...args].join(' '), { cwd: projeto, shell: true, windowsHide: true })
      : spawn(bin, args, { cwd: projeto })
    filho = c
    ocupado(true)
    let resto = '', erro = '', respondeu = false
    const linha = l => {
      let m
      try { m = JSON.parse(l) } catch { return }
      if (typeof m.session_id === 'string' && /^[0-9a-f-]{36}$/i.test(m.session_id)) sessao = m.session_id
      if (m.type === 'assistant' && !m.parent_tool_use_id) {
        for (const b of m.message?.content ?? []) if (b.type === 'text' && b.text?.trim()) { respondeu = true; chat('claude', b.text.trim()) }
      }
      if (m.type === 'result' && m.is_error) {
        respondeu = true
        chat('erro', m.result ? String(m.result).slice(0, 400) : 'O Claude terminou com erro.')
      }
    }
    c.stdout.setEncoding('utf8').on('data', d => {
      resto += d
      const ls = resto.split('\n'); resto = ls.pop()
      ls.forEach(linha)
    })
    c.stderr.setEncoding('utf8').on('data', d => { erro = (erro + d).slice(-300) })
    c.on('error', e => {
      chat('erro', e.code === 'ENOENT' ? 'Não encontrei o comando "claude". Ele precisa estar instalado e no PATH.' : 'Não consegui iniciar o Claude: ' + e.message)
    })
    c.on('close', codigo => {
      if (resto.trim()) linha(resto)
      if (filho === c) filho = null
      if (codigo && !respondeu && !c.killed) chat('erro', 'O Claude saiu com erro' + (erro.trim() ? ': ' + erro.trim() : '.'))
      ocupado(false)
    })
    c.stdin.on('error', () => {})
    c.stdin.end(texto)
  }
  function parar() {
    if (!filho) return
    if (process.platform === 'win32') execFile('taskkill', ['/pid', String(filho.pid), '/T', '/F'], () => {})
    else filho.kill('SIGTERM')
    chat('erro', 'Interrompido por você.')
  }

  const grafo = () => {
    const doProjeto = join(projeto, '.gmk', 'scripts', 'grafo.mjs')
    const script = existsSync(doProjeto) ? doProjeto : join(aqui, '..', 'scripts', 'grafo.mjs')
    const pasta = mkdtempSync(join(tmpdir(), 'gmk-grafo-'))
    const saida = join(pasta, 'grafo.html')
    try {
      execFileSync(process.execPath, [script, 'interface', saida], { cwd: projeto, stdio: 'ignore', timeout: 10000 })
      return readFileSync(saida)
    } finally { rmSync(pasta, { recursive: true, force: true }) }
  }

  const corpo = (req, res, aoTerminar) => {
    const partes = []
    let total = 0
    req.on('data', d => { total += d.length; if (total > 65536) req.destroy(); else partes.push(d) })
    req.on('end', () => {
      try { aoTerminar(JSON.parse(Buffer.concat(partes).toString('utf8'))) } catch { res.writeHead(400).end() }
    })
  }

  const servidor = createServer((req, res) => {
    // Só atende o próprio computador; o Host barra páginas externas que apontem para cá.
    const real = servidor.address().port
    const hosts = [`127.0.0.1:${real}`, `localhost:${real}`]
    if (!hosts.includes(req.headers.host)) return res.writeHead(403).end()
    const rota = req.url.split('?')[0]
    const json = req.headers['content-type']?.startsWith('application/json')
    if (req.method === 'GET' && rota === '/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
      return res.end(readFileSync(join(aqui, 'agora.html'), 'utf8').replace('/*TOKEN*/', () => token))
    }
    if (req.method === 'GET' && rota === '/grafo') {
      try {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
        return res.end(grafo())
      } catch { return res.writeHead(500).end() }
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
      if (req.headers.origin || !json) return res.writeHead(403).end()
      return corpo(req, res, e => { emitir(e); res.writeHead(204).end() })
    }
    // Conversa e controle: só a própria página (Origin igual ao Host) e com o token desta execução.
    if (req.method === 'POST' && (rota === '/conversar' || rota === '/parar')) {
      const o = req.headers.origin
      if (!json || req.headers['x-gmk-token'] !== token || (o && !hosts.map(h => 'http://' + h).includes(o))) return res.writeHead(403).end()
      if (rota === '/parar') { parar(); return res.writeHead(204).end() }
      return corpo(req, res, ({ texto }) => {
        if (typeof texto !== 'string' || !texto.trim() || texto.length > 8000) return res.writeHead(400).end()
        if (filho) return res.writeHead(409).end()
        chat('voce', texto.trim())
        conversar(texto.trim())
        res.writeHead(202).end()
      })
    }
    res.writeHead(404).end()
  })
  servidor.listen(porta, '127.0.0.1')
  servidor.on('close', () => filho?.kill())
  process.on('exit', () => filho?.kill())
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
  const servidor = servir(porta, { projeto, editar: args.includes('--editar') })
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
Converse com o Claude e abra o grafo de práticas pela própria Ágora.${args.includes('--editar') ? '\nModo --editar: o Claude da Ágora pode editar arquivos sem perguntar.' : ''}
Ctrl+C fecha a Ágora. Para remover os hooks: gmk-kit agora --desligar`)
  })
}
