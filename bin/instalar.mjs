#!/usr/bin/env node
// Instala o GMK Kit como Agent Skills (.agents/skills) no projeto atual.
// Uso: npx github:maiatechdev/gmk-kit [pasta-do-projeto]
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const origem = join(dirname(fileURLToPath(import.meta.url)), '..', 'plugins', 'gmk')

if (process.argv[2] === 'agora') {
  const { agora } = await import('../plugins/gmk/agora/servidor.mjs')
  agora(process.argv.slice(3))
} else instalar()

function instalar() {
  const destino = resolve(process.argv[2] || '.')
  if (process.argv[2]?.startsWith('-')) {
    console.log('Uso: npx github:maiatechdev/gmk-kit [pasta-do-projeto]')
    process.exit(process.argv[2] === '--help' ? 0 : 1)
  }
  if (!existsSync(destino)) {
    console.error('Pasta não encontrada: ' + destino)
    process.exit(1)
  }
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

  console.log(`GMK Kit instalado em ${destino}
- ${agentes.length} agentes em .agents/skills/gmk-*
- grafo de práticas em .gmk/

Ver o grafo:     node .gmk/scripts/grafo.mjs interface
Aprovar lições:  node .gmk/scripts/grafo.mjs listar`)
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
