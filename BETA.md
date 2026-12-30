# Guia do testador beta

Obrigado por testar o GMK Kit. Esta página diz o que você precisa, o que testar, como contar o que deu errado e como remover tudo no fim.

## O que é o beta

O kit e a Ágora estão funcionando, mas ainda foram usados por pouca gente. O que foi verificado e o que não foi:

| Parte | Estado |
|---|---|
| Instalador no Windows com Claude Code | testado de ponta a ponta |
| Instalador no Linux | testado só em ambiente de teste |
| Instalador no macOS | não testado à mão |
| Suíte automática (`npm test`) | instalador, desinstalador, hooks, grafo e rotas da Ágora; roda no CI em Windows, Linux e macOS com Node 18 e 22 |
| Claude Code (plugin, comandos, hooks, Ágora e chat) | usado de verdade |
| Codex, Cursor, GitHub Copilot, Antigravity, Gemini CLI, OpenCode | só a instalação dos arquivos foi conferida; o uso dos agentes dentro de cada ferramenta não foi testado |
| Node.js | desenvolvido na versão 22; o mínimo declarado é a 18, coberto só pela suíte automática |

Se você usa uma das ferramentas não testadas, seu relato é o mais valioso. Para cada uma, confirme três coisas e conte o resultado, mesmo que dê certo:

1. a ferramenta **achou a skill** (ela aparece na lista ou responde quando você a cita);
2. o **comando de chamada** da tabela do README funcionou do jeito escrito;
3. o **grafo respondeu** (`node .gmk/scripts/grafo.mjs listar` lista as nove lições).

## O que você precisa

- Node.js 18 ou mais e o Git.
- Uma das ferramentas acima. Para a Ágora e o chat, o Claude Code instalado e com login.
- Um projeto de teste, de preferência não o mais importante. Uma pasta nova com `git init` serve.

## Instalar

Na pasta do projeto:

```bash
npx github:maiatechdev/gmk-kit#v0.24.1
```

Esta é a versão do beta e **não muda durante a janela do beta**. Se sair uma correção, ela vem em uma tag nova e eu aviso você; aí você roda o comando com a tag nova.

**Skills de design opcionais (Claude Code):** o instalador pergunta se você quer a `impeccable` (critica, audita e dá acabamento a telas de aplicação) e a `taste-skill` (sites e landing pages sem cara de template). Instalar as duas é o recomendado. Só vale pular para poupar armazenamento (a `taste-skill` ocupa mais de 100 MB e a `impeccable` tem hooks próprios e baixa um executável na primeira execução, o que em internet lenta leva minutos) ou se você já as tem. Sem elas, os agentes usam a `frontend-design`, que já vem no kit.

O assistente pergunta o idioma, o tipo de projeto, as ferramentas, a stack, o modo de trabalho e, no Claude Code, como instalar o plugin e se quer as skills de design. O plugin do Claude Code acompanha o ramo principal, então ele pode mudar entre uma sessão e outra; o [registro de mudanças](CHANGELOG.md) diz o que mudou.

Rodar o instalador de novo é seguro: ele não sobrescreve uma ficha `gmk-*` que você editou (avisa e mantém). Para trocar mesmo assim, use `--forcar`; a sua versão fica salva em `SKILL.md.bak`.

## O que testar

Tente fazer o seu trabalho normal com o kit por alguns dias. Se quiser um roteiro curto:

1. Peça uma tarefa pequena a um agente (`/gmk:dev`, `$gmk-dev` ou "use a skill gmk-dev", conforme a ferramenta) e depois a revisão com o QA.
2. No Claude Code, rode `/gmk:ciclo` em uma story pequena.
3. Abra a Ágora (`npx github:maiatechdev/gmk-kit agora .`) e converse com o Logos e com um agente por `@`.
4. Abra o painel Gastos e confira se os números fazem sentido para o seu uso.
5. Se o assistente instalou o bloco no `CLAUDE.md` ou `AGENTS.md`, confira se o texto está certo para o seu projeto.
6. Teste o ciclo das lições: proponha uma com `node .gmk/scripts/grafo.mjs nova "Título" --papeis=dev`, aprove com `aprovar` e veja se o agente a cita na próxima consulta.

