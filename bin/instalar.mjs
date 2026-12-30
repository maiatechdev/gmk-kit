#!/usr/bin/env node
// Instala o GMK Kit no projeto. Sem argumentos, num terminal, abre um assistente com caixas de seleção.
// Uso: npx github:maiatechdev/gmk-kit [pasta-do-projeto] [opções]   |   ... agora [pasta] [opções da Ágora]
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { escolher, marcar, perguntar, interativo, forte, dim, verde, agua, banner, etapa, quadro, definirIdioma } from './assistente.mjs'
import { detectarStack } from './stack.mjs'
import { criarT, IDIOMAS } from './textos.mjs'
import { INICIO, FIM, localizar, substituir } from './bloco.mjs'
import { fichasGeradas, lerManifesto, sha } from './fichas.mjs'

// Opções que o instalador conhece; qualquer outra é erro, para um erro de digitação não virar instalação errada.
const BOOLEANAS = ['sim', 'ajuda', 'help', 'regras', 'agora', 'forcar']
const COM_VALOR = ['ferramentas', 'idioma', 'tipo', 'stack', 'modo', 'plugin', 'design']
const PLUGINS = ['projeto', 'usuario', 'manual']
// Skills de terceiros opcionais do Claude Code: cada uma é um plugin do marketplace do kit, instalado à parte.
const DESIGNS = ['ambas', 'impeccable', 'taste-skill', 'nenhuma']
const designLista = valor => (valor === 'ambas' ? ['impeccable', 'taste-skill'] : valor === 'nenhuma' ? [] : [valor])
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
  --design=ambas|impeccable|taste-skill|nenhuma
                      Claude Code: skills de design opcionais (padrão: ambas, recomendado)
  --regras            Claude Code: copia as regras por tipo de arquivo para .claude/rules/
  --sim               não pergunta nada, usa o que as opções definem
  --agora             Claude Code: abre a Ágora e o navegador logo depois de instalar
  --forcar            troca também as fichas gmk-* que você editou (guarda a sua em SKILL.md.bak)

