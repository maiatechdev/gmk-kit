#!/usr/bin/env node
// Instala o GMK Kit no projeto. Sem argumentos, num terminal, abre um assistente com caixas de seleção.
// Uso: npx github:maiatechdev/gmk-kit [pasta-do-projeto] [opções]   |   ... agora [pasta] [opções da Ágora]
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { escolher, marcar, perguntar, interativo, forte, dim, verde, agua, banner, etapa, quadro, definirIdioma } from './assistente.mjs'
import { detectarStack } from './stack.mjs'
import { criarT, IDIOMAS } from './textos.mjs'

const INICIO = '<!-- GMK:INÍCIO -->'
const FIM = '<!-- GMK:FIM -->'
const origem = join(dirname(fileURLToPath(import.meta.url)), '..', 'plugins', 'gmk')

const FERRAMENTAS = [
  { valor: 'claude', rotulo: 'Claude Code', contexto: 'CLAUDE.md', chamar: () => '/gmk:sm' },
  { valor: 'codex', rotulo: 'Codex', contexto: 'AGENTS.md', chamar: () => '$gmk-sm' },
  { valor: 'cursor', rotulo: 'Cursor', contexto: 'AGENTS.md', chamar: () => '/gmk-sm' },
  { valor: 'copilot', rotulo: 'GitHub Copilot', contexto: 'AGENTS.md', chamar: t => t.peca },
  { valor: 'antigravity', rotulo: 'Antigravity', contexto: 'AGENTS.md', chamar: t => t.peca },
  { valor: 'gemini', rotulo: 'Gemini CLI', contexto: 'GEMINI.md', chamar: t => t.peca },
  { valor: 'opencode', rotulo: 'OpenCode', contexto: 'AGENTS.md', chamar: t => t.peca }
]
const MODOS = ['assistido', 'equilibrado', 'autonomo']
const AJUDA = `Uso: npx github:maiatechdev/gmk-kit [pasta-do-projeto] [opções]

Sem opções, num terminal, abre o assistente de instalação (em português, English ou Español).

Opções (modo sem perguntas):
  --ferramentas=a,b   claude, codex, cursor, copilot, antigravity, gemini, opencode
  --idioma=pt|en|es   idioma do instalador e das respostas dos agentes
  --tipo=novo|existente
  --stack=auto        usa a stack detectada nos arquivos do projeto
  --stack=decidir     deixa a escolha da stack para o agente arquiteto
  --stack="texto"     informa a stack, por exemplo "Node, Express, Postgres"
  --modo=assistido|equilibrado|autonomo   quanto os agentes andam sozinhos
  --plugin=projeto|usuario|manual         Claude Code: onde instalar o plugin
  --regras            Claude Code: copia as regras por tipo de arquivo para .claude/rules/
  --sim               não pergunta nada, usa o que as opções definem
  --agora             Claude Code: abre a Ágora e o navegador logo depois de instalar

Outros:  npx github:maiatechdev/gmk-kit agora [pasta]         abre a Ágora, o escritório 3D
         npx github:maiatechdev/gmk-kit desinstalar [pasta]   mostra o que removeria; com --sim remove (--tudo apaga também as lições)`

const args = process.argv.slice(2)
if (args[0] === 'agora') {
  const { agora } = await import('../plugins/gmk/agora/servidor.mjs')
  agora(args.slice(1))
} else if (args[0] === 'desinstalar') {
  const { desinstalar } = await import('./desinstalar.mjs')
  const resto = args.slice(1)
  const destino = resolve(resto.find(a => !a.startsWith('-')) || '.')
  if (!existsSync(destino)) {
    console.error('Pasta não encontrada / Folder not found: ' + destino)
    process.exit(1)
  }
  await desinstalar({ destino, origem, sim: resto.includes('--sim'), tudo: resto.includes('--tudo'), idioma: resto.find(a => a.startsWith('--idioma='))?.slice(9) })
} else await principal()

