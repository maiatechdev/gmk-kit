// Uso: grafo.mjs consultar <papel> [stack] | listar | nova <título> --papeis=a,b [--stack=x] [--origem=texto] [--fazer=texto] [--verificar=texto] | aprovar <id> | aposentar <id> | compilar | interface [arquivo]
// Os dados ficam em GMK_CONHECIMENTO, se definida (a Ágora aponta para .gmk/knowledge do projeto), ou na pasta knowledge ao lado do script.
import { appendFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = process.env.GMK_CONHECIMENTO ? resolve(process.env.GMK_CONHECIMENTO) : join(dirname(fileURLToPath(import.meta.url)), '..', 'knowledge')
const PAPEIS = ['analista', 'pm', 'po', 'sm', 'arquiteto', 'dados', 'ux', 'dev', 'qa', 'devops']
const [cmd, arg, stack] = process.argv.slice(2)
// Quem só cria uma lição não precisa que a pasta já exista.
if (cmd === 'nova') mkdirSync(dir, { recursive: true })
const nos = readdirSync(dir).filter(f => f.endsWith('.md')).sort().flatMap(f => {
  const texto = readFileSync(join(dir, f), 'utf8').replace(/\r\n/g, '\n')
  const partes = texto.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)
  // Arquivo sem cabeçalho válido não derruba o grafo: é pulado, com aviso.
  if (!partes) { console.error(`Aviso: ${f} não tem cabeçalho válido e foi ignorado.`); return [] }
  const [, cab, corpo] = partes
  const meta = Object.fromEntries(cab.split('\n').map(l => {
    const i = l.indexOf(':'); return [l.slice(0, i), l.slice(i + 1).trim()]
  }))
  for (const k of ['papeis', 'stack', 'relacionadas']) meta[k] = (meta[k] || '').replace(/[[\]]/g, '').split(',').map(s => s.trim()).filter(Boolean)
  return [{ ...meta, corpo: corpo.trim(), arquivo: join(dir, f), texto }]
})

if (cmd === 'consultar') {
  // As da stack pedida vêm antes das gerais; dentro de cada grupo, as mais recentes (número maior) primeiro.
  const cabem = nos.filter(n => n.status === 'aprovada' && n.papeis.includes(arg) && (!n.stack.length || n.stack.includes(stack)))
    .sort((a, b) => (b.stack.length > 0) - (a.stack.length > 0) || b.id.localeCompare(a.id))
  const achados = cabem.slice(0, 10)
  const resto = cabem.length - achados.length
  const saida = (achados.map(n => `[${n.id}] ${n.corpo}`).join('\n\n') || 'Nenhuma regra aprovada para este papel.') +
    (resto ? `\n\n(Mais ${resto} lição(ões) aprovada(s) deste papel não foram mostradas; use \`listar\` para ver todas.)` : '')
  console.log(saida)
  // Registro local (só números) para a Ágora estimar quanto contexto o grafo poupou. Nunca bloqueia a consulta.
  try {
    const todas = nos.filter(n => n.status === 'aprovada').map(n => `[${n.id}] ${n.corpo}`).join('\n\n')
    appendFileSync(join(dir, '..', 'uso.jsonl'), JSON.stringify({ t: new Date().toISOString(), papel: arg, devolvidas: achados.length, devolvidos: Math.ceil(saida.length / 4), base: Math.ceil(todas.length / 4) }) + '\n')
  } catch { /* sem permissão de escrita: segue sem registrar */ }
} else if (cmd === 'listar') {
  for (const n of nos) console.log(`${n.id}  ${n.status.padEnd(10)} ${n.corpo.split('\n')[0].replace('# ', '')}`)
} else if (cmd === 'nova') {
  // Cria uma lição candidata com cabeçalho válido, sem sobrescrever nenhuma existente. Quem aprova é a pessoa (aprovar <id> ou a Ágora).
  const opcoes = Object.fromEntries(process.argv.slice(3).filter(a => a.startsWith('--') && a.includes('=')).map(a => [a.slice(2, a.indexOf('=')), a.slice(a.indexOf('=') + 1)]))
  const titulo = (process.argv.slice(3).find(a => !a.startsWith('--')) || '').replace(/\s+/g, ' ').trim()
  const lista = v => (v || '').split(',').map(x => x.trim()).filter(Boolean)
  const papeis = lista(opcoes.papeis)
  const um = v => (v || '').replace(/\s+/g, ' ').trim()
  if (!titulo) { console.error('Informe o título: nova "Título da lição" --papeis=dev,qa'); process.exit(1) }
  if (!papeis.length || papeis.some(p => !PAPEIS.includes(p))) { console.error('Informe --papeis=a,b com papéis válidos: ' + PAPEIS.join(', ')); process.exit(1) }
  const stacks = lista(opcoes.stack)
  const regra = [um(opcoes.fazer) && `**Fazer:** ${um(opcoes.fazer)}`, um(opcoes.verificar) && `**Verificar:** ${um(opcoes.verificar)}`].filter(Boolean).join(' ')
  const corpo = [`# ${titulo}`, ...(um(opcoes.texto) ? ['', um(opcoes.texto)] : []), ...(regra ? [regra] : [])].join('\n')
  let numero = Math.max(0, ...nos.map(n => Number(/\d+$/.exec(n.id)?.[0]) || 0), ...readdirSync(dir).map(f => Number(/^licao-(\d+)\.md$/.exec(f)?.[1]) || 0)) + 1
  for (;;) {
    const id = 'licao-' + String(numero).padStart(4, '0')
    const cab = `---\nid: ${id}\ntipo: licao\nstatus: candidata\npapeis: [${papeis.join(', ')}]\nstack: [${stacks.join(', ')}]\norigem: ${um(opcoes.origem) || 'proposta no projeto'}\n---\n`
    try {
      writeFileSync(join(dir, id + '.md'), cab + corpo + '\n', { flag: 'wx' })
      console.log(`${id}: candidata criada em ${join(dir, id + '.md')}. Para aprovar: grafo.mjs aprovar ${id}`)
      break
    } catch (e) {
      if (e.code !== 'EEXIST') throw e
      numero++
    }
  }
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
  console.error('Uso: consultar <papel> [stack] | listar | nova <título> --papeis=a,b | aprovar <id> | aposentar <id> | compilar | interface'); process.exit(1)
}
