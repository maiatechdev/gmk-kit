// Lê as conversas do Claude Code (~/.claude/projects/**/*.jsonl) e soma tokens e valor.
// Só lê números de uso (tokens, modelo, data); nunca o texto das conversas sai daqui.
import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

const aqui = dirname(fileURLToPath(import.meta.url))
const PRECOS = JSON.parse(readFileSync(join(aqui, 'precos.json'), 'utf8'))
const cache = new Map() // arquivo -> { sig, itens }

export const raizClaude = () => join(process.env.CLAUDE_CONFIG_DIR || join(process.env.GMK_CLAUDE_HOME || homedir(), '.claude'), 'projects')
export const nomePasta = p => resolve(p).replace(/[^A-Za-z0-9]/g, '-')

export function chaveModelo(id) {
  const s = String(id ?? '').toLowerCase()
  let m = /(fable|mythos|opus|sonnet|haiku)-(\d+)(?:-(\d{1,2}))?(?!\d)/.exec(s)
  if (m) return `${m[1]}-${m[2]}.${m[3] ?? 0}`
  m = /claude-(\d+)(?:-(\d{1,2}))?-(opus|sonnet|haiku)/.exec(s)
  return m ? `${m[3]}-${m[1]}.${m[2] ?? 0}` : null
}

function listar(pasta, saida = []) {
  let itens
  try { itens = readdirSync(pasta, { withFileTypes: true }) } catch { return saida }
  for (const i of itens) {
    const c = join(pasta, i.name)
    if (i.isDirectory()) listar(c, saida)
    else if (i.name.endsWith('.jsonl')) saida.push(c)
  }
  return saida
}

async function lerArquivo(arq) {
  const st = statSync(arq), sig = st.mtimeMs + ':' + st.size
  const antigo = cache.get(arq)
  if (antigo?.sig === sig) return antigo.itens
  const mapa = new Map()
  const rl = createInterface({ input: createReadStream(arq, { encoding: 'utf8' }), crlfDelay: Infinity })
  for await (const l of rl) {
    if (!l.includes('"usage"')) continue
    let o
    try { o = JSON.parse(l) } catch { continue }
    const u = o?.message?.usage
    if (o.type !== 'assistant' || !u || !o.message.model || o.message.model === '<synthetic>') continue
    const t = Date.parse(o.timestamp)
    if (!Number.isFinite(t)) continue
    const w1 = u.cache_creation?.ephemeral_1h_input_tokens ?? 0
    const w5 = u.cache_creation?.ephemeral_5m_input_tokens ?? Math.max(0, (u.cache_creation_input_tokens ?? 0) - w1)
    mapa.set((o.message.id ?? o.uuid) + ':' + (o.requestId ?? ''), {
      t, modelo: o.message.model, sessao: String(o.sessionId ?? ''), sub: !!o.isSidechain,
      i: u.input_tokens ?? 0, o: u.output_tokens ?? 0, w5, w1, r: u.cache_read_input_tokens ?? 0,
    })
  }
  const itens = [...mapa.entries()]
  cache.set(arq, { sig, itens })
  return itens
}

function preco(e) {
  const k = chaveModelo(e.modelo)
  if (!k || !PRECOS.modelos[k]) return null
  if (k === 'haiku-5.5' && e.i + e.w5 + e.w1 + e.r > 100000) return PRECOS['haiku-5.5-prompt-longo']
  return PRECOS.modelos[k]
}

const dia = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const segunda = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x }
const vazio = k => ({ k, custo: { i: 0, o: 0, w: 0, r: 0 }, tok: { i: 0, o: 0, w: 0, r: 0 }, msgs: 0, sessoes: new Set(), subTok: 0, eco: 0, semPreco: 0, modelos: {} })

function somar(b, e, p) {
  const t = { i: e.i, o: e.o, w: e.w5 + e.w1, r: e.r }
  for (const x in t) b.tok[x] += t[x]
  b.msgs++; b.sessoes.add(e.sessao)
  if (e.sub) b.subTok += t.i + t.o + t.w + t.r
  const m = (b.modelos[e.modelo] ??= { tok: 0, custo: 0, msgs: 0 })
  m.tok += t.i + t.o + t.w + t.r; m.msgs++
  if (!p) { b.semPreco += t.i + t.o + t.w + t.r; return }
  const c = { i: e.i * p[0] / 1e6, o: e.o * p[1] / 1e6, w: (e.w5 * p[2] + e.w1 * p[3]) / 1e6, r: e.r * p[4] / 1e6 }
  for (const x in c) b.custo[x] += c[x]
  m.custo += c.i + c.o + c.w + c.r
  // economia líquida do cache: o que a leitura evitou de pagar como entrada, menos o sobrecusto das escritas
  b.eco += e.r * (p[0] - p[4]) / 1e6 - (e.w5 * (p[2] - p[0]) + e.w1 * (p[3] - p[0])) / 1e6
}

