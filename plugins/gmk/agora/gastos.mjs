// Lê as conversas do Claude Code (~/.claude/projects/**/*.jsonl) e soma tokens e valor.
// Só lê números de uso (tokens, modelo, data); nunca o texto das conversas sai daqui.
import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { lerRegistro } from './registro.mjs'
import { lerOutras } from './outras.mjs'
import { lerOtel } from './otel.mjs'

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
  // Transcrições de subagentes ficam em <sessão>/subagents/agent-<id>.jsonl
  const doNome = /agent-([^\\/]+)\.jsonl$/.exec(arq)?.[1] ?? ''
  const doCaminho = /([0-9a-f]{8}-[0-9a-f-]{27})[\\/]subagents[\\/]/i.exec(arq)?.[1] ?? ''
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
      t, modelo: o.message.model, sessao: String(o.sessionId ?? doCaminho), sub: !!o.isSidechain || !!doNome, ag: String(o.agentId ?? doNome),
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

function valor(e) {
  const p = preco(e)
  if (!p) return 0
  return (e.i * p[0] + e.o * p[1] + e.w5 * p[2] + e.w1 * p[3] + e.r * p[4]) / 1e6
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

// ---- Sugestão de modelo: quanto custaria o mesmo trabalho um degrau abaixo ----
// Não mede qualidade. Só compara preços com os mesmos tokens e aponta onde a troca é mais segura.
const DEGRAU = { fable: 'opus-5.6', mythos: 'opus-5.6', opus: 'sonnet-5.6', sonnet: 'haiku-5.5' }
const LEVES = new Set(['sm', 'po', 'devops'])
const nomeCurto = k => k.split('-')[0]
function custoEm(e, chave) {
  const p = chave === 'haiku-5.5' && e.i + e.w5 + e.w1 + e.r > 100000 ? PRECOS['haiku-5.5-prompt-longo'] : PRECOS.modelos[chave]
  return (e.i * p[0] + e.o * p[1] + e.w5 * p[2] + e.w1 * p[3] + e.r * p[4]) / 1e6
}
function sugerirModelos(doMes) {
  const out = []
  for (const [papel, es] of doMes) {
    if (es.length < 5) continue
    const porModelo = new Map()
    for (const e of es) {
      const k = chaveModelo(e.modelo)
      if (!k || !PRECOS.modelos[k]) continue
      const x = porModelo.get(k) ?? porModelo.set(k, { k, msgs: 0, custo: 0 }).get(k)
      x.msgs++; x.custo += valor(e)
    }
    const atual = [...porModelo.values()].sort((a, b) => b.custo - a.custo)[0]
    if (!atual) continue
    const alt = DEGRAU[nomeCurto(atual.k)]
    if (!alt) continue
    const saidaMedia = es.reduce((t, e) => t + e.o, 0) / es.length
    const leve = LEVES.has(papel) || saidaMedia < 600
    if (alt === 'haiku-5.5' && !leve) continue
    // só os que rodaram no modelo atual entram na comparação
    const base = es.filter(e => chaveModelo(e.modelo) === atual.k)
    const custo = base.reduce((t, e) => t + valor(e), 0), custoAlt = base.reduce((t, e) => t + custoEm(e, alt), 0)
    if (custo - custoAlt < 0.01) continue
    out.push({ papel, atual: atual.k, alt, msgs: base.length, saidaMedia: Math.round(saidaMedia), custo, custoAlt, economia: custo - custoAlt, nivel: leve ? 'leve' : 'avaliar' })
  }
  return out.sort((a, b) => b.economia - a.economia)
}

// ---- Quem gastou: por agente, por tarefa e por sessão ----
// Usa só números das conversas e o registro local (.gmk/agora/registro.jsonl).
function atribuir(entradas, projeto, agora) {
  const reg = lerRegistro(projeto)
  const papelDoId = new Map(), chamadas = []
  for (const r of reg) if (r.k === 'chamada' && r.id) { papelDoId.set(r.id, r.papel); chamadas.push(r) }
  // transcrição e hook podem ter ids que diferem só no prefixo "agent-"; aceita os dois
  const papelDe = e => !e.sub ? 'claude' : (papelDoId.get(e.ag) ?? papelDoId.get(e.ag.replace(/^agent-/, '')) ?? 'sub')

  const hoje = dia(agora), sem = dia(segunda(agora)), mes = hoje.slice(0, 7)
  const periodos = { dia: new Map(), semana: new Map(), mes: new Map() }
  const soma = (mapa, papel, e, c) => {
    const x = mapa.get(papel) ?? mapa.set(papel, { papel, tokens: 0, custo: 0, msgs: 0, chamadas: 0 }).get(papel)
    x.tokens += e.i + e.o + e.w5 + e.w1 + e.r; x.custo += c; x.msgs++
  }
  const porSessao = new Map(), porPrefixo = new Map(), doMes = new Map()
  for (const e of entradas) {
    const c = valor(e), papel = papelDe(e), d = new Date(e.t), dk = dia(d)
    if (dk.slice(0, 7) === mes && papel !== 'claude' && papel !== 'sub') (doMes.get(papel) ?? doMes.set(papel, []).get(papel)).push(e)
    if (dk === hoje) soma(periodos.dia, papel, e, c)
    if (dia(segunda(d)) === sem) soma(periodos.semana, papel, e, c)
    if (dk.slice(0, 7) === mes) soma(periodos.mes, papel, e, c)
    const pre = e.sessao.slice(0, 8)
    if (pre) { const l = porPrefixo.get(pre) ?? porPrefixo.set(pre, []).get(pre); l.push({ t: e.t, c, papel, tok: e.i + e.o + e.w5 + e.w1 + e.r }) }
    if (e.sessao) {
      const s = porSessao.get(e.sessao) ?? porSessao.set(e.sessao, { id: e.sessao, t: 0, contexto: 0, ctxT: 0, msgs: 0, custo: 0 }).get(e.sessao)
      s.msgs++; s.custo += c; if (e.t > s.t) s.t = e.t
      if (!e.sub && e.t >= s.ctxT) { s.ctxT = e.t; s.contexto = e.i + e.w5 + e.w1 + e.r }
    }
  }
  for (const r of chamadas) {
    const d = new Date(r.t), dk = dia(d)
    if (dk === hoje) periodos.dia.get(r.papel) && periodos.dia.get(r.papel).chamadas++
    if (dia(segunda(d)) === sem) periodos.semana.get(r.papel) && periodos.semana.get(r.papel).chamadas++
    if (dk.slice(0, 7) === mes) periodos.mes.get(r.papel) && periodos.mes.get(r.papel).chamadas++
  }
  const lista = m => [...m.values()].sort((a, b) => b.custo - a.custo)

  const tarefas = []
  const corte = agora.getTime() - 30 * 864e5
  for (const r of reg) {
    if (r.k !== 'tarefa' || r.t1 < corte) continue
    let custo = 0, tokens = 0, msgs = 0
    const por = new Map()
    for (const x of porPrefixo.get(String(r.sessao).slice(0, 8)) ?? []) {
      if (x.t < r.t0 - 2000 || x.t > r.t1 + 8000) continue
      custo += x.c; tokens += x.tok; msgs++
      por.set(x.papel, (por.get(x.papel) ?? 0) + x.c)
    }
    if (!msgs) continue
    tarefas.push({ sessao: r.sessao, t: r.t0, duracao: r.t1 - r.t0, label: r.label || '(sem texto)', custo, tokens, msgs, papeis: r.papeis ?? [], por: [...por.entries()].map(([papel, c]) => ({ papel, custo: c })).sort((a, b) => b.custo - a.custo).slice(0, 4) })
  }
  tarefas.sort((a, b) => b.custo - a.custo)

  const sessoes = [...porSessao.values()].sort((a, b) => b.t - a.t).slice(0, 8).map(({ ctxT, ...s }) => s)
  const alertas = reg.filter(r => r.k === 'alerta').slice(-20).reverse()
  return { sugestoes: sugerirModelos(doMes), agentes: { dia: lista(periodos.dia), semana: lista(periodos.semana), mes: lista(periodos.mes) }, tarefas: tarefas.slice(0, 15), sessoes, alertas, registro: reg.length > 0 }
}


// O Claude Code manda o custo dos subagentes com o rótulo genérico "Custom". Aqui o custo é dividido entre os agentes
// pelo horário em que cada um estava trabalhando (início e fim da chamada, do registro local). É uma estimativa:
// a telemetria chega em blocos (padrão de 30 s) e agentes em paralelo dividem o bloco em partes iguais.
const INTERVALO_OTEL = Number(process.env.GMK_OTEL_INTERVALO) || 30000
export function janelasDeAgentes(reg) {
  const fins = new Map()
  for (const r of reg) if (r.k === 'fim' && r.id) fins.set(r.id, r.t)
  const out = []
  for (const r of reg) {
    if (r.k !== 'chamada' || !r.id || !fins.has(r.id) || fins.get(r.id) < r.t) continue
    out.push({ papel: r.papel, sessao: String(r.sessao ?? '').slice(0, 8), t0: r.t, t1: fins.get(r.id) })
  }
  return out
}

// Devolve [[papel, fração]] para uma linha de custo, ou null se nenhum agente estava ativo naquele bloco.
export function repartirCusto(l, janelas, intervalo = INTERVALO_OTEL) {
  const ativas = janelas.filter(j => j.sessao === l.sessao && j.t1 > l.t - intervalo && j.t0 < l.t)
  if (!ativas.length) return null
  const fatias = Math.max(1, Math.round(intervalo / 1000)), peso = new Map()
  for (let i = 0; i < fatias; i++) {
    const t = l.t - intervalo + (i + 0.5) * 1000
    const quem = new Set(ativas.filter(j => j.t0 <= t && t < j.t1).map(j => j.papel))
    for (const p of quem) peso.set(p, (peso.get(p) ?? 0) + 1 / quem.size)
  }
  const total = [...peso.values()].reduce((x, y) => x + y, 0)
  return total > 0 ? [...peso].map(([p, w]) => [p, w / total]) : null
}

// Custo e tokens informados pelo próprio Claude Code (receptor --otel). Null quando nunca recebemos nada.
export function resumirOtel(linhas, agora = new Date(), janelas = []) {
  if (!linhas?.length) return null
  const d0 = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()).getTime()
  const ini = { dia: d0, semana: segunda(new Date(d0)).getTime(), mes: new Date(agora.getFullYear(), agora.getMonth(), 1).getTime() }
  const novo = () => ({ custo: 0, atribuido: 0, tokens: { input: 0, output: 0, cacheRead: 0, cacheCreation: 0 }, agentes: {}, modelos: {} })
  const out = { dia: novo(), semana: novo(), mes: novo(), ultimo: 0, primeiro: Infinity }
  for (const l of linhas) {
    if (l.t > out.ultimo) out.ultimo = l.t
    if (l.t < out.primeiro) out.primeiro = l.t
    for (const p of ['dia', 'semana', 'mes']) {
      if (l.t < ini[p]) continue
      const b = out[p]
      if (l.k === 'custo') {
        b.custo += l.v
        const rep = janelas.length && /^custom$/i.test(l.agente) ? repartirCusto(l, janelas) : null
        if (rep) {
          for (const [papel, w] of rep) b.agentes[papel] = (b.agentes[papel] ?? 0) + l.v * w
          b.atribuido += l.v
        } else {
          const ag = l.agente || 'principal'
          b.agentes[ag] = (b.agentes[ag] ?? 0) + l.v
        }
        if (l.modelo) b.modelos[l.modelo] = (b.modelos[l.modelo] ?? 0) + l.v
      } else if (l.tipo in b.tokens) b.tokens[l.tipo] += l.v
    }
  }
  if (!Number.isFinite(out.primeiro)) out.primeiro = 0
  out.inicio = ini
  return out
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
    ...atribuir([...vistos.values()], projeto, agora),
    outras: await lerOutras({ projeto, escopo, agora }).catch(() => []),
    otel: resumirOtel(lerOtel(projeto), agora, janelasDeAgentes(lerRegistro(projeto))),
  }
}

