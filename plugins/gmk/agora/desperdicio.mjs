// Detector de desperdício da Ágora. Funções puras: recebem os eventos que o hook já envia
// (nome da ferramenta e alvo) e devolvem avisos. Não lê conversa, não chama modelo, não gasta token.

const LEITURA = new Set(['Read', 'Grep', 'Glob', 'LS', 'WebFetch', 'WebSearch'])
const EDICAO = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])

const verbo = { Read: 'Leu', Grep: 'Procurou por', Glob: 'Listou', LS: 'Listou', WebFetch: 'Abriu', WebSearch: 'Pesquisou' }
const curto = (s, n = 70) => (s.length > n ? s.slice(0, n - 1) + '…' : s)

export class Detector {
  constructor({ janela = 10 * 60e3, leituras = 4, falhas = 3, semEditar = 4 } = {}) {
    this.janela = janela
    this.leituras = leituras
    this.falhas = falhas
    this.semEditar = semEditar
    this.sessoes = new Map()
  }

  estado(sessao) {
    let s = this.sessoes.get(sessao)
    if (!s) {
      s = { lidas: new Map(), falhou: new Map(), bash: new Map(), avisado: new Map() }
      this.sessoes.set(sessao, s)
      // memória limitada: guarda as 20 sessões mais recentes
      if (this.sessoes.size > 20) this.sessoes.delete(this.sessoes.keys().next().value)
    }
    return s
  }

  // Registra o instante e devolve quantas vezes a chave apareceu dentro da janela.
  contar(mapa, chave, t) {
    const lista = (mapa.get(chave) ?? []).filter(x => t - x < this.janela)
    lista.push(t)
    mapa.set(chave, lista)
    if (mapa.size > 200) mapa.delete(mapa.keys().next().value)
    return lista.length
  }

  // Cada aviso vale uma vez por janela, para não repetir o mesmo alerta a cada chamada.
  novo(s, chave, t) {
    const antes = s.avisado.get(chave)
    if (antes !== undefined && t - antes < this.janela) return false
    s.avisado.set(chave, t)
    if (s.avisado.size > 100) s.avisado.delete(s.avisado.keys().next().value)
    return true
  }

  observar(e, t = Date.now()) {
    if (!e?.sessao) return []
    if (e.ev === 'SessionEnd') { this.sessoes.delete(e.sessao); return [] }
    const s = this.estado(e.sessao)
    const avisos = []
    const base = { ev: 'Alerta', sessao: e.sessao, agente: e.agente || 'claude' }

    if (e.ev === 'PreToolUse' && e.ferramenta && e.chamado === undefined) {
      const chave = `${e.agente}|${e.ferramenta}|${e.detalhe}`
      if (EDICAO.has(e.ferramenta)) s.bash.clear()
      else if (LEITURA.has(e.ferramenta) && e.detalhe) {
        const n = this.contar(s.lidas, chave, t)
        if (n >= this.leituras && this.novo(s, 'l|' + chave, t)) {
          avisos.push({ ...base, tipo: 'repeticao', nivel: 1, texto: `${verbo[e.ferramenta] ?? 'Usou'} "${curto(e.detalhe)}" ${n} vezes em poucos minutos. Talvez já tenha o que precisa em contexto.` })
        }
      } else if (e.ferramenta === 'Bash' && e.detalhe) {
        const n = (s.bash.get(chave) ?? 0) + 1
        s.bash.set(chave, n)
        if (s.bash.size > 50) s.bash.delete(s.bash.keys().next().value)
        if (n >= this.semEditar && this.novo(s, 'b|' + chave, t)) {
          avisos.push({ ...base, tipo: 'repeticao', nivel: 1, texto: `Rodou o mesmo comando ${n} vezes sem editar nenhum arquivo entre uma e outra: "${curto(e.detalhe)}". Se o resultado não muda, vale parar e rever.` })
        }
      }
    }

    if (e.ev === 'PostToolUseFailure' && e.ferramenta) {
      const chave = `${e.agente}|${e.ferramenta}|${e.detalhe}`
      const n = this.contar(s.falhou, chave, t)
      if (n >= this.falhas && this.novo(s, 'f|' + chave, t)) {
        avisos.push({ ...base, tipo: 'falha', nivel: 2, texto: `Falhou ${n} vezes em poucos minutos: ${e.ferramenta}${e.detalhe ? ' "' + curto(e.detalhe) + '"' : ''}. Repetir tende a gastar sem resolver; vale mudar de abordagem.` })
      }
    }
    return avisos
  }
}

// Contexto grande: cada resposta lê a conversa inteira de novo (do cache, mais barato, mas soma).
// `sessoes` vem de calcularUso: [{ id, t, contexto }]. `vistas` guarda o maior nível já avisado por sessão.
export function checarContexto(sessoes, { limite = 150000, vistas = new Map(), agora = Date.now(), recente = 15 * 60e3 } = {}) {
  const avisos = []
  for (const s of sessoes) {
    if (!s.contexto || agora - s.t > recente) continue
    const nivel = s.contexto >= limite * 4 ? 3 : s.contexto >= limite * 2 ? 2 : s.contexto >= limite ? 1 : 0
    if (!nivel || (vistas.get(s.id) ?? 0) >= nivel) continue
    vistas.set(s.id, nivel)
    avisos.push({
      ev: 'Alerta', tipo: 'contexto', nivel, sessao: String(s.id).slice(0, 8), agente: 'claude',
      texto: `A sessão está com ${Math.round(s.contexto / 1000)} mil tokens de contexto. A cada resposta o Claude lê tudo isso de novo (do cache, que sai mais barato, mas soma). Um /compact ou uma sessão nova costuma custar menos.`,
    })
  }
  return avisos
}
