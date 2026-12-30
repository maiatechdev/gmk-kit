// Receptor local e opcional de OpenTelemetry (gmk-kit agora --otel).
// O Claude Code manda métricas de custo e tokens por OTLP/HTTP em JSON; aqui só guardamos o que a Ágora usa:
// valor, modelo, tipo de token, nome do agente e os 8 primeiros caracteres da sessão.
// Nada de e-mail, conta ou organização. Escuta só em 127.0.0.1 e recusa chamadas de navegador.
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, join } from 'node:path'

export const arquivoOtel = projeto => join(projeto, '.gmk', 'agora', 'otel.jsonl')
const MAX_LINHAS = 50000
const NOMES = { 'claude_code.cost.usage': 'custo', 'claude_code.token.usage': 'tokens' }
const attr = (lista, k) => {
  const a = (lista ?? []).find(x => x.key === k)?.value
  return a == null ? '' : String(a.stringValue ?? a.intValue ?? a.doubleValue ?? a.boolValue ?? '')
}
const numero = p => Number(p.asDouble ?? p.asInt ?? 0)
const tempo = p => { const n = Number(p.timeUnixNano); return Number.isFinite(n) && n > 0 ? Math.round(n / 1e6) : Date.now() }

// Transforma o corpo OTLP/JSON em linhas simples. `acumulado` guarda o último valor de cada série
// para converter contadores cumulativos em diferenças (o padrão do Claude Code já é diferença).
export function extrair(corpo, acumulado = new Map()) {
  const out = []
  for (const rm of corpo?.resourceMetrics ?? []) for (const sm of rm.scopeMetrics ?? []) for (const m of sm.metrics ?? []) {
    const k = NOMES[m.name]; const soma = m.sum
    if (!k || !soma) continue
    const cumulativo = soma.aggregationTemporality === 2 || soma.aggregationTemporality === 'AGGREGATION_TEMPORALITY_CUMULATIVE'
    for (const p of soma.dataPoints ?? []) {
      let v = numero(p)
      const sessao = attr(p.attributes, 'session.id').slice(0, 8)
      const linha = { t: tempo(p), k, modelo: attr(p.attributes, 'model').slice(0, 60), agente: attr(p.attributes, 'agent.name').slice(0, 60), sessao }
      if (k === 'tokens') linha.tipo = attr(p.attributes, 'type').slice(0, 20)
      if (cumulativo) {
        const chave = [m.name, linha.modelo, linha.agente, linha.sessao, linha.tipo ?? ''].join('|')
        const ant = acumulado.get(chave) ?? 0
        acumulado.set(chave, v); v = v >= ant ? v - ant : v
        if (acumulado.size > 2000) acumulado.delete(acumulado.keys().next().value)
      }
      if (v > 0) out.push({ ...linha, v })
    }
  }
  return out
}

export function lerOtel(projeto) {
  let txt
  try { txt = readFileSync(arquivoOtel(projeto), 'utf8') } catch { return null }
  const out = []
  for (const l of txt.split('\n')) { if (!l) continue; try { out.push(JSON.parse(l)) } catch { /* linha quebrada */ } }
  return out
}

export function servirOtel(porta, { projeto, depurar = false }) {
  const log = (...a) => { if (depurar) console.error('[otel]', ...a) } // só nomes de métricas e contagens, nunca valores de conta
  const arq = arquivoOtel(projeto), acumulado = new Map()
  try {
    mkdirSync(dirname(arq), { recursive: true })
    const ign = join(dirname(arq), '.gitignore')
    const tem = existsSync(ign) ? readFileSync(ign, 'utf8').split('\n') : []
    if (!tem.includes('otel.jsonl')) appendFileSync(ign, (tem.length && tem.at(-1) !== '' ? '\n' : '') + 'otel.jsonl\n')
    if (existsSync(arq)) {
      const l = readFileSync(arq, 'utf8').split('\n').filter(Boolean)
      if (l.length > MAX_LINHAS) writeFileSync(arq, l.slice(-MAX_LINHAS).join('\n') + '\n')
    }
  } catch { /* sem registro, o resto funciona */ }

  const s = createServer((req, res) => {
    const resposta = (c, o = {}) => res.writeHead(c, { 'content-type': 'application/json' }).end(JSON.stringify(o))
    const rota = req.url.split('?')[0]
    log('chegou', req.method, rota, req.headers['content-type'] ?? 'sem content-type')
    if (req.method !== 'POST' || req.headers.origin) return resposta(403)
    // só métricas interessam; logs e traces são aceitos e descartados para o Claude Code não reclamar
    if (!['/v1/metrics', '/v1/logs', '/v1/traces'].includes(rota)) return resposta(404)
    if (!req.headers['content-type']?.startsWith('application/json')) {
      log('recusado: o Claude Code não mandou JSON')
      return resposta(415, { message: 'Use OTEL_EXPORTER_OTLP_METRICS_PROTOCOL=http/json' })
    }
    const partes = []; let total = 0
    req.on('data', d => { total += d.length; if (total > 1048576) req.destroy(); else partes.push(d) })
    req.on('end', () => {
      if (rota !== '/v1/metrics') return resposta(200)
      try {
        const corpo = JSON.parse(Buffer.concat(partes).toString('utf8'))
        const linhas = extrair(corpo, acumulado)
        if (depurar) {
          const nomes = [...new Set((corpo?.resourceMetrics ?? []).flatMap(rm => (rm.scopeMetrics ?? []).flatMap(sm => (sm.metrics ?? []).map(m => m.name))))]
          log('métricas:', nomes.slice(0, 8).join(', ') || '(nenhuma)', '| linhas guardadas:', linhas.length)
        }
        if (linhas.length) appendFileSync(arq, linhas.map(l => JSON.stringify(l)).join('\n') + '\n')
        resposta(200)
      } catch (e) { log('corpo ilegível:', e.message); resposta(400) }
    })
  })
  s.listen(porta, '127.0.0.1')
  return s
}