async function principal() {
  const flag = nome => args.find(a => a.startsWith(`--${nome}=`))?.slice(nome.length + 3)
  if (args.includes('--ajuda') || args.includes('--help') || args.includes('-h')) return console.log(AJUDA)
  const posicional = args.filter(a => !a.startsWith('-'))
  const destino = resolve(posicional[0] || '.')
  if (!existsSync(destino)) {
    console.error('Pasta não encontrada / Folder not found: ' + destino)
    process.exit(1)
  }
  const ferramentasFlag = flag('ferramentas')
  const semPerguntas = args.includes('--sim') || Boolean(ferramentasFlag) || !interativo()
  const opcoes = semPerguntas ? opcoesPorFlags(destino, ferramentasFlag, flag) : await assistente(destino, posicional[0])
  executar(opcoes)
  // A Ágora só observa o Claude Code: oferece abrir de uma vez, para o fluxo ser um comando só.
  if (opcoes.ferramentas.includes('claude') && (args.includes('--agora') || (!semPerguntas && interativo()))) {
    const t = criarT(opcoes.idioma || 'pt')
    const abrir = args.includes('--agora') || await escolher(t.abrirAgora, [{ valor: 'sim', rotulo: t.sim }, { valor: 'nao', rotulo: t.nao }]) === 'sim'
    if (abrir) {
      const { agora } = await import('../plugins/gmk/agora/servidor.mjs')
      console.log()
      agora([opcoes.destino, '--navegador'])
    }
  }
}

function opcoesPorFlags(destino, ferramentasFlag, flag) {
  const ids = ferramentasFlag ? ferramentasFlag.split(',').map(s => s.trim()).filter(Boolean) : FERRAMENTAS.filter(f => f.valor !== 'claude').map(f => f.valor)
  const invalidas = ids.filter(id => !FERRAMENTAS.some(f => f.valor === id))
  if (invalidas.length) {
    console.error(`Ferramenta desconhecida: ${invalidas.join(', ')}. Use: ${FERRAMENTAS.map(f => f.valor).join(', ')}`)
    process.exit(1)
  }
  const idioma = flag('idioma') || null
  if (idioma && !IDIOMAS.some(i => i.valor === idioma)) {
    console.error('Idioma inválido. Use: pt, en, es')
    process.exit(1)
  }
  const tipo = flag('tipo') || null
  if (tipo && !['novo', 'existente'].includes(tipo)) {
    console.error('Tipo inválido. Use: novo, existente')
    process.exit(1)
  }
  const modo = flag('modo') || null
  if (modo && !MODOS.includes(modo)) {
    console.error(`Modo inválido. Use: ${MODOS.join(', ')}`)
    process.exit(1)
  }
  return {
    destino, ferramentas: ids, idioma, tipo, modo,
    stack: stackPorFlag(destino, flag('stack')),
    plugin: flag('plugin') || (ids.includes('claude') ? 'manual' : null),
    regras: args.includes('--regras') && ids.includes('claude')
  }
}

function stackPorFlag(destino, valor) {
  if (!valor) return null
  if (valor === 'decidir') return { modo: 'decidir' }
  if (valor === 'auto') {
    const d = detectarStack(destino)
    return d ? { modo: 'definida', ...d } : { modo: 'decidir' }
  }
  return { modo: 'definida', rotulo: valor, etiqueta: '' }
}

