// Uso de outras ferramentas no mesmo computador: Codex CLI e Gemini CLI.
// Lê só números (tokens, data, pasta do projeto) dos registros locais; nunca o texto das conversas.
// Sem valor em dinheiro: a tabela de preços da Ágora é só do Claude.
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'

const cache = new Map()
const norm = p => resolve(String(p)).replaceAll('\\', '/').replace(/\/+$/, '').toLowerCase()
const raizCodex = () => process.env.GMK_CODEX_HOME || process.env.CODEX_HOME || join(homedir(), '.codex')
const raizGemini = () => process.env.GMK_GEMINI_HOME || join(homedir(), '.gemini')

function varrer(pasta, ok, saida = [], prof = 0) {
  let itens
  try { itens = readdirSync(pasta, { withFileTypes: true }) } catch { return saida }
  for (const i of itens) {
    const c = join(pasta, i.name)
    if (i.isDirectory()) { if (prof < 6) varrer(c, ok, saida, prof + 1) } else if (ok(i.name)) saida.push(c)
  }
  return saida
}

const num = x => (Number.isFinite(+x) && +x > 0 ? +x : 0)

// ---- Codex: eventos token_count com total acumulado da sessão; usamos a diferença entre um e outro
async function lerCodex(arq) {
  const st = statSync(arq), sig = st.mtimeMs + ':' + st.size, ant = cache.get(arq)
  if (ant?.sig === sig) return ant.r
  const itens = []; let cwd = '', prev = 0, pa = { i: 0, c: 0, o: 0 }
  const rl = createInterface({ input: createReadStream(arq, { encoding: 'utf8' }), crlfDelay: Infinity })
  for await (const l of rl) {
    if (!cwd && l.includes('"session_meta"')) { try { cwd = JSON.parse(l)?.payload?.cwd ?? '' } catch { /* linha estranha */ } continue }
    if (!l.includes('token_count')) continue
    let o; try { o = JSON.parse(l) } catch { continue }
    const info = o?.payload?.type === 'token_count' ? o.payload.info : null
    const u = info?.total_token_usage
    if (!u) continue
    const total = num(u.input_tokens) + num(u.output_tokens)
    if (total <= prev) continue // evento repetido (só atualizou limites) ou contador reiniciado
    const t = Date.parse(o.timestamp); if (!Number.isFinite(t)) { prev = total; continue }
    const d = { i: num(u.input_tokens), c: num(u.cached_input_tokens), o: num(u.output_tokens) }
    itens.push({ t, i: Math.max(0, d.i - d.c - (pa.i - pa.c)), c: Math.max(0, d.c - pa.c), o: Math.max(0, d.o - pa.o) })
    pa = d; prev = total
  }
  const r = { cwd, itens }
  cache.set(arq, { sig, r })
  return r
}

// ---- Gemini: tokens por mensagem; "cached" já está dentro de "input"; "thoughts" cobra como saída
async function lerGemini(arq) {
  const st = statSync(arq), sig = st.mtimeMs + ':' + st.size, ant = cache.get(arq)
  if (ant?.sig === sig) return ant.r
  const itens = []
  const soma = m => {
    const k = m?.tokens; if (!k) return
    const t = Date.parse(m.timestamp); if (!Number.isFinite(t)) return
    const inp = num(k.input), c = Math.min(num(k.cached), inp)
    itens.push({ t, i: inp - c, c, o: num(k.output) + num(k.thoughts) + num(k.tool) })
  }
  const txt = readFileSync(arq, 'utf8')
  if (arq.endsWith('.jsonl')) for (const l of txt.split('\n')) { if (l.includes('"tokens"')) try { soma(JSON.parse(l)) } catch { /* linha quebrada */ } }
  else { try { for (const m of JSON.parse(txt).messages ?? []) soma(m) } catch { /* arquivo incompleto */ } }
  const r = { itens }
  cache.set(arq, { sig, r })
  return r
}

function pastasGemini(projeto, escopo) {
  const tmp = join(raizGemini(), 'tmp')
  if (!existsSync(tmp)) return []
  const todas = readdirSync(tmp, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name)
  if (escopo === 'tudo') return todas.map(n => join(tmp, n))
  // a pasta é o hash SHA-256 do caminho do projeto, ou um apelido listado em projects.json
  const quer = new Set([createHash('sha256').update(resolve(projeto)).digest('hex')])
  try {
    const mapa = JSON.parse(readFileSync(join(raizGemini(), 'projects.json'), 'utf8'))
    for (const [caminho, apelido] of Object.entries(mapa.projects ?? mapa)) if (typeof apelido === 'string' && norm(caminho) === norm(projeto)) quer.add(apelido)
  } catch { /* sem projects.json */ }
  return todas.filter(n => quer.has(n)).map(n => join(tmp, n))
}

export async function lerOutras({ projeto, escopo = 'projeto', agora = new Date() }) {
  const dia = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
  const hoje = dia(agora), mes = `${agora.getFullYear()}-${agora.getMonth() + 1}`
  const seg = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()); seg.setDate(seg.getDate() - ((seg.getDay() + 6) % 7))
  const iniSem = seg.getTime()
  const vazio = () => ({ i: 0, c: 0, o: 0, msgs: 0 })
  const fecha = (id, nome, itens, arquivos) => {
    const p = { dia: vazio(), semana: vazio(), mes: vazio() }
    const add = (b, e) => { b.i += e.i; b.c += e.c; b.o += e.o; b.msgs++ }
    for (const e of itens) {
      const d = new Date(e.t)
      if (dia(d) === hoje) add(p.dia, e)
      if (e.t >= iniSem && e.t < iniSem + 7 * 864e5) add(p.semana, e)
      if (`${d.getFullYear()}-${d.getMonth() + 1}` === mes) add(p.mes, e)
    }
    return { id, nome, arquivos, ...p }
  }
  const out = []
  const cx = raizCodex()
  if (existsSync(cx)) {
    const arqs = [...varrer(join(cx, 'sessions'), n => /^rollout-.*\.jsonl$/.test(n)), ...varrer(join(cx, 'archived_sessions'), n => /^rollout-.*\.jsonl$/.test(n))]
    const itens = []; let usados = 0
    for (const a of arqs) {
      try {
        const r = await lerCodex(a)
        if (escopo !== 'tudo' && norm(r.cwd || '/') !== norm(projeto)) continue
        usados++; itens.push(...r.itens)
      } catch { /* arquivo sumiu */ }
    }
    out.push(fecha('codex', 'Codex CLI', itens, usados))
  }
  const gm = raizGemini()
  if (existsSync(join(gm, 'tmp'))) {
    const itens = []; let usados = 0
    for (const p of pastasGemini(projeto, escopo)) {
      for (const a of varrer(join(p, 'chats'), n => /^session-.*\.jsonl?$/.test(n))) {
        try { const r = await lerGemini(a); usados++; itens.push(...r.itens) } catch { /* ignora */ }
      }
    }
    out.push(fecha('gemini', 'Gemini CLI', itens, usados))
  }
  return out
}
