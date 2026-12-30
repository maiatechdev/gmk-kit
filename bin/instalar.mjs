#!/usr/bin/env node
// Instala o GMK Kit no projeto. Sem argumentos, num terminal, abre um assistente com caixas de seleção.
// Uso: npx github:maiatechdev/gmk-kit [pasta-do-projeto] [opções]   |   ... agora [pasta] [opções da Ágora]
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { escolher, marcar, perguntar, interativo, forte, dim, verde, agua, banner, etapa, quadro } from './assistente.mjs'
import { detectarStack } from './stack.mjs'

const origem = join(dirname(fileURLToPath(import.meta.url)), '..', 'plugins', 'gmk')

const INICIO = '<!-- GMK:INÍCIO -->'
const FIM = '<!-- GMK:FIM -->'

const FERRAMENTAS = [
  { valor: 'claude', rotulo: 'Claude Code', contexto: 'CLAUDE.md', chamar: '/gmk:sm' },
  { valor: 'codex', rotulo: 'Codex', contexto: 'AGENTS.md', chamar: '$gmk-sm' },
  { valor: 'cursor', rotulo: 'Cursor', contexto: 'AGENTS.md', chamar: '/gmk-sm' },
  { valor: 'copilot', rotulo: 'GitHub Copilot', contexto: 'AGENTS.md', chamar: 'peça a skill gmk-sm' },
  { valor: 'antigravity', rotulo: 'Antigravity', contexto: 'AGENTS.md', chamar: 'peça a skill gmk-sm' },
  { valor: 'gemini', rotulo: 'Gemini CLI', contexto: 'GEMINI.md', chamar: 'peça a skill gmk-sm' },
  { valor: 'opencode', rotulo: 'OpenCode', contexto: 'AGENTS.md', chamar: 'peça a skill gmk-sm' }
]
const AJUDA = `Uso: npx github:maiatechdev/gmk-kit [pasta-do-projeto] [opções]

Sem opções, num terminal, abre o assistente de instalação.

Opções (modo sem perguntas):
  --ferramentas=a,b   claude, codex, cursor, copilot, antigravity, gemini, opencode
  --stack=auto        usa a stack detectada nos arquivos do projeto
  --stack=decidir     deixa a escolha da stack para o agente arquiteto
  --stack="texto"     informa a stack, por exemplo "Node, Express, Postgres"
  --plugin=projeto    Claude Code: instala o plugin só neste projeto (ou usuario, manual)
  --sim               não pergunta nada, usa o que as opções definem

Outros:  npx github:maiatechdev/gmk-kit agora [pasta]   abre a Ágora, o escritório 3D`

const args = process.argv.slice(2)
if (args[0] === 'agora') {
  const { agora } = await import('../plugins/gmk/agora/servidor.mjs')
  agora(args.slice(1))
} else await principal()

async function principal() {
  const flag = nome => args.find(a => a.startsWith(`--${nome}=`))?.slice(nome.length + 3)
  if (args.includes('--ajuda') || args.includes('--help') || args.includes('-h')) return console.log(AJUDA)
  const posicional = args.filter(a => !a.startsWith('-'))
  const destino = resolve(posicional[0] || '.')
  if (!existsSync(destino)) {
    console.error('Pasta não encontrada: ' + destino)
    process.exit(1)
  }
  const ferramentasFlag = flag('ferramentas')
  const semPerguntas = args.includes('--sim') || Boolean(ferramentasFlag) || !interativo()
  const opcoes = semPerguntas ? opcoesPorFlags(destino, ferramentasFlag, flag) : await assistente(destino, posicional[0])
  executar(opcoes)
}

