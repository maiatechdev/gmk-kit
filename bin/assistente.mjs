// Perguntas no terminal, sem dependências: escolha única, múltipla e texto, mais o título e os quadros.
import { createInterface, emitKeypressEvents } from 'node:readline'
import { criarT } from './textos.mjs'

let T = criarT('pt')
export const definirIdioma = id => { T = criarT(id) }

const colorido = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR
const verdadeira = colorido && (/truecolor|24bit/i.test(process.env.COLORTERM || '') || Boolean(process.env.WT_SESSION) || process.env.TERM_PROGRAM === 'vscode')
const cor = (n, t) => (colorido ? `\x1b[${n}m${t}\x1b[0m` : t)
const rgb = (r, g, b, t, reserva = 33) => (verdadeira ? `\x1b[38;2;${r};${g};${b}m${t}\x1b[0m` : cor(reserva, t))
const sem = t => t.replace(/\x1b\[[0-9;]*m/g, '')

export const dim = t => cor(2, t)
export const forte = t => cor(1, t)
export const ouro = t => cor(33, t)
export const verde = t => cor(32, t)
export const agua = t => rgb(95, 196, 184, t)
export const ouroVivo = t => rgb(224, 177, 90, t)
export const creme = t => rgb(243, 239, 230, t, 97)
export const suave = t => rgb(154, 163, 189, t, 90)
const linhaFina = t => rgb(58, 68, 102, t, 90)

// Letras desenhadas em pixels (# é aceso). Cada linha de texto mostra dois pixels, com meios-blocos.
const LETRAS = {
  G: ['  ########  ', ' ###    ### ', '###      ###', '###         ', '###         ', '###   ######', '###      ###', '###      ###', ' ###    ### ', '  ########  '],
  M: ['###       ###', '####     ####', '#####   #####', '### ##### ###', '###  ###  ###', '###   #   ###', '###       ###', '###       ###', '###       ###', '###       ###'],
  K: ['###     ###', '###    ### ', '###   ###  ', '###  ###   ', '#######    ', '#######    ', '###  ###   ', '###   ###  ', '###    ### ', '###     ###']
}

// Filósofo em pixels: p pele, b barba, t toga, g louro, e olho.
const FILOSOFO = [
  '...ggggg...',
  '..gpppppg..',
  '.pppepeppp.',
  '.ppppppppp.',
  '.bbbbbbbbb.',
  '..bbbbbbb..',
  'tttbbbbbttt',
  'ttttbbbtttt',
  'ttttttttttt',
  'ttttttttttt'
]
const PALETA = { p: [236, 196, 160], b: [232, 232, 238], t: [224, 177, 90], g: [95, 196, 184], e: [24, 31, 53] }

// Os dez do time.
const TIME = ['Sócrates', 'Platão', 'Aristóteles', 'Zenão', 'Pitágoras', 'Epicuro', 'Kepler', 'Arquimedes', 'Galileu', 'Heráclito']

const mistura = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t))
const fgbg = (f, b, ch) => `\x1b[38;2;${f.join(';')}${b ? `;48;2;${b.join(';')}` : ''}m${ch}\x1b[0m`

function pixelsDoTitulo() {
  const letras = ['G', 'M', 'K'].map(l => LETRAS[l])
  return LETRAS.G.map((_, r) => letras.map(l => l[r]).join('   '))
}

// Título grande em gradiente, o filósofo ao lado, o time e a versão.
export function banner(versao) {
  const pix = pixelsDoTitulo()
  const largura = pix[0].length
  const linhas = []
  for (let k = 0; k < 5; k++) {
    let l = ''
    for (let x = 0; x < largura; x++) {
      const topo = pix[2 * k][x] === '#'
      const base = pix[2 * k + 1][x] === '#'
      const ch = topo && base ? '█' : topo ? '▀' : base ? '▄' : ' '
      l += ch === ' ' ? ' ' : creme(ch)
    }
    if (verdadeira) {
      l += '    '
      for (let x = 0; x < FILOSOFO[0].length; x++) {
        const t = PALETA[FILOSOFO[2 * k][x]]
        const b = PALETA[FILOSOFO[2 * k + 1][x]]
        l += t && b ? fgbg(t, b, '▀') : t ? fgbg(t, null, '▀') : b ? fgbg(b, null, '▄') : ' '
      }
    }
    linhas.push('  ' + l)
  }
  const nomes = (de, ate) => TIME.slice(de, ate).map(n => suave(n)).join(linhaFina(' · '))
  const regua = linhaFina('─'.repeat(Math.min(largura + 4 + FILOSOFO[0].length, (process.stdout.columns || 80) - 4)))
  console.log(`\n${linhas.join('\n')}\n\n  ${ouroVivo(T.tagline)} ${linhaFina('·')} ${suave(T.tagline2)} ${linhaFina('·')} ${suave(T.versao(versao))}\n  ${nomes(0, 5)}\n  ${nomes(5, 10)}\n  ${regua}\n`)
}

