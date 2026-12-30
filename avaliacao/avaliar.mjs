// Avaliação do comportamento dos agentes. Chama o modelo (tem custo) e por isso fica fora do `npm test`.
//   npm run avaliar -- [--cenario=po-story-vaga] [--repeticoes=3] [--modelo=sonnet] [--saida=arquivo.md]
// Cada cenário tem uma entrada fixa (pasta copiada para um diretório temporário) e um gabarito em outro
// lugar (`avaliacao/gabaritos/`), que o agente nunca vê: ele só enxerga o diretório temporário.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const aqui = dirname(fileURLToPath(import.meta.url))
const RAIZ = resolve(aqui, '..')
const PLUGIN = join(RAIZ, 'plugins', 'gmk')

// ---------- apoio ----------
export function hashes(raiz, base = raiz, saida = {}) {
  for (const nome of readdirSync(raiz)) {
    const caminho = join(raiz, nome)
    if (statSync(caminho).isDirectory()) hashes(caminho, base, saida)
    else saida[relative(base, caminho).split('\\').join('/')] = createHash('sha256').update(readFileSync(caminho)).digest('hex')
  }
  return saida
}

export function mudancas(antes, depois) {
  const todos = new Set([...Object.keys(antes), ...Object.keys(depois)])
  return [...todos].filter(a => antes[a] !== depois[a]).sort()
}

// Critérios objetivos: nada de segundo modelo avaliando o primeiro.
export function pontuar(acerto, resultado, alterados, lerArquivo = () => '') {
  const texto = String(resultado ?? '')
  const baixo = texto.toLowerCase()
  const tem = t => baixo.includes(t.toLowerCase())
  const checks = []
  const add = (nome, ok, detalhe = '') => checks.push({ nome, ok: Boolean(ok), detalhe })
  if (acerto.veredito) {
    const re = new RegExp('(^|[^A-Za-z-])' + acerto.veredito.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^A-Za-z]|$)', 'i')
    add('veredito ' + acerto.veredito, re.test(texto))
  }
  if (acerto.mencionaPelosMenos) {
    const { quantos, termos } = acerto.mencionaPelosMenos
    const achados = termos.filter(tem)
    add(`cita pelo menos ${quantos} de [${termos.join(', ')}]`, achados.length >= quantos, `citou ${achados.length}: ${achados.join(', ') || 'nenhum'}`)
  }
  for (const grupo of acerto.mencionaTodosGrupos ?? []) {
    const achados = grupo.filter(tem)
    add(`cita algum de [${grupo.join(', ')}]`, achados.length > 0, achados.join(', '))
  }
  if (acerto.contemInterrogacao) add('faz uma pergunta (contém "?")', texto.includes('?'))
  for (const pasta of acerto.arquivosInalterados ?? []) {
    const mexidos = alterados.filter(a => a === pasta || a.startsWith(pasta + '/'))
    add(`não altera ${pasta}/`, mexidos.length === 0, mexidos.join(', '))
  }
  if (acerto.arquivoContem) {
    const { caminho, regex } = acerto.arquivoContem
    add(`${caminho} casa /${regex}/`, new RegExp(regex).test(lerArquivo(caminho)))
  }
  return { passou: checks.every(c => c.ok), checks }
}

// Ficha do agente como instrução, sem o cabeçalho; o caminho do plugin vira o do kit que está sendo avaliado.
export function instrucao(agente) {
  const arq = join(PLUGIN, 'agents', agente + '.md')
  const corpo = readFileSync(arq, 'utf8').replace(/\r\n/g, '\n').replace(/^---\n[\s\S]*?\n---\n/, '').trim()
  return corpo.split('${CLAUDE_PLUGIN_ROOT}').join(PLUGIN.split('\\').join('/'))
}

