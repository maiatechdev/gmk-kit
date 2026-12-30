// Descobre a stack de um projeto pelos arquivos de manifesto. Lê só nomes de dependências.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const ler = (dir, arq) => {
  try { return readFileSync(join(dir, arq), 'utf8') } catch { return '' }
}
const lista = dir => {
  try { return readdirSync(dir) } catch { return [] }
}
const tem = (texto, nomes) => nomes.filter(n => new RegExp(`["'\\s=<>~^/]${n}["'\\s=<>~^@/:]`, 'i').test(texto))

const dependenciasDe = texto => {
  try {
    const p = JSON.parse(texto)
    return Object.keys({ ...p.dependencies, ...p.devDependencies, ...p.peerDependencies, ...p.optionalDependencies })
  } catch { return null }
}

// Devolve { rotulo, etiqueta } ou null. A etiqueta é a palavra que o grafo usa para filtrar lições.
export function detectarStack(dir) {
  const arquivos = lista(dir)
  const partes = []
  let etiqueta = ''

  if (arquivos.includes('package.json')) {
    const pkg = ler(dir, 'package.json')
    const nomes = ['next', 'react', 'vue', 'nuxt', 'svelte', '@angular/core', 'express', 'fastify', '@nestjs/core', 'vite', 'typescript', 'prisma', 'tailwindcss']
    // Com JSON válido, só contam as chaves de dependências (um script que cita "react" não é dependência); a busca por texto fica de reserva.
    const deps = dependenciasDe(pkg)
    const achados = deps ? nomes.filter(n => deps.includes(n)) : tem(pkg, nomes)
    partes.push(['Node.js', ...achados.map(n => ({ '@angular/core': 'Angular', '@nestjs/core': 'NestJS', next: 'Next.js', nuxt: 'Nuxt', vue: 'Vue', react: 'React', svelte: 'Svelte', express: 'Express', fastify: 'Fastify', vite: 'Vite', typescript: 'TypeScript', prisma: 'Prisma', tailwindcss: 'Tailwind' }[n] || n))].join(', '))
    etiqueta = 'node'
  }
  if (arquivos.some(f => /\.(csproj|sln|slnx)$/.test(f)) || arquivos.some(f => existsSync(join(dir, f)) && lista(join(dir, f)).some(g => g.endsWith('.csproj')))) {
    partes.push('.NET (C#)')
    etiqueta ||= 'dotnet'
  }
  const py = ['pyproject.toml', 'requirements.txt', 'Pipfile', 'setup.py'].filter(f => arquivos.includes(f))
  if (py.length) {
    const t = py.map(f => ler(dir, f)).join('\n')
    partes.push(['Python', ...tem(t, ['django', 'fastapi', 'flask', 'pytest', 'sqlalchemy']).map(n => n[0].toUpperCase() + n.slice(1))].join(', '))
    etiqueta ||= 'python'
  }
  if (arquivos.includes('go.mod')) { partes.push('Go'); etiqueta ||= 'go' }
  if (arquivos.includes('Cargo.toml')) { partes.push('Rust'); etiqueta ||= 'rust' }
  if (arquivos.some(f => ['pom.xml', 'build.gradle', 'build.gradle.kts'].includes(f))) {
    const t = ler(dir, 'pom.xml') + ler(dir, 'build.gradle') + ler(dir, 'build.gradle.kts')
    partes.push(/spring/i.test(t) ? 'Java, Spring' : 'Java')
    etiqueta ||= 'java'
  }
  if (arquivos.includes('composer.json')) { partes.push('PHP'); etiqueta ||= 'php' }
  if (arquivos.includes('Gemfile')) { partes.push('Ruby'); etiqueta ||= 'ruby' }
  if (arquivos.includes('pubspec.yaml')) { partes.push('Dart, Flutter'); etiqueta ||= 'dart' }

  return partes.length ? { rotulo: partes.join(' + '), etiqueta } : null
}