const fechar = b => ({ ...b, sessoes: b.sessoes.size, total: b.custo.i + b.custo.o + b.custo.w + b.custo.r, tokens: b.tok.i + b.tok.o + b.tok.w + b.tok.r })

function lerKit(projeto) {
  const arq = join(projeto, '.gmk', 'uso.jsonl')
  const porDia = {}
  if (!existsSync(arq)) return porDia
  for (const l of readFileSync(arq, 'utf8').split('\n')) {
    try {
      const o = JSON.parse(l), d = dia(new Date(o.t))
      const x = (porDia[d] ??= { consultas: 0, evitados: 0 })
      x.consultas++; x.evitados += Math.max(0, (o.base ?? 0) - (o.devolvidos ?? 0))
    } catch { /* linha inválida */ }
  }
  return porDia
}

export async function calcularUso({ projeto, escopo = 'projeto', agora = new Date() }) {
  const raiz = raizClaude()
  let pastas
  if (escopo === 'tudo') pastas = existsSync(raiz) ? readdirSync(raiz, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => join(raiz, d.name)) : []
  else {
    const alvo = nomePasta(projeto).toLowerCase()
    pastas = existsSync(raiz) ? readdirSync(raiz, { withFileTypes: true }).filter(d => d.isDirectory() && d.name.toLowerCase() === alvo).map(d => join(raiz, d.name)) : []
  }
  const arquivos = pastas.flatMap(p => listar(p))
  const vistos = new Map()
  for (const a of arquivos) { try { for (const [k, v] of await lerArquivo(a)) vistos.set(k, v) } catch { /* arquivo sumiu */ } }

  const dias = new Map(), semanas = new Map(), meses = new Map()
  const pega = (mapa, k) => mapa.get(k) ?? (mapa.set(k, vazio(k)), mapa.get(k))
  const porModeloTok = {}
  for (const e of vistos.values()) {
    const d = new Date(e.t), p = preco(e)
    somar(pega(dias, dia(d)), e, p); somar(pega(semanas, dia(segunda(d))), e, p); somar(pega(meses, dia(d).slice(0, 7)), e, p)
    porModeloTok[e.modelo] = (porModeloTok[e.modelo] ?? 0) + e.i + e.o + e.w5 + e.w1 + e.r
  }
  // preço de entrada de referência para valorar o que o kit evitou: o modelo mais usado
  const top = Object.entries(porModeloTok).sort((a, b) => b[1] - a[1])[0]?.[0]
  const refK = chaveModelo(top), refPreco = refK && PRECOS.modelos[refK] ? PRECOS.modelos[refK][0] : 4
  const kit = lerKit(projeto)

  const serie = (mapa, n, passo) => {
    const out = []
    for (let k = 0; k < n; k++) {
      const d = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate())
      let chave
      if (passo === 'dia') { d.setDate(d.getDate() - (n - 1 - k)); chave = dia(d) }
      else if (passo === 'semana') { const s = segunda(d); s.setDate(s.getDate() - 7 * (n - 1 - k)); chave = dia(s) }
      else { d.setDate(1); d.setMonth(d.getMonth() - (n - 1 - k)); chave = dia(d).slice(0, 7) }
      const b = fechar(mapa.get(chave) ?? vazio(chave))
      // kit: soma os dias que caem no período
      let c = 0, ev = 0
      for (const [dk, v] of Object.entries(kit)) {
        const dentro = passo === 'dia' ? dk === chave : passo === 'mes' ? dk.startsWith(chave) : (() => { const ini = new Date(chave + 'T00:00:00'), fim = new Date(ini); fim.setDate(fim.getDate() + 7); const x = new Date(dk + 'T00:00:00'); return x >= ini && x < fim })()
        if (dentro) { c += v.consultas; ev += v.evitados }
      }
      out.push({ ...b, kit: { consultas: c, tokensEvitados: ev, valor: ev * refPreco / 1e6 } })
    }
    return out
  }
  return {
    gerado: agora.toISOString(), escopo, projeto: resolve(projeto), arquivos: arquivos.length, mensagens: vistos.size,
    precos: { fonte: PRECOS.fonte, consultado_em: PRECOS['consultado_em'], referenciaKit: refK, entradaPorMilhao: refPreco },
    dias: serie(dias, 30, 'dia'), semanas: serie(semanas, 12, 'semana'), meses: serie(meses, 12, 'mes'),
  }
}
