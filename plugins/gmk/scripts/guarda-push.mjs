// Pede confirmação do usuário antes de comandos que publicam.
// Se algo der errado aqui (entrada que não é JSON, por exemplo), não faz nada: o hook nunca trava a sessão.
let entrada = ''
process.stdin.on('error', () => {}).on('data', d => (entrada += d)).on('end', () => {
  try {
    const comando = JSON.parse(entrada || '{}').tool_input?.command ?? ''
    if (typeof comando === 'string' && /\bgit\b[^;&|]*\bpush\b|\bgh\s+pr\s+(create|merge)\b|\bgh\s+release\s+create\b/.test(comando)) {
      console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: 'Este comando publica no repositório remoto.' } }))
    }
  } catch { /* entrada inválida: segue sem perguntar */ }
})
