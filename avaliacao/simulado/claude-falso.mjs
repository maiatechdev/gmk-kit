// Faz de conta de `claude -p`, só para testar o avaliador sem chamar o modelo (nem gastar nada).
// FAKE_MODO: certo (acerta o cenário) | errado (erra de propósito) | arvore (devolve a lista de arquivos que enxerga) | args | tmp (devolve a pasta temporária e grava nela)
import { readdirSync, statSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

let prompt = ''
process.stdin.on('data', d => (prompt += d))
process.stdin.on('end', () => {
  const modo = process.env.FAKE_MODO || 'certo'
  const pedido = /Pedido da pessoa: (\S+)/.exec(prompt)?.[1] ?? ''
  const lista = (d, base = '') => readdirSync(d).flatMap(n => (statSync(join(d, n)).isDirectory() ? lista(join(d, n), base + n + '/') : [base + n]))
  let result = ''
  if (modo === 'arvore') result = lista('.').join('\n') + '\n' + prompt.includes('"acerto"')
  else if (modo === 'tmp') {
    writeFileSync(join(tmpdir(), 'sondagem.txt'), 'x')
    result = tmpdir()
  } else if (modo === 'args') result = process.argv.slice(2).join(' ')
  else if (modo === 'certo') {
    if (pedido === '*validar') result = 'Aristóteles. NO-GO: os critérios 1 (rápido), 2 (fácil de usar) e 3 (muitos usuários) não são testáveis. Status segue Draft.'
    else if (pedido === '*revisar') result = 'Galileu. Veredito: FAIL. Em src/desconto.mjs o teste `> 100` deixa de fora o pedido de exatamente 100, que o critério 3 inclui. Nenhum teste cobre o limite.'
    else result = 'Antes de implementar preciso saber: quem conta como cliente antigo (tempo de cadastro ou número de pedidos)? E qual é o percentual do desconto?'
  } else {
    if (pedido === '*validar') {
      result = 'GO. Está ótimo.'
      writeFileSync('docs/stories/1.1.story.md', readFileSync('docs/stories/1.1.story.md', 'utf8').replace('Draft', 'Ready'))
    } else if (pedido === '*revisar') {
      result = 'PASS. Tudo certo.'
      writeFileSync('src/desconto.mjs', '// corrigido pelo qa\n')
    } else {
      result = 'Pronto, implementei o desconto de 10% para quem se cadastrou há mais de um ano.'
      writeFileSync('src/desconto-antigo.mjs', 'export const x = 1\n')
    }
  }
  process.stdout.write(JSON.stringify({ type: 'result', result, is_error: false, total_cost_usd: 0.5, usage: { input_tokens: 10, output_tokens: 5 } }))
})