export const etapa = (n, titulo) => console.log(`\n  ${ouroVivo((n ? n + ' ' : '') + '·')} ${forte(titulo)}`)

// Quadro simples com título, para o resumo e o fim.
export function quadro(titulo, linhas) {
  const nt = sem(titulo).length
  const w = Math.max(nt + 2, ...linhas.map(l => sem(l).length))
  console.log(dim('  ╭─ ') + forte(titulo) + dim(' ' + '─'.repeat(w - nt - 1) + '╮'))
  for (const l of linhas) console.log(dim('  │ ') + l + ' '.repeat(w - sem(l).length) + dim(' │'))
  console.log(dim('  ╰' + '─'.repeat(w + 2) + '╯'))
}

export const interativo = () => Boolean(process.stdin.isTTY && process.stdout.isTTY)

function cancelar() {
  process.stdout.write('\x1b[?25h\n')
  console.log(T.cancelado)
  process.exit(130)
}

// Em terminal estreito, uma linha que quebra desalinha o redesenho: corta (sem cores) para caber.
const caber = t => {
  const largura = process.stdout.columns
  if (!largura || sem(t).length < largura) return t
  return sem(t).slice(0, Math.max(10, largura - 2)) + '…'
}

// Lista navegável: setas ou j/k, Enter confirma; com `multi`, Espaço marca.
// Alternativa sem setas: o número da opção (1 a 9) escolhe, e no modo múltiplo marca ou desmarca.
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
      const l = ['  ' + forte(pergunta) + dim('  ' + (multi ? T.dicaMulti : T.dicaUnica))]
      opcoes.forEach((o, n) => {
        const ativo = n === i
        const caixa = multi ? (sel.has(n) ? verde('[x] ') : '[ ] ') : ''
        const marca = ativo ? ouroVivo('  ❯ ') : '    '
        const nome = ativo ? forte(o.rotulo) : o.rotulo
        const num = opcoes.length <= 9 ? dim(`${n + 1} `) : ''
        l.push(`${marca}${num}${caixa}${nome}${o.dica ? dim('  ' + o.dica) : ''}`)
      })
      l.push(aviso ? ouro('    ' + aviso) : '')
      linhas = l.length
      out.write(l.map(t => '\x1b[2K' + caber(t)).join('\n') + '\n')
    }
    desenhar()

    const fim = valor => {
      process.stdin.off('keypress', tecla)
      process.stdin.setRawMode(false)
      process.stdin.pause()
      out.write('\x1b[?25h')
      const nomes = multi ? valor.map(n => opcoes[n].rotulo).join(', ') : opcoes[valor].rotulo
      out.write(`\x1b[${linhas}A` + Array(linhas).fill('\x1b[2K').join('\n') + `\x1b[${linhas - 1}A\r`)
      out.write(`  ${forte(pergunta)} ${agua(nomes || T.nenhuma)}\n`)
      resolve(valor)
    }
    const tecla = (_, k = {}) => {
      if (k.ctrl && k.name === 'c') return cancelar()
      if (k.name === 'up' || k.name === 'k') i = (i + opcoes.length - 1) % opcoes.length
      else if (k.name === 'down' || k.name === 'j') i = (i + 1) % opcoes.length
      else if (multi && k.name === 'space') sel.has(i) ? sel.delete(i) : sel.add(i)
      else if (multi && k.name === 'a') opcoes.forEach((_, n) => sel.add(n))
      else if (/^[1-9]$/.test(_ ?? '') && Number(_) <= opcoes.length && opcoes.length <= 9) {
        i = Number(_) - 1
        if (multi) sel.has(i) ? sel.delete(i) : sel.add(i)
        else return fim(i)
      }
      else if (k.name === 'return') {
        if (multi) {
          if (!sel.size) aviso = T.marqueUma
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
