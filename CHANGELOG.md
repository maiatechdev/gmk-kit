# Registro de mudanças

Para versões anteriores à 0.18.0, veja o histórico do Git.

## 0.22.1

- Ao fim do instalador, com o Claude Code escolhido, ele pergunta "Abrir a Ágora agora?" e, se sim, abre o escritório e o navegador: instalar e usar em um comando só. Sem perguntas, `--agora` faz o mesmo. `agora --navegador` abre o navegador por conta própria.
- Se o comando `claude` não estiver no PATH (por exemplo, quem usa só o app ou a extensão do editor), a Ágora avisa na página e no terminal que o chat precisa dele. O escritório e os eventos seguem funcionando.

## 0.22.0

- **Desinstalar:** `npx github:maiatechdev/gmk-kit desinstalar [pasta]` mostra o que removeria; com `--sim` remove os agentes e skills, o script do grafo, o bloco do GMK nos arquivos de contexto, as regras que continuam iguais ao modelo, os hooks da Ágora e o plugin do projeto. O que você alterou fica. As lições e aprovações em `.gmk/knowledge` ficam, a não ser com `--tudo`.
- Guia do testador beta (`BETA.md`), modelo de issue "Problema no beta" e seção de limites e privacidade no README.

## 0.21.1

- Título do instalador com letras mais grossas e as cores da identidade do kit (creme, dourado e cinza-azulado, com o verde-água só como detalhe). Antes o gradiente era colorido demais.

## 0.21.0

- O instalador ganhou mais opções, na ordem: **idioma** (Português, English ou Español), **tipo de projeto** (novo ou existente), ferramentas, stack, **modo de trabalho** (assistido, equilibrado ou autônomo) e, no Claude Code, plugin e **regras por tipo de arquivo**.
- O idioma traduz o instalador e registra no arquivo de contexto a língua em que os agentes respondem. Os arquivos dos agentes continuam em português.
- Em projeto existente, o contexto manda os agentes lerem o que já há e seguirem os padrões atuais. Em projeto novo, manda começar pelo analista ou pelo PM.
- O modo de trabalho vai para o arquivo de contexto como instrução escrita. A confirmação antes de publicar vale nos três modos.
- Novo título "GMK" em pixels, com um filósofo ao lado e os nomes do time.
- Novas opções para uso sem perguntas: `--idioma`, `--tipo`, `--modo` e `--regras`.

## 0.20.0

- **Instalação em um comando:** `npx github:maiatechdev/gmk-kit` abre um assistente com caixas de seleção (setas, Espaço e Enter), sem dependências.
- Pergunta quais ferramentas de IA você usa e se o projeto já tem stack. A stack é detectada pelos arquivos (`package.json`, `.csproj`, `pyproject.toml`, `go.mod` e parecidos). Você confirma, descreve a sua ou deixa o arquiteto propor.
- Para o Claude Code, instala o plugin neste projeto ou para todos os seus projetos, ou só mostra os comandos.
- A stack vai para um bloco entre marcadores `GMK:INÍCIO` e `GMK:FIM` no `CLAUDE.md`, `AGENTS.md` ou `GEMINI.md`. Rodar de novo troca só o bloco.
- Sem terminal interativo, ou com `--ferramentas`, `--stack`, `--plugin` e `--sim`, nada é perguntado. Sem opções, o comportamento antigo continua.

## 0.19.0

- **Chat da Ágora com um processo só:** o `claude` fica vivo entre as mensagens, em vez de abrir um processo por mensagem. O papel e o estilo vão só na primeira mensagem. O processo reinicia, retomando a sessão, quando muda o modo, o modelo ou o agente, e depois de 10 minutos parado (`GMK_AGORA_OCIOSO`). Se a versão do Claude Code não aceitar o modo, volta sozinho a uma chamada por mensagem (`GMK_AGORA_PERSISTENTE=0` força isso). Na prática, as respostas ficaram bem mais rápidas.
- **Modelo do chat:** seletor com Sonnet (padrão), Haiku, Opus ou o padrão do Claude Code, também por `GMK_AGORA_MODELO`. Vale para a próxima mensagem e para os subagentes. A economia não foi medida.
- **Custo por agente nomeado:** o Claude Code informa o custo dos subagentes como "Custom". A Ágora agora registra o fim de cada chamada de agente e divide esse custo entre os agentes pelo horário em que trabalharam. É uma estimativa, e o painel Gastos avisa quanto foi dividido assim. Chamadas registradas antes dessa versão ficam como "Custom".

## 0.18.0

- Comando `/gmk:ciclo`: o ciclo da story, com laço entre dev e QA.
- Comando `/gmk:regras` e três modelos de regras por tipo de arquivo (testes, stories e segredos), que só entram no contexto quando um arquivo correspondente é lido ou editado.
- Proteção de arquivos por hook, que nunca bloqueia o Claude por falha própria.
- Constituição enxuta, com bloqueios, nos dez agentes.
- Regra "Quanto do time chamar", baseada em dois testes medidos (veja o README): chamar mais agentes não melhorou o resultado e custou 3,6 a 8,2 vezes mais.
