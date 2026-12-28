// Servidor MCP mínimo (stdio, sem dependências) usado só pelo chat da Ágora com --aprovar.
// O Claude Code, rodando sem tela (claude -p), não tem onde perguntar; com --permission-prompt-tool ele pergunta
// aqui, e este arquivo repassa o pedido à Ágora e devolve o seu clique. Nunca aprova nada sozinho: sem resposta,
// sem a Ágora aberta ou com qualquer erro, o pedido é negado.
import { request } from 'node:http'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'
import { pedido } from './decisor.mjs'

const porta = Number(process.argv[2]) || 4477
const espera = Number(process.argv[3]) || 60
const agente = process.argv[4] || 'claude'

const enviar = o => process.stdout.write(JSON.stringify(o) + '\n')
const negar = message => ({ behavior: 'deny', message })

function perguntar(corpo) {
  return new Promise(ok => {
    const texto = JSON.stringify(corpo)
    const r = request({ host: '127.0.0.1', port: porta, path: '/permissao', method: 'POST', timeout: (espera + 5) * 1000,
      headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(texto) } }, res => {
      let d = ''
      res.setEncoding('utf8').on('data', x => (d += x)).on('end', () => { try { ok(JSON.parse(d).decisao) } catch { ok('terminal') } })
    })
    r.on('error', () => ok('terminal')).on('timeout', () => { r.destroy(); ok('terminal') })
    r.end(texto)
  })
}

export async function decidir(args = {}) {
  // Só mostra na tela o que cabe inteiro nela (comandos, buscas, leituras). Edições ficam para --editar.
  const p = pedido({ tool_name: args.tool_name, tool_input: args.input })
  if (!p) {
    const nome = String(args.tool_name ?? '?').replace(/[^\w.:-]/g, '').slice(0, 40)
    const edicao = /^(Edit|Write|MultiEdit|NotebookEdit)$/.test(nome)
    return negar(edicao
      ? 'Edição de arquivo não passa pela Ágora. Para editar pelo chat, escolha "Aceitar edições" no seletor de modo da Ágora.'
      : 'A Ágora ainda não mostra pedidos da ferramenta ' + nome + ', então ela foi negada. Use outra ferramenta ou rode isso no terminal.')
  }
  const d = await perguntar({ ...p, agente, origem: 'chat' })
  if (d === 'allow') return { behavior: 'allow', updatedInput: args.input ?? {} }
  return negar(d === 'deny' ? 'Negado por você na Ágora.' : 'Sem resposta na Ágora a tempo (ou ela está fechada): pedido negado.')
}

const FERRAMENTA = {
  name: 'aprovar',
  description: 'Pergunta à pessoa, na Ágora, se uma ferramenta pode ser usada.',
  inputSchema: { type: 'object', properties: { tool_name: { type: 'string' }, input: { type: 'object', additionalProperties: true }, tool_use_id: { type: 'string' } }, required: ['tool_name', 'input'] },
}

const ehPrincipal = import.meta.url === pathToFileURL(process.argv[1] ?? '').href
if (ehPrincipal) {
  createInterface({ input: process.stdin }).on('line', async linha => {
    let m
    try { m = JSON.parse(linha) } catch { return }
    if (m.id === undefined) return // notificações não têm resposta
    const res = r => enviar({ jsonrpc: '2.0', id: m.id, result: r })
    if (m.method === 'initialize') return res({ protocolVersion: m.params?.protocolVersion ?? '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'gmk-agora', version: '1' } })
    if (m.method === 'ping') return res({})
    if (m.method === 'tools/list') return res({ tools: [FERRAMENTA] })
    if (m.method === 'tools/call') {
      let r
      try { r = await decidir(m.params?.arguments) } catch { r = negar('Erro ao consultar a Ágora: pedido negado.') }
      return res({ content: [{ type: 'text', text: JSON.stringify(r) }] })
    }
    enviar({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'método não suportado' } })
  }).on('close', () => process.exit(0))
}
