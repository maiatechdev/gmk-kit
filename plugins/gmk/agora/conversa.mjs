// Guarda as conversas do chat da Ágora no disco, para retomar depois de fechar e abrir a Ágora de novo
// e para escolher entre várias. Fica só neste computador, em .gmk/agora/conversa.json (fora do Git):
// até 20 conversas, cada uma com o id da sessão do Claude e as últimas mensagens do chat.
// `gmk-kit agora --nova` apaga tudo e começa do zero.
import { randomBytes } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const MAX_MSGS = 200
const MAX_TEXTO = 8000
const MAX_CONVERSAS = 20
const DE = new Set(['voce', 'claude', 'erro'])
const UUID = /^[0-9a-f-]{36}$/i
const ID = /^[0-9a-f]{8}$/
export const arquivoConversa = projeto => join(projeto, '.gmk', 'agora', 'conversa.json')

const msgValida = m => m && DE.has(m.de) && typeof m.texto === 'string' && m.texto
const limpaMsg = m => ({ de: m.de, texto: m.texto.slice(0, MAX_TEXTO), agente: typeof m.agente === 'string' ? m.agente.slice(0, 40) : 'claude', hora: Number(m.hora) || 0 })
const titulo = texto => {
  const t = String(texto).replace(/\s+/g, ' ').trim()
  return t.length > 60 ? t.slice(0, 57) + '...' : t
}
const novaConv = () => ({ id: randomBytes(4).toString('hex'), titulo: '', criada: Date.now(), atualizada: Date.now(), sessao: null, msgs: [] })
const lerConv = c => {
  if (!c || typeof c !== 'object') return null
  const msgs = (Array.isArray(c.msgs) ? c.msgs : []).filter(msgValida).map(limpaMsg).slice(-MAX_MSGS)
  return {
    id: ID.test(c.id) ? c.id : randomBytes(4).toString('hex'),
    titulo: typeof c.titulo === 'string' ? c.titulo.slice(0, 80) : '',
    criada: Number(c.criada) || 0, atualizada: Number(c.atualizada) || 0,
    sessao: typeof c.sessao === 'string' && UUID.test(c.sessao) ? c.sessao : null, msgs,
  }
}

export function abrirConversa(projeto, { nova = false } = {}) {
  const arq = arquivoConversa(projeto)
  let lista = [], ativaId = null
  try {
    mkdirSync(dirname(arq), { recursive: true })
    const ign = join(dirname(arq), '.gitignore')
    const tem = existsSync(ign) ? readFileSync(ign, 'utf8').split('\n') : []
    if (!tem.includes('conversa.json')) appendFileSync(ign, (tem.length && tem.at(-1) !== '' ? '\n' : '') + 'conversa.json\n')
    if (nova) rmSync(arq, { force: true })
    else if (existsSync(arq)) {
      const lido = JSON.parse(readFileSync(arq, 'utf8'))
      if (Array.isArray(lido.lista)) { lista = lido.lista.map(lerConv).filter(Boolean).slice(0, MAX_CONVERSAS); ativaId = lido.ativa }
      else { // formato antigo (uma conversa só): vira a primeira da lista
        const c = lerConv({ ...lido, id: null })
        if (c && (c.msgs.length || c.sessao)) { c.titulo = titulo(c.msgs.find(m => m.de === 'voce')?.texto ?? ''); lista = [c] }
      }
    }
  } catch { /* arquivo ilegível ou sem permissão: começa vazio e a Ágora segue funcionando */ }
  let ativa = lista.find(c => c.id === ativaId) ?? lista.sort((a, b) => b.atualizada - a.atualizada)[0]
  if (!ativa) { ativa = novaConv(); lista.push(ativa) }

  let timer = null
  const gravarJa = () => {
    clearTimeout(timer)
    try {
      const tmp = arq + '.tmp'
      writeFileSync(tmp, JSON.stringify({ v: 2, ativa: ativa.id, lista }))
      renameSync(tmp, arq)
    } catch { /* sem disco: a conversa só não será retomada */ }
  }
  const agendar = () => { clearTimeout(timer); timer = setTimeout(gravarJa, 300); timer.unref?.() }
  // conversas vazias não ficam guardadas, e a lista tem limite (a ativa nunca sai)
  const arrumar = () => {
    lista = lista.filter(c => c === ativa || c.msgs.length || c.sessao)
    if (lista.length > MAX_CONVERSAS) {
      const fora = new Set(lista.filter(c => c !== ativa).sort((a, b) => b.atualizada - a.atualizada).slice(MAX_CONVERSAS - 1))
      lista = lista.filter(c => !fora.has(c))
    }
  }
  const trocar = c => { ativa = c; arrumar(); agendar() }
  return {
    ativaId: () => ativa.id,
    sessao: () => ativa.sessao,
    mensagens: () => ativa.msgs.slice(),
    definirSessao(s) { if (ativa.sessao !== s) { ativa.sessao = s; agendar() } },
    anotar(m) {
      if (!msgValida(m)) return
      ativa.msgs.push(limpaMsg({ ...m, hora: Date.now() }))
      if (ativa.msgs.length > MAX_MSGS) ativa.msgs.shift()
      if (!ativa.titulo && m.de === 'voce') ativa.titulo = titulo(m.texto)
      ativa.atualizada = Date.now()
      agendar()
    },
    listar: () => lista.filter(c => c.msgs.length)
      .sort((a, b) => b.atualizada - a.atualizada)
      .map(c => ({ id: c.id, titulo: c.titulo || 'Conversa sem título', atualizada: c.atualizada, total: c.msgs.length, ativa: c === ativa })),
    nova() { const c = novaConv(); lista.push(c); trocar(c); return c.id },
    abrir(id) { const c = ID.test(id) ? lista.find(x => x.id === id) : null; if (!c) return false; trocar(c); return true },
    apagar(id) {
      const c = ID.test(id) ? lista.find(x => x.id === id) : null
      if (!c) return false
      lista = lista.filter(x => x !== c)
      if (c === ativa) { ativa = novaConv(); lista.push(ativa) }
      agendar()
      return true
    },
    gravarJa,
  }
}