// Variáveis que ligam a telemetria do Claude Code ao receptor. O Claude Code ignora variáveis de telemetria
// em arquivos de configuração da pasta do projeto, então elas vão no terminal que abre o `claude` (veja scriptsOtel).
export const envOtel = porta => ({
  CLAUDE_CODE_ENABLE_TELEMETRY: '1',
  OTEL_METRICS_EXPORTER: 'otlp',
  OTEL_EXPORTER_OTLP_METRICS_PROTOCOL: 'http/json',
  OTEL_EXPORTER_OTLP_METRICS_ENDPOINT: `http://127.0.0.1:${porta}/v1/metrics`,
  OTEL_METRIC_EXPORT_INTERVAL: '30000',
})
export function configurarOtel(projeto, porta, ligar) {
  const arquivo = join(projeto, '.claude', 'settings.local.json')
  if (!ligar && !existsSync(arquivo)) return 'ok'
  const original = existsSync(arquivo) ? readFileSync(arquivo, 'utf8') : null
  const cfg = original !== null ? JSON.parse(original) : {}
  const nosso = envOtel(porta), env = cfg.env ?? {}
  if (ligar) {
    // se a pessoa já tem telemetria própria configurada, não mexe
    const conflito = Object.keys(nosso).filter(k => k in env && env[k] !== nosso[k])
    if (conflito.length) return 'conflito: ' + conflito.join(', ')
    cfg.env = { ...env, ...nosso }
  } else {
    // só remove se o conjunto inteiro for o nosso (mesmo com outra porta); coletor próprio do usuário fica intacto
    const { OTEL_EXPORTER_OTLP_METRICS_ENDPOINT: _e, ...fixos } = nosso
    const dele = Object.entries(fixos).every(([k, v]) => env[k] === v) && /^http:\/\/127\.0\.0\.1:\d+\/v1\/metrics$/.test(env.OTEL_EXPORTER_OTLP_METRICS_ENDPOINT ?? '')
    if (dele) for (const k of Object.keys(nosso)) delete env[k]
    if (Object.keys(env).length) cfg.env = env; else delete cfg.env
  }
  if (!ligar && !Object.keys(cfg).length) { rmSync(arquivo, { force: true }); return 'ok' }
  mkdirSync(dirname(arquivo), { recursive: true })
  // Mantém recuo, fim de linha e quebra final do arquivo; se nada mudou, nem grava.
  const recuo = original !== null ? (/^([ \t]+)"/m.exec(original)?.[1] ?? '  ') : '  '
  const eol = original !== null && original.includes('\r\n') ? '\r\n' : '\n'
  const texto = JSON.stringify(cfg, null, recuo).replace(/\n/g, eol) + (original === null || /\n$/.test(original) ? eol : '')
  if (texto !== original) writeFileSync(arquivo, texto)
  return 'ok'
}

// Escreve dois arquivos curtos com as variáveis e devolve os comandos para o terminal.
export function scriptsOtel(projeto, porta) {
  const env = envOtel(porta), dir = join(projeto, '.gmk', 'agora')
  mkdirSync(dir, { recursive: true })
  const ps = Object.entries(env).map(([k, v]) => `$env:${k}="${v}"`).join('\n') + '\n'
  const sh = Object.entries(env).map(([k, v]) => `export ${k}="${v}"`).join('\n') + '\n'
  writeFileSync(join(dir, 'otel-env.ps1'), ps)
  writeFileSync(join(dir, 'otel-env.sh'), sh)
  return { ps: '. "' + join(dir, 'otel-env.ps1') + '"', sh: 'source "' + join(dir, 'otel-env.sh') + '"' }
}
