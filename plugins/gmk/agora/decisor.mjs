// Hook síncrono e opcional (gmk-kit agora --aprovar): pergunta à Ágora se você aprova o pedido de permissão.
// Sem resposta, com a Ágora fechada ou com qualquer erro, não imprime nada e o Claude Code
// mostra o pedido no terminal como sempre. Nunca aprova nada sozinho: só repassa o clique seu.
import { request } from 'node:http'
import { pathToFileURL } from 'node:url'
import { limpar, papel } from './gancho.mjs'

// Só ferramentas cujo pedido inteiro cabe na tela. Edições mostram o diff no terminal, então ficam lá.
const MOSTRAVEIS = new Set(['Bash', 'PowerShell', 'Read', 'Grep', 'Glob', 'LS', 'WebFetch', 'WebSearch'])
const MAX = 20000

export function pedido(e) {
  if (!MOSTRAVEIS.has(e.tool_name)) return null
  const t = e.tool_input ?? {}
  const bruto = String(t.command ?? t.url ?? t.pattern ?? t.query ?? t.file_path ?? t.path ?? '')
  if (!bruto) return null
  return {
    sessao: String(e.session_id ?? '').slice(0, 8), agente: papel(e.agent_type),
    ferramenta: limpar(e.tool_name, 40), detalhe: limpar(bruto, MAX), truncado: bruto.length > MAX, tamanho: bruto.length,
  }
}

export const saida = decisao => decisao === 'allow'
  ? { hookSpecificOutput: { hookEventName: 'PermissionRequest', decision: { behavior: 'allow' } } }
  : decisao === 'deny'
    ? { hookSpecificOutput: { hookEventName: 'PermissionRequest', decision: { behavior: 'deny', message: 'Negado por você na Ágora.' } } }
    : null

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  let entrada = ''
  process.stdin.setEncoding('utf8')
  process.stdin.on('data', d => (entrada += d)).on('end', () => {
    if (process.env.GMK_AGORA_CHAT === '1') return // processo do chat da Ágora: quem pergunta é a ponte do chat
    let corpo
    try { corpo = pedido(JSON.parse(entrada)) } catch { return }
    if (!corpo) return
    const texto = JSON.stringify(corpo)
    const espera = (Number(process.argv[3]) || 60) + 5
    const r = request({ host: '127.0.0.1', port: Number(process.argv[2]) || 4477, path: '/permissao', method: 'POST', timeout: espera * 1000,
      headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(texto) } }, res => {
      let d = ''
      res.setEncoding('utf8').on('data', x => (d += x)).on('end', () => {
        try { const s = saida(JSON.parse(d).decisao); if (s) process.stdout.write(JSON.stringify(s)) } catch {}
      })
    })
    r.on('error', () => {}).on('timeout', () => r.destroy())
    r.end(texto)
  })
}
