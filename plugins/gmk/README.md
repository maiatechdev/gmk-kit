# GMK Kit

Dez agentes de produto e desenvolvimento, cada um com comandos próprios, e um grafo de práticas revisadas.

## Testar sem instalar
    claude --plugin-dir ./plugins/gmk

Nesta pasta, rode os comandos a partir da raiz do repositório. Requer Node.js.

## Instalar a partir desta pasta
    claude plugin marketplace add ./
    claude plugin install gmk@gmk-kit

## Skills
- `startup-founder`: visão de CEO, do problema à venda (incluída)
- `frontend-design`: componentes e direção visual (incluída)
- `impeccable` e `taste-skill`: opcionais, dos repositórios originais, em versão fixada. Não vêm com o plugin: o instalador pergunta se você quer (`--design=`), ou instale à mão com `claude plugin install impeccable@gmk-kit` e `claude plugin install taste-skill@gmk-kit`

A taste-skill ocupa mais de 100 MB. A impeccable traz hooks próprios, que rodam ao iniciar a sessão e ao editar arquivos, e baixa um executável na primeira execução. Sem elas, os agentes usam a `frontend-design`.

## Comandos
| Comando | Nome | Papel |
|---|---|---|
| `/gmk:analista` | Sócrates | Pesquisar e descobrir |
| `/gmk:pm` | Platão | Definir produto, PRD e epics |
| `/gmk:po` | Aristóteles | Validar story e cuidar do backlog |
| `/gmk:sm` | Zenão | Escrever a story |
| `/gmk:arquiteto` | Pitágoras | Desenhar a arquitetura |
| `/gmk:dados` | Kepler | Modelar e operar dados |
| `/gmk:dev` | Arquimedes | Implementar uma story |
| `/gmk:qa` | Galileu | Revisar e emitir o veredito |
| `/gmk:devops` | Heráclito | Publicar com autorização |
| `/gmk:ux` | Epicuro | Desenhar a experiência |

Cada agente tem comandos internos. Exemplos: `/gmk:sm *rascunhar`, `/gmk:dev *desenvolver 1.2`, `/gmk:qa *ajuda`.

## Ciclo
analista → pm → arquiteto (com dados e ux) → sm → po → dev → qa → devops

Pedido pequeno pode começar no sm. Status: `Draft` → `Ready` → `InProgress` → `InReview` → `Done`. O `qa` devolve para `InProgress` quando há o que corrigir.

## Lições
Os agentes só leem lições **aprovadas**. Toda lição nova começa como candidata; as nove iniciais já vêm aprovadas.

    node plugins/gmk/scripts/grafo.mjs listar
    node plugins/gmk/scripts/grafo.mjs aprovar licao-0001
    node plugins/gmk/scripts/grafo.mjs compilar

Depois de instalado, o Claude Code usa uma cópia: aprove as lições antes de instalar ou atualize o plugin.
