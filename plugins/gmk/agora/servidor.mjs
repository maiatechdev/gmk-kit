// Servidor local da Ágora e ligação dos hooks no projeto.
import { servirOtel, configurarOtel, scriptsOtel } from './otel.mjs'
import { execFile, execFileSync, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { createServer } from 'node:http'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { calcularUso, medirContexto } from './gastos.mjs'
import { Detector, checarContexto } from './desperdicio.mjs'
import { abrirRegistro, lerEventos, listarSessoes } from './registro.mjs'
import { abrirConversa } from './conversa.mjs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const aqui = dirname(fileURLToPath(import.meta.url))
const EVENTOS = ['SessionStart', 'UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'PostToolUseFailure',
  'PermissionRequest', 'SubagentStart', 'SubagentStop', 'Stop', 'SessionEnd']
const TOOL = ['PreToolUse', 'PostToolUse', 'PostToolUseFailure', 'PermissionRequest']

// Liga ou desliga os hooks em .claude/settings.local.json, sem tocar nos hooks que já existem.
// Reescreve o arquivo mantendo o recuo, o fim de linha e a quebra final que ele já tinha; ligar e desligar em seguida devolve o mesmo texto.
// As configurações são gravadas antes de copiar os ganchos; se a cópia falhar, o arquivo volta ao que era.
export function configurar(projeto, porta, ligar, { aprovar = false, espera = 20 } = {}) {
  const arquivo = join(projeto, '.claude', 'settings.local.json')
  if (!ligar && !existsSync(arquivo)) return arquivo
  const original = existsSync(arquivo) ? readFileSync(arquivo, 'utf8') : null
  // JSON inválido gera erro aqui, antes de qualquer escrita.
  const cfg = original !== null ? JSON.parse(original) : {}
  const hooks = (cfg.hooks ??= {})
  const nosso = h => /\/\.gmk\/agora\/(gancho|decisor)\.mjs$/.test(h.args?.[0] ?? '')
  for (const evento of EVENTOS) {
    const resto = (hooks[evento] ?? [])
      .map(g => ({ ...g, hooks: (g.hooks ?? []).filter(h => !nosso(h)) }))
      .filter(g => g.hooks.length)
    if (ligar) resto.push({
      ...(TOOL.includes(evento) && { matcher: '*' }),
      hooks: [{ type: 'command', command: 'node', args: ['${CLAUDE_PROJECT_DIR}/.gmk/agora/gancho.mjs', String(porta)], async: true, timeout: 5 }]
    })
    // Opcional: hook que espera o seu clique na Ágora. Se não houver resposta, o terminal pergunta como sempre.
    if (ligar && aprovar && evento === 'PermissionRequest') resto.push({
      matcher: '*',
      hooks: [{ type: 'command', command: 'node', args: ['${CLAUDE_PROJECT_DIR}/.gmk/agora/decisor.mjs', String(porta), String(espera)], timeout: espera + 10 }]
    })
    if (resto.length) hooks[evento] = resto
    else delete hooks[evento]
  }
  if (!Object.keys(hooks).length) delete cfg.hooks
  // Ao desligar, se não sobrou nada, não deixa um arquivo vazio com {} para trás.
  if (!ligar && !Object.keys(cfg).length) { rmSync(arquivo, { force: true }); return arquivo }
  const recuo = original !== null ? (/^([ \t]+)"/m.exec(original)?.[1] ?? '  ') : '  '
  const eol = original !== null && original.includes('\r\n') ? '\r\n' : '\n'
  const texto = JSON.stringify(cfg, null, recuo).replace(/\n/g, eol) + (original === null || /\n$/.test(original) ? eol : '')
  mkdirSync(dirname(arquivo), { recursive: true })
  writeFileSync(arquivo, texto)
  try {
    if (ligar) cpSync(join(aqui, 'gancho.mjs'), join(projeto, '.gmk', 'agora', 'gancho.mjs'), { recursive: true })
    if (ligar && aprovar) cpSync(join(aqui, 'decisor.mjs'), join(projeto, '.gmk', 'agora', 'decisor.mjs'), { recursive: true })
  } catch (e) {
    // Sem os ganchos copiados, os hooks apontariam para arquivos que não existem: desfaz.
    if (original !== null) writeFileSync(arquivo, original)
    else rmSync(arquivo, { force: true })
    throw e
  }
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

// No modo automático, estes comandos ainda passam pela sua decisão na tela.
const DEP = process.env.GMK_AGORA_DEPURAR === '1' // diagnóstico no terminal: nomes de ferramenta e decisões, nunca conteúdo
const ARRISCADO = /\b(rm|rmdir|del|erase|rd|sudo|su|chmod|chown|mkfs|dd|shutdown|reboot|kill|taskkill|format)\b|remove-item|stop-process|set-executionpolicy|start-process|format-volume|reg(\.exe)?\s+(add|delete)|git\s+(push|reset|clean|checkout\s+--|branch\s+-D|rebase|filter)|--force|-f\b.*\bpush|(curl|wget|iwr|irm|invoke-webrequest|invoke-restmethod)\b|\|\s*(sh|bash|zsh|iex|invoke-expression)\b|\b(npm|pnpm|yarn)\s+(publish|login|adduser)|\b(scp|ssh|nc|ncat|ftp)\b|\.env\b|id_rsa|credentials|secret|token/i
export const ehArriscado = (ferramenta, detalhe) => ['Bash', 'PowerShell'].includes(ferramenta) ? ARRISCADO.test(detalhe) : !['Read', 'Glob', 'Grep', 'LS', 'WebSearch'].includes(ferramenta)

export function servir(porta, { projeto = process.cwd(), editar = false, aprovar = false, nova = false } = {}) {
  const historico = []
  const ouvintes = new Set()
  const inicio = Date.now()
  const token = randomBytes(16).toString('hex')
  let n = 0
  // Modo de permissão do chat, escolhido pela pessoa na página (como no Claude Code). Vale para as próximas mensagens.
  // Nunca usa o "pular permissões" do Claude Code. O automático só existe com --aprovar e ainda pergunta nos comandos arriscados.
  const MODOS = { perguntar: 'default', editar: 'acceptEdits', plano: 'plan', automatico: 'acceptEdits' }
  const disponiveis = aprovar ? Object.keys(MODOS) : Object.keys(MODOS).filter(m => m !== 'automatico')
  let modo = editar ? 'editar' : 'perguntar'
  // Modelo do chat. "padrao" não passa --model (vale o que o Claude Code usa). Os subagentes herdam o modelo escolhido.
  const MODELOS = { sonnet: 'sonnet', haiku: 'haiku', opus: 'opus', padrao: null }
  let modelo = Object.hasOwn(MODELOS, process.env.GMK_AGORA_MODELO ?? '') ? process.env.GMK_AGORA_MODELO : 'sonnet'
  // Processo persistente: um só Claude fica vivo entre as mensagens (o contexto não é recarregado a cada uma).
  // GMK_AGORA_PERSISTENTE=0 volta a uma chamada por mensagem. Se a versão do Claude não aceitar, a Ágora volta sozinha.
  let persistente = process.env.GMK_AGORA_PERSISTENTE !== '0'
  const ociosoMs = (Number(process.env.GMK_AGORA_OCIOSO) || 600) * 1000
  let proc = null
  let filho = null // só existe enquanto uma resposta está em andamento
  const conversa = abrirConversa(projeto, { nova })
  let sessao = conversa.sessao() // retomada depois de reabrir a Ágora
  let agenteChat = 'claude'
  let fim = 0
  const sessoesChat = new Set(sessao ? [sessao.slice(0, 8)] : [])
  // Terminal: prazo curto, porque enquanto a Ágora espera o terminal não mostra o pedido. Chat: não há terminal para assumir, então dá mais tempo.
  const esperaTerminal = Number(process.env.GMK_AGORA_ESPERA) || 20
  const esperaChat = Number(process.env.GMK_AGORA_ESPERA) || 60
  const vistas = new Set() // sessões que já mandaram algum evento
  let inicioFilho = 0
  const pedidos = new Map() // id -> { res, timer }: permissões esperando o seu clique
  const registro = abrirRegistro(projeto)
  const detector = new Detector()
  const vistasCtx = new Map()
  const ultimoAviso = new Map()
  let timerCtx = null
  const limiteCtx = Number(process.env.GMK_AGORA_CONTEXTO_MAX) || 150000

  const emitir = evento => {
    const hora = Date.now()
    if (evento.ev !== 'Chat' && evento.ev !== 'Permissao') registro.evento({ ...evento, hora })
    const linha = `data: ${JSON.stringify({ ...evento, n: ++n, inicio, hora })}\n\n`
    historico.push(linha)
    if (historico.length > 500) historico.shift()
    for (const o of ouvintes) o.write(linha)
  }
  // Conversa ativa: aparece na tela como histórico (marcada como restaurada, sem animar o escritório).
  // Ao trocar de conversa, as linhas do chat anterior saem do histórico e as da nova entram.
  const DE_CHAT = ['voce', 'claude', 'erro', 'restaurada', 'limpar']
  const mostrarConversa = () => {
    for (let i = historico.length - 1; i >= 0; i--) {
      try { const e = JSON.parse(historico[i].slice(5)); if (e.ev === 'Chat' && DE_CHAT.includes(e.de)) historico.splice(i, 1) } catch { /* linha de comentário */ }
    }
    const enviar = ev => {
      const linha = `data: ${JSON.stringify({ ...ev, n: ++n, inicio, hora: ev.hora || Date.now() })}\n\n`
      historico.push(linha)
      for (const o of ouvintes) o.write(linha)
    }
    enviar({ ev: 'Chat', de: 'limpar' })
    const anteriores = conversa.mensagens()
    for (const m of anteriores) enviar({ ev: 'Chat', de: m.de, texto: m.texto, agente: m.agente, hora: m.hora, restaurado: true })
    if (anteriores.length) enviar({ ev: 'Chat', de: 'restaurada', texto: `Conversa anterior restaurada (${anteriores.length} mensagens). O Claude continua de onde parou.` })
  }
  mostrarConversa()
  process.on('exit', () => conversa.gravarJa())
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
  const chat = (de, texto, agente = agenteChat) => { conversa.anotar({ de, texto, agente }); emitir({ ev: 'Chat', de, texto, agente }) }
  // O chat precisa do comando claude no PATH (o app e a extensão do editor podem não deixá-lo lá); avisa na página, sem gravar na conversa.
  const avisoSemClaude = 'O chat precisa do comando "claude" no PATH e não encontrei. O escritório e os eventos funcionam mesmo assim. Instale o Claude Code pelo terminal para conversar por aqui.'
  execFile(process.env.GMK_CLAUDE_BIN || 'claude', ['--version'], { shell: process.platform === 'win32', timeout: 15000, windowsHide: true }, erro => {
    if (!erro) return
    console.error('Aviso: ' + avisoSemClaude)
    emitir({ ev: 'Chat', de: 'erro', texto: avisoSemClaude, agente: 'claude' })
  })
  const ocupado = ocupado => emitir({ ev: 'Chat', de: 'estado', ocupado })

  const ESTILO = 'Você está conversando pela Ágora, o escritório visual dos agentes. Responda em português, como um colega de equipe: em linguagem natural, direto e curto, contando o que achou e o que fez. Não cole scripts, comandos, saídas de terminal nem blocos de código a menos que a pessoa peça; esses detalhes ela vê no Claude Code.'
  // `completo` repete o papel e o estilo; no processo persistente isso só vai na primeira mensagem, o resto já está na conversa.
  function montarPrompt(texto, agente, completo = true) {
    if (!completo) return `Mensagem da pessoa:\n${texto}`
    const f = ficha(agente)
    return f
      ? `${ESTILO}\n\nNesta conversa você é ${f.nome} (${agente}). Siga a ficha abaixo.\n\n<ficha>\n${f.corpo}\n</ficha>\n\nMensagem da pessoa:\n${texto}`
      : `${ESTILO}\n\nNesta conversa você é o Logos, o orquestrador da equipe de agentes GMK: coordena os agentes e fala com a pessoa em nome do time. Ajuste o tamanho do fluxo ao pedido: se for pequeno e claro, faça você mesmo; se for mudança de código que precisa de revisão, chame só o dev e o qa; use o time completo apenas quando o pedido for ambíguo, grande ou mexer em várias partes. Se a pessoa pedir um fluxo específico, siga o que ela pediu. Não invente decisões que o pedido não trouxe: escolha o caminho mais simples e diga qual escolheu, ou pergunte.\n\nMensagem da pessoa:\n${texto}`
  }
  const win = process.platform === 'win32'
  const matar = c => { if (win) execFile('taskkill', ['/pid', String(c.pid), '/T', '/F'], () => {}); else c.kill('SIGTERM') }
  const matarJa = c => { try { if (win) execFileSync('taskkill', ['/pid', String(c.pid), '/T', '/F'], { stdio: 'ignore' }); else c.kill('SIGTERM') } catch { /* já saiu */ } }
  // Com --aprovar, o chat pergunta pela Ágora (botões Aprovar/Negar) em vez de negar sozinho.
  function prepararMcp(agente, args) {
    if (!aprovar) return null
    try {
      const pasta = mkdtempSync(join(tmpdir(), 'gmk-mcp-'))
      const cfg = join(pasta, 'mcp.json')
      writeFileSync(cfg, JSON.stringify({ mcpServers: { gmk_agora: { command: process.execPath, args: [join(aqui, 'permissao-mcp.mjs'), String(porta), String(esperaChat), agente] } } }))
      args.push('--mcp-config', win ? `"${cfg}"` : cfg, '--permission-prompt-tool', 'mcp__gmk_agora__aprovar')
      return pasta
    } catch { return null }
  }
  const depurar = process.env.GMK_AGORA_DEPURAR === '1' // só mostra tipos de mensagem, nunca o conteúdo

  // Trata uma mensagem do Claude (igual nos dois modos). `est` guarda o que aconteceu na resposta em andamento.
  function tratarMsg(m, est) {
    if (depurar) console.error('[chat] recebi:', m.type, m.subtype ?? '', m.type === 'assistant' ? '(texto: ' + (m.message?.content ?? []).filter(b => b.type === 'text').length + ' bloco(s), pai: ' + m.parent_tool_use_id + ')' : '')
    if (depurar && m.type === 'user') for (const b of m.message?.content ?? []) if (b?.type === 'tool_result' && b.is_error) {
      const t = typeof b.content === 'string' ? b.content : (b.content ?? []).map(x => x?.text ?? '').join(' ')
      const classe = /^Negado por você/.test(t) ? 'negado por você' : /^Sem resposta na Ágora/.test(t) ? 'sem resposta na Ágora' : /^Edição de arquivo não passa/.test(t) ? 'edição fora do modo' : /^A Ágora ainda não mostra/.test(t) ? 'ferramenta que a Ágora não mostra: ' + t.slice(0, 80) : 'outro: ' + t.replace(/\s+/g, ' ').slice(0, 80)
      console.error('[chat] ferramenta recusada ->', classe)
    }
    if (typeof m.session_id === 'string' && /^[0-9a-f-]{36}$/i.test(m.session_id)) { sessao = m.session_id; conversa.definirSessao(sessao); sessoesChat.add(sessao.slice(0, 8)) }
    if (m.type === 'assistant' && !m.parent_tool_use_id) {
      for (const b of m.message?.content ?? []) if (b.type === 'text' && b.text?.trim()) { est.respondeu = true; chat('claude', b.text.trim()) }
    }
    if (m.type === 'result' && m.is_error && sessao && !est.retomada && /no conversation found|session.*not found/i.test(String(m.result ?? ''))) { est.semSessao = true; return }
    if (m.type === 'result' && m.is_error) {
      est.respondeu = true
      chat('erro', m.result ? String(m.result).slice(0, 400) : 'O Claude terminou com erro.')
    }
  }
  const lerLinha = (l, aoReceber) => {
    let m
    try { m = JSON.parse(l) } catch { if (depurar) console.error('[chat] linha que não é JSON:', l.slice(0, 80)); return }
    aoReceber(m)
  }

  // Modo persistente: um processo `claude -p --input-format stream-json` fica vivo e recebe cada mensagem pela entrada.
  // Reinicia (retomando a mesma sessão) quando muda o modo de permissão, o modelo ou o agente da conversa, e depois de um tempo parado.
  function encerrarProcesso() {
    const p = proc
    if (!p) return
    proc = null
    p.killedPorNos = true
    clearTimeout(p.ocioso)
    try { p.c.stdin.end() } catch { /* já fechou */ }
    matar(p.c)
  }
  function conversarPersistente(texto, agente, retomada = false) {
    agenteChat = agente
    const chave = [modo, modelo, agente].join('|')
    if (proc && proc.chave !== chave) encerrarProcesso()
    const novo = !proc
    if (novo) iniciarProcesso(agente, chave)
    const p = proc
    clearTimeout(p.ocioso)
    p.turno = { respondeu: false, semSessao: false, retomada, texto, agente }
    filho = p.c
    ocupado(true)
    const msg = { type: 'user', message: { role: 'user', content: [{ type: 'text', text: montarPrompt(texto, agente, novo) }] } }
    p.c.stdin.write(JSON.stringify(msg) + '\n')
  }
  function iniciarProcesso(agente, chave) {
    const args = ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose']
    if (sessao) args.push('--resume', sessao)
    // Sempre fixa o modo: sem isso o chat herdaria um modo permissivo (ex.: liberar tudo) das configurações da pessoa.
    args.push('--permission-mode', MODOS[modo])
    if (MODELOS[modelo]) args.push('--model', MODELOS[modelo])
    const pastaMcp = prepararMcp(agente, args)
    const bin = process.env.GMK_CLAUDE_BIN || 'claude'
    if (depurar) console.error('[chat] iniciando (persistente):', bin, args.join(' '))
    const ambiente = { ...process.env, GMK_AGORA_CHAT: '1' }
    const c = win
      ? spawn([bin, ...args].join(' '), { cwd: projeto, shell: true, windowsHide: true, env: ambiente })
      : spawn(bin, args, { cwd: projeto, env: ambiente })
    const p = proc = { c, chave, turno: null, ocioso: null, resto: '', erro: '', viuSaida: false, killedPorNos: false }
    inicioFilho = Date.now()
    const aoReceber = m => {
      p.viuSaida = true
      const t = p.turno
      if (!t) return // mensagem fora de uma resposta (por exemplo, aviso de início)
      tratarMsg(m, t)
      if (m.type === 'result' && !t.semSessao) {
        p.turno = null
        if (filho === c) filho = null
        fim = Date.now()
        ocupado(false)
        p.ocioso = setTimeout(() => { if (proc === p && !p.turno) encerrarProcesso() }, ociosoMs)
        p.ocioso.unref?.()
      }
    }
    c.stdout.setEncoding('utf8').on('data', d => {
      p.resto += d
      const ls = p.resto.split('\n'); p.resto = ls.pop()
      ls.forEach(l => lerLinha(l, aoReceber))
    })
    c.stderr.setEncoding('utf8').on('data', d => { p.erro = (p.erro + d).slice(-300) })
    c.stdin.on('error', () => {})
    c.on('error', e => {
      chat('erro', e.code === 'ENOENT' ? 'Não encontrei o comando "claude". Ele precisa estar instalado e no PATH.' : 'Não consegui iniciar o Claude: ' + e.message)
    })
    c.on('close', codigo => {
      if (p.resto.trim()) lerLinha(p.resto, aoReceber)
      if (depurar) console.error('[chat] processo persistente terminou, código', codigo)
      if (pastaMcp) rmSync(pastaMcp, { recursive: true, force: true })
      clearTimeout(p.ocioso)
      if (proc === p) proc = null
      if (filho === c) filho = null
      const t = p.turno
      p.turno = null
      if (!t) return // saiu parado, sem resposta em andamento
      fim = Date.now()
      // a sessão guardada não existe mais: começa uma nova e repete a mensagem uma vez
      if (!t.retomada && sessao && !p.killedPorNos && (t.semSessao || (codigo && !t.respondeu && /no conversation found/i.test(p.erro)))) {
        sessao = null; conversa.definirSessao(null)
        chat('erro', 'Não consegui retomar a conversa anterior. Começando uma conversa nova.')
        ocupado(false)
        return conversarPersistente(t.texto, t.agente, true)
      }
      // o Claude instalado não aceitou o modo persistente (saiu logo, sem dizer nada): volta a uma chamada por mensagem
      if (codigo && !t.respondeu && !p.viuSaida && !p.killedPorNos) {
        persistente = false
        console.error('[chat] o modo persistente não funcionou com esta versão do Claude; usando uma chamada por mensagem.' + (depurar ? ' erro: ' + p.erro.trim().slice(0, 120) : ''))
        ocupado(false)
        return conversarUmaVez(t.texto, t.agente)
      }
      if (codigo && !t.respondeu && !p.killedPorNos) chat('erro', 'O Claude saiu com erro' + (p.erro.trim() ? ': ' + p.erro.trim() : '.'))
      ocupado(false)
    })
  }
  function conversar(texto, agente) {
    return persistente ? conversarPersistente(texto, agente) : conversarUmaVez(texto, agente)
  }

  // Conversa de uma chamada por mensagem: roda o Claude Code sem tela (claude -p) na pasta observada e continua a mesma sessão.
  // O texto vai pela entrada padrão, nunca na linha de comando.
  function conversarUmaVez(texto, agente, retomada = false) {
    agenteChat = agente
    const prompt = montarPrompt(texto, agente, true)

    const args = ['-p', '--output-format', 'stream-json', '--verbose']
    if (sessao) args.push('--resume', sessao)
    // Sempre fixa o modo: sem isso o chat herdaria um modo permissivo (ex.: liberar tudo) das configurações da pessoa.
    args.push('--permission-mode', MODOS[modo])
    if (MODELOS[modelo]) args.push('--model', MODELOS[modelo])
    const bin = process.env.GMK_CLAUDE_BIN || 'claude'
    const pastaMcp = prepararMcp(agente, args)
    if (depurar) console.error('[chat] iniciando:', bin, args.join(' '))
    // O chat tem a sua própria ponte de permissão; o hook decisor do projeto não deve perguntar de novo (pediria duas vezes).
    const ambiente = { ...process.env, GMK_AGORA_CHAT: '1' }
    const c = win
      ? spawn([bin, ...args].join(' '), { cwd: projeto, shell: true, windowsHide: true, env: ambiente })
      : spawn(bin, args, { cwd: projeto, env: ambiente })
    filho = c
    inicioFilho = Date.now()
    ocupado(true)
    let resto = '', erro = ''
    const est = { respondeu: false, semSessao: false, retomada }
    const linha = l => lerLinha(l, m => tratarMsg(m, est))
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
      if (depurar) console.error('[chat] processo terminou, código', codigo, 'respondeu:', est.respondeu)
      if (pastaMcp) rmSync(pastaMcp, { recursive: true, force: true })
      if (filho === c) filho = null
      fim = Date.now()
      // a sessão guardada não existe mais (por exemplo, foi apagada): começa uma nova e repete a mensagem uma vez
      if (!retomada && sessao && !c.killed && (est.semSessao || (codigo && !est.respondeu && /no conversation found/i.test(erro)))) {
        sessao = null; conversa.definirSessao(null)
        chat('erro', 'Não consegui retomar a conversa anterior. Começando uma conversa nova.')
        ocupado(false)
        return conversarUmaVez(texto, agente, true)
      }
      if (codigo && !est.respondeu && !c.killed) chat('erro', 'O Claude saiu com erro' + (erro.trim() ? ': ' + erro.trim() : '.'))
      ocupado(false)
    })
    c.stdin.on('error', () => {})
    c.stdin.end(prompt)
  }
  function parar() {
    if (!filho) return
    if (proc) proc.killedPorNos = true // o processo persistente recomeça sozinho na próxima mensagem, retomando a sessão
    matar(filho)
    chat('erro', 'Interrompido por você.')
  }

  // O grafo roda sempre o script do próprio kit: um script dentro do projeto observado nunca é executado.
  // Os dados são só as lições de .gmk/knowledge do projeto, se a pasta existir; senão, as do kit.
  const scriptGrafo = join(aqui, '..', 'scripts', 'grafo.mjs')
  const ambienteGrafo = () => {
    const dados = join(projeto, '.gmk', 'knowledge')
    return existsSync(dados) ? { ...process.env, GMK_CONHECIMENTO: dados } : process.env
  }
  const grafo = () => {
    const pasta = mkdtempSync(join(tmpdir(), 'gmk-grafo-'))
    const saida = join(pasta, 'grafo.html')
    try {
      execFileSync(process.execPath, [scriptGrafo, 'interface', saida], { cwd: projeto, stdio: 'ignore', timeout: 10000, env: ambienteGrafo() })
      // marca a página como aberta pela Ágora: libera os botões de aprovar lição (com o token desta execução)
      return Buffer.from(readFileSync(saida, 'utf8').replace('/*AGORA*/null', () => JSON.stringify({ token })))
    } finally { rmSync(pasta, { recursive: true, force: true }) }
  }
  const candidatas = () => {
    try {
      const txt = execFileSync(process.execPath, [scriptGrafo, 'listar'], { cwd: projeto, encoding: 'utf8', timeout: 8000, stdio: ['ignore', 'pipe', 'ignore'], env: ambienteGrafo() })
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

  const tratar = (req, res) => {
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
      let html
      try { html = grafo() } catch {
        // Só responde depois de montar a página: uma falha aqui vira erro tratado, e a Ágora segue de pé.
        res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' })
        return res.end('Não consegui montar o grafo. Confira a pasta .gmk/knowledge do projeto.')
      }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
      return res.end(html)
    }
    if (req.method === 'GET' && rota === '/sessoes.json') {
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      return res.end(JSON.stringify(listarSessoes(projeto)))
    }
    if (req.method === 'GET' && rota === '/replay.json') {
      const q = new URL(req.url, 'http://x').searchParams.get('sessao') ?? ''
      if (!/^[\w-]{1,16}$/.test(q)) return res.writeHead(400).end()
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      return res.end(JSON.stringify(lerEventos(projeto).filter(e => e.sessao === q).sort((a, b) => a.hora - b.hora).slice(0, 5000)))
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
        const recente = filho || Date.now() - fim < 4000
        // Cada mensagem do chat abre e fecha um processo do Claude: isso não é uma sessão nova para a pessoa.
        if (['SessionStart', 'SessionEnd'].includes(e.ev) && recente &&
          (sessoesChat.has(e.sessao) || (e.ev === 'SessionStart' && filho && Date.now() - inicioFilho < 6000 && !vistas.has(e.sessao)))) {
          sessoesChat.add(e.sessao); return res.writeHead(204).end()
        }
        vistas.add(e.sessao); if (vistas.size > 200) vistas.delete(vistas.values().next().value)
        if (recente && sessoesChat.has(e.sessao) && e.agente === 'claude') e.agente = agenteChat
        emitir(e); observar(e); res.writeHead(204).end()
      })
    }
    // Conversa e controle: só a própria página (Origin igual ao Host) e com o token desta execução.
    // Permissão pedida pelo hook decisor (só local, sem Origin). Só pergunta; quem decide é o clique da página.
    if (req.method === 'POST' && rota === '/permissao') {
      if (req.headers.origin || !json) return res.writeHead(403).end()
      return corpo(req, res, p => {
        const sem = () => res.writeHead(200, { 'content-type': 'application/json' }).end('{"decisao":"terminal"}')
        const por = !aprovar ? 'sem --aprovar' : !ouvintes.size ? 'nenhuma página da Ágora conectada' : typeof p?.detalhe !== 'string' || typeof p.ferramenta !== 'string' ? 'pedido inválido' : null
        if (DEP) console.error('[permissao] origem=' + (p?.origem ?? 'terminal') + ' ferramenta=' + String(p?.ferramenta).slice(0, 20) + ' modo=' + modo + ' paginas=' + ouvintes.size + (por ? ' -> terminal (' + por + ')' : ''))
        if (por) {
          if (p?.origem === 'chat') console.error('Pedido de permissão do chat negado: ' + por + '.')
          return sem()
        }
        // Modo automático: só o chat, só o que cabe inteiro na tela e só o que não parece arriscado.
        if (modo === 'automatico' && p.origem === 'chat' && !p.truncado && !ehArriscado(p.ferramenta, p.detalhe)) {
          emitir({ ev: 'Permissao', estado: 'automatica', ferramenta: String(p.ferramenta).slice(0, 40), detalhe: p.detalhe.slice(0, 200) })
          return res.writeHead(200, { 'content-type': 'application/json' }).end('{"decisao":"allow"}')
        }
        const id = randomBytes(6).toString('hex')
        const espera = p.origem === 'chat' ? esperaChat : esperaTerminal
        const fim = (decisao, estado) => {
          const x = pedidos.get(id)
          if (!x) return
          pedidos.delete(id); clearTimeout(x.timer)
          try { x.res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ decisao })) } catch { /* hook já saiu */ }
          emitir({ ev: 'Permissao', estado, id, decisao })
        }
        pedidos.set(id, { res, fim, truncado: !!p.truncado, timer: setTimeout(() => fim('terminal', 'expirou'), espera * 1000) })
        res.on('close', () => { if (pedidos.has(id)) { clearTimeout(pedidos.get(id).timer); pedidos.delete(id); emitir({ ev: 'Permissao', estado: 'encerrada', id }) } })
        emitir({ ev: 'Permissao', estado: 'pendente', id, sessao: String(p.sessao ?? '').slice(0, 8), agente: PAPEIS.includes(p.agente) ? p.agente : 'claude',
          ferramenta: String(p.ferramenta).slice(0, 40), detalhe: p.detalhe.slice(0, 20000), truncado: !!p.truncado, tamanho: Number(p.tamanho) || p.detalhe.length, ate: Date.now() + espera * 1000, ...(p.origem === 'chat' && { origem: 'chat' }) })
      })
    }
    // Sua resposta, vinda da página: só com o token desta execução.
    if (req.method === 'POST' && rota === '/decidir') {
      const o = req.headers.origin
      if (!json || req.headers['x-gmk-token'] !== token || (o && !hosts.map(h => 'http://' + h).includes(o))) return res.writeHead(403).end()
      return corpo(req, res, ({ id, decisao }) => {
        const x = pedidos.get(id)
        if (!x || !['allow', 'deny', 'terminal'].includes(decisao)) return res.writeHead(404).end()
        // pedido cortado não pode ser aprovado sem ver o resto: fica para o terminal
        if (decisao === 'allow' && x.truncado) return res.writeHead(400).end()
        x.fim(decisao, 'respondida'); res.writeHead(204).end()
      })
    }
    // Aprovar ou aposentar uma lição do grafo: só a página, com o token desta execução.
    if (req.method === 'POST' && rota === '/licao') {
      const o = req.headers.origin
      if (!json || req.headers['x-gmk-token'] !== token || (o && !hosts.map(h => 'http://' + h).includes(o))) return res.writeHead(403).end()
      return corpo(req, res, ({ id, acao }) => {
        if (typeof id !== 'string' || !/^licao-\d{1,6}$/.test(id) || !['aprovar', 'aposentar'].includes(acao)) return res.writeHead(400).end()
        try {
          execFileSync(process.execPath, [scriptGrafo, acao, id], { cwd: projeto, stdio: 'ignore', timeout: 8000, env: ambienteGrafo() })
          res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ok: true }))
        } catch { res.writeHead(404).end() }
      })
    }
    if (req.method === 'GET' && rota === '/modo') {
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      return res.end(JSON.stringify({ modo, disponiveis }))
    }
    if (req.method === 'POST' && rota === '/modo') {
      const o = req.headers.origin
      if (!json || req.headers['x-gmk-token'] !== token || (o && !hosts.map(h => 'http://' + h).includes(o))) return res.writeHead(403).end()
      return corpo(req, res, ({ modo: novo }) => {
        if (typeof novo !== 'string' || !disponiveis.includes(novo)) return res.writeHead(400).end()
        modo = novo
        emitir({ ev: 'Chat', de: 'modo', modo })
        res.writeHead(204).end()
      })
    }
    if (req.method === 'GET' && rota === '/modelo') {
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      return res.end(JSON.stringify({ modelo, disponiveis: Object.keys(MODELOS) }))
    }
    if (req.method === 'POST' && rota === '/modelo') {
      const o = req.headers.origin
      if (!json || req.headers['x-gmk-token'] !== token || (o && !hosts.map(h => 'http://' + h).includes(o))) return res.writeHead(403).end()
      return corpo(req, res, ({ modelo: novo }) => {
        if (typeof novo !== 'string' || !Object.hasOwn(MODELOS, novo)) return res.writeHead(400).end()
        modelo = novo
        emitir({ ev: 'Chat', de: 'modelo', modelo })
        res.writeHead(204).end()
      })
    }
    if (req.method === 'GET' && rota === '/conversas') {
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      return res.end(JSON.stringify({ lista: conversa.listar(), ocupado: !!filho }))
    }
    if (req.method === 'POST' && rota === '/conversas') {
      const o = req.headers.origin
      if (!json || req.headers['x-gmk-token'] !== token || (o && !hosts.map(h => 'http://' + h).includes(o))) return res.writeHead(403).end()
      return corpo(req, res, ({ acao, id }) => {
        if (!['nova', 'abrir', 'apagar'].includes(acao)) return res.writeHead(400).end()
        if (filho) return res.writeHead(409).end() // trocar no meio de uma resposta embaralharia as sessões
        encerrarProcesso()
        let ok = true
        if (acao === 'nova') conversa.nova()
        else if (typeof id !== 'string') ok = false
        else ok = acao === 'abrir' ? conversa.abrir(id) : conversa.apagar(id)
        if (!ok) return res.writeHead(404).end()
        sessao = conversa.sessao()
        if (sessao) sessoesChat.add(sessao.slice(0, 8))
        conversa.gravarJa()
        mostrarConversa()
        res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ lista: conversa.listar() }))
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
  }
  // Nenhuma falha numa rota derruba a Ágora: vira erro 500 e o servidor segue atendendo.
  const servidor = createServer((req, res) => {
    try { tratar(req, res) } catch {
      try {
        if (!res.headersSent) res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' })
        res.end('Erro interno; a Ágora continua aberta.')
      } catch { /* conexão já fechada */ }
    }
  })
  servidor.listen(porta, '127.0.0.1')
  servidor.on('close', () => { filho?.kill(); if (proc) matarJa(proc.c) })
  process.on('exit', () => { filho?.kill(); if (proc) matarJa(proc.c) })
  return servidor
}