async function assistente(destino, pastaInformada) {
  banner(JSON.parse(readFileSync(join(origem, '..', '..', 'package.json'), 'utf8')).version)
  // O idioma vem primeiro, antes de qualquer pergunta que dependa dele.
  etapa('', 'Idioma / Language / Idioma')
  const idioma = await escolher('', IDIOMAS.map(i => ({ valor: i.valor, rotulo: i.rotulo })))
  definirIdioma(idioma)
  const t = criarT(idioma)

  if (!pastaInformada) {
    destino = resolve(await perguntar(t.pasta, destino))
    if (!existsSync(destino)) {
      console.error('Pasta não encontrada / Folder not found: ' + destino)
      process.exit(1)
    }
  }
  const detectada = detectarStack(destino)
  let n = 1

  etapa(n++, t.eTipo)
  const tipoOpcoes = [
    { valor: 'novo', rotulo: t.tipoNovo, dica: t.tipoNovoDica },
    { valor: 'existente', rotulo: t.tipoExistente, dica: t.tipoExistenteDica }
  ]
  const tipo = await escolher(t.perguntaTipo, detectada ? tipoOpcoes.reverse() : tipoOpcoes)

  etapa(n++, t.eFerr)
  const ferramentas = await marcar(t.perguntaFerr, FERRAMENTAS.map(f => ({ valor: f.valor, rotulo: f.rotulo, dica: f.valor === 'claude' ? t.dicaClaude : '' })), [])

  etapa(n++, t.eStack)
  const opcoesStack = [
    ...(detectada ? [{ valor: 'detectada', rotulo: t.stackDetectada(detectada.rotulo), dica: t.stackDetectadaDica }] : []),
    { valor: 'texto', rotulo: t.stackTexto },
    { valor: 'decidir', rotulo: t.stackDecidir, dica: t.stackDecidirDica }
  ]
  // Projeto novo sem arquivos: quem decide a stack são os agentes, por padrão.
  const ordem = !detectada && tipo === 'novo' ? [opcoesStack[1], opcoesStack[0]] : opcoesStack
  const modoStack = await escolher(detectada ? t.perguntaStackTem : t.perguntaStackNao, ordem)
  let stack
  if (modoStack === 'detectada') stack = { modo: 'definida', ...detectada }
  else if (modoStack === 'texto') {
    const texto = await perguntar(t.perguntaStackTexto)
    stack = texto ? { modo: 'definida', rotulo: texto, etiqueta: detectada?.etiqueta || '' } : { modo: 'decidir' }
  } else stack = { modo: 'decidir' }

  etapa(n++, t.eModo)
  const modo = await escolher(t.perguntaModo, [
    { valor: 'equilibrado', rotulo: t.modoEquilibrado, dica: t.modoEquilibradoDica },
    { valor: 'assistido', rotulo: t.modoAssistido, dica: t.modoAssistidoDica },
    { valor: 'autonomo', rotulo: t.modoAutonomo, dica: t.modoAutonomoDica }
  ])

  let plugin = null
  let regras = false
  if (ferramentas.includes('claude')) {
    etapa(n++, t.eClaude)
    plugin = await escolher(t.perguntaPlugin, [
      { valor: 'projeto', rotulo: t.plugProjeto, dica: t.plugProjetoDica },
      { valor: 'usuario', rotulo: t.plugUsuario },
      { valor: 'manual', rotulo: t.plugManual, dica: t.plugManualDica }
    ])
    regras = await escolher(t.perguntaRegras, [{ valor: true, rotulo: t.sim }, { valor: false, rotulo: t.nao }])
  }

  etapa(n++, t.eConfirma)
  quadro(t.resumo, [
    `${t.rPasta.padEnd(13)}${destino}`,
    `${t.rIdioma.padEnd(13)}${IDIOMAS.find(i => i.valor === idioma).rotulo}`,
    `${t.rProjeto.padEnd(13)}${t.tipoResumo[tipo]}`,
    `${t.rFerr.padEnd(13)}${ferramentas.map(id => FERRAMENTAS.find(f => f.valor === id).rotulo).join(', ')}`,
    `${t.rStack.padEnd(13)}${stack.modo === 'definida' ? stack.rotulo : t.stackDecidem}`,
    `${t.rModo.padEnd(13)}${t.modoResumo[modo]}`,
    ...(plugin ? [`${t.rPlugin.padEnd(13)}${t.plugResumo[plugin]}`, `${t.rRegras.padEnd(13)}${regras ? t.regrasResumo : t.nao}`] : [])
  ])
  const ok = await escolher(t.instalar, [{ valor: true, rotulo: t.sim }, { valor: false, rotulo: t.cancelar }])
  if (!ok) {
    console.log(t.nada)
    process.exit(0)
  }
  console.log()
  return { destino, ferramentas, idioma, tipo, stack, modo, plugin, regras }
}

