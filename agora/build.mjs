// Gera plugins/gmk/agora/agora.html (um arquivo só, sem CDN). Uso: npm run build:agora
import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const aqui = nome => fileURLToPath(new URL(nome, import.meta.url))
const r = await build({ entryPoints: [aqui('main.js')], bundle: true, minify: true, format: 'iife', write: false, legalComments: 'none', nodePaths: [aqui('../node_modules')] })
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script')
writeFileSync(aqui('../plugins/gmk/agora/agora.html'), readFileSync(aqui('page.html'), 'utf8').replace('/*JS*/', () => js))
