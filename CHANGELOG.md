# Registro de mudanças

Para versões anteriores à 0.18.0, veja o histórico do Git.

## 0.24.1

- **`impeccable` e `taste-skill` agora são opcionais.** O plugin `gmk` não as declara mais como dependências: elas continuam no marketplace do kit como plugins à parte, e o instalador instala as que você escolher. No assistente há uma etapa nova, "Skills de design (opcionais)", que explica o que cada uma dá (`impeccable`: criticar, auditar e dar acabamento a telas de aplicação; `taste-skill`: sites e landing pages sem cara de template), o que custa (a `taste-skill` ocupa mais de 100 MB; a `impeccable` tem hooks próprios e baixa um executável na primeira execução) e quando vale pular (poupar armazenamento ou já ter as skills). O padrão é instalar as duas, que é o recomendado.
- Nova opção `--design=ambas|impeccable|taste-skill|nenhuma` para o modo sem perguntas (padrão `ambas`). Com `--plugin=manual` o instalador imprime os comandos opcionais; se uma skill falhar ao instalar, o `gmk` continua instalado e o instalador avisa o comando para tentar de novo.
- Os agentes `dev`, `qa` e `ux` dizem que as duas skills são opcionais e mandam usar a `frontend-design` quando elas não estiverem instaladas. É só um acréscimo de texto; os cenários da linha de base da 0.24.0 não mexem em tela.
- **Quem instalou a 0.23 ou a 0.24.0** continua com as duas skills; para tirá-las: `claude plugin uninstall impeccable@gmk-kit` e `claude plugin uninstall taste-skill@gmk-kit`.
- **Avaliador:** o `po` passou a poder rodar `node` (para o `grafo.mjs`), como o `qa` e o `dev`. Quando rodar de novo, o cenário do `po` não terá as mesmas ferramentas da linha de base da 0.24.0, que foi feita sem `Bash`. A pasta temporária do agente agora fica dentro da avaliação e é apagada com ela, então cópias de sondagem não sobram no computador. Nenhum agente foi ajustado para passar.
- Novos testes: instalação das skills de design (padrão, só uma, nenhuma, falha de uma delas, valor inválido), plugin sem dependências obrigatórias e a pasta temporária do avaliador.

## 0.24.0

- **Uma regra só para o limite de revisões:** o `qa` dizia "5 ciclos" e o `/gmk:ciclo` dizia 2 voltas. Agora todos dizem 2 voltas entre `dev` e `qa` (a implementação e uma correção); se a segunda revisão ainda falhar, para e leva a decisão ao usuário.
- **Regra das stories alinhada às fichas:** `gmk-stories.md` dizia que o `dev` marca só as caixas e a lista de arquivos, mas o `dev` também muda o status, o `Dev Agent Record` e o `Change Log`. A regra agora descreve o que o `dev` e o `qa` de fato editam e repete o limite de voltas. As cópias que o instalador faz em `.claude/rules/` vêm desse modelo.
- **Avaliação dos agentes (`npm run avaliar`):** três cenários com defeito plantado e critério de acerto objetivo: `po` diante de story com critérios que não dá para testar (deve dar NO-GO), `qa` diante de um bug de limite que os testes existentes não pegam (deve dar FAIL) e `dev` diante de story ambígua (deve parar e perguntar, sem escrever código). A entrada de cada cenário é copiada para uma pasta temporária e o gabarito fica fora dela, então o agente não o vê. **Chama o modelo e tem custo**, por isso não faz parte do `npm test`. Opções: `--cenario`, `--repeticoes`, `--modelo`, `--saida`.
- Novos testes (sem chamar o modelo): o corretor dos cenários, o isolamento do gabarito e a coerência entre as fichas, os comandos e as regras (74 testes no total).
- **Linha de base dos agentes atuais** (`avaliacao/linha-de-base-0.24.md`, uma rodada por cenário, modelo padrão, custo medido US$ 1,72): `po-story-vaga` acertou (NO-GO, Draft mantido, os três critérios vagos citados); `qa-bug-de-limite` acertou (FAIL, `src/desconto.mjs` e o limite de R$ 100 citados, código e testes intactos); `dev-story-ambigua` acertou (parou e perguntou quem é cliente antigo e qual o desconto, sem alterar arquivo). Nenhum agente foi ajustado nesta versão.
- Limites desta linha de base: é uma rodada só, então não mede variação (use `--repeticoes=3` para isso). Duas coisas apareceram nas respostas e ficam para uma versão futura: o `po` não conseguiu rodar o `grafo.mjs` por falta de permissão de execução no avaliador (o grafo não foi exercitado), e o `qa` criou a cópia de sondagem fora da pasta do projeto (na pasta temporária, que o avaliador apaga).

