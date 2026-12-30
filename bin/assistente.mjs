// Perguntas no terminal, sem dependências: escolha única, múltipla e texto.
import { createInterface, emitKeypressEvents } from 'node:readline'

const colorido = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR
const verdadeira = colorido && (/truecolor|24bit/i.test(process.env.COLORTERM || '') || Boolean(process.env.WT_SESSION) || process.env.TERM_PROGRAM === 'vscode')
const cor = (n, t) => (colorido ? `\x1b[${n}m${t}\x1b[0m` : t)
const rgb = (r, g, b, t) => (verdadeira ? `\x1b[38;2;${r};${g};${b}m${t}\x1b[0m` : cor(33, t))
export const dim = t => cor(2, t)
export const forte = t => cor(1, t)
export const ouro = t => cor(33, t)
export const verde = t => cor(32, t)
export const agua = t => rgb(95, 196, 184, t)
export const ouroVivo = t => rgb(224, 177, 90, t)

// Letras do título, desenhadas aqui: cada # vira um bloco duplo.
const LETRAS = {
  G: [' ##### ', '##     ', '##  ###', '##   ##', ' ##### '],
  M: ['##   ##', '### ###', '## # ##', '##   ##', '##   ##'],
  K: ['##  ## ', '## ##  ', '####   ', '## ##  ', '##  ## ']
}
const mistura = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t))

// Título grande em gradiente do dourado ao verde-água, com a versão e a linha de apresentação.
export function banner(versao) {
  const linhas = [0, 1, 2, 3, 4].map(r => 'GMK'.split('').map(l => LETRAS[l][r]).join('   ').replace(/#/g, '█'))
  const larg = Math.max(...linhas.map(l => l.length))
  const cores = [[224, 177, 90], [95, 196, 184]]
  const pintada = linhas.map(l => [...l.replace(/█/g, '██').padEnd(larg * 2)].map((ch, x) => {
    if (ch === ' ') return ' '
    const [r, g, b] = mistura(cores[0], cores[1], x / (larg * 2))
    return rgb(r, g, b, ch)
  }).join(''))
  const regua = dim('─'.repeat(Math.min(larg * 2, (process.stdout.columns || 80) - 2)))
  console.log(`\n${pintada.map(l => '  ' + l).join('\n')}\n\n  ${forte('Kit de agentes por papel')} ${dim('·')} ${agua('grafo de práticas')} ${dim('· versão ' + versao)}\n  ${regua}\n`)
}

export const etapa = (n, titulo) => console.log(`\n  ${ouroVivo('Etapa ' + n)} ${dim('·')} ${forte(titulo)}`)

// Quadro simples com título, para o resumo e o fim.
export function quadro(titulo, linhas) {
  const sem = t => t.replace(/\x1b\[[0-9;]*m/g, '')
  const nt = sem(titulo).length
  const w = Math.max(nt + 2, ...linhas.map(l => sem(l).length))
  console.log(dim('  ╭─ ') + forte(titulo) + dim(' ' + '─'.repeat(w - nt - 1) + '╮'))
  for (const l of linhas) console.log(dim('  │ ') + l + ' '.repeat(w - sem(l).length) + dim(' │'))
  console.log(dim('  ╰' + '─'.repeat(w + 2) + '╯'))
}

export const interativo = () => Boolean(process.stdin.isTTY && process.stdout.isTTY)

function cancelar() {
  process.stdout.write('\x1b[?25h\n')
  console.log('Instalação cancelada. Nada foi alterado.')
  process.exit(130)
}

// Lista navegável: setas ou j/k, Enter confirma; com `multi`, Espaço marca.
function lista(pergunta, opcoes, { multi = false, marcadas = [] } = {}) {
  return new Promise(resolve => {
    const out = process.stdout
    const sel = new Set(marcadas)
    let i = 0
    let linhas = 0
    let aviso = ''
    emitKeypressEvents(process.stdin)
    process.stdin.setRawMode(true)
    process.stdin.resume()
    out.write('\x1b[?25l')

    const desenhar = () => {
      if (linhas) out.write(`\x1b[${linhas}A`)
      const l = ['  ' + forte(pergunta) + (multi ? dim('  (Espaço marca, Enter confirma)') : dim('  (setas e Enter)'))]
      opcoes.forEach((o, n) => {
        const ativo = n === i
        const caixa = multi ? (sel.has(n) ? verde('[x] ') : '[ ] ') : ''
        const marca = ativo ? ouroVivo('  ❯ ') : '    '
        const nome = ativo ? forte(o.rotulo) : o.rotulo
        l.push(`${marca}${caixa}${nome}${o.dica ? dim('  ' + o.dica) : ''}`)
      })
      l.push(aviso ? ouro('    ' + aviso) : '')
      linhas = l.length
      out.write(l.map(t => '\x1b[2K' + t).join('\n') + '\n')
    }
    desenhar()

    const fim = valor => {
      process.stdin.off('keypress', tecla)
      process.stdin.setRawMode(false)
      process.stdin.pause()
      out.write('\x1b[?25h')
      const nomes = multi ? valor.map(n => opcoes[n].rotulo).join(', ') : opcoes[valor].rotulo
      out.write(`\x1b[${linhas}A` + Array(linhas).fill('\x1b[2K').join('\n') + `\x1b[${linhas - 1}A\r`)
      out.write(`  ${forte(pergunta)} ${agua(nomes || 'nenhuma')}\n`)
      resolve(valor)
    }
    const tecla = (_, k = {}) => {
      if (k.ctrl && k.name === 'c') return cancelar()
      if (k.name === 'up' || k.name === 'k') i = (i + opcoes.length - 1) % opcoes.length
      else if (k.name === 'down' || k.name === 'j') i = (i + 1) % opcoes.length
      else if (multi && k.name === 'space') sel.has(i) ? sel.delete(i) : sel.add(i)
      else if (multi && k.name === 'a') opcoes.forEach((_, n) => sel.add(n))
      else if (k.name === 'return') {
        if (multi) {
          if (!sel.size) aviso = 'Marque pelo menos uma opção com Espaço.'
          else return fim([...sel].sort((a, b) => a - b))
        } else return fim(i)
      }
      desenhar()
    }
    process.stdin.on('keypress', tecla)
  })
}

export const escolher = async (pergunta, opcoes) => opcoes[await lista(pergunta, opcoes)].valor
export const marcar = async (pergunta, opcoes, marcadas) =>
  (await lista(pergunta, opcoes, { multi: true, marcadas })).map(n => opcoes[n].valor)

export function perguntar(pergunta, padrao = '') {
  return new Promise(resolve => {
    const rl = createInterface({ input: process.stdin, output: process.stdout })
    rl.on('SIGINT', cancelar)
    rl.question(`  ${forte(pergunta)}${padrao ? dim(` [${padrao}]`) : ''} `, r => {
      rl.close()
      resolve(r.trim() || padrao)
    })
  })
}
