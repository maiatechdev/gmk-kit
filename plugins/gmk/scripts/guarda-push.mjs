// Pede confirmação do usuário antes de comandos que publicam.
let entrada = ''
process.stdin.on('data', d => (entrada += d)).on('end', () => {
  const comando = JSON.parse(entrada || '{}').tool_input?.command ?? ''
  if (/\bgit\b[^;&|]*\bpush\b|\bgh\s+pr\s+(create|merge)\b|\bgh\s+release\s+create\b/.test(comando)) {
    console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: 'Este comando publica no repositório remoto.' } }))
  }
})
