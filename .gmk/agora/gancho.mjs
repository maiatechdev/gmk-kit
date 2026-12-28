// Hook do Claude Code: resume o evento e envia para a Ágora local.
// Nunca bloqueia nem altera o Claude Code: sem saída, sempre código 0.
import { request } from 'node:http'
import { basename, isAbsolute, relative } from 'node:path'
import { pathToFileURL } from 'node:url'

const PAPEIS = ['analista', 'pm', 'po', 'sm', 'arquiteto', 'ux', 'dados', 'dev', 'qa', 'devops']
export const papel = tipo => {
  const nome = String(tipo ?? '').replace(/^gmk[:-]/, '')
  return PAPEIS.includes(nome) ? nome : 'claude'
}

export function limpar(texto, max = 120) {
  return String(texto ?? '')
    .replace(/\b(Bearer|Basic)\s+[\w.~+/=-]+/gi, '$1 ***')
    .replace(/((?:password|passwd|senha|token|secret|api[_-]?key|authorization)["']?\s*[=:]\s*)("[^"]*"|'[^']*'|\S+)/gi, '$1***')
    .replace(/((?:--password|--token|--secret)\s+)\S+/gi, '$1***')
    .replace(/\b(sk-[\w-]{8,}|gh[pousr]_\w{8,}|github_pat_\w+|eyJ[\w-]+\.[\w-]+\.[\w-]+)/g, '***')
    .replace(/(:\/\/)[^/\s:@]+:[^/\s@]+@/g, '$1***@')
    .replace(/\s+/g, ' ').trim().slice(0, max)
}

// Só o necessário para desenhar: nunca o conteúdo de arquivos nem a saída das ferramentas.
export function resumir(e) {
  const t = e.tool_input ?? {}
  const caminho = t.file_path ?? t.notebook_path ?? t.path
  let detalhe = t.command ?? t.pattern ?? t.query ?? t.url ?? ''
  if (caminho) {
    const rel = e.cwd && isAbsolute(caminho) ? relative(e.cwd, caminho) : caminho
    detalhe = rel.startsWith('..') || isAbsolute(rel) ? basename(rel) : rel.replaceAll('\\', '/')
  }
  const chama = e.tool_name === 'Agent' || e.tool_name === 'Task'
  return {
    ev: e.hook_event_name,
    sessao: String(e.session_id ?? '').slice(0, 8),
    projeto: basename(String(e.cwd ?? '').replaceAll('\\', '/')),
    agente: papel(e.agent_type),
    tipo: limpar(e.agent_type, 40),
    id: limpar(e.agent_id, 40),
    ferramenta: limpar(e.tool_name, 40),
    detalhe: limpar(detalhe),
    pedido: e.hook_event_name === 'UserPromptSubmit' ? limpar(e.prompt, 80) : '',
    ...(chama && { chamado: papel(t.subagent_type), chamadoTipo: limpar(t.subagent_type, 40), detalhe: limpar(t.description, 80) })
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  let entrada = ''
  process.stdin.setEncoding('utf8')
  process.stdin.on('data', d => (entrada += d)).on('end', () => {
    try {
      const corpo = JSON.stringify(resumir(JSON.parse(entrada)))
      const r = request({ host: '127.0.0.1', port: Number(process.argv[2]) || 4477, path: '/evento', method: 'POST', timeout: 500,
        headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(corpo) } }, res => res.resume())
      r.on('error', () => {}).on('timeout', () => r.destroy())
      r.end(corpo)
    } catch {}
  })
}