export function agora(args) {
  const porta = Number(process.env.GMK_AGORA_PORT) || 4477
  const desligar = args.includes('--desligar')
  const projeto = resolve(args.find(a => !a.startsWith('-')) ?? '.')
  if (!existsSync(projeto)) { console.error('Pasta não encontrada: ' + projeto); process.exit(1) }
  if (desligar) {
    console.log('Ágora desligada: hooks removidos de ' + configurar(projeto, porta, false))
    // O que fica em .gmk/agora são cópias dos ganchos e dados locais (conversas, registros): avisa em vez de apagar em silêncio.
    try {
      const sobra = readdirSync(join(projeto, '.gmk', 'agora'))
      if (sobra.length) console.log(`Ficaram em .gmk/agora: ${sobra.join(', ')}. São cópias dos ganchos e dados locais da Ágora (como as conversas); apague a pasta se quiser.`)
    } catch { /* a pasta não existe: nada sobrou */ }
    try { configurarOtel(projeto, Number(process.env.GMK_AGORA_OTEL_PORT) || 4478, false) } catch { /* arquivo de config ilegível: nada a limpar */ }
    return
  }
  const portaOtel = Number(process.env.GMK_AGORA_OTEL_PORT) || 4478
  const aprovar = args.includes('--aprovar'), otel = args.includes('--otel')
  const servidor = servir(porta, { projeto, editar: args.includes('--editar'), aprovar, nova: args.includes('--nova') })
  servidor.on('error', e => {
    console.error(e.code === 'EADDRINUSE' ? `A porta ${porta} está ocupada. A Ágora já está aberta? Outra porta: GMK_AGORA_PORT.` : e.message)
    process.exit(1)
  })
  servidor.on('listening', () => {
    if (args.includes('--navegador') && !process.env.GMK_SEM_NAVEGADOR) {
      const url = `http://127.0.0.1:${porta}`
      try {
        const w = process.platform === 'win32'
        spawn(w ? 'cmd' : process.platform === 'darwin' ? 'open' : 'xdg-open', w ? ['/c', 'start', '', url] : [url], { detached: true, stdio: 'ignore', windowsHide: true }).on('error', () => {}).unref()
      } catch { /* sem navegador padrão: o endereço aparece abaixo */ }
    }
    try { configurar(projeto, porta, true, { aprovar, espera: Number(process.env.GMK_AGORA_ESPERA) || 20 }) }
    catch (e) { console.error('Não alterei .claude/settings.local.json: ' + e.message); process.exit(1) }
    let msgOtel = ''
    if (otel) {
      const r = servirOtel(portaOtel, { projeto, depurar: DEP })
      r.on('error', e => console.error('Receptor OpenTelemetry não iniciou: ' + e.message))
      // versões anteriores gravavam as variáveis em .claude/settings.local.json, que o Claude Code ignora: limpa o que era nosso
      try { configurarOtel(projeto, portaOtel, false) } catch { /* arquivo de config ilegível: nada a limpar */ }
      const sc = scriptsOtel(projeto, portaOtel)
      if (DEP) console.error('[otel] receptor na porta ' + portaOtel)
      msgOtel = `\nModo --otel: receptor de custo na porta ${portaOtel}. O Claude Code só envia o custo se o terminal que abre o claude tiver as variáveis de telemetria.\n  PowerShell: ${sc.ps}\n  bash/zsh:   ${sc.sh}\n  Rode isso no terminal ANTES de abrir o claude (vale só para aquele terminal).`
    }
    console.log(`Ágora em http://127.0.0.1:${porta}
Observando: ${projeto}
Abra uma sessão nova do Claude Code nessa pasta.
Converse com o Claude e abra o grafo de práticas pela própria Ágora.${aprovar ? '\nModo --aprovar: pedidos de permissão (comandos, leitura e busca) aparecem na Ágora; sem resposta em ' + (Number(process.env.GMK_AGORA_ESPERA) || 20) + ' s, o terminal pergunta como sempre.' : ''}${msgOtel}${existsSync(join(projeto, '.gmk', 'agora', 'conversa.json')) && !args.includes('--nova') ? '\nAs conversas do chat serão retomadas (botão Conversas). Para apagar todas: --nova.' : ''}${args.includes('--editar') ? '\nModo --editar: o Claude da Ágora pode editar arquivos sem perguntar.' : ''}
Ctrl+C fecha a Ágora. Para remover os hooks: gmk-kit agora --desligar`)
  })
}
