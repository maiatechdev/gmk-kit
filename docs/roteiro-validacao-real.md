# Roteiro de validação real do GMK Kit e da Ágora

Objetivo: confirmar no seu uso real o que só foi testado com dados de demonstração.
Tempo estimado: 20 a 30 minutos. Use um projeto de teste (pode ser uma pasta nova com um `git init`), não um projeto importante.
Regra: se algo falhar, anote o comando, a mensagem de erro e o que apareceu na tela, e me mande. Não precisa tentar consertar.

## 0. Preparação

1. Instale e abra um projeto de teste:
   `mkdir teste-gmk && cd teste-gmk && git init`
2. Instale o kit:
   `npx github:maiatechdev/gmk-kit`
3. Confirme: `claude --version` e `node --version` (precisa de Node 18 ou mais).

## 1. Ágora abre e observa (hooks)

1. No projeto de teste: `npx github:maiatechdev/gmk-kit agora .`
2. Abra o endereço que o terminal mostrar (127.0.0.1:4477).
3. Em outro terminal, na mesma pasta, abra o Claude Code (`claude`) e peça algo simples: "liste os arquivos desta pasta e leia o README".
4. Esperado: os agentes aparecem no escritório e mudam de estado enquanto o Claude trabalha.
5. Anote: apareceu algo? O Claude ficou mais lento ou travou em algum momento? (Os hooks nunca devem bloquear.)

## 2. Chat da Ágora (`claude -p`)

1. Na Ágora, use o chat e peça: "o que tem nesta pasta?"
2. Esperado: o Logos responde, e a resposta chega aos poucos.
3. Peça algo que precisa de permissão, como "crie um arquivo teste.txt". Esperado: ele explica que não consegue editar (sem `--editar`).
4. Anote: respondeu? A resposta veio inteira? Houve erro de formato na tela?

## 3. Aprovar permissões pela tela

1. Pare a Ágora (Ctrl+C) e reinicie com: `npx github:maiatechdev/gmk-kit agora . --aprovar`
2. Abra o Claude Code em modo padrão: `claude --permission-mode default` (em modo automático ou liberando tudo ele nunca pede permissão, e nada chega à Ágora). Peça um comando que exija permissão, por exemplo: "rode `echo oi > teste.txt`" (leituras como `git status` são liberadas sozinhas e não servem de teste).
3. Esperado: o pedido aparece na Ágora com o comando completo e os botões Aprovar, Negar e Decidir no terminal.
4. Teste os quatro caminhos, um de cada vez:
   - Aprovar: o comando roda?
   - Negar: o Claude recebe a negativa?
   - Decidir no terminal: o terminal pergunta como sempre?
   - Não responder por 60 s: o terminal assume sozinho?
5. Anote o que não bater. Este é o teste mais importante do vídeo ("aprove pela tela").
6. Depois, abra a Ágora sem `--aprovar` e confirme que o terminal volta a perguntar normalmente.

## 4. Gastos com dados reais

1. Com a Ágora aberta, vá em Gastos.
2. Esperado: aparecem os seus tokens de hoje, por agente e por tarefa, a sugestão de modelo e o orçamento.
3. Compare um número com o que você sabe do uso real (por exemplo o total do mês no painel da Anthropic). Não precisa bater centavo, mas a ordem de grandeza deve ser a mesma.
4. Se aparecer vazio ou zerado, rode `ls ~/.claude/projects` e me diga se existem arquivos `.jsonl` lá, sem abrir ou colar o conteúdo.

## 5. Codex e Gemini (só se você usa)

1. Se tiver Codex CLI ou Gemini CLI instalado e já usado, abra Gastos e veja a seção "Outras ferramentas".
2. Esperado: tokens por dia, semana e mês.
3. Se não aparecer, me diga qual das duas ferramentas é e o resultado de `ls ~/.codex/sessions` ou `ls ~/.gemini/tmp` (só os nomes dos arquivos, sem o conteúdo).

## 6. OpenTelemetry (opcional)

1. Reinicie com: `npx github:maiatechdev/gmk-kit agora . --otel`
2. Abra uma sessão nova do Claude Code nessa pasta e faça 2 ou 3 pedidos.
3. Esperado: em Gastos aparece a seção "Custo informado pelo Claude Code", com valor em dólar.
4. Se não aparecer, me diga a versão do Claude Code (`claude --version`).
5. Para limpar no fim: `npx github:maiatechdev/gmk-kit agora . --desligar`

## 7. Limpeza

1. `npx github:maiatechdev/gmk-kit agora . --desligar` remove os hooks e a telemetria que a Ágora colocou.
2. Confirme que `.claude/settings.local.json` do projeto de teste não ficou com entradas da Ágora.

## O que me mandar

Uma lista curta, no formato: passo, passou ou falhou, e se falhou, a mensagem de erro ou um print. Não envie o conteúdo de conversas, chaves, e-mails ou o conteúdo de `.env`.
