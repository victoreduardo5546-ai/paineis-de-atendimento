# Painéis de atendimento

## [Clique aqui para abrir o site](https://victoreduardo5546-ai.github.io/paineis-de-atendimento/)

[![Página inicial do site, com os três painéis. Clique para abrir](docs/imagens/site.png)](https://victoreduardo5546-ai.github.io/paineis-de-atendimento/)

Três painéis de TV para acompanhar telefone, e-mail e chat durante o expediente. **A ideia foi ter os três no mesmo padrão**, mesmo com cada canal em um sistema diferente.

Prefere ler a história? [**Abra o artigo**](https://victoreduardo5546-ai.github.io/paineis-de-atendimento/artigo.html).

*English: three wallboards for phone, e-mail and chat support, sharing one design. This is a front-end demo running on fictional data.*

## O problema

Cada canal já tinha um painel, mas dentro do próprio sistema e no padrão da ferramenta: telefone no QueueMetrics, e-mail no Salesforce e chat no Freshdesk. Para acompanhar os três, era preciso entrar em cada um.

Na TV, a pergunta é mais simples: **qual canal precisa de gente agora?**

![Antes, três painéis nativos diferentes, com números e nomes ocultos. Agora, três painéis no mesmo padrão, com dados fictícios](docs/imagens/antes-e-agora.png)

## O que cada painel mostra

### [Telefone](https://victoreduardo5546-ai.github.io/paineis-de-atendimento/telefone/)

![Painel de telefone, com dados fictícios](docs/imagens/telefone.png)

- Quem está esperando, quem está disponível e quem está em chamada
- Chamadas atendidas por hora, por fila e por pessoa
- Histórico para consultar outros dias

### [E-mail](https://victoreduardo5546-ai.github.io/paineis-de-atendimento/email/)

![Painel de e-mail, com dados fictícios](docs/imagens/email.png)

- O que chegou, o que foi fechado e o que ainda espera
- Casos perto do prazo e os mais antigos
- Uma segunda tela, com os casos críticos e a carga por responsável

### [Chat](https://victoreduardo5546-ai.github.io/paineis-de-atendimento/chat/)

![Painel de chat, com dados fictícios](docs/imagens/chat.png)

- Tempo da primeira resposta, entre respostas e até encerrar
- O que a assistente de IA encerrou e o que as pessoas encerraram, em contas separadas
- Quem está online e com quantas conversas

## O que testar

1. Na página inicial, troque entre **Antes** e **Agora**.
2. No telefone, alterne o gráfico entre acumulado e por hora.
3. No e-mail, use **Período** para ver outras datas.
4. No chat, use **Consultar período** e escolha um dia no gráfico.
5. Em qualquer painel, clique em **Ver como era antes**.

## Como a IA entrou

A IA não resolveu sozinha. Eu levei o problema, os indicadores e as regras. Ela me ajudou a ler documentação, montar as consultas e escrever o código. O que mostrar, o que deixar de fora e os ajustes na TV foram discutidos com a equipe.

Ela também errou. No total de chamadas abandonadas, contou até quem ligou e desligou um segundo depois. No nosso indicador, a chamada só conta depois de um tempo mínimo de espera. Percebi porque conhecia os números, e dali em diante conferi tudo.

**O que eu faria diferente:** começaria anotando de onde vem cada número e o que entra na conta. Isso eu fui descobrindo no caminho.

## Segurança

Os painéis mostram dados da operação, então a gente procurou uma solução dentro do ambiente corporativo, em vez de uma ferramenta de fora. Os requisitos eram:

- **Login corporativo.** Cada pessoa entra com a própria conta de trabalho, sem senha compartilhada.
- **Acesso só para quem precisa.** Ter o link não basta. O acesso é liberado por pessoa.
- **Dado protegido, não só a tela.** A permissão vale também para a consulta, e as credenciais não passam pelo navegador.

Pelo mesmo motivo, o que está aqui é uma demonstração à parte.

## O que tem neste repositório

Só a parte visual, funcionando com números inventados. Não há conexão com nenhum sistema, nem credencial ou dado de operação real. Prazos, metas e limites são exemplos. Nas telas antigas, números e nomes estão ocultos.

| Pasta | O que é |
|---|---|
| [`telefone/`](telefone), [`email/`](email), [`chat/`](chat) | As telas dos painéis |
| [`demo/`](demo) | Os números fictícios e a barra do topo |
| [`site/`](site) | O visual da página inicial e do artigo |
| [`docs/imagens/`](docs/imagens) | As imagens das telas |
| [`testes/`](testes) | Uma verificação que barra endereços, chaves e e-mails antes de publicar |

Tudo em HTML, CSS e JavaScript, sem bibliotecas externas.

## Como ver

Abra o [site](https://victoreduardo5546-ai.github.io/paineis-de-atendimento/), ou baixe o repositório e abra `index.html`. Não precisa instalar nada. O relógio da demonstração começa sempre às 15h20, para as telas nunca abrirem vazias.

## Sobre

Criado por **Victor Eduardo**. Trabalho com experiência do cliente e melhoria contínua, não sou programador e gosto de usar tecnologia para resolver problema do dia a dia.