Outros:  npx github:maiatechdev/gmk-kit agora [pasta]         abre a Ágora, o escritório 3D
         npx github:maiatechdev/gmk-kit desinstalar [pasta]   mostra o que removeria; com --sim remove (--tudo apaga também as lições)`

const args = process.argv.slice(2)

function falha(mensagem) {
  console.error(mensagem)
  process.exit(1)
}

// Erro de gravação vira mensagem curta; a pilha só aparece com GMK_DEPURAR=1.
function tratarErro(e) {
  const onde = e?.path ? ` (${e.path})` : ''
  if (['EACCES', 'EPERM', 'EROFS'].includes(e?.code)) falha(`Sem permissão para gravar${onde}. Confira as permissões da pasta e rode de novo.`)
  if (e?.code === 'ENOSPC') falha('Sem espaço em disco para gravar os arquivos.')
  falha('Erro inesperado: ' + (e?.message ?? e) + (process.env.GMK_DEPURAR === '1' ? '\n' + e?.stack : ''))
}

// Rejeita opção desconhecida, valor faltando e pasta demais; devolve a pasta (ou undefined).
function validarArgs(lista, { booleanas, comValor }) {
  const posicional = []
  for (const a of lista) {
    if (!a.startsWith('-')) { posicional.push(a); continue }
    if (a === '-h') continue
    const [nome, ...resto] = a.replace(/^--/, '').split('=')
    const valor = resto.join('=')
    if (a.startsWith('--') && comValor.includes(nome)) {
      if (!valor.trim()) falha(`A opção --${nome} precisa de um valor, no formato --${nome}=valor.`)
    } else if (a.startsWith('--') && booleanas.includes(nome)) {
      if (resto.length) falha(`A opção --${nome} não recebe valor.`)
    } else falha(`Opção desconhecida: ${a}. Rode com --ajuda para ver as opções.`)
  }
  if (posicional.length > 1) falha(`Só uma pasta por vez; recebi: ${posicional.join(', ')}.`)
  return posicional[0]
}

function pastaValida(caminho) {
  if (!existsSync(caminho)) falha('Pasta não encontrada / Folder not found: ' + caminho)
  if (!statSync(caminho).isDirectory()) falha('O destino existe, mas não é uma pasta: ' + caminho)
}

if (args[0] === 'agora') {
  const { agora } = await import('../plugins/gmk/agora/servidor.mjs')
  agora(args.slice(1))
} else if (args[0] === 'desinstalar') {
  const resto = args.slice(1)
  const pasta = validarArgs(resto, { booleanas: ['sim', 'tudo'], comValor: ['idioma'] })
  const destino = resolve(pasta || '.')
  pastaValida(destino)
  const { desinstalar } = await import('./desinstalar.mjs')
  await desinstalar({ destino, origem, sim: resto.includes('--sim'), tudo: resto.includes('--tudo'), idioma: resto.find(a => a.startsWith('--idioma='))?.slice(9) }).catch(tratarErro)
} else await principal().catch(tratarErro)

async function principal() {
  const flag = nome => args.find(a => a.startsWith(`--${nome}=`))?.slice(nome.length + 3)
  if (args.includes('--ajuda') || args.includes('--help') || args.includes('-h')) return console.log(AJUDA)
  const pasta = validarArgs(args, { booleanas: BOOLEANAS, comValor: COM_VALOR })
  const destino = resolve(pasta || '.')
  pastaValida(destino)
  const ferramentasFlag = flag('ferramentas')
  const semPerguntas = args.includes('--sim') || ferramentasFlag !== undefined || !interativo()
  const opcoes = semPerguntas ? opcoesPorFlags(destino, ferramentasFlag, flag) : await assistente(destino, pasta)
  conferirContextos(opcoes)
  executar({ ...opcoes, forcar: args.includes('--forcar'), avisarDesign: semPerguntas })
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

// Antes de gravar qualquer coisa: um marcador do GMK sem par num arquivo de contexto para a instalação, com instrução.
function conferirContextos({ destino, ferramentas }) {
  const arquivos = [...new Set(ferramentas.map(id => FERRAMENTAS.find(f => f.valor === id).contexto))]
  for (const arq of arquivos) {
    const caminho = join(destino, arq)
    if (existsSync(caminho) && localizar(readFileSync(caminho, 'utf8')).orfaos) {
      falha(`${arq} tem um marcador do GMK sem par (${INICIO} ou ${FIM} sozinho). Nada foi instalado. Remova o marcador solto, ou o trecho entre eles, e rode de novo.`)
    }
  }
}

function opcoesPorFlags(destino, ferramentasFlag, flag) {
  const ids = ferramentasFlag !== undefined ? ferramentasFlag.split(',').map(s => s.trim()).filter(Boolean) : FERRAMENTAS.filter(f => f.valor !== 'claude').map(f => f.valor)
  if (!ids.length) falha(`A lista de ferramentas está vazia. Use: ${FERRAMENTAS.map(f => f.valor).join(', ')}`)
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
  const plugin = flag('plugin') || null
  if (plugin && !PLUGINS.includes(plugin)) {
    console.error(`Valor inválido em --plugin. Use: ${PLUGINS.join(', ')}`)
    process.exit(1)
  }
  const design = flag('design') || 'ambas'
  if (!DESIGNS.includes(design)) {
    console.error(`Valor inválido em --design. Use: ${DESIGNS.join(', ')}`)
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
    plugin: plugin || (ids.includes('claude') ? 'manual' : null),
    design,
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
  let design = 'ambas'
  let regras = false
  if (ferramentas.includes('claude')) {
    etapa(n++, t.eClaude)
    plugin = await escolher(t.perguntaPlugin, [
      { valor: 'projeto', rotulo: t.plugProjeto, dica: t.plugProjetoDica },
      { valor: 'usuario', rotulo: t.plugUsuario },
      { valor: 'manual', rotulo: t.plugManual, dica: t.plugManualDica }
    ])
    // As duas skills são de terceiros e opcionais: a pessoa vê o que cada uma dá e o que custa antes de escolher.
    etapa(n++, t.eDesign)
    for (const linha of t.designExplica) console.log('  ' + linha)
    console.log()
    design = await escolher(t.perguntaDesign, [
      { valor: 'ambas', rotulo: t.designAmbas, dica: t.designAmbasDica },
      { valor: 'impeccable', rotulo: t.designImpeccable, dica: t.designImpeccableDica },
      { valor: 'taste-skill', rotulo: t.designTaste, dica: t.designTasteDica },
      { valor: 'nenhuma', rotulo: t.designNenhuma, dica: t.designNenhumaDica }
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
    ...(plugin ? [`${t.rPlugin.padEnd(13)}${t.plugResumo[plugin]}`, `${t.rDesign.padEnd(13)}${t.designResumo[design]}`, `${t.rRegras.padEnd(13)}${regras ? t.regrasResumo : t.nao}`] : [])
  ])
  const ok = await escolher(t.instalar, [{ valor: true, rotulo: t.sim }, { valor: false, rotulo: t.cancelar }])
  if (!ok) {
    console.log(t.nada)
    process.exit(0)
  }
  console.log()
  return { destino, ferramentas, idioma, tipo, stack, modo, plugin, design, regras }
}

function executar({ destino, ferramentas, idioma, tipo, stack, modo, plugin, design = 'ambas', regras, forcar, avisarDesign }) {
  const t = criarT(idioma || 'pt')
  const feito = []
  let mantidas = []
  const avisos = []
  const outras = ferramentas.filter(f => f !== 'claude')
  if (outras.length) {
    const r = instalarSkills(destino, t, { forcar })
    feito.push(t.itemAgentes(r.total), t.itemGrafo)
    mantidas = r.mantidas
  }
  if (idioma || tipo || stack || modo) {
    const arquivos = [...new Set(ferramentas.map(id => FERRAMENTAS.find(f => f.valor === id).contexto))]
    for (const arq of arquivos) {
      const { repetidos } = gravarBloco(join(destino, arq), blocoContexto(t, { idioma, tipo, stack, modo }))
      feito.push(t.itemConfig(arq))
      if (repetidos) avisos.push(t.blocoRepetido(arq, repetidos + 1))
    }
  }
  let manual = false
  const extras = designLista(design)
  if (ferramentas.includes('claude')) {
    if (plugin === 'projeto' || plugin === 'usuario') {
      if (avisarDesign && extras.length) console.log('\n  ' + dim(t.avisoDesign(extras)))
      const escopo = plugin === 'projeto' ? 'project' : 'user'
      const r = instalarPlugin(destino, escopo, t, extras)
      if (r.gmk) {
        feito.push(t.itemPlugin(plugin === 'projeto' ? t.escopoProjeto : t.escopoUsuario))
        if (r.instaladas.length) feito.push(t.itemDesign(r.instaladas.join(', ')))
        for (const nome of r.falhas) avisos.push(t.designFalhou(nome, escopo))
      } else manual = true
    } else manual = true
    if (regras) {
      copiarRegras(destino, t)
      feito.push(t.itemRegras)
    }
  }

  console.log()
  quadro(verde(t.pronto), [t.em(destino), '', ...feito.map(l => '• ' + l)])
  if (mantidas.length) console.log(`\n  ${t.fichasMantidas(mantidas.join(', '))}\n  ${dim(t.fichasForcar)}`)
  for (const a of avisos) console.log('  ' + a)
  if (manual) {
    console.log(`\n  ${t.rodeClaude}\n    claude plugin marketplace add maiatechdev/gmk-kit\n    claude plugin install gmk@gmk-kit`)
    if (extras.length) console.log(`  ${dim(t.designManual)}\n${extras.map(n => `    claude plugin install ${n}@gmk-kit`).join('\n')}`)
  }
  console.log(`\n  ${forte(t.comoChamar)}\n${ferramentas.map(id => {
    const f = FERRAMENTAS.find(x => x.valor === id)
    return `    ${f.rotulo.padEnd(15)} ${agua(f.chamar(t))}`
  }).join('\n')}`)
  console.log('\n  ' + (stack?.modo === 'decidir' ? t.proxDecidir : tipo === 'existente' ? t.proxExistente : tipo === 'novo' ? t.proxNovo : t.proxNovo))
  if (outras.length) console.log('  ' + t.verGrafo)
  console.log('  ' + dim(t.agora))
}

// Grava as fichas gmk-<papel>. Ficha que você editou fica como está (ou, com --forcar, é trocada e a sua vai para SKILL.md.bak).
// O manifesto guarda o hash do que o kit gravou, para reconhecer uma ficha antiga do kit e atualizá-la sem aviso.
function instalarSkills(destino, t, { forcar = false } = {}) {
  const skills = join(destino, '.agents', 'skills')
  const fichas = fichasGeradas(origem)
  const manifesto = lerManifesto(destino)
  const registro = { ...manifesto, fichas: { ...manifesto.fichas } }
  const mantidas = []
  for (const [papel, texto] of Object.entries(fichas)) {
    const nome = 'gmk-' + papel
    const arquivo = join(skills, nome, 'SKILL.md')
    const atual = existsSync(arquivo) ? readFileSync(arquivo, 'utf8') : null
    const intacta = atual === null || atual.replace(/\r\n/g, '\n') === texto || sha(atual) === manifesto.fichas?.[nome]
    if (!intacta) {
      if (!forcar) { mantidas.push(nome); continue }
      writeFileSync(arquivo + '.bak', atual)
    }
    mkdirSync(join(skills, nome), { recursive: true })
    writeFileSync(arquivo, texto)
    registro.fichas[nome] = sha(texto)
  }
  mkdirSync(join(destino, '.gmk'), { recursive: true })
  writeFileSync(join(destino, '.gmk', 'manifesto.json'), JSON.stringify(registro, null, 2) + '\n')

  // Skills extras: não sobrescreve uma que o projeto já tenha.
  for (const nome of readdirSync(join(origem, 'skills'))) {
    if (existsSync(join(skills, nome))) console.log('  ' + t.manterSkill(nome))
    else cpSync(join(origem, 'skills', nome), join(skills, nome), { recursive: true })
  }

  // Grafo: o script é atualizado; lições já existentes (e suas aprovações) ficam.
  cpSync(join(origem, 'scripts', 'grafo.mjs'), join(destino, '.gmk', 'scripts', 'grafo.mjs'), { recursive: true })
  cpSync(join(origem, 'scripts', 'interface.html'), join(destino, '.gmk', 'scripts', 'interface.html'))
  cpSync(join(origem, 'knowledge'), join(destino, '.gmk', 'knowledge'), { recursive: true, force: false })
  return { total: Object.keys(fichas).length, mantidas }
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

// Instala o plugin gmk e, em seguida, as skills de design escolhidas. Uma skill que falha só gera aviso: o gmk já está instalado.
function instalarPlugin(destino, escopo, t, extras = []) {
  const rodar = (...a) => spawnSync('claude', a, { cwd: destino, stdio: 'inherit', shell: process.platform === 'win32' })
  const v = spawnSync('claude', ['--version'], { stdio: 'ignore', shell: process.platform === 'win32' })
  if (v.error || v.status !== 0) {
    console.log('  ' + t.semClaude)
    return { gmk: false, instaladas: [], falhas: [] }
  }
  const add = rodar('plugin', 'marketplace', 'add', 'maiatechdev/gmk-kit', '--scope', escopo)
  if (add.status !== 0) console.log('  ' + t.marketplaceAviso)
  const inst = rodar('plugin', 'install', 'gmk@gmk-kit', '--scope', escopo)
  if (inst.status !== 0) return { gmk: false, instaladas: [], falhas: [] }
  const instaladas = [], falhas = []
  for (const nome of extras) (rodar('plugin', 'install', `${nome}@gmk-kit`, '--scope', escopo).status === 0 ? instaladas : falhas).push(nome)
  return { gmk: true, instaladas, falhas }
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

// Escreve o bloco entre marcadores: troca o primeiro, tira os repetidos e, sem bloco, acrescenta ao fim.
// Mexe só no bloco: o fim de linha e o resto do arquivo ficam como estavam.
function gravarBloco(arquivo, bloco) {
  const atual = existsSync(arquivo) ? readFileSync(arquivo, 'utf8') : ''
  const repetidos = Math.max(0, localizar(atual).blocos.length - 1)
  writeFileSync(arquivo, substituir(atual, bloco))
  return { repetidos }
}
