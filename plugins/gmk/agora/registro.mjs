// Registro local da Ágora: quais agentes foram chamados e em que janelas de tarefa.
// Só guarda nomes, horários e o início do pedido (já com segredos mascarados pelo gancho).
// Fica em .gmk/agora/registro.jsonl, fora do git, e nunca bloqueia nada: qualquer erro é ignorado.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const MAX_LINHAS = 5000
const automatico = p => /^\s*<(agent-message|task-notification|system-reminder)/.test(p ?? '')

export const arquivoRegistro = projeto => join(projeto, '.gmk', 'agora', 'registro.jsonl')

export function lerRegistro(projeto) {
  let txt
  try { txt = readFileSync(arquivoRegistro(projeto), 'utf8') } catch { return [] }
  const out = []
  for (const l of txt.split('\n')) { if (!l) continue; try { out.push(JSON.parse(l)) } catch { /* linha quebrada */ } }
  return out
}

export function abrirRegistro(projeto) {
  const arq = arquivoRegistro(projeto)
  const abertas = new Map() // sessao -> janela de tarefa em andamento
  let pronto = false

  const preparar = () => {
    if (pronto) return true
    try {
      mkdirSync(join(projeto, '.gmk', 'agora'), { recursive: true })
      const ign = join(projeto, '.gmk', 'agora', '.gitignore')
      if (!existsSync(ign)) writeFileSync(ign, 'registro.jsonl\n')
      // mantém só o final do arquivo, para não crescer sem fim
      if (existsSync(arq)) {
        const linhas = readFileSync(arq, 'utf8').split('\n').filter(Boolean)
        if (linhas.length > MAX_LINHAS) writeFileSync(arq, linhas.slice(-MAX_LINHAS).join('\n') + '\n')
      }
      pronto = true
    } catch { /* sem registro, o resto funciona igual */ }
    return pronto
  }

  const gravar = o => { try { if (preparar()) appendFileSync(arq, JSON.stringify(o) + '\n') } catch { /* ignora */ } }

  const fechar = (sessao, t) => {
    const j = abertas.get(sessao)
    if (!j) return
    abertas.delete(sessao)
    // tarefas sem nenhum agente e muito curtas não ajudam a achar o que custou caro
    gravar({ k: 'tarefa', sessao, t0: j.t0, t1: t, label: j.label, papeis: [...j.papeis] })
  }

  const observar = (e, t = Date.now()) => {
    if (!e?.sessao) return
    if (e.ev === 'UserPromptSubmit' && !automatico(e.pedido)) {
      fechar(e.sessao, t)
      abertas.set(e.sessao, { t0: t, label: String(e.pedido ?? '').slice(0, 70), papeis: new Set() })
      if (abertas.size > 20) abertas.delete(abertas.keys().next().value)
    } else if (e.ev === 'SubagentStart' && e.id) {
      const papel = e.agente && e.agente !== 'claude' ? e.agente : (e.tipo || 'subagente')
      gravar({ k: 'chamada', id: e.id, papel, sessao: e.sessao, t })
      abertas.get(e.sessao)?.papeis.add(papel)
    } else if (e.ev === 'Stop' || e.ev === 'SessionEnd') fechar(e.sessao, t)
  }

  const alerta = (a, t = Date.now()) => gravar({ k: 'alerta', t, tipo: a.tipo, nivel: a.nivel, sessao: a.sessao, agente: a.agente, texto: a.texto })

  return { observar, alerta, gravar }
}