// ---- Contexto do kit: quanto cada peça pesa quando entra na conversa ----
// Só conta tamanho de arquivos do kit (1 token ≈ 4 caracteres). Não lê conversas.
const tokens = s => Math.ceil(s.length / 4)

function lerMd(arq) {
  const t = readFileSync(arq, 'utf8').replace(/\r\n/g, '\n')
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(t)
  if (!m) return { meta: {}, corpo: t.trim() }
  const meta = {}
  for (const l of m[1].split('\n')) { const i = l.indexOf(':'); if (i > 0) meta[l.slice(0, i).trim()] = l.slice(i + 1).trim() }
  return { meta, corpo: m[2].trim() }
}
const semAspas = v => {
  v = v ?? ''
  if (v.startsWith('"')) { try { return JSON.parse(v) } catch { /* usa como está */ } }
  return v
}

function itemDe(arq, tipo, base) {
  const { meta, corpo } = lerMd(arq)
  const nome = semAspas(meta.name) || base
  const desc = semAspas(meta.description)
  const persona = tipo === 'agente' ? /^([^(]+?)\s*\(/.exec(desc)?.[1]?.trim() : null
  return {
    tipo, nome,
    rotulo: persona ? `${persona} · ${base.replace(/^gmk-/, '')}` : nome,
    // sempre: nome e descrição, que o Claude Code lista a cada sessão. demanda: o corpo, só quando a peça é chamada.
    sempre: tokens(nome + ' ' + desc),
    demanda: tokens(corpo),
  }
}

export function medirContexto(projeto) {
  const pacote = join(aqui, '..')
  const skillsProjeto = join(projeto, '.agents', 'skills')
  const itens = []
  let origem = 'pacote'
  const instaladoNoProjeto = existsSync(skillsProjeto) && readdirSync(skillsProjeto).some(n => n.startsWith('gmk-'))
  if (instaladoNoProjeto) {
    origem = 'projeto'
    // só as peças que o kit instala; skills de outras origens na mesma pasta não entram na conta
    const doKit = new Set(existsSync(join(pacote, 'skills')) ? readdirSync(join(pacote, 'skills')) : [])
    for (const d of readdirSync(skillsProjeto, { withFileTypes: true })) {
      const arq = join(skillsProjeto, d.name, 'SKILL.md')
      if (d.isDirectory() && existsSync(arq) && (d.name.startsWith('gmk-') || doKit.has(d.name))) itens.push(itemDe(arq, d.name.startsWith('gmk-') ? 'agente' : 'skill', d.name))
    }
  } else {
    const ag = join(pacote, 'agents'), sk = join(pacote, 'skills')
    if (existsSync(ag)) for (const f of readdirSync(ag).filter(f => f.endsWith('.md')).sort()) itens.push(itemDe(join(ag, f), 'agente', f.slice(0, -3)))
    if (existsSync(sk)) for (const d of readdirSync(sk, { withFileTypes: true })) {
      const arq = join(sk, d.name, 'SKILL.md')
      if (d.isDirectory() && existsSync(arq)) itens.push(itemDe(arq, 'skill', d.name))
    }
  }

  // Lições: o grafo só devolve as do papel; a base é "tudo aprovado colado na conversa".
  const dirK = existsSync(join(projeto, '.gmk', 'knowledge')) ? join(projeto, '.gmk', 'knowledge') : join(pacote, 'knowledge')
  const aprovadas = existsSync(dirK)
    ? readdirSync(dirK).filter(f => f.endsWith('.md')).sort().map(f => lerMd(join(dirK, f))).filter(x => x.meta.status === 'aprovada')
    : []
  const base = tokens(aprovadas.map(x => `[${x.meta.id}] ${x.corpo}`).join('\n\n'))
  let consultas = 0, soma = 0
  const uso = join(projeto, '.gmk', 'uso.jsonl')
  if (existsSync(uso)) for (const l of readFileSync(uso, 'utf8').split('\n')) {
    try { const o = JSON.parse(l); if (Number.isFinite(o.devolvidos)) { consultas++; soma += o.devolvidos } } catch { /* linha inválida */ }
  }
  return {
    origem, aproximacao: '1 token ≈ 4 caracteres', itens,
    licoes: { aprovadas: aprovadas.length, tokens: base, consultas, porConsulta: consultas ? Math.round(soma / consultas) : null },
  }
}
