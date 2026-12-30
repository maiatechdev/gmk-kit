// Bloco do GMK Kit nos arquivos de contexto (CLAUDE.md, AGENTS.md, GEMINI.md), entre marcadores.
// Trabalha no texto original: o fim de linha do arquivo e tudo fora do bloco ficam como estão.
export const INICIO = '<!-- GMK:INÍCIO -->'
export const FIM = '<!-- GMK:FIM -->'

// O fim de linha que predomina no texto.
export function eolDe(texto) {
  const crlf = (texto.match(/\r\n/g) || []).length
  const lf = (texto.match(/\n/g) || []).length - crlf
  return crlf > lf ? '\r\n' : '\n'
}

// Blocos completos (início seguido de fim) e quantos marcadores ficaram sem par.
export function localizar(texto) {
  const marcas = []
  for (const [marca, tipo] of [[INICIO, 'i'], [FIM, 'f']]) {
    let p = -1
    while ((p = texto.indexOf(marca, p + 1)) !== -1) marcas.push({ p, tipo })
  }
  marcas.sort((a, b) => a.p - b.p)
  const blocos = []
  let orfaos = 0
  let aberto = null
  for (const m of marcas) {
    if (m.tipo === 'i') {
      if (aberto) orfaos++
      aberto = m
    } else if (aberto) {
      blocos.push({ ini: aberto.p, fim: m.p + FIM.length })
      aberto = null
    } else orfaos++
  }
  if (aberto) orfaos++
  return { blocos, orfaos }
}

// Troca o primeiro bloco pelo novo, tira os repetidos e, se não houver bloco, acrescenta no fim.
export function substituir(texto, bloco) {
  const eol = eolDe(texto)
  const novo = bloco.replace(/\n/g, eol)
  const { blocos } = localizar(texto)
  if (!blocos.length) return (texto ? texto.replace(/(\r?\n)*$/, '') + eol + eol : '') + novo + eol
  let saida = ''
  let ultimo = 0
  blocos.forEach((b, i) => {
    saida += texto.slice(ultimo, b.ini) + (i === 0 ? novo : '')
    ultimo = b.fim
    if (i > 0) ultimo += texto.slice(ultimo).match(/^(\r?\n)*/)[0].length
  })
  return saida + texto.slice(ultimo)
}

// Tira todos os blocos completos. Devolve '' se não sobrou nada além de espaço.
export function remover(texto) {
  const eol = eolDe(texto)
  const { blocos } = localizar(texto)
  let saida = texto
  for (const b of [...blocos].reverse()) {
    const antes = saida.slice(0, b.ini).replace(/(\r?\n)+$/, '')
    const depois = saida.slice(b.fim).replace(/^(\r?\n)+/, '')
    saida = antes && depois ? antes + eol + eol + depois : antes + depois
  }
  return saida.trim() ? saida.replace(/(\r?\n)*$/, eol) : ''
}