function executar({ destino, ferramentas, idioma, tipo, stack, modo, plugin, regras }) {
  const t = criarT(idioma || 'pt')
  const feito = []
  const outras = ferramentas.filter(f => f !== 'claude')
  if (outras.length) {
    const n = instalarSkills(destino, t)
    feito.push(t.itemAgentes(n), t.itemGrafo)
  }
  if (idioma || tipo || stack || modo) {
    const arquivos = [...new Set(ferramentas.map(id => FERRAMENTAS.find(f => f.valor === id).contexto))]
    for (const arq of arquivos) {
      gravarBloco(join(destino, arq), blocoContexto(t, { idioma, tipo, stack, modo }))
      feito.push(t.itemConfig(arq))
    }
  }
  let manual = false
  if (ferramentas.includes('claude')) {
    if (plugin === 'projeto' || plugin === 'usuario') {
      const ok = instalarPlugin(destino, plugin === 'projeto' ? 'project' : 'user', t)
      if (ok) feito.push(t.itemPlugin(plugin === 'projeto' ? t.escopoProjeto : t.escopoUsuario))
      else manual = true
    } else manual = true
    if (regras) {
      copiarRegras(destino, t)
      feito.push(t.itemRegras)
    }
  }

  console.log()
  quadro(verde(t.pronto), [t.em(destino), '', ...feito.map(l => '• ' + l)])
  if (manual) console.log(`\n  ${t.rodeClaude}\n    claude plugin marketplace add maiatechdev/gmk-kit\n    claude plugin install gmk@gmk-kit`)
  console.log(`\n  ${forte(t.comoChamar)}\n${ferramentas.map(id => {
    const f = FERRAMENTAS.find(x => x.valor === id)
    return `    ${f.rotulo.padEnd(15)} ${agua(f.chamar(t))}`
  }).join('\n')}`)
  console.log('\n  ' + (stack?.modo === 'decidir' ? t.proxDecidir : tipo === 'existente' ? t.proxExistente : tipo === 'novo' ? t.proxNovo : t.proxNovo))
  if (outras.length) console.log('  ' + t.verGrafo)
  console.log('  ' + dim(t.agora))
}

function instalarSkills(destino, t) {
  const skills = join(destino, '.agents', 'skills')
  const agentes = readdirSync(join(origem, 'agents')).filter(f => f.endsWith('.md'))
  for (const arquivo of agentes) {
    const papel = arquivo.slice(0, -3)
    mkdirSync(join(skills, 'gmk-' + papel), { recursive: true })
    writeFileSync(join(skills, 'gmk-' + papel, 'SKILL.md'), adaptar(readFileSync(join(origem, 'agents', arquivo), 'utf8'), papel))
  }

  // Skills extras: não sobrescreve uma que o projeto já tenha.
  for (const nome of readdirSync(join(origem, 'skills'))) {
    if (existsSync(join(skills, nome))) console.log('  ' + t.manterSkill(nome))
    else cpSync(join(origem, 'skills', nome), join(skills, nome), { recursive: true })
  }

  // Grafo: o script é atualizado; lições já existentes (e suas aprovações) ficam.
  cpSync(join(origem, 'scripts', 'grafo.mjs'), join(destino, '.gmk', 'scripts', 'grafo.mjs'), { recursive: true })
  cpSync(join(origem, 'scripts', 'interface.html'), join(destino, '.gmk', 'scripts', 'interface.html'))
  cpSync(join(origem, 'knowledge'), join(destino, '.gmk', 'knowledge'), { recursive: true, force: false })
  return agentes.length
}

