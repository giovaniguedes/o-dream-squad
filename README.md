# O Dream Squad

> **Estado atual (23/12/2026)** — o BR05 é um app React/TanStack rodando em https://br05.inprofessor.com.br (o texto abaixo é o briefing original do Lovable, mantido como histórico). Jogo privado: temporada oficial 2027, conta no servidor com sessão única, ponto = nota do Sofascore pura e cumulativa, preço = média das notas, caixa inicial de 50 brasas, patrimônio = caixa + valor do time (desempate da liga).
>
> **Bancada de teste 2026 ("Testar 2026")** — modo de teste com a temporada de 2026 (calendário e notas reais), acionado por um botão só no modal da conta: o usuário escolhe a data/hora simulada e joga 2026 sem tocar no jogo oficial (estado e liga separados, sem sincronizar com o servidor).
> - **Trava por jogo**: escalar/remover trava no apito inicial da partida do jogador — travam só os dois times daquele jogo; quem joga mais tarde segue livre. Jogo remarcado trava na data nova.
> - **Fechamento automático**: a rodada pontua sozinha quando o último jogo dela termina (apito + 2h); rodada com jogo remarcado segura as seguintes até fechar.
> - **Tutorial guiado** ("Começar pelo tutorial" no popup do teste): 5 passos com passagem de tempo automática (pré-temporada → apito da R1 → fim da R1 → início da R2 → 19/02, quando a R2 fecha junto com a R3 por causa do Athletico × Corinthians remarcado). Cada passo tem objetivo obrigatório: o "Próximo" só libera ao cumprir (11/11 escalados; tocar num jogador travado; ver os pontos; trocar ou manter o time), e durante o tutorial os controles fora do roteiro (mudar data, sair, fechar rodada, ações da conta) ficam desabilitados — a única saída é "Pular tutorial". Botão desabilitado usa o cinza do tema (o verde primário é luminoso demais pra opacidade sozinha). O painel do slot mostra "Nome · no time"/"Nome · travado" pra quem já está escalado; "Escalar" só aparece em vaga livre.
> - **A data manda no Replay**: rodada vencida fecha mesmo com escalação incompleta (vaga vazia não pontua; o fechamento manual/oficial segue exigindo os 11), e a rodada exibida e a trava seguem a rodada da data simulada. Correção do item 8 da validação: em 10/03/2026 o app mostra a rodada 4, com Flamengo/Mirassol livres (jogo remarcado pra 02/09/2026, quando travam).
> - **Validação independente (Hermes, 23/12/2026): 21/21 itens aprovados** — isolamento do oficial, trava por jogo, fechamento automático, preços, tutorial com trilho, apresentação e regressão do jogo oficial.

Crie a interface (HTML/CSS/JS em um único arquivo, só visual, sem backend) de um fantasy game de futebol brasileiro chamado BR05, inspirado na simplicidade do Cartola de 2005.



CONCEITO

- Sem foto de jogador, sem escudo de clube, sem capitão, sem banco e sem técnico. Só nome do jogador e sigla do clube.

- Moeda do jogo: brasa (Br$). O jogador começa com 50 brasas.

- Time de 11 jogadores. Posições: GOL, DEF, MEI, ATA. Formações: 4-3-3, 4-4-2, 5-3-2, 3-4-3.

- Pontos = nota do jogador na partida (0 a 10). Preço = média das notas.



LAYOUT DESKTOP

- Navbar fixa no topo: à esquerda, navegação da rodada (‹ Rodada 2 de 38 · 11/11 escalados ›); à direita, botão "Editar time". Linha abaixo: "Patrimônio Br$ 50,00 · time vale Br$ 49,24 · Temporada 26,3 pts · Rodada 1: 26,3 pts" e, à direita, pílula dourada "CAIXA Br$ 0,76". Barra de progresso verde fina sob a navbar.

- Centro da tela: um conjunto centralizado com o campo (600px) colado ao painel de mercado (400px), separados por 20px.

- Acima do campo: escudo + nome do time à esquerda e o seletor de formação (4-3-3) alinhado à direita, na largura do campo.

- Campo de futebol vertical, verde com listras, bordas arredondadas, borda clara e sombra. Embaixo do campo termina exatamente na mesma linha da base do painel de mercado. Jogadores como círculos brancos com a sigla do clube e a posição; abaixo, faixa escura com o nome e faixa branca com preço, última nota e variação desde a compra ("+1,25 da compra").

- Logo abaixo do campo: barra "Sua escalação" com botões Automático e Limpar, e botão verde largo "Fechar rodada 2 com as notas do Sofascore".

- Painel de mercado ("Escolha um jogador"): título com a posição e o jogador atual, botão Remover, abas de posição (GOL DEF MEI ATA), linha "Disponível para este slot Br$ X · Patrimônio Br$ Y", busca por nome ou sigla, filtro por clube, ordenação Preço/Média, lista com 10 jogadores visíveis e rolagem interna. Cada linha: sigla do clube, nome, status ("ainda não pontuou", "acima do orçamento"), preço e botão verde "Escalar".

- Abaixo do conjunto, na largura toda (campo + mercado): 4 painéis em grade 2×2 — Rodada (jogadores da última rodada com nota e variação de preço), Liga dos amigos (classificação com posição, escudo/sigla, nome, última rodada e total), Histórico (pílulas por rodada, média e melhor rodada) e Como pontua (regras recolhível). Títulos dos painéis no mesmo estilo, sem número grande — os totais ficam na navbar. Se só existirem 2 painéis, cada um ocupa a largura toda, um embaixo do outro.



LAYOUT CELULAR

- Mesma estrutura em coluna única, sem rolagem horizontal. A linha de custos da navbar quebra em duas linhas mantendo a pílula CAIXA à direita. Campo com bordas arredondadas e moldura igual ao desktop, com respiro em cima. O mercado abre como folha de baixo para cima. Sem texto de apresentação.



ESTILO

- Tema escuro (fundo quase preto esverdeado, cartões verde-escuro, verde vibrante de destaque, dourado para dinheiro) e tema claro equivalente, alternáveis.

- Tipografia forte e simples, números bem legíveis. Nada de firula: visual limpo de 2005, direto ao ponto.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://o-dream-squad.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/857987a8-83cb-4bc5-82e1-f4342d483d73).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
