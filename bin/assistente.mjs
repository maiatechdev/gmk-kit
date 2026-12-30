// Perguntas no terminal, sem dependências: escolha única, múltipla e texto, mais o título e os quadros.
import { createInterface, emitKeypressEvents } from 'node:readline'
import { criarT } from './textos.mjs'

let T = criarT('pt')
export const definirIdioma = id => { T = criarT(id) }

const colorido = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR
const verdadeira = colorido && (/truecolor|24bit/i.test(process.env.COLORTERM || '') || Boolean(process.env.WT_SESSION) || process.env.TERM_PROGRAM === 'vscode')
const cor = (n, t) => (colorido ? `\x1b[${n}m${t}\x1b[0m` : t)
const rgb = (r, g, b, t) => (verdadeira ? `\x1b[38;2;${r};${g};${b}m${t}\x1b[0m` : cor(33, t))
const sem = t => t.replace(/\x1b\[[0-9;]*m/g, '')

export const dim = t => cor(2, t)
export const forte = t => cor(1, t)
export const ouro = t => cor(33, t)
export const verde = t => cor(32, t)
export const agua = t => rgb(95, 196, 184, t)
export const ouroVivo = t => rgb(224, 177, 90, t)

// Letras desenhadas em pixels (# é aceso). Cada linha de texto mostra dois pixels, com meios-blocos.
const LETRAS = {
  G: ['  ######  ', ' ##    ## ', '##      ##', '##        ', '##        ', '##   #####', '##      ##', '##      ##', ' ##    ## ', '  ######  '],
  M: ['##       ##', '###     ###', '####   ####', '## ## ## ##', '##  ###  ##', '##   #   ##', '##       ##', '##       ##', '##       ##', '##       ##'],
  K: ['##     ##', '##    ## ', '##   ##  ', '##  ##   ', '#####    ', '#####    ', '##  ##   ', '##   ##  ', '##    ## ', '##     ##']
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
const PALETA = { p: [236, 196, 160], b: [232, 232, 238], t: [95, 196, 184], g: [224, 177, 90], e: [24, 31, 53] }

// Os dez do time, cada um com uma cor.
const TIME = [
  ['Sócrates', [224, 177, 90]], ['Platão', [200, 160, 220]], ['Aristóteles', [140, 180, 230]], ['Zenão', [120, 200, 170]], ['Pitágoras', [230, 140, 120]],
  ['Epicuro', [240, 190, 120]], ['Kepler', [150, 200, 240]], ['Arquimedes', [170, 220, 150]], ['Galileu', [220, 150, 190]], ['Heráclito', [240, 130, 100]]
]

const mistura = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t))
const fgbg = (f, b, ch) => `\x1b[38;2;${f.join(';')}${b ? `;48;2;${b.join(';')}` : ''}m${ch}\x1b[0m`

function pixelsDoTitulo() {
  const letras = ['G', 'M', 'K'].map(l => LETRAS[l])
  return LETRAS.G.map((_, r) => letras.map(l => l[r]).join('  '))
}

// Título grande em gradiente, o filósofo ao lado, o time e a versão.
export function banner(versao) {
  const pix = pixelsDoTitulo()
  const largura = pix[0].length
  const c0 = [224, 177, 90]
  const c1 = [95, 196, 184]
  const linhas = []
  for (let k = 0; k < 5; k++) {
    let l = ''
    for (let x = 0; x < largura; x++) {
      const topo = pix[2 * k][x] === '#'
      const base = pix[2 * k + 1][x] === '#'
      const ch = topo && base ? '█' : topo ? '▀' : base ? '▄' : ' '
      const [r, g, b] = mistura(c0, c1, x / largura)
      l += ch === ' ' ? ' ' : rgb(r, g, b, ch)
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
  const nomes = (de, ate) => TIME.slice(de, ate).map(([n, c]) => rgb(c[0], c[1], c[2], n)).join(dim(' · '))
  const regua = dim('─'.repeat(Math.min(largura + 4 + FILOSOFO[0].length, (process.stdout.columns || 80) - 4)))
  console.log(`\n${linhas.join('\n')}\n\n  ${forte(T.tagline)} ${dim('·')} ${agua(T.tagline2)} ${dim('· ' + T.versao(versao))}\n  ${nomes(0, 5)}\n  ${nomes(5, 10)}\n  ${regua}\n`)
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
      const l = ['  ' + forte(pergunta) + dim('  ' + (multi ? T.dicaMulti : T.dicaUnica))]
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
      out.write(`  ${forte(pergunta)} ${agua(nomes || T.nenhuma)}\n`)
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