### O que conta como sucesso

Anote o tempo de cada passo e me conte.

| Passo | Resultado esperado | Tempo esperado |
|---|---|---|
| Instalar | o assistente termina sem erro e lista os arquivos criados | até 3 minutos (mais se escolher o plugin) |
| Chamar um agente | ele responde com o papel e os comandos dele | menos de 1 minuto |
| Abrir a Ágora (Claude Code) | o escritório abre no navegador e mostra o agente trabalhando | menos de 1 minuto |
| Remover | `desinstalar --sim` apaga só o que é do kit | menos de 1 minuto |

Ao fim dos dias de teste, responda na issue ou na conversa:

1. Você instalou **sem precisar de ajuda**?
2. Você **chamaria o kit de novo amanhã**?
3. O que **quase fez você desistir**?

## Como reportar

Abra uma issue em https://github.com/maiatechdev/gmk-kit/issues e escolha o modelo "Problema no beta". Conte:

- a versão (`package.json` do kit, ou a que o título do instalador mostra), o sistema e a versão do Node;
- a ferramenta de IA e a versão dela;
- o que você fez, o que esperava e o que aconteceu, com a mensagem de erro;
- um print, se ajudar.

**Não cole** conversas, chaves, tokens, e-mails nem o conteúdo de `.env`. Se precisar mostrar um trecho de arquivo do projeto, apague o que for sensível.

## Privacidade

- O kit não envia dados para lugar nenhum e não tem telemetria própria.
- A Ágora escuta só em `127.0.0.1` (o seu computador) e confere a origem de cada requisição.
- Os registros da Ágora ficam em `.gmk/` no projeto e não vão para o Git por padrão. O arquivo `.gmk/uso.jsonl` (registro local de uso do grafo) é apagado pelo `desinstalar`; as lições em `.gmk/knowledge` ficam.
- Não deixe a Ágora aberta em computador compartilhado: quem abrir a porta local no mesmo computador consegue ler os dados dela.
- Ao ligar a Ágora, o kit reescreve `.claude/settings.local.json` mantendo o recuo e o fim de linha do arquivo; comentários dentro dele não são aceitos (se houver, a Ágora para antes de gravar). Ao desligar (`agora --desligar`) ela remove só os hooks dela e lista o que ficou em `.gmk/agora/`.
- A Ágora nunca executa scripts que estejam no projeto observado: ela usa sempre o `grafo.mjs` do próprio kit e só lê os dados de `.gmk/knowledge`.
- O chat da Ágora executa o `claude` do seu computador, com o seu login. O uso entra no seu plano, como no terminal.
- O modo `--otel` guarda só valor, modelo, tipo de token, nome do agente e os 8 primeiros caracteres da sessão, localmente.

Para entender o que o kit faz na sua máquina e o que protege, leia o [SEGURANCA.md](SEGURANCA.md).

## Remover

Para ver o que seria removido, sem apagar nada:

```bash
npx github:maiatechdev/gmk-kit desinstalar
```

Para remover de fato, acrescente `--sim`. Ele tira só as fichas `gmk-*` que continuam iguais às do kit (as que você editou ou criou ficam e são listadas uma a uma em "Vai manter"), tira os agentes, o script do grafo, o bloco do GMK nos arquivos de contexto, as regras que continuam iguais ao modelo e os hooks da Ágora. As suas lições aprovadas ficam em `.gmk/knowledge`; `--tudo` apaga também isso. Se você instalou o plugin do Claude Code para todos os projetos, rode também `claude plugin uninstall gmk@gmk-kit`.
