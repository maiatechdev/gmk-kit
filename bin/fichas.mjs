// Gera as fichas dos agentes (.agents/skills/gmk-<papel>/SKILL.md) a partir dos agentes do plugin.
// Fica separado para o instalador e o desinstalador comporem a mesma ficha e poderem compará-la com a do projeto.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export const sha = texto => createHash('sha256').update(texto).digest('hex')

// Fora do Claude Code só vêm instaladas startup-founder e frontend-design; as outras duas são citadas com o caminho para obtê-las.
const SKILLS_AUSENTES = 'As skills `taste-skill` e `impeccable` não vêm instaladas fora do Claude Code; se quiser usá-las, instale pelos projetos originais (pbakaus/impeccable e Leonxlnx/taste-skill).'

export function adaptar(texto, papel) {
  const [, cab, corpo] = texto.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)
  let descricao = cab.match(/^description:\s*(.*)$/m)[1]
  if (descricao.startsWith('"')) descricao = JSON.parse(descricao)
  let novo = corpo
    .replaceAll('"${CLAUDE_PLUGIN_ROOT}/scripts/grafo.mjs"', '.gmk/scripts/grafo.mjs')
    .replaceAll('o CLAUDE.md do projeto', 'o AGENTS.md do projeto (ou CLAUDE.md, GEMINI.md)')
    .replace(/^\*\*Perguntas:\*\*.*$/m, '**Perguntas:** para decisão ou autorização, pare, apresente a pergunta com opções numeradas e espere a resposta.')
    // Nenhuma ficha instalada manda usar skill que o instalador não copiou.
    .replace(/^Se há tela, escolha \*\*uma\*\* skill:.*$/m, 'Se há tela, use `frontend-design` para componente simples e siga o design system do projeto, que vale mais. ' + SKILLS_AUSENTES)
    .replace(/^6\. Tela: skill `impeccable`.*$/m, '6. Tela: olhe erros de console e acessibilidade. A skill `impeccable` não vem instalada fora do Claude Code; instale pelo projeto original (pbakaus/impeccable) se quiser auditar a tela com ela.')
    .replace(/^`impeccable` para criticar, auditar.*$/m, 'Use `frontend-design` para dar direção a um componente. ' + SKILLS_AUSENTES + ' Use uma por tarefa.')
    .trim()
  novo += '\n\nOs outros papéis são as skills `gmk-<papel>` (ex.: `gmk-po`).'
  if (papel === 'sm') novo += ' Depois de criar ou corrigir uma story, peça a validação com `gmk-po` em uma conversa nova, para quem valida não herdar o raciocínio de quem escreveu.'
  return `---\nname: gmk-${papel}\ndescription: ${JSON.stringify(descricao)}\n---\n\n${novo}\n`
}

// { papel: texto da ficha adaptada } para todos os agentes do kit.
export function fichasGeradas(origem) {
  const saida = {}
  for (const arquivo of readdirSync(join(origem, 'agents')).filter(f => f.endsWith('.md'))) {
    const papel = arquivo.slice(0, -3)
    saida[papel] = adaptar(readFileSync(join(origem, 'agents', arquivo), 'utf8'), papel)
  }
  return saida
}

// Registro do que o instalador gravou (hash de cada ficha), para distinguir "ficha antiga do kit" de "ficha editada por você".
export const MANIFESTO = ['.gmk', 'manifesto.json']
export function lerManifesto(destino) {
  try { return JSON.parse(readFileSync(join(destino, ...MANIFESTO), 'utf8')) } catch { return { fichas: {} } }
}
export const existeFicha = (skills, nome) => existsSync(join(skills, nome, 'SKILL.md'))