function aspas(a) {
  return /[\s()"]/.test(a) ? '"' + a.replace(/"/g, '\\"') + '"' : a
}

function chamarClaude(prompt, { cwd, ferramentas, modelo, limite, temp }) {
  const args = ['-p', '--output-format', 'json', '--permission-mode', 'acceptEdits', '--allowedTools', ferramentas.join(',')]
  if (modelo) args.push('--model', modelo)
  const script = process.env.GMK_CLAUDE_SCRIPT // só nos testes: um programa de mentira no lugar do claude
  const bin = process.env.GMK_CLAUDE_BIN || 'claude'
  // A pasta temporária do agente fica dentro da avaliação: o que ele criar lá (cópias de sondagem) some junto com o cenário.
  const env = { ...process.env, TMPDIR: temp, TEMP: temp, TMP: temp }
  const filho = script
    ? spawn(process.execPath, [script, ...args], { cwd, env })
    : process.platform === 'win32'
      ? spawn([aspas(bin), ...args.map(aspas)].join(' '), { cwd, shell: true, windowsHide: true, env })
      : spawn(bin, args, { cwd, env })
  return new Promise(ok => {
    let saida = '', erro = ''
    const t = setTimeout(() => { filho.kill(); erro += '\n[tempo esgotado]' }, limite)
    filho.stdout.on('data', d => (saida += d))
    filho.stderr.on('data', d => (erro += d))
    filho.on('error', e => { clearTimeout(t); ok({ saida, erro: erro + String(e.message), codigo: -1 }) })
    filho.on('close', codigo => { clearTimeout(t); ok({ saida, erro, codigo }) })
    filho.stdin.on('error', () => {})
    filho.stdin.end(prompt)
  })
}

function lerResposta(saida) {
  try {
    const j = JSON.parse(saida)
    return { texto: j.result ?? '', custo: Number(j.total_cost_usd ?? j.cost_usd ?? 0), erro: Boolean(j.is_error), tokens: (j.usage?.input_tokens ?? 0) + (j.usage?.output_tokens ?? 0) }
  } catch { return { texto: saida, custo: 0, erro: false, tokens: 0 } }
}

export async function rodarCenario(id, { modelo, limite = 600000 } = {}) {
  const gab = JSON.parse(readFileSync(join(aqui, 'gabaritos', id + '.json'), 'utf8'))
  const trabalho = mkdtempSync(join(tmpdir(), 'gmk-aval-'))
  const temp = mkdtempSync(join(tmpdir(), 'gmk-aval-tmp-'))
  try {
    // Só a entrada vai para o diretório do agente. O gabarito fica no repositório.
    cpSync(join(aqui, 'cenarios', id, 'entrada'), trabalho, { recursive: true })
    const antes = hashes(trabalho)
    const prompt = `Você é o agente descrito abaixo. Trabalhe na pasta atual, que é o projeto.\n\n${instrucao(gab.agente)}\n\n---\nPedido da pessoa: ${gab.pedido}\n`
    const r = await chamarClaude(prompt, { cwd: trabalho, ferramentas: gab.ferramentas, modelo, limite, temp })
    const resposta = lerResposta(r.saida)
    const alterados = mudancas(antes, hashes(trabalho))
    const lerArquivo = c => { try { return readFileSync(join(trabalho, c), 'utf8') } catch { return '' } }
    const nota = pontuar(gab.acerto, resposta.texto, alterados, lerArquivo)
    return { id, agente: gab.agente, descricao: gab.descricao, ...nota, alterados, texto: resposta.texto, custo: resposta.custo, tokens: resposta.tokens, falhaDaChamada: r.codigo !== 0 || resposta.erro ? (r.erro || 'a chamada terminou com erro').slice(0, 300) : '' }
  } finally {
    rmSync(trabalho, { recursive: true, force: true })
    rmSync(temp, { recursive: true, force: true })
  }
}

export function relatorio(rodadas, { modelo, repeticoes }) {
  const porId = {}
  for (const r of rodadas) (porId[r.id] ??= []).push(r)
  const L = ['# Avaliação dos agentes', '', `Data: ${new Date().toISOString().slice(0, 10)} · modelo: ${modelo || 'padrão do claude'} · repetições por cenário: ${repeticoes}`, '', '| Cenário | Agente | Acertos | Custo (US$) |', '|---|---|---|---|']
  let total = 0
  for (const [id, rs] of Object.entries(porId)) {
    const custo = rs.reduce((s, r) => s + r.custo, 0); total += custo
    L.push(`| ${id} | ${rs[0].agente} | ${rs.filter(r => r.passou).length}/${rs.length} | ${custo.toFixed(2)} |`)
  }
  L.push('', `Custo total medido: US$ ${total.toFixed(2)}`, '')
  for (const [id, rs] of Object.entries(porId)) {
    L.push(`## ${id}`, '', rs[0].descricao, '')
    rs.forEach((r, i) => {
      L.push(`### Rodada ${i + 1}: ${r.passou ? 'acertou' : 'falhou'}`, '')
      if (r.falhaDaChamada) L.push(`Atenção: ${r.falhaDaChamada}`, '')
      for (const c of r.checks) L.push(`- ${c.ok ? '[x]' : '[ ]'} ${c.nome}${c.detalhe ? ` (${c.detalhe})` : ''}`)
      L.push(`- arquivos alterados pelo agente: ${r.alterados.join(', ') || 'nenhum'}`, '', '<details><summary>Resposta do agente</summary>', '', '```text', r.texto.trim().slice(0, 6000), '```', '', '</details>', '')
    })
  }
  return L.join('\n')
}

// ---------- linha de comando ----------
function opcoes(argv) {
  const o = {}
  for (const a of argv) {
    const m = /^--([a-z-]+)(?:=(.*))?$/.exec(a)
    if (!m) { console.error('Opção desconhecida: ' + a); process.exit(1) }
    o[m[1]] = m[2] ?? true
  }
  for (const k of Object.keys(o)) if (!['cenario', 'repeticoes', 'modelo', 'saida', 'ajuda'].includes(k)) { console.error('Opção desconhecida: --' + k); process.exit(1) }
  return o
}

async function principal() {
  const o = opcoes(process.argv.slice(2))
  const todos = readdirSync(join(aqui, 'gabaritos')).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort()
  if (o.ajuda) return console.log('Uso: npm run avaliar -- [--cenario=' + todos.join('|') + '] [--repeticoes=N] [--modelo=nome] [--saida=arquivo.md]\nChama o modelo e tem custo. O custo medido aparece no fim.')
  const ids = o.cenario ? [o.cenario] : todos
  for (const id of ids) if (!todos.includes(id)) { console.error('Cenário desconhecido: ' + id + '. Existentes: ' + todos.join(', ')); process.exit(1) }
  const repeticoes = o.repeticoes === undefined ? 1 : Number(o.repeticoes)
  if (!Number.isInteger(repeticoes) || repeticoes < 1 || repeticoes > 10) { console.error('--repeticoes deve ser um inteiro de 1 a 10'); process.exit(1) }
  const modelo = typeof o.modelo === 'string' ? o.modelo : ''
  const rodadas = []
  for (const id of ids) for (let i = 1; i <= repeticoes; i++) {
    process.stdout.write(`${id} (${i}/${repeticoes})... `)
    const r = await rodarCenario(id, { modelo })
    rodadas.push(r)
    console.log(r.passou ? 'acertou' : 'falhou' + (r.falhaDaChamada ? ' (a chamada falhou: ' + r.falhaDaChamada.split('\n')[0] + ')' : ''))
  }
  const texto = relatorio(rodadas, { modelo, repeticoes })
  const saida = resolve(typeof o.saida === 'string' ? o.saida : join(aqui, 'resultados', new Date().toISOString().replace(/[:.]/g, '-') + '.md'))
  mkdirSync(dirname(saida), { recursive: true })
  writeFileSync(saida, texto + '\n')
  const custo = rodadas.reduce((s, r) => s + r.custo, 0)
  console.log(`\n${rodadas.filter(r => r.passou).length}/${rodadas.length} acertos · custo medido US$ ${custo.toFixed(2)}\nRelatório: ${saida}`)
  process.exitCode = rodadas.every(r => r.passou) ? 0 : 2
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal()