function opcoesPorFlags(destino, ferramentasFlag, flag) {
  const ids = ferramentasFlag ? ferramentasFlag.split(',').map(s => s.trim()).filter(Boolean) : FERRAMENTAS.filter(f => f.valor !== 'claude').map(f => f.valor)
  const invalidas = ids.filter(id => !FERRAMENTAS.some(f => f.valor === id))
  if (invalidas.length) {
    console.error(`Ferramenta desconhecida: ${invalidas.join(', ')}. Use: ${FERRAMENTAS.map(f => f.valor).join(', ')}`)
    process.exit(1)
  }
  return { destino, ferramentas: ids, stack: stackPorFlag(destino, flag('stack')), plugin: flag('plugin') || (ids.includes('claude') ? 'manual' : null) }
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
  if (!pastaInformada) {
    const pasta = await perguntar('Em qual pasta instalar?', destino)
    destino = resolve(pasta)
    if (!existsSync(destino)) {
      console.error('Pasta não encontrada: ' + destino)
      process.exit(1)
    }
  }
  etapa(1, 'Ferramentas')
  const ferramentas = await marcar('Quais ferramentas de IA você usa neste projeto?', FERRAMENTAS.map(f => ({
    valor: f.valor, rotulo: f.rotulo, dica: f.valor === 'claude' ? 'plugin com comandos, hooks e regras' : ''
  })), [])

  const detectada = detectarStack(destino)
  etapa(2, 'Stack do projeto')
  let stack
  const opcoesStack = [
    ...(detectada ? [{ valor: 'detectada', rotulo: `Usar a stack do projeto: ${detectada.rotulo}`, dica: 'detectada pelos arquivos' }] : []),
    { valor: 'texto', rotulo: 'Já tenho uma stack, vou descrever' },
    { valor: 'decidir', rotulo: 'Deixar os agentes decidirem', dica: 'o arquiteto propõe opções e espera sua aprovação' }
  ]
  const modo = await escolher(detectada ? 'Este projeto já tem uma stack?' : 'Qual a stack do projeto? (não encontrei arquivos de projeto aqui)', opcoesStack)
  if (modo === 'detectada') stack = { modo: 'definida', ...detectada }
  else if (modo === 'texto') {
    const texto = await perguntar('Descreva a stack (ex.: Node, Express, Postgres)')
    stack = texto ? { modo: 'definida', rotulo: texto, etiqueta: detectada?.etiqueta || '' } : { modo: 'decidir' }
  } else stack = { modo: 'decidir' }

  let plugin = null
  if (ferramentas.includes('claude')) {
    etapa(3, 'Claude Code')
    plugin = await escolher('Como instalar o plugin no Claude Code?', [
      { valor: 'projeto', rotulo: 'Neste projeto', dica: 'recomendado: vale para quem clonar o repositório' },
      { valor: 'usuario', rotulo: 'Para todos os meus projetos' },
      { valor: 'manual', rotulo: 'Só mostrar os comandos', dica: 'eu rodo depois' }
    ])
  }

  etapa(ferramentas.includes('claude') ? 4 : 3, 'Confirmação')
  quadro('Resumo', [
    `Pasta        ${destino}`,
    `Ferramentas  ${ferramentas.map(id => FERRAMENTAS.find(f => f.valor === id).rotulo).join(', ')}`,
    `Stack        ${stack.modo === 'definida' ? stack.rotulo : 'os agentes decidem (o arquiteto propõe, você aprova)'}`,
    ...(plugin ? [`Plugin       ${{ projeto: 'neste projeto', usuario: 'para todos os projetos', manual: 'comandos para rodar depois' }[plugin]}`] : [])
  ])
  const ok = await escolher('Instalar?', [{ valor: true, rotulo: 'Sim' }, { valor: false, rotulo: 'Cancelar' }])
  if (!ok) {
    console.log('Nada foi alterado.')
    process.exit(0)
  }
  console.log()
  return { destino, ferramentas, stack, plugin }
}

