// Uso: grafo.mjs consultar <papel> [stack] | listar | aprovar <id> | aposentar <id> | compilar | interface [arquivo]
import { appendFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'knowledge')
const nos = readdirSync(dir).filter(f => f.endsWith('.md')).sort().map(f => {
  const texto = readFileSync(join(dir, f), 'utf8').replace(/\r\n/g, '\n')
  const [, cab, corpo] = texto.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)
  const meta = Object.fromEntries(cab.split('\n').map(l => {
    const i = l.indexOf(':'); return [l.slice(0, i), l.slice(i + 1).trim()]
  }))
  for (const k of ['papeis', 'stack', 'relacionadas']) meta[k] = (meta[k] || '').replace(/[[\]]/g, '').split(',').map(s => s.trim()).filter(Boolean)
  return { ...meta, corpo: corpo.trim(), arquivo: join(dir, f), texto }
})

const [cmd, arg, stack] = process.argv.slice(2)
if (cmd === 'consultar') {
  const achados = nos.filter(n => n.status === 'aprovada' && n.papeis.includes(arg) && (!n.stack.length || n.stack.includes(stack))).slice(0, 10)
  const saida = achados.map(n => `[${n.id}] ${n.corpo}`).join('\n\n') || 'Nenhuma regra aprovada para este papel.'
  console.log(saida)
  // Registro local (só números) para a Ágora estimar quanto contexto o grafo poupou. Nunca bloqueia a consulta.
  try {
    const todas = nos.filter(n => n.status === 'aprovada').map(n => `[${n.id}] ${n.corpo}`).join('\n\n')
    appendFileSync(join(dir, '..', 'uso.jsonl'), JSON.stringify({ t: new Date().toISOString(), papel: arg, devolvidas: achados.length, devolvidos: Math.ceil(saida.length / 4), base: Math.ceil(todas.length / 4) }) + '\n')
  } catch { /* sem permissão de escrita: segue sem registrar */ }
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
} else if (cmd === 'interface') {
  const aqui = dirname(fileURLToPath(import.meta.url))
  const papeis = ['analista', 'pm', 'po', 'sm', 'arquiteto', 'dados', 'ux', 'dev', 'qa', 'devops']
  const stacks = [...new Set(nos.flatMap(n => n.stack))]
  const dados = {
    script: 'node "' + (relative(process.cwd(), fileURLToPath(import.meta.url)) || 'grafo.mjs').replaceAll('\\', '/') + '"',
    nos: [
      ...nos.map(n => ({ id: n.id, grupo: n.status, rotulo: n.corpo.split('\n')[0].replace('# ', ''), origem: n.origem, texto: n.corpo.split('\n').slice(1).join('\n').replaceAll('**', '').trim() })),
      ...[...new Set([...papeis, ...nos.flatMap(n => n.papeis)])].map(p => ({ id: 'papel:' + p, grupo: 'papel', rotulo: p })),
      ...stacks.map(s => ({ id: 'stack:' + s, grupo: 'stack', rotulo: s })),
    ],
    arestas: nos.flatMap(n => [...n.papeis.map(p => ({ de: n.id, para: 'papel:' + p })), ...n.stack.map(s => ({ de: n.id, para: 'stack:' + s })), ...n.relacionadas.filter(r => nos.some(x => x.id === r)).map(r => ({ de: n.id, para: r }))]),
  }
  const saida = arg ? resolve(arg) : join(aqui, '..', 'grafo.html')
  const json = JSON.stringify(dados).replaceAll('<', '\\u003c')
  writeFileSync(saida, readFileSync(join(aqui, 'interface.html'), 'utf8').replace('/*DADOS*/null', () => json))
  console.log('Interface criada. Abra no navegador: ' + saida)
} else {
  console.error('Uso: consultar <papel> [stack] | listar | aprovar <id> | aposentar <id> | compilar | interface'); process.exit(1)
}
