<p align="center">
  <img src="assets/banner.svg" alt="GMK Kit: dez agentes para Claude Code, Codex, Cursor, GitHub Copilot, Antigravity, Gemini CLI e OpenCode" width="100%">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/licen%C3%A7a-MIT-e0b15a" alt="Licença MIT">
  <img src="https://img.shields.io/badge/Agent%20Skills-compat%C3%ADvel-5fc4b8" alt="Formato Agent Skills">
  <img src="https://img.shields.io/badge/vers%C3%A3o-0.24.1-181f35" alt="Versão 0.24.1">
  <img src="https://img.shields.io/badge/idioma-pt--BR-181f35" alt="Em português">
</p>

<p align="center">
  <b>Um time completo, com papéis claros, um ciclo de entrega e uma memória de boas práticas.</b><br>
  Funciona com o assistente de código que você já usa.<br>
  <a href="#instalação">Instalação</a> ·
  <a href="#o-time">O time</a> ·
  <a href="#como-o-trabalho-anda">Fluxo</a> ·
  <a href="#grafo-de-práticas">Grafo</a> ·
  <a href="#skills">Skills</a>
</p>

---

## Por que existe

Pedir tudo a um único assistente mistura decisão de produto, código e revisão na mesma conversa. No GMK Kit cada papel tem o que é seu, o que **não** é seu, seus comandos e para quem passar o trabalho. Quem escreve a story não é quem a valida, e quem implementa não é quem aprova.

## Instalação

### Em 10 minutos, em 3 passos

1. **Instale** na pasta do seu projeto (Node.js 18+ e Git). Durante o beta, use a versão fixada:
   ```bash
   npx github:maiatechdev/gmk-kit#v0.24.1
   ```
2. **Responda** ao assistente (idioma, tipo de projeto, ferramentas, stack e modo de trabalho). Se escolher o Claude Code, ele oferece abrir a Ágora no fim.
3. **Chame um agente** com a frase da tabela abaixo para a sua ferramenta e peça uma tarefa pequena.

Durante a janela do beta, a versão indicada acima não muda. Correções saem em uma tag nova, e o aviso vem pelo guia do testador. Está testando? Leia o [BETA.md](BETA.md): ele diz o que conferir e como reportar.