function executar({ destino, ferramentas, stack, plugin }) {
  const feito = []
  const outras = ferramentas.filter(f => f !== 'claude')
  if (outras.length) {
    const n = instalarSkills(destino)
    feito.push(`${n} agentes em .agents/skills/gmk-*`, 'grafo de práticas em .gmk/')
  }
  if (stack) {
    const arquivos = [...new Set(ferramentas.map(id => FERRAMENTAS.find(f => f.valor === id).contexto))]
    for (const arq of arquivos) {
      gravarBloco(join(destino, arq), blocoContexto(stack))
      feito.push(`stack registrada em ${arq}`)
    }
  }
  let manual = false
  if (ferramentas.includes('claude')) {
    if (plugin === 'projeto' || plugin === 'usuario') {
      const ok = instalarPlugin(destino, plugin === 'projeto' ? 'project' : 'user')
      if (ok) feito.push(`plugin gmk no Claude Code (${plugin === 'projeto' ? 'neste projeto' : 'todos os projetos'})`)
      else manual = true
    } else manual = true
  }

  console.log()
  quadro(verde('✔ GMK Kit instalado'), [`em ${destino}`, '', ...feito.map(l => '• ' + l)])
  if (manual) console.log(`\n  Para o Claude Code, rode:\n    claude plugin marketplace add maiatechdev/gmk-kit\n    claude plugin install gmk@gmk-kit`)
  console.log(`\n  ${forte('Como chamar um agente')}\n${ferramentas.map(id => {
    const f = FERRAMENTAS.find(x => x.valor === id)
    return `    ${f.rotulo.padEnd(15)} ${agua(f.chamar)}`
  }).join('\n')}`)
  console.log(stack?.modo === 'decidir'
    ? `\n  Próximo passo: peça ao agente arquiteto para propor a stack do projeto. Ele registra a decisão em docs/adr/ e espera a sua aprovação.`
    : `\n  Próximo passo: peça ao agente analista ou ao PM para começar pelo que o projeto precisa resolver.`)
  if (outras.length) console.log('  Ver o grafo:  node .gmk/scripts/grafo.mjs interface')
}

function instalarSkills(destino) {
  const skills = join(destino, '.agents', 'skills')
  const agentes = readdirSync(join(origem, 'agents')).filter(f => f.endsWith('.md'))
  for (const arquivo of agentes) {
    const papel = arquivo.slice(0, -3)
    mkdirSync(join(skills, 'gmk-' + papel), { recursive: true })
    writeFileSync(join(skills, 'gmk-' + papel, 'SKILL.md'), adaptar(readFileSync(join(origem, 'agents', arquivo), 'utf8'), papel))
  }

  // Skills extras: não sobrescreve uma que o projeto já tenha.
  for (const nome of readdirSync(join(origem, 'skills'))) {
    if (existsSync(join(skills, nome))) console.log(`Mantida a skill existente: ${nome}`)
    else cpSync(join(origem, 'skills', nome), join(skills, nome), { recursive: true })
  }

  // Grafo: o script é atualizado; lições já existentes (e suas aprovações) ficam.
  cpSync(join(origem, 'scripts', 'grafo.mjs'), join(destino, '.gmk', 'scripts', 'grafo.mjs'), { recursive: true })
  cpSync(join(origem, 'scripts', 'interface.html'), join(destino, '.gmk', 'scripts', 'interface.html'))
  cpSync(join(origem, 'knowledge'), join(destino, '.gmk', 'knowledge'), { recursive: true, force: false })
  return agentes.length
}

function instalarPlugin(destino, escopo) {
  const rodar = (...a) => spawnSync('claude', a, { cwd: destino, stdio: 'inherit', shell: process.platform === 'win32' })
  const v = spawnSync('claude', ['--version'], { stdio: 'ignore', shell: process.platform === 'win32' })
  if (v.error || v.status !== 0) {
    console.log('Não encontrei o Claude Code neste computador.')
    return false
  }
  const add = rodar('plugin', 'marketplace', 'add', 'maiatechdev/gmk-kit', '--scope', escopo)
  if (add.status !== 0) console.log('O marketplace não foi adicionado agora (talvez já exista). Tentando instalar o plugin.')
  const inst = rodar('plugin', 'install', 'gmk@gmk-kit', '--scope', escopo)
  return inst.status === 0
}

function blocoContexto(stack) {
  const linhas = stack.modo === 'definida'
    ? [`Stack: ${stack.rotulo}.`, ...(stack.etiqueta ? [`Etiqueta de stack para o grafo: ${stack.etiqueta}.`] : []), 'Os agentes seguem esta stack. Mudar de tecnologia é decisão da pessoa, registrada em `docs/adr/`.']
    : ['Stack: ainda não definida.', 'Antes da primeira story, o agente arquiteto propõe duas ou três opções com o motivo de cada uma, registra a escolhida em `docs/adr/` e espera a aprovação da pessoa. Nenhum outro agente escolhe tecnologia por conta própria. Depois da decisão, troque este trecho pela stack escolhida.']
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
