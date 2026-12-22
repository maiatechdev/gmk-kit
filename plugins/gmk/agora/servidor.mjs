// Servidor local da Ágora e ligação dos hooks no projeto.
import { execFile, execFileSync, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { createServer } from 'node:http'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { calcularUso, medirContexto } from './gastos.mjs'
import { Detector, checarContexto } from './desperdicio.mjs'
import { abrirRegistro } from './registro.mjs'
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

const PAPEIS = ['analista', 'pm', 'po', 'sm', 'arquiteto', 'ux', 'dados', 'dev', 'qa', 'devops']

// Lê a ficha do agente (arquivo do plugin) para o chat falar com a voz dele.
function ficha(id) {
  if (!PAPEIS.includes(id)) return null
  const arq = join(aqui, '..', 'agents', id + '.md')
  if (!existsSync(arq)) return null
  const texto = readFileSync(arq, 'utf8').replace(/\r\n/g, '\n')
  const corpo = texto.replace(/^---\n[\s\S]*?\n---\n/, '').trim()
  const nome = /^description:\s*"?([^"(]+?)\s*\(/m.exec(texto)?.[1] ?? id
  return { nome, corpo }
}

export function servir(porta, { projeto = process.cwd(), editar = false } = {}) {
  const historico = []
  const ouvintes = new Set()
  const inicio = Date.now()
  const token = randomBytes(16).toString('hex')
  let n = 0
  let filho = null
  let sessao = null
  let agenteChat = 'claude'
  let fim = 0
  const sessoesChat = new Set()
  const registro = abrirRegistro(projeto)
  const detector = new Detector()
  const vistasCtx = new Map()
  const ultimoAviso = new Map()
  let timerCtx = null
  const limiteCtx = Number(process.env.GMK_AGORA_CONTEXTO_MAX) || 150000

  const emitir = evento => {
    const linha = `data: ${JSON.stringify({ ...evento, n: ++n, inicio, hora: Date.now() })}\n\n`
    historico.push(linha)
    if (historico.length > 500) historico.shift()
    for (const o of ouvintes) o.write(linha)
  }
  // Avisos de desperdício: no máximo um de cada tipo a cada 30 s, para não virar ruído.
  const avisar = lista => {
    for (const a of lista) {
      registro.alerta(a)
      if (Date.now() - (ultimoAviso.get(a.tipo) ?? 0) < 30000) continue
      ultimoAviso.set(a.tipo, Date.now())
      emitir(a)
    }
  }
  const checarCtx = async () => {
    try {
      const uso = await calcularUso({ projeto, escopo: 'projeto' })
      avisar(checarContexto(uso.sessoes ?? [], { limite: limiteCtx, vistas: vistasCtx }))
    } catch { /* medir é opcional */ }
  }
  // O detector e o registro só olham o que o hook já mandou; nunca atrapalham o evento.
  const observar = e => {
    try {
      registro.observar(e)
      avisar(detector.observar(e))
      if (e.ev === 'Stop') { clearTimeout(timerCtx); timerCtx = setTimeout(checarCtx, 3000); timerCtx.unref?.() }
    } catch { /* ignora */ }
  }
  const chat = (de, texto, agente = agenteChat) => emitir({ ev: 'Chat', de, texto, agente })
  const ocupado = ocupado => emitir({ ev: 'Chat', de: 'estado', ocupado })

  // Conversa: roda o Claude Code sem tela (claude -p) na pasta observada e continua a mesma sessão.
  // O texto vai pela entrada padrão, nunca na linha de comando.
  function conversar(texto, agente) {
    agenteChat = agente
    const f = ficha(agente)
    const estilo = 'Você está conversando pela Ágora, o escritório visual dos agentes. Responda em português, como um colega de equipe: em linguagem natural, direto e curto, contando o que achou e o que fez. Não cole scripts, comandos, saídas de terminal nem blocos de código a menos que a pessoa peça; esses detalhes ela vê no Claude Code.'
    const prompt = f
      ? `${estilo}\n\nNesta conversa você é ${f.nome} (${agente}). Siga a ficha abaixo.\n\n<ficha>\n${f.corpo}\n</ficha>\n\nMensagem da pessoa:\n${texto}`
      : `${estilo}\n\nNesta conversa você é o Logos, o orquestrador da equipe de agentes GMK: coordena os agentes e fala com a pessoa em nome do time.\n\nMensagem da pessoa:\n${texto}`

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
      if (typeof m.session_id === 'string' && /^[0-9a-f-]{36}$/i.test(m.session_id)) { sessao = m.session_id; sessoesChat.add(sessao.slice(0, 8)) }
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
      fim = Date.now()
      if (codigo && !respondeu && !c.killed) chat('erro', 'O Claude saiu com erro' + (erro.trim() ? ': ' + erro.trim() : '.'))
      ocupado(false)
    })
    c.stdin.on('error', () => {})
    c.stdin.end(prompt)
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
      // marca a página como aberta pela Ágora: libera os botões de aprovar lição (com o token desta execução)
      return Buffer.from(readFileSync(saida, 'utf8').replace('/*AGORA*/null', () => JSON.stringify({ token })))
    } finally { rmSync(pasta, { recursive: true, force: true }) }
  }

  const scriptGrafo = () => {
    const doProjeto = join(projeto, '.gmk', 'scripts', 'grafo.mjs')
    return existsSync(doProjeto) ? doProjeto : join(aqui, '..', 'scripts', 'grafo.mjs')
  }
  const candidatas = () => {
    try {
      const txt = execFileSync(process.execPath, [scriptGrafo(), 'listar'], { cwd: projeto, encoding: 'utf8', timeout: 8000 })
      return txt.split('\n').filter(l => /^\S+\s+candidata\s/.test(l)).length
    } catch { return 0 }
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
    if (req.method === 'GET' && rota === '/inter.woff2') {
      res.writeHead(200, { 'content-type': 'font/woff2', 'cache-control': 'public, max-age=604800' })
      return res.end(readFileSync(join(aqui, 'inter.woff2')))
    }
    if (req.method === 'GET' && rota === '/gastos') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
      return res.end(readFileSync(join(aqui, 'gastos.html')))
    }
    if (req.method === 'GET' && rota === '/uso.json') {
      const escopo = new URL(req.url, 'http://x').searchParams.get('escopo') === 'tudo' ? 'tudo' : 'projeto'
      return calcularUso({ projeto, escopo }).then(
        d => { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(d)) },
        () => res.writeHead(500).end())
    }
    if (req.method === 'GET' && rota === '/contexto.json') {
      try {
        res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
        return res.end(JSON.stringify(medirContexto(projeto)))
      } catch { return res.writeHead(500).end() }
    }
    if (req.method === 'GET' && rota === '/grafo') {
      try {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
        return res.end(grafo())
      } catch { return res.writeHead(500).end() }
    }
    if (req.method === 'GET' && rota === '/licoes.json') {
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      return res.end(JSON.stringify({ candidatas: candidatas() }))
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
      return corpo(req, res, e => {
        // Eventos da sessão do chat são do agente com quem a pessoa está falando.
        if ((filho || Date.now() - fim < 4000) && sessoesChat.has(e.sessao) && e.agente === 'claude') e.agente = agenteChat
        emitir(e); observar(e); res.writeHead(204).end()
      })
    }
    // Conversa e controle: só a própria página (Origin igual ao Host) e com o token desta execução.
    // Aprovar ou aposentar uma lição do grafo: só a página, com o token desta execução.
    if (req.method === 'POST' && rota === '/licao') {
      const o = req.headers.origin
      if (!json || req.headers['x-gmk-token'] !== token || (o && !hosts.map(h => 'http://' + h).includes(o))) return res.writeHead(403).end()
      return corpo(req, res, ({ id, acao }) => {
        if (typeof id !== 'string' || !/^licao-\d{1,6}$/.test(id) || !['aprovar', 'aposentar'].includes(acao)) return res.writeHead(400).end()
        try {
          execFileSync(process.execPath, [scriptGrafo(), acao, id], { cwd: projeto, stdio: 'ignore', timeout: 8000 })
          res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ok: true }))
        } catch { res.writeHead(404).end() }
      })
    }
    if (req.method === 'POST' && (rota === '/conversar' || rota === '/parar')) {
      const o = req.headers.origin
      if (!json || req.headers['x-gmk-token'] !== token || (o && !hosts.map(h => 'http://' + h).includes(o))) return res.writeHead(403).end()
      if (rota === '/parar') { parar(); return res.writeHead(204).end() }
      return corpo(req, res, ({ texto, agente }) => {
        if (typeof texto !== 'string' || !texto.trim() || texto.length > 8000) return res.writeHead(400).end()
        if (agente != null && !PAPEIS.includes(agente)) return res.writeHead(400).end()
        if (filho) return res.writeHead(409).end()
        chat('voce', texto.trim(), agente ?? 'claude')
        conversar(texto.trim(), agente ?? 'claude')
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