O caminho mais curto é um comando só, que pergunta a ferramenta, o idioma, a stack e o modo de trabalho (veja [Instalação em um comando](#instalação-em-um-comando)). O modelo (Claude, GPT, Gemini e outros) é o que a ferramenta estiver usando.

| Ferramenta | Como instalar | Como chamar um agente | Uso dos agentes |
|---|---|---|---|
| Codex | `npx github:maiatechdev/gmk-kit` | `$gmk-sm` | não testado ainda |
| Cursor (Grok Build) | `npx github:maiatechdev/gmk-kit` | `/gmk-sm` | não testado ainda |
| GitHub Copilot | `npx github:maiatechdev/gmk-kit` | peça a skill `gmk-sm` | não testado ainda |
| Antigravity | `npx github:maiatechdev/gmk-kit` | peça a skill `gmk-sm` | não testado ainda |
| Gemini CLI | `npx github:maiatechdev/gmk-kit` | peça a skill `gmk-sm` | não testado ainda |
| OpenCode | `npx github:maiatechdev/gmk-kit` | peça a skill `gmk-sm` | não testado ainda |
| Claude Code | `npx github:maiatechdev/gmk-kit` ou plugin (abaixo) | `/gmk:sm` | testado |

Nas ferramentas marcadas "não testado ainda", só a instalação dos arquivos foi conferida. Se você usa uma delas, o [BETA.md](BETA.md) pede três confirmações: se a ferramenta achou a skill, se o comando de chamada funcionou e se o grafo respondeu.

### Instalação em um comando

Na pasta do seu projeto (precisa do Node.js 18+):

```bash
npx github:maiatechdev/gmk-kit
```

Um assistente abre no terminal, com o título do kit e caixas de seleção:

1. **Idioma:** Português, English ou Español. Vale para o instalador e para a língua em que os agentes respondem (os arquivos do kit continuam em português).
2. **Tipo de projeto:** novo ou existente. Em projeto existente, os agentes leem o que já há e seguem os padrões atuais, e o arquiteto pode mapear o sistema antes de mudar código.
3. **Ferramentas:** marque as que você usa (Claude Code, Codex, Cursor, GitHub Copilot, Antigravity, Gemini CLI, OpenCode). Pode marcar mais de uma.
4. **Stack:** o assistente lê os arquivos de projeto (`package.json`, `.csproj`, `pyproject.toml`, `go.mod` e parecidos) e propõe a que achou. Você pode confirmar, descrever a sua ou **deixar os agentes decidirem**: nesse caso o arquiteto propõe duas ou três opções, registra a escolhida em `docs/adr/` e espera a sua aprovação.
5. **Modo de trabalho:** assistido (pedem aprovação a cada etapa do ciclo), equilibrado (padrão: fazem o rotineiro e perguntam nas decisões) ou autônomo (seguem o ciclo e só param em decisões e antes de publicar). A confirmação antes de publicar vale nos três. Nos comandos dos agentes os mesmos modos se chamam `plano`, `interativo` e `autônomo`, nessa ordem.
6. **Claude Code:** instala o plugin neste projeto, para todos os seus projetos ou só mostra os comandos, e copia as regras por tipo de arquivo para `.claude/rules/`.

O resultado: os agentes em `.agents/skills/` (formato Agent Skills) e o grafo em `.gmk/` para as ferramentas que não são o Claude Code, o plugin no Claude Code, e um bloco no arquivo de contexto de cada ferramenta (`CLAUDE.md`, `AGENTS.md` ou `GEMINI.md`) com o idioma, o tipo de projeto, a stack e o modo. O bloco fica entre marcadores `GMK:INÍCIO` e `GMK:FIM`: rodar de novo troca só ele e não mexe no resto do arquivo.

Sem terminal interativo (scripts, CI), use opções e nada é perguntado:

```bash
npx github:maiatechdev/gmk-kit . --ferramentas=codex,gemini --idioma=en --tipo=existente --stack=auto --modo=equilibrado
```

`--stack` aceita `auto`, `decidir` ou o texto da stack; `--plugin=projeto|usuario|manual`, `--regras` e `--agora` (abre a Ágora e o navegador ao terminar) valem para o Claude Code. No assistente, com o Claude Code escolhido, a última pergunta é se você quer abrir a Ágora na hora. `--ajuda` lista tudo. Sem `--ferramentas`, o comportamento antigo continua: instala os agentes em `.agents/skills/`.

Depois peça, por exemplo:

```text
use a skill gmk-sm para rascunhar uma lista de tarefas com criar, concluir e excluir
```

### No Claude Code

```bash
claude plugin marketplace add maiatechdev/gmk-kit
claude plugin install gmk@gmk-kit
```

> As skills de design `impeccable` e `taste-skill` são **opcionais**. O instalador explica o que cada uma dá e pergunta se você quer (`--design=ambas|impeccable|taste-skill|nenhuma`; o padrão é `ambas`, que é o recomendado). Só vale pular para poupar armazenamento (a `taste-skill` ocupa mais de 100 MB; a `impeccable` tem hooks próprios e baixa um executável na primeira execução) ou se você já as tem. Sem elas, os agentes usam a `frontend-design`, que já vem no kit.

### O que muda entre um e outro

| | Claude Code | Demais ferramentas |
|---|---|---|
| Os dez agentes e o grafo | sim | sim |
| `startup-founder` e `frontend-design` | sim | sim |
| `impeccable` e `taste-skill` | opcionais: o instalador pergunta | instale pelos projetos originais |
| Agente em contexto separado | sim | depende da ferramenta |
| Confirmação automática antes de publicar | sim | não: vale a regra escrita no agente |
| Comando `/gmk:ciclo` | sim | não |
| Regras por tipo de arquivo (`/gmk:regras`) | sim | não |
| Proteção de arquivos | sim | não: vale a constituição escrita no agente |

O kit precisa de acesso aos arquivos do projeto, então não funciona em um chat comum. O assistente de instalação foi testado no Windows com o Claude Code. Para as demais ferramentas, a instalação dos arquivos foi verificada, mas o uso dos agentes dentro de cada uma ainda não foi testado. A suíte de testes automáticos (`npm test`) cobre o instalador, o desinstalador, os hooks, o grafo e as rotas da Ágora, e roda no CI em Windows, Linux e macOS com Node 18 e 22. Se algo falhar, abra uma issue.

## O time

<p align="center">
  <img src="assets/agentes.svg" alt="Os dez agentes: Sócrates (analista), Platão (PM), Aristóteles (PO), Zenão (SM), Pitágoras (arquiteto), Kepler (dados), Epicuro (UX), Arquimedes (dev), Galileu (QA) e Heráclito (DevOps)" width="100%">
</p>

| Agente | Nome | Papel | Exemplo |
|---|---|---|---|
| `gmk-analista` | Sócrates | Pesquisar e descobrir | `*ajuda` |
| `gmk-pm` | Platão | Definir produto, PRD e epics | `*ajuda` |
| `gmk-po` | Aristóteles | Validar story e cuidar do backlog | `*ajuda` |
| `gmk-sm` | Zenão | Escrever a story | `*rascunhar` |
| `gmk-arquiteto` | Pitágoras | Desenhar a arquitetura | `*ajuda` |
| `gmk-dados` | Kepler | Modelar e operar dados | `*ajuda` |
| `gmk-ux` | Epicuro | Desenhar a experiência | `*tokens` |
| `gmk-dev` | Arquimedes | Implementar uma story | `*desenvolver 1.2` |
| `gmk-qa` | Galileu | Revisar e emitir o veredito | `*revisar 1.2` |
| `gmk-devops` | Heráclito | Publicar com autorização | `*ajuda` |

`*ajuda` mostra os comandos de cada agente.

## Como o trabalho anda

<p align="center">
  <img src="assets/ciclo.svg" alt="Fluxo: analista, PM e arquiteto planejam; SM, PO, dev, QA e DevOps entregam uma story por vez" width="100%">
</p>

Para rodar o ciclo inteiro de uma story com um pedido só, use `/gmk:ciclo 1.2` (só no plugin do Claude Code): ele valida com o `po`, implementa com o `dev`, revisa com o `qa` e fecha com o `po`, com no máximo 2 voltas entre `dev` e `qa`. Se o `qa` só deixar ressalvas que o código não resolve, o ciclo pergunta uma vez e, aceitas as ressalvas, fecha sem outra volta. Ele recomeça de onde a story parou e não faz commit nem push. Para tarefa pequena, veja [Quanto do time chamar](#quanto-do-time-chamar).

`/gmk:regras` copia para `.claude/rules/` do projeto três regras curtas (testes, stories e segredos). Cada uma só entra no contexto quando um arquivo do tipo correspondente é lido ou editado, então não pesa nas demais conversas. Nunca sobrescreve um arquivo seu. O plugin não consegue entregar esse tipo de regra por conta própria, por isso o comando.

Pedido pequeno pode começar direto no `sm`. A story passa por `Draft` → `Ready` → `InProgress` → `InReview` → `Done`, e o `qa` a devolve para `InProgress` quando há o que corrigir.

No plugin do Claude Code, um hook também pede sua confirmação antes de `git push`, criação ou merge de PR e release.

### Constituição

Seis regras curtas valem para todos os agentes, e estão escritas na ficha de cada um:

| # | Regra | Como é garantida |
|---|---|---|
| 1 | Quem faz não aprova | Papéis separados; o `qa` revisa em conversa independente |
| 2 | A story manda | Só o `sm` muda requisito; o `po` valida |
| 3 | Nada está pronto sem ter sido executado | O `qa` confere a evidência |
| 4 | Sem invenção | O `qa` confere o que ficou sem verificação |
| 5 | Só o necessário | Barreira automática contra descuido para arquivos protegidos (veja abaixo) |
| 6 | Publicar é do usuário | **Automática**: o hook pede confirmação antes de `git push`, PR e release |

As regras 1 a 4 dependem do próprio agente e da revisão; só as 5 e 6 têm bloqueio automático, e ele pega o descuido, não quem quer contornar.

#### Proteção de arquivos

No plugin do Claude Code, um hook confere o caminho antes de qualquer escrita ou edição. Por padrão ele **barra** `.claude/settings*.json`, a pasta `.git`, arquivos `.env` (menos `.env.example`), chaves `.pem` e `.key` e o próprio `.gmk/protecao.json`, e **pergunta** antes de mexer em arquivos de dependências travadas (`package-lock.json`, `yarn.lock` e parecidos). O hook compara só o nome do caminho, nunca lê o conteúdo dos arquivos, e se falhar não faz nada, para não travar a sessão. Também olha os comandos de terminal (Bash e PowerShell): se um comando escreve num caminho protegido (por exemplo `echo x > .env` ou `cp .env.example .env`), ou lê um segredo (`cat .env`), ele é barrado. É uma barreira contra descuido, não contra intenção: um script que monte o caminho por conta própria passa.

Para ajustar, crie `.gmk/protecao.json` (só você deve editar este arquivo; o agente não consegue):

```json
{ "liberar": [".env.local"], "proteger": ["src/legado/**"], "perguntar": ["docs/contrato.md"] }
```

`liberar` tira um caminho da proteção, `proteger` bloqueia e `perguntar` pede confirmação. Com `"usarPadrao": false` a lista padrão deixa de valer. Os caminhos aceitam `*` e `**`.

### Quanto do time chamar

Chamar mais agentes não melhorou o resultado nas duas tarefas medidas e custou muito mais. Primeiro teste, com uma tarefa pequena (exportar o histórico de uma calculadora em CSV, com testes), repetido três vezes por variante:

| Fluxo | Custo médio | Nota média (0 a 100) |
|---|---|---|
| Um agente só, sem subagentes | R$ 3,14 | 92 |
| Só `dev` e `qa` | R$ 8,38 (2,7 vezes) | 91 |
| Time completo, do `analista` ao `qa` | R$ 20,34 (6,5 vezes) | 90 |
| Story pronta e `/gmk:ciclo` (uma execução) | R$ 27,88 (8,9 vezes) | 87 |

O `/gmk:ciclo` foi medido duas vezes na mesma tarefa. A primeira custou R$ 43,00 no total: o `qa` deu ressalvas que o código não resolve, e o ciclo abriu uma segunda volta que não mudou o resultado. Depois de ajustar o comando (as ressalvas viram uma única pergunta e, aceitas, fecham a story), o ciclo em si caiu de R$ 34,82 para R$ 13,91, em 11 minutos e uma volta. Escrever e validar a story custou R$ 8,18 e R$ 13,97 nas duas execuções, e foi a parte mais cara da segunda. São duas execuções, então servem de ordem de grandeza, não de média.

A fase da story foi mantida como está, mesmo cara: foi nela que o `po` abriu o arquivo no Excel e viu que `6 / 3` vira uma data, um erro que passaria despercebido numa validação só de leitura.

Segundo teste, com uma tarefa média e deixada em aberto de propósito: aceitar expressões como `2 + 3 * (4 - 1)` e salvar e carregar o histórico em arquivo. Só os nomes dos três métodos foram fixados. O resultado foi corrigido por 32 testes escondidos, que os agentes não viam, e as rodadas foram feitas em sessões novas, três por variante:

| Fluxo | Custo médio | Acertos nos 32 testes escondidos | Nota média (0 a 100) |
|---|---|---|---|
| Um agente só, sem subagentes | R$ 4,30 | 32 nas 3 rodadas | 94 |
| Só `dev` e `qa` | R$ 15,33 (3,6 vezes) | 32 nas 3 rodadas | 95 |
| Time completo, do `analista` ao `qa` | R$ 35,44 (8,2 vezes) | 32 nas 3 rodadas | 97 |

Todas as variantes passaram em tudo, então o gabarito não separou a qualidade: a tarefa não foi difícil o bastante para o agente único errar. A nota tem 40 pontos do gabarito e 60 avaliados por mim a partir do código, dos testes e da documentação, sem relatório de todas as rodadas, e a diferença de três pontos está dentro da margem dessa avaliação. O time completo deixou brief, PRD, arquitetura, story e gate em `docs/` e o dobro de testes, o que ajuda quem for manter o projeto e não aparece na nota. O tempo da telemetria é aproximado: o agente único levou cerca de 1,5 minuto e os demais de 13 a 24 minutos (uma sessão do time completo ficou parada e foi descartada).

A regra que o Logos segue no chat da Ágora, e que serve também para você pedir no terminal:

- **Pedido pequeno e claro** (um método, uma correção, um texto): um agente só.
- **Mudança de código que precisa de revisão independente:** `dev` e `qa`. A revisão é onde está o ganho de qualidade; no teste, o `qa` abriu o CSV no Excel e achou problemas que o agente único só apontou como risco.
- **Pedido ambíguo, grande ou que mexe em várias partes:** comece por `dev` e `qa`, ou por um agente só se o resultado for fácil de conferir. O time completo não superou essas opções nas duas tarefas medidas e custou de 6 a 8 vezes mais; use quando você quiser os documentos de planejamento (brief, PRD, arquitetura, story), não por esperar uma nota melhor. Tarefas muito maiores do que as medidas não foram testadas.

No time completo, os agentes de planejamento tomaram decisões que o pedido não trazia (formato do arquivo, documento novo no repositório). Por isso o Logos escolhe o caminho mais simples e diz qual escolheu, ou pergunta.

## Grafo de práticas

<p align="center">
  <img src="assets/grafo.svg" alt="Ciclo das lições: trabalho, lição candidata, aprovada por você, consultada pelos agentes" width="100%">
</p>

Cada lição é um arquivo Markdown ligado a papéis e tecnologias. **Os agentes só leem as aprovadas**, e toda lição nova começa como candidata. Quem decide o que vira regra é você. As nove lições iniciais já vêm aprovadas, e você pode aposentar as que não servirem ao seu projeto.

Para propor uma lição sem editar arquivo à mão: `node .gmk/scripts/grafo.mjs nova "Título" --papeis=dev,qa --stack=node --fazer="..." --verificar="..."`. Ela nasce como candidata, com número novo (nunca sobrescreve outra), e só os agentes passam a lê-la depois que você roda `aprovar`.

<p align="center">
  <img src="assets/terminal.svg" alt="Saída do comando que lista as nove lições iniciais" width="70%">
</p>

A interface é um único arquivo HTML, que abre no navegador sem servidor nem internet. Ela mostra lições, papéis e tecnologias ligados entre si, com os dez agentes em um astrolábio e cada lição como uma estrela. Tem busca, visão isolada por agente, ligações entre lições (campo `relacionadas`) e o texto de cada uma. Gere de novo depois de mudar uma lição.

<p align="center">
  <img src="assets/interface.png" alt="Interface do grafo de práticas, com uma lição selecionada" width="100%">
</p>

Em um projeto grande, as lições se acumulam e formam constelações em torno de cada agente:

<p align="center">
  <img src="assets/interface-grande.png" alt="Constelação com 1.200 lições em volta dos dez agentes" width="100%">
</p>

<p align="center"><sub>Demonstração de escala com 1.200 lições. O kit começa com nove e cresce com o seu uso.</sub></p>

Em um projeto instalado com `npx`:

```bash
node .gmk/scripts/grafo.mjs interface   # cria .gmk/grafo.html
node .gmk/scripts/grafo.mjs listar
node .gmk/scripts/grafo.mjs aposentar licao-0001
node .gmk/scripts/grafo.mjs compilar
```

No plugin do Claude Code, o script fica em `plugins/gmk/scripts/` de um clone deste repositório. Mude antes de instalar, ou atualize o plugin depois.

## Ágora: o escritório dos agentes

<p align="center">
  <img src="assets/agora-fluxo.gif" alt="Demonstração: uma tarefa passa por Pitágoras, Arquimedes e Galileu no escritório 3D, com um pedido de permissão aprovado pela tela, seguida do quadro kanban, do painel Gastos e do grafo de práticas" width="100%">
</p>

Um escritório em 3D, no seu navegador, que mostra o que o Claude Code está fazendo: qual agente trabalha, em que arquivo ou comando, quem chamou quem e quando há um pedido de permissão esperando você. Pelo chat da própria Ágora você conversa com o Claude, e o botão **Grafo de práticas** abre a constelação sem sair da tela.

```bash
npx github:maiatechdev/gmk-kit agora caminho/do/projeto
```

Abra http://127.0.0.1:4477 e inicie uma sessão nova do Claude Code na pasta. Os dez filósofos representam os agentes GMK; a sessão principal e os demais subagentes aparecem como Logos, o orquestrador.

- **Chat com os agentes:** a caixa de mensagem da Ágora executa o `claude` (modo `-p`) na pasta observada e mantém a mesma conversa entre as mensagens. Digite `@` para chamar um agente (`@Galileu revise o dashboard`) ou clique no nome dele na lista: ele responde com a voz da própria ficha e é ele quem se mexe no escritório. Sem menção, quem responde é o Logos, o orquestrador (o próprio Claude), que fica no posto dele atrás da oficina. As respostas aparecem formatadas (tabelas, títulos, listas); scripts e comandos não entram na conversa, só uma descrição do que está sendo feito, na aba **Atividade**. A caixa de texto cresce conforme você escreve (Shift+Enter quebra a linha) e o painel pode ser alargado arrastando a borda ou pelo botão ⇔. É preciso ter o Claude Code instalado e logado; cada mensagem usa o seu plano ou a sua chave, como no terminal. O botão **Parar** interrompe a resposta.
  - **Modelo do chat:** o seletor abaixo do modo de permissão escolhe Sonnet (padrão), Haiku, Opus ou o padrão do Claude Code. Vale a partir da próxima mensagem e também para os subagentes que o Logos chamar. A economia de trocar de modelo não foi medida aqui: confira no painel Gastos.
  - **Um processo só:** o chat mantém um único `claude` vivo entre as mensagens (com `--input-format stream-json`), em vez de abrir um processo por mensagem. O papel e o estilo vão só na primeira mensagem e o contexto não é recarregado a cada uma. O processo reinicia, retomando a mesma sessão, quando você muda o modo, o modelo ou o agente, e depois de 10 minutos parado (`GMK_AGORA_OCIOSO`, em segundos). Se a sua versão do Claude Code não aceitar esse modo, a Ágora volta sozinha a uma chamada por mensagem; `GMK_AGORA_PERSISTENTE=0` força isso.
- **Permissões:** sem tela de terminal, o Claude do chat não consegue pedir autorização. Ferramentas que exigem permissão são negadas, então ele lê e responde, mas não edita nem roda comandos. Para liberar edição de arquivos no chat, escolha o modo no seletor ao lado do campo de mensagem (veja [Modo de permissão do chat](#modo-de-permissão-do-chat)) ou inicie com `--editar`. Para aprovar pedidos de permissão pela tela, veja [Aprovar permissões pela tela](#aprovar-permissões-pela-tela-opcional); sem essa opção, as sessões abertas no terminal continuam pedindo permissão no terminal.
- **Grafo de práticas:** o botão no topo abre a constelação do projeto (lições aprovadas, agentes e stacks) em cima do escritório. Ela é gerada na hora a partir de `.gmk/knowledge/`.
- **Modo econômico (ligado por padrão):** o escritório desenha 30 quadros por segundo quando há atividade e 4 quando está tudo parado, usa resolução um pouco menor e para de desenhar com a aba oculta ou minimizada. Qualquer evento, clique ou movimento do mouse acorda o desenho na hora. Em um teste com renderização por software, o uso de CPU do navegador parado caiu cerca de 70%; com placa de vídeo, os valores absolutos são bem menores. O botão **Econômico** liga e desliga, e a dica dele mostra os quadros por segundo de agora.
- Funciona com o Claude Code. Outras ferramentas ainda não enviam eventos. Em sessões abertas no terminal, os filósofos só aparecem quando o trabalho é feito por eles (`/gmk:...` ou subagentes GMK); trabalho do Claude sem agente aparece como Logos.
- O comando adiciona hooks assíncronos em `.claude/settings.local.json` e copia `gancho.mjs` para `.gmk/agora/`. Para remover os hooks: `npx github:maiatechdev/gmk-kit agora caminho/do/projeto --desligar`.
- Tudo fica no seu computador. A Ágora só atende `127.0.0.1`; o chat exige um token gerado a cada execução e recusa pedidos vindos de outros sites. O hook envia nome da ferramenta, caminho, comando ou começo do pedido, sem o conteúdo de arquivos; senhas e tokens em formatos comuns são mascarados, mas a máscara não pega todos os casos.

### Gastos de tokens e economia

O botão **Gastos** abre um painel com o consumo por dia, semana e mês, em valor e em tokens, separado em entrada, saída e cache. Ele lê, no seu computador, os números de uso que o Claude Code grava em `~/.claude/projects` (só tokens, modelo e data, nunca o texto das conversas) e aplica a [tabela de preços da API](https://platform.claude.com/docs/en/about-claude/pricing), guardada em `plugins/gmk/agora/precos.json`. Dá para ver só o projeto observado ou todos, e informar a cotação do dólar para ver em reais.

Em planos de assinatura você não paga por token, então o valor é o equivalente na API: serve para comparar períodos e medir ganho.

A economia aparece em duas partes, e a diferença importa:

- **Cache do Claude Code (medido):** quanto custaria ler de novo o contexto que veio do cache, menos o custo extra de gravá-lo. É exato para o uso registrado.
- **Grafo de práticas (estimado):** a cada `grafo.mjs consultar`, o kit registra em `.gmk/uso.jsonl` quantos tokens o grafo devolveu e quantos haveria se o agente lesse todas as lições aprovadas. A diferença é o contexto que não precisou ser carregado. Não dá para medir o que não aconteceu; é uma ordem de grandeza e cresce com o tamanho da base de lições.

#### Orçamento com alerta

No painel Gastos, a seção **Orçamento** tem um limite para o dia e outro para a semana, com barra de progresso. Quando o gasto chega a 80% e a 100% do limite, a Ágora mostra um aviso sobre o escritório, escreve uma linha no chat e o Logos comenta. Cada nível avisa uma vez por período. A conferência roda quando o Claude termina uma resposta, então não há consulta em segundo plano nem custo de tokens. Os limites ficam guardados no navegador, em dólar (aparecem em reais se você informar a cotação). Como o valor é o equivalente na API, serve também como termômetro de ritmo em plano de assinatura.

#### Contexto do kit

A seção **Contexto do kit** mostra quanto cada peça pesa: a carga fixa por sessão (nome e descrição de cada agente e skill, que o Claude Code lista ao abrir), o tamanho de cada ficha quando o agente é chamado e quanto o grafo devolve por consulta em comparação com colar todas as lições aprovadas. É uma estimativa por tamanho de arquivo (1 token ≈ 4 caracteres) e serve para achar o que enxugar: comece pelas peças do topo da tabela.

#### Custo por agente e por tarefa

O painel **Gastos** mostra quem gastou: uma tabela por agente (Logos, o Claude principal, e cada filósofo chamado como subagente, com chamadas, mensagens, tokens e valor), as **tarefas mais caras** dos últimos 30 dias (cada pedido seu vira uma tarefa, com o valor somado e a divisão entre os agentes) e as sessões recentes com o tamanho do contexto. Para ligar a conversa de um subagente ao nome dele, a Ágora guarda um registro local em `.gmk/agora/registro.jsonl` (nomes, horários e o começo do pedido, com senhas e chaves mascaradas). O arquivo fica só no seu computador e `.gmk/agora/.gitignore` o mantém fora do git. Subagentes que rodaram antes da Ágora abrir aparecem como "Subagente (não identificado)".

<p align="center">
  <img src="assets/gastos-agentes.png" alt="Painel Gastos com uma tabela de custo por agente" width="70%">
</p>

<p align="center">
  <img src="assets/gastos-tarefas.png" alt="Painel Gastos com as tarefas mais caras e a divisão entre os agentes" width="70%">
</p>

#### Detector de desperdício

Com a Ágora aberta, ela avisa no escritório (faixa no topo, linha no chat e fala do agente) quando algo se repete sem avançar: o mesmo arquivo ou busca lido 4 vezes em 10 minutos, o mesmo comando rodado 4 vezes sem editar nada no meio, a mesma ferramenta falhando 3 vezes, ou uma conversa passando de 150 mil tokens de contexto (ajuste com `GMK_AGORA_CONTEXTO_MAX`). Cada aviso aparece uma vez por janela e fica listado no painel Gastos, em "Alertas de desperdício". O detector só olha o nome da ferramenta e o alvo que o hook já envia, não lê conversa e não gasta token.

<p align="center">
  <img src="assets/gastos-sessoes.png" alt="Sessões com o tamanho do contexto e a lista de alertas de desperdício" width="70%">
</p>

#### Sugestão de modelo

O painel Gastos compara, para cada agente, o que ele gastou no mês com o que custaria o mesmo trabalho um degrau abaixo (de Opus para Sonnet, de Sonnet para Haiku), usando os mesmos tokens e a tabela de preços. Agentes de trabalho leve (Zenão, Aristóteles e Heráclito, ou respostas curtas) aparecem como sugestão direta; os de trabalho que costuma pedir mais raciocínio aparecem com um asterisco, para avaliar antes. A conta não mede qualidade, então teste numa tarefa antes. Para trocar, coloque `model: sonnet` (ou `opus`, `haiku`) no cabeçalho do arquivo do agente.

<p align="center">
  <img src="assets/gastos-sugestao.png" alt="Tabela de sugestão de modelo por agente, com a economia estimada" width="70%">
</p>

#### Aprovar lições pela Ágora

No grafo de práticas aberto pela Ágora, ao clicar numa lição candidata aparecem **Aprovar lição** e **Rejeitar** (e **Aposentar lição** nas aprovadas). O botão grava no próprio arquivo da lição, na pasta do projeto, e só vale para a página aberta pela Ágora desta execução. O botão "Grafo de práticas" mostra quantas lições novas esperam sua decisão. O comando `grafo.mjs aprovar` continua funcionando no terminal.

#### Aprovar permissões pela tela (opcional)

Com `gmk-kit agora --aprovar`, os pedidos de permissão de **comandos (Bash e PowerShell), leitura e busca** aparecem na Ágora com o comando completo e os botões **Aprovar**, **Negar** e **Decidir no terminal**. Quem decide é só o seu clique: não existe "sempre permitir". A aprovação automática só existe no chat e só se você escolher o modo Automático (veja [Modo de permissão do chat](#modo-de-permissão-do-chat)). Sem resposta em 20 segundos nas sessões do terminal (60 no chat; `GMK_AGORA_ESPERA` muda os dois), com a Ágora fechada ou com qualquer erro, o terminal pergunta como sempre. Quando alguém espera você, o título da aba mostra "(1) Aguardando você" e a Ágora dá um bipe curto (depois de você clicar em qualquer ponto da página). Comandos longos demais para conferir (mais de 20000 caracteres) só podem ser negados ou decididos no terminal, e edições de arquivo sempre ficam no terminal, onde você vê a mudança. O hook que espera sua resposta só é instalado nesse modo e some quando você abre a Ágora sem a opção. Enquanto espera, o pedido ainda não aparece no terminal. O chat da Ágora também usa esses botões: sem a opção, o Claude do chat nega sozinho tudo o que exigiria permissão; com `--aprovar`, ele pergunta pela Ágora, e sem resposta no prazo o pedido é negado (no chat não há terminal para assumir). Edições de arquivo pelo chat dependem do modo escolhido no seletor. Se você usa o Claude Code em modo automático ou liberando tudo (por exemplo `--dangerously-skip-permissions` ou `bypassPermissions`), ele nunca pede permissão, e por isso nenhum pedido chega à Ágora; abra a sessão em modo padrão para usar esta opção.

<p align="center">
  <img src="assets/agora-aprovar.png" alt="Pedido de permissão para o git push na Ágora, com Aprovar, Negar e Decidir no terminal" width="85%">
</p>

#### Replay de sessões

O botão **Replay** lista as sessões guardadas e abre uma delas em outra aba, refazendo os mesmos eventos no escritório, com pausar, 1×, 4× e 16× e uma barra para pular para qualquer ponto. Os eventos ficam em `.gmk/agora/eventos.jsonl` (resumos já mascarados do que o Claude Code fez, até 20 mil), só no seu computador e fora do git. A conversa do chat da Ágora não é guardada.

<p align="center">
  <img src="assets/agora-replay.png" alt="Replay de uma sessão no escritório, com a barra de tempo e as velocidades" width="85%">
</p>

#### Custo real pelo próprio Claude Code (opcional)

Por padrão a Ágora estima o custo lendo os números dos registros locais. Com `gmk-kit agora --otel` e as variáveis carregadas no terminal, o Claude Code passa a informar o custo e os tokens reais de cada resposta, por OpenTelemetry (métricas em OTLP/HTTP JSON), e o painel Gastos mostra uma seção "Custo informado pelo Claude Code", com o total por agente. O Claude Code manda o custo dos subagentes com o rótulo genérico "Custom"; a Ágora divide esse custo entre os agentes pelo horário em que cada um estava trabalhando (início e fim das chamadas, no registro local), e o painel avisa quanto foi dividido assim. É uma estimativa: a telemetria chega em blocos de 30 s, e agentes em paralelo dividem o bloco em partes iguais. Chamadas registradas antes dessa versão não têm horário de fim e ficam como "Custom".

- O receptor escuta só em `127.0.0.1:4478` (`GMK_AGORA_OTEL_PORT` muda a porta) e recusa chamadas de navegador.
- Guardamos apenas valor, modelo, tipo de token, nome do agente e os 8 primeiros caracteres da sessão, em `.gmk/agora/otel.jsonl` (fora do Git). E-mail e dados de conta que o Claude Code envia são descartados.
- O Claude Code ignora variáveis de telemetria em arquivos de configuração da pasta do projeto. Por isso a Ágora não grava nada lá: ela cria `.gmk/agora/otel-env.ps1` (PowerShell) e `.gmk/agora/otel-env.sh` (bash) e mostra o comando para carregá-los. Rode esse comando no terminal **antes** de abrir o `claude`; vale só para aquele terminal e para sessões novas.
- Versões anteriores gravavam em `.claude/settings.local.json`; a Ágora remove o que ela mesma tinha colocado.

#### Outras ferramentas

Se o Codex CLI ou o Gemini CLI estiverem instalados, o painel Gastos também mostra os tokens deles (entrada, cache e saída, por dia, semana e mês), lendo só os números dos registros locais (`~/.codex/sessions` e `~/.gemini/tmp`). Não há valor em dinheiro, porque a tabela de preços é só do Claude. `CODEX_HOME` e `GMK_GEMINI_HOME` mudam a pasta de leitura. Cursor e Antigravity ainda não entram.


### Modo de permissão do chat

Ao lado do campo de mensagem há um seletor de modo, como no Claude Code. A escolha vale para as próximas mensagens e volta ao padrão quando a Ágora fecha. A cor do seletor muda conforme o modo, o chat registra cada troca e, no Automático, cada aprovação automática aparece no chat e na aba Atividade.

| Modo | O que faz |
|------|-----------|
| Perguntar tudo (padrão) | Pergunta antes de comandos (com `--aprovar`). Edições de arquivo são negadas. |
| Aceitar edições | Cria e altera arquivos do projeto sem perguntar. Comandos continuam pedindo. Pede sua confirmação ao ser escolhido. |
| Plano (só lê) | Lê o projeto e propõe um plano, sem alterar nada. |
| Automático | Só com `--aprovar`. Edições e comandos comuns (testes, build, leitura, busca) passam sem perguntar. Pede sua confirmação ao ser escolhido. |

No Automático, estes ainda aparecem na tela para você decidir: apagar arquivos, `git push`, `git reset` e parecidos, baixar da internet (`curl`, `wget`), tubos para `sh` ou `iex`, `ssh`, `sudo`, publicar pacotes e qualquer comando que cite `.env`, segredo, token ou credencial, além de buscas em páginas (WebFetch). Pedidos grandes demais para conferir na tela também não são aprovados sozinhos. Essa lista é uma rede de segurança simples e não substitui o seu julgamento: ela pode deixar passar um comando perigoso escrito de forma incomum. Se o projeto tem dados sensíveis, prefira o modo Perguntar tudo.

Não existe modo que pule todas as permissões: a Ágora nunca usa `--dangerously-skip-permissions` nem `bypassPermissions`.

#### Conversas do chat

O chat guarda as suas conversas. Ao fechar e abrir a Ágora de novo, a última conversa volta de onde parou: as últimas 200 mensagens reaparecem (marcadas como restauradas) e o Claude continua a mesma sessão.

O botão **Conversas**, no topo do chat, abre a lista:
- **Nova conversa** limpa o chat e começa uma sessão nova do Claude. A conversa atual fica guardada.
- Clicar em uma conversa da lista abre aquela conversa e retoma a sessão dela. Cada item mostra o título (as primeiras palavras da sua primeira mensagem), a data e o número de mensagens. Conversas longas custam mais para retomar, porque o Claude relê o contexto todo.
- **×** apaga uma conversa do disco.
- Enquanto o Claude está respondendo, não dá para trocar de conversa.

Se a sessão guardada não existir mais, a Ágora avisa e começa uma conversa nova, repetindo a sua mensagem uma vez.

- Ficam até 20 conversas, só neste computador, em `.gmk/agora/conversa.json` (fora do Git). O arquivo guarda o texto do chat, então apague-o ou use o **×** se o computador for compartilhado.
- `gmk-kit agora --nova` apaga todas e começa do zero.
- Só vale para o chat da Ágora. Sessões abertas direto no terminal continuam com o `claude --resume`, do próprio Claude Code.

### O fluxo de uma tarefa

1. Você pede no Claude Code, e a sessão principal chama o agente.
2. O agente vai até a mesa; cada arquivo e comando aparece na lista de atividade.
3. Galileu revisa no Areópago.
4. Se algo precisar da sua permissão numa sessão do terminal, a tela avisa. Por padrão a resposta é dada no terminal; com `--aprovar`, pedidos de Bash, leitura e busca podem ser decididos na própria Ágora.
5. O cartão chega a **Feito** no kanban.

As imagens abaixo são uma demonstração com uma tarefa de exemplo.

| Revisão | Pedido de permissão |
|---|---|
| ![Galileu revisando no Areópago](assets/agora-revisao.png) | ![Aviso de permissão para o git push](assets/agora-permissao.png) |
| **Quadro kanban** | **Modo claro** |
| ![Quadro kanban com as tarefas concluídas](assets/agora-kanban.png) | ![Escritório no modo claro](assets/agora.png) |

A constelação de práticas também abre sozinha com `node .gmk/scripts/grafo.mjs interface` (veja [Grafo de práticas](#grafo-de-práticas)).

## Skills

| Skill | Para quê | Origem |
|---|---|---|
| `startup-founder` | visão de CEO, do problema à venda | incluída |
| `frontend-design` | componentes e direção visual | [anthropics/skills](https://github.com/anthropics/skills), Apache-2.0 |
| `impeccable` | design e auditoria de interfaces | [pbakaus/impeccable](https://github.com/pbakaus/impeccable), Apache-2.0 |
| `taste-skill` | páginas sem cara de template | [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill), MIT |

## Beta, limites e privacidade

O kit está em beta. O [guia do testador](BETA.md) diz o que testar, como reportar e como remover; o [SEGURANCA.md](SEGURANCA.md) explica o que o kit faz na sua máquina. Em resumo:

- **Testado:** o assistente de instalação no Windows com o Claude Code, e o Claude Code com a Ágora em uso real.
- **Pouco ou não testado à mão:** Linux (só em ambiente de teste), macOS, Node 18 (o mínimo declarado, mas o desenvolvimento foi na 22; a suíte automática passa a cobrir essas combinações no CI) e o uso dos agentes dentro de Codex, Cursor, GitHub Copilot, Antigravity, Gemini CLI e OpenCode.
- **Privacidade:** o kit não envia dados para lugar nenhum e não tem telemetria própria. A Ágora escuta só em `127.0.0.1`, e o que ela registra fica no seu projeto, em `.gmk/`.
- **Remover:** `npx github:maiatechdev/gmk-kit desinstalar` mostra o que seria removido; com `--sim` remove.

## Estado do projeto

Em desenvolvimento ativo, versão 0.24.1. O que mudou em cada versão está no [registro de mudanças](CHANGELOG.md). Ideias, problemas e sugestões de lições são bem-vindos nas issues; para contribuir com código, veja o [CONTRIBUTING.md](CONTRIBUTING.md), e para falhas de segurança, o [SECURITY.md](SECURITY.md).

## Créditos e licença

Os papéis, o ciclo de story e os critérios de validação e QA foram inspirados no [Synkra AIOS](https://github.com/SynkraAI/aiox-core) (MIT). O texto dos agentes foi escrito do zero. Detalhes em [NOTICE](NOTICE).

[MIT](LICENSE) © 2026 Andrey Gabriel Maia
