// Remove o que o instalador do GMK Kit colocou no projeto. Sem --sim, só mostra o que removeria.
import { existsSync, readdirSync, readFileSync, rmdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { escolher, interativo, quadro, forte, dim, definirIdioma } from './assistente.mjs'
import { criarD } from './textos.mjs'
import { INICIO, localizar, remover } from './bloco.mjs'
import { fichasGeradas, lerManifesto, sha } from './fichas.mjs'
const CONTEXTOS = ['CLAUDE.md', 'AGENTS.md', 'GEMINI.md']

const ler = f => { try { return readFileSync(f, 'utf8') } catch { return null } }

// Duas pastas são iguais se têm os mesmos arquivos com os mesmos bytes.
function iguais(a, b) {
  try {
    const sa = statSync(a), sb = statSync(b)
    if (sa.isFile() !== sb.isFile()) return false
    if (sa.isFile()) return readFileSync(a).equals(readFileSync(b))
    const na = readdirSync(a).sort(), nb = readdirSync(b).sort()
    return na.length === nb.length && na.every((n, i) => n === nb[i] && iguais(join(a, n), join(b, n)))
  } catch { return false }
}

// O idioma gravado no bloco de contexto, para falar na mesma língua da instalação.
function idiomaGravado(destino) {
  for (const arq of CONTEXTOS) {
    const t = ler(join(destino, arq))
    if (t?.includes(INICIO)) return /^Language:/m.test(t) ? 'en' : /^Idioma: responda y/m.test(t) ? 'es' : 'pt'
  }
  return 'pt'
}

export async function desinstalar({ destino, origem, sim, tudo, idioma }) {
  const lang = idioma || idiomaGravado(destino)
  definirIdioma(lang)
  const d = criarD(lang)
  const itens = []
  const mantidos = []

  // Agentes e skills de .agents/skills. Só sai a ficha gmk-* idêntica à que o kit gera (ou à que ele gravou antes);
  // ficha editada ou skill sua com o prefixo gmk- fica, e é citada uma a uma. As extras só saem se iguais às do kit.
  const skills = join(destino, '.agents', 'skills')
  const fichas = fichasGeradas(origem)
  const manifesto = lerManifesto(destino)
  const dosAgentes = []
  for (const n of existsSync(skills) ? readdirSync(skills).filter(n => n.startsWith('gmk-')) : []) {
    const pasta = join(skills, n)
    const conteudo = ler(join(pasta, 'SKILL.md'))
    if (conteudo === null) continue
    const papel = n.slice(4)
    const soFicha = readdirSync(pasta).length === 1
    const doKit = fichas[papel] && (conteudo.replace(/\r\n/g, '\n') === fichas[papel] || sha(conteudo) === manifesto.fichas?.[n])
    if (doKit && soFicha) dosAgentes.push(n)
    else mantidos.push(fichas[papel] ? d.manterAlterada(`.agents/skills/${n}`) : d.manterSua(`.agents/skills/${n}`))
  }
  const extras = []
  for (const nome of existsSync(join(origem, 'skills')) ? readdirSync(join(origem, 'skills')) : []) {
    if (!existsSync(join(skills, nome))) continue
    if (iguais(join(skills, nome), join(origem, 'skills', nome))) extras.push(nome)
    else mantidos.push(d.manterAlterada(`.agents/skills/${nome}`))
  }
  if (dosAgentes.length + extras.length) {
    itens.push({ texto: d.skills(dosAgentes.length + extras.length), fazer: () => [...dosAgentes, ...extras].forEach(n => rmSync(join(skills, n), { recursive: true, force: true })) })
  }

  // Grafo: o script sai; as lições (e as aprovações) ficam, a não ser com --tudo.
  const gmk = join(destino, '.gmk')
  if (tudo && existsSync(gmk)) itens.push({ texto: d.tudo, fazer: () => rmSync(gmk, { recursive: true, force: true }) })
  else {
    if (existsSync(join(gmk, 'scripts'))) itens.push({ texto: d.scripts, fazer: () => rmSync(join(gmk, 'scripts'), { recursive: true, force: true }) })
    const registros = ['uso.jsonl', 'manifesto.json'].filter(f => existsSync(join(gmk, f)))
    if (registros.length) itens.push({ texto: d.registros(registros.map(f => '.gmk/' + f).join(', ')), fazer: () => registros.forEach(f => rmSync(join(gmk, f), { force: true })) })
    if (existsSync(join(gmk, 'knowledge'))) mantidos.push(d.manterConhecimento)
    if (existsSync(join(gmk, 'agora'))) mantidos.push(d.manterAgora)
  }

  // Bloco de contexto: tira só o que está entre os marcadores, no texto original (fim de linha e o resto do arquivo ficam).
  for (const arq of CONTEXTOS) {
    const caminho = join(destino, arq)
    const t = ler(caminho)
    if (!t) continue
    const { blocos, orfaos } = localizar(t)
    if (orfaos) mantidos.push(d.manterOrfao(arq))
    if (!blocos.length) continue
    itens.push({
      texto: d.bloco(arq),
      fazer: () => {
        const novo = remover(t)
        if (!novo) rmSync(caminho, { force: true })
        else writeFileSync(caminho, novo)
      }
    })
  }

  // Regras por tipo de arquivo: só as que continuam iguais ao modelo.
  const regras = join(destino, '.claude', 'rules')
  const iguaisRegras = []
  for (const arq of existsSync(join(origem, 'regras')) ? readdirSync(join(origem, 'regras')) : []) {
    if (!existsSync(join(regras, arq))) continue
    if (iguais(join(regras, arq), join(origem, 'regras', arq))) iguaisRegras.push(arq)
    else mantidos.push(d.manterAlterada(`.claude/rules/${arq}`))
  }
  if (iguaisRegras.length) itens.push({ texto: d.regras(iguaisRegras.length), fazer: () => iguaisRegras.forEach(a => rmSync(join(regras, a), { force: true })) })

  // Hooks da Ágora.
  const local = ler(join(destino, '.claude', 'settings.local.json'))
  if (local && /gancho\.mjs|gmk/i.test(local)) {
    itens.push({
      texto: d.hooks,
      fazer: async () => {
        const { agora } = await import('../plugins/gmk/agora/servidor.mjs')
        agora([destino, '--desligar'])
      }
    })
  }

  // Plugin do Claude Code instalado neste projeto.
  const cfg = ler(join(destino, '.claude', 'settings.json'))
  const plugin = Boolean(cfg && /gmk@gmk-kit/.test(cfg))
  if (plugin) {
    itens.push({
      texto: d.plugin,
      fazer: () => {
        const r = spawnSync('claude', ['plugin', 'uninstall', 'gmk@gmk-kit', '--scope', 'project'], { cwd: destino, stdio: 'inherit', shell: process.platform === 'win32' })
        if (r.error || r.status !== 0) console.log(`\n  ${d.pluginManual}\n    claude plugin uninstall gmk@gmk-kit --scope project`)
      }
    })
  }

  console.log()
  if (!itens.length) {
    console.log('  ' + d.nada)
    if (mantidos.length) quadro(d.titulo, [forte(d.mantido), ...mantidos.map(m => '  • ' + dim(m))])
    return
  }
  quadro(d.titulo, [forte(d.vaiRemover), ...itens.map(i => '  • ' + i.texto), ...(mantidos.length ? ['', forte(d.mantido), ...mantidos.map(m => '  • ' + dim(m))] : [])])

  if (!sim) {
    if (!interativo()) return console.log('\n  ' + d.simulacao)
    const ok = await escolher(d.confirmar, [{ valor: true, rotulo: d.sim }, { valor: false, rotulo: d.cancelar }])
    if (!ok) return console.log('  ' + d.cancelado)
  }
  for (const i of itens) await i.fazer()
  // Pastas que ficaram vazias saem também; as com conteúdo seu não são tocadas.
  for (const p of [skills, join(destino, '.agents'), regras]) { try { rmdirSync(p) } catch { /* não está vazia ou não existe */ } }
  console.log(`\n  ${d.feito}`)
  console.log(`  ${dim(d.pluginUsuario)}`)
  if (plugin) console.log(`  ${dim(d.pluginResto)}`)
}