// Regras por tipo de arquivo do Claude Code: copia só o que ainda não existe.
function copiarRegras(destino, t) {
  const pasta = join(destino, '.claude', 'rules')
  mkdirSync(pasta, { recursive: true })
  for (const arq of readdirSync(join(origem, 'regras'))) {
    if (existsSync(join(pasta, arq))) console.log('  ' + t.manterRegra(arq))
    else cpSync(join(origem, 'regras', arq), join(pasta, arq))
  }
}

function instalarPlugin(destino, escopo, t) {
  const rodar = (...a) => spawnSync('claude', a, { cwd: destino, stdio: 'inherit', shell: process.platform === 'win32' })
  const v = spawnSync('claude', ['--version'], { stdio: 'ignore', shell: process.platform === 'win32' })
  if (v.error || v.status !== 0) {
    console.log('  ' + t.semClaude)
    return false
  }
  const add = rodar('plugin', 'marketplace', 'add', 'maiatechdev/gmk-kit', '--scope', escopo)
  if (add.status !== 0) console.log('  ' + t.marketplaceAviso)
  const inst = rodar('plugin', 'install', 'gmk@gmk-kit', '--scope', escopo)
  return inst.status === 0
}

function blocoContexto(t, { idioma, tipo, stack, modo }) {
  const linhas = []
  if (idioma) linhas.push(t.bIdioma(IDIOMAS.find(i => i.valor === idioma).nome), '')
  if (tipo) linhas.push(tipo === 'novo' ? t.bNovo : t.bExistente, '')
  if (stack?.modo === 'definida') linhas.push(t.bStack(stack.rotulo), ...(stack.etiqueta ? [t.bEtiqueta(stack.etiqueta)] : []), t.bSegue, '')
  else if (stack) linhas.push(t.bIndefinida, t.bDecidir, '')
  if (modo) linhas.push(t.bModo[modo], t.bPublicar, '')
  while (linhas.at(-1) === '') linhas.pop()
  return `${INICIO}\n## GMK Kit\n\n${linhas.join('\n')}\n${FIM}`
}

// Escreve o bloco entre marcadores: troca o anterior se existir, senão acrescenta ao fim.
function gravarBloco(arquivo, bloco) {
  const atual = existsSync(arquivo) ? readFileSync(arquivo, 'utf8').replace(/\r\n/g, '\n') : ''
  const a = atual.indexOf(INICIO)
  const b = atual.indexOf(FIM)
  const novo = a !== -1 && b > a
    ? atual.slice(0, a) + bloco + atual.slice(b + FIM.length)
    : (atual ? atual.replace(/\n*$/, '\n\n') : '') + bloco + '\n'
  writeFileSync(arquivo, novo)
}

function adaptar(texto, papel) {
  const [, cab, corpo] = texto.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)
  let descricao = cab.match(/^description:\s*(.*)$/m)[1]
  if (descricao.startsWith('"')) descricao = JSON.parse(descricao)
  let novo = corpo
    .replaceAll('"${CLAUDE_PLUGIN_ROOT}/scripts/grafo.mjs"', '.gmk/scripts/grafo.mjs')
    .replaceAll('o CLAUDE.md do projeto', 'o AGENTS.md do projeto (ou CLAUDE.md, GEMINI.md)')
    .replace(/^\*\*Perguntas:\*\*.*$/m, '**Perguntas:** para decisão ou autorização, pare, apresente a pergunta com opções numeradas e espere a resposta.')
    .trim()
  novo += '\n\nOs outros papéis são as skills `gmk-<papel>` (ex.: `gmk-po`).'
  if (papel === 'sm') novo += ' Depois de criar ou corrigir uma story, peça a validação com `gmk-po` em uma conversa nova, para quem valida não herdar o raciocínio de quem escreveu.'
  return `---\nname: gmk-${papel}\ndescription: ${JSON.stringify(descricao)}\n---\n\n${novo}\n`
}
