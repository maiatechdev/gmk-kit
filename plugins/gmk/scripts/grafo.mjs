// Uso: grafo.mjs consultar <papel> [stack] | listar | aprovar <id> | aposentar <id> | compilar
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'knowledge')
const nos = readdirSync(dir).filter(f => f.endsWith('.md')).sort().map(f => {
  const texto = readFileSync(join(dir, f), 'utf8').replace(/\r\n/g, '\n')
  const [, cab, corpo] = texto.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)
  const meta = Object.fromEntries(cab.split('\n').map(l => {
    const i = l.indexOf(':'); return [l.slice(0, i), l.slice(i + 1).trim()]
  }))
  for (const k of ['papeis', 'stack']) meta[k] = (meta[k] || '').replace(/[[\]]/g, '').split(',').map(s => s.trim()).filter(Boolean)
  return { ...meta, corpo: corpo.trim(), arquivo: join(dir, f), texto }
})

const [cmd, arg, stack] = process.argv.slice(2)
if (cmd === 'consultar') {
  const achados = nos.filter(n => n.status === 'aprovada' && n.papeis.includes(arg) && (!n.stack.length || n.stack.includes(stack))).slice(0, 10)
  console.log(achados.map(n => `[${n.id}] ${n.corpo}`).join('\n\n') || 'Nenhuma regra aprovada para este papel.')
} else if (cmd === 'listar') {
  for (const n of nos) console.log(`${n.id}  ${n.status.padEnd(10)} ${n.corpo.split('\n')[0].replace('# ', '')}`)
} else if (cmd === 'aprovar' || cmd === 'aposentar') {
  const n = nos.find(x => x.id === arg)
  if (!n) { console.error('Lição não encontrada: ' + arg); process.exit(1) }
  const status = cmd === 'aprovar' ? 'aprovada' : 'aposentada'
  writeFileSync(n.arquivo, n.texto.replace(/^status:.*$/m, 'status: ' + status))
  console.log(`${n.id}: ${status}`)
} else if (cmd === 'compilar') {
  const arestas = nos.flatMap(n => n.papeis.map(p => ({ de: n.id, para: 'papel:' + p })))
  writeFileSync(join(dir, 'graph.json'), JSON.stringify({ nos: nos.map(({ id, tipo, status, papeis, stack }) => ({ id, tipo, status, papeis, stack })), arestas }, null, 2))
  console.log(`graph.json: ${nos.length} nós, ${arestas.length} ligações`)
} else {
  console.error('Uso: consultar <papel> [stack] | listar | aprovar <id> | aposentar <id> | compilar'); process.exit(1)
}