## 0.23.0

Correções antes do beta fechado. Instalações antigas continuam valendo: o bloco entre marcadores, `.agents/skills/gmk-*`, `.gmk/knowledge`, os comandos e as opções atuais seguem iguais.

**Perda de arquivos e segurança**
- Rodar o instalador de novo **não sobrescreve mais uma ficha `gmk-*` que você editou**: ele mantém, avisa e, com `--forcar`, troca guardando a sua em `SKILL.md.bak`. O kit passa a guardar em `.gmk/manifesto.json` o hash do que instalou, para saber distinguir ficha de versão antiga (atualiza sem aviso) de edição sua.
- `desinstalar` só apaga fichas `gmk-*` iguais ao que o kit gera. As editadas, e qualquer `gmk-*` que você criou, ficam e aparecem uma a uma em "Vai manter". Também apaga `.gmk/uso.jsonl` e o manifesto (a não ser que você use `--tudo`, que apaga tudo em `.gmk`), mantém `.gmk/knowledge` e lista o que sobrou em `.gmk/agora`.
- A Ágora **nunca executa** `.gmk/scripts/grafo.mjs` do projeto observado: usa o `grafo.mjs` do kit e lê só os dados de `.gmk/knowledge` (variável `GMK_CONHECIMENTO`).
- Falha ao montar o grafo não derruba mais a Ágora (antes podia terminar em `ERR_HTTP_HEADERS_SENT`): a rota responde erro 500 tratado e o servidor segue no ar.
- `agora` reescreve `.claude/settings.local.json` mantendo recuo, fim de linha e quebra final; grava a configuração antes de copiar os ganchos e desfaz tudo se a cópia falhar. A configuração de telemetria (`--otel`) também mantém a formatação. `agora --desligar` lista o que ficou em `.gmk/agora/`.
- O instalador avisa, antes de perguntar sobre o plugin, que ele traz `taste-skill` (mais de 100 MB) e `impeccable` (hooks próprios e um executável baixado na primeira execução).

**Opções, bloco de contexto e fichas**
- Opções desconhecidas, valores inválidos (`--plugin`, `--idioma`, `--ferramentas=` vazio), pasta de destino inexistente ou que é arquivo, e erros de permissão agora terminam com mensagem curta, código de saída 1 e **nada instalado**. `GMK_DEPURAR=1` mostra a pilha.
- O bloco de contexto preserva o fim de linha predominante (CRLF ou LF), recusa instalar se achar um marcador sem par (sem gravar nada), junta blocos duplicados em um só e avisa. O `desinstalar` trata os mesmos casos.
- As fichas instaladas fora do Claude Code não mandam mais usar `impeccable` ou `taste-skill` como se estivessem instaladas: dizem como obtê-las nos projetos originais.
- `guarda-push.mjs` não quebra com entrada vazia ou inválida.
- A detecção de stack lê as chaves de dependência quando o `package.json` é JSON válido, então um script que só cita `react` não vira "React".

**Grafo**
- Novo `grafo.mjs nova "<título>" --papeis=a,b [--stack=x] [--fazer=…] [--verificar=…]`: cria uma lição candidata com número novo, sem sobrescrever nenhuma.
- `consultar` mostra primeiro as lições da stack pedida e depois as mais recentes, e diz quantas aprovadas ficaram de fora quando passa de dez. Lição com cabeçalho inválido é ignorada com aviso em vez de quebrar o grafo.

**Instalador**
- Em cada pergunta, o número da opção (1 a 9) também escolhe, e no modo de múltipla escolha marca. Em terminal estreito as linhas são cortadas para não desalinhar o redesenho. `NO_COLOR` já era respeitado e agora é testado.
- O texto do modo de trabalho no arquivo de contexto diz a que modo dos agentes ele corresponde (assistido = `plano`, equilibrado = `interativo`, autônomo = `autônomo`).

**Testes e documentos**
- Suíte automática com o executor nativo do Node (`npm test`), sem dependências novas: instalador, desinstalador, hooks, grafo, stack e rotas da Ágora. CI em Windows, Linux e macOS com Node 18 e 22 (`.github/workflows/testes.yml`).
- `CONTRIBUTING.md`, `SECURITY.md`; README com o caminho de 10 minutos e a coluna "não testado ainda"; BETA.md com critérios de sucesso, perguntas de fechamento e os avisos novos; campo "Como você chamou o agente" no modelo de issue; `.gmk/` no `.gitignore`.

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
