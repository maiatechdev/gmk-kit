# Política de segurança

## Como reportar uma falha

Se achar algo que possa ser explorado, **não abra uma issue pública com os detalhes**. Escreva primeiro ao mantenedor pelo perfil do GitHub (https://github.com/maiatechdev) e conte o que viu, como reproduzir e o impacto que imagina. Responderei assim que puder e combinamos a divulgação depois da correção.

Problemas sem risco de exploração (um erro de mensagem, uma dúvida) podem ir para as issues normalmente.

## O que está coberto

O código deste repositório: o instalador e o desinstalador, os hooks, o grafo e a Ágora. Dependências de terceiros (`impeccable`, `taste-skill`, `three`) devem ser reportadas aos respectivos autores.

## O que o kit faz na sua máquina

O [SEGURANCA.md](SEGURANCA.md) descreve o que roda, o que protege (servidor só em `127.0.0.1`, conferência de `Host` e `Origin`, token por execução nas ações que mudam algo, hooks que nunca bloqueiam por falha própria) e os riscos que continuam. Leia antes de usar em ambiente sensível.

## Versões

Durante o beta, só a tag indicada no [BETA.md](BETA.md) recebe correções.
