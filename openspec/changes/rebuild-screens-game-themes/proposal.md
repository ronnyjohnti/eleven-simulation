## Why

`DESIGN.pen` agora contém mockups validados para 13 telas do jogo com identidade desktop (window chrome, status bar, escudos reais em SVG, fotos de jogadores e campo de futebol vetorial — 11 contra 11, só o goleiro usa as mãos). As views atuais do frontend ainda estão genéricas/"web-like", sem paridade com esses mockups, e o tema claro/escuro não foi verificado tela a tela.

## What Changes

- **Reconstruir todas as telas** para corresponder aos frames de `DESIGN.pen`: Inbox (hero de jogo + trilha de notícias), Elenco (grid de cards de jogador com foto/pílula de posição/OVR), Táticas (campo vetorial 4-3-3 com 11 tokens + chips de instrução), Treino (cards de foco), Mercado (tabs + cards com CTA "Propor"), Finanças (stat cards + gráfico de barras), Scout (linhas de relatório), Base (cards de jovem com promover), Calendário (rodadas), Classificação (tabela com líder destacado), Jogo Ao Vivo (placar + campo), Jogador (detalhe com barras de atributos) e Saves/Novo Jogo.
- **Shell desktop completo**: `WindowChrome` (traffic lights + título dinâmico), `StatusBar` (auto-save, versão, dot online/offline) e `TopNav` em no máximo duas linhas (40px crest row + 52px icon nav) — já existentes, mas agora exigidos em todas as rotas de jogo.
- **Escudo real por clube**: componente `ClubCrest` (SVG) com cores primária/secundária por clube usado na topbar, hero de jogo, cards de jogador e tabela.
- **Fidelidade ao futebol**: proibida qualquer iconografia de futebol americano; campo desenhado em vetor (linhas, círculo central, grandes/pequenas áreas, meia-lua, marca do pênalti, gols); apenas o goleiro tem tratamento visual distinto (dourado).
- **Temas claro e escuro garantidos**: cada tela SHALL ser verificada nos dois modos via `[data-theme]`, consumindo somente tokens (`$color-*`, radius, spacing) — zero cores literais fora de `tokens.css`/componentes base.

## Capabilities

### New Capabilities

- `game-screen-suite`: contrato de layout e theming das 13 telas do jogo conforme `DESIGN.pen` — shell desktop (chrome/status/nav), componentes de domínio (crest, pitch, player card) e paridade light/dark em toda a suíte.

### Modified Capabilities

<!-- Nenhuma capability arquivada é alterada; `build-health` permanece inalterado. -->

## Impact

- **Code**: `apps/frontend/src/views/*.vue` (13 views), `src/components/app/*` (`WindowChrome`, `StatusBar`, `ClubCrest`, `TopNav`, novo `FootballPitch.vue`), `src/components/base/*` (reuso), `public/` (fotos de jogadores como assets estáticos com fallback para iniciais), `packages/localization` (novas chaves pt-BR/en-US/es-ES).
- **APIs**: props de `TopNav` ganham `matchday`; `ClubCrest` recebe `primary/secondary/initials` derivados do clube; nenhuma mudança em `@eleven/*`.
- **Dependencies**: nenhuma nova runtime; fotos viram assets estáticos locais (offline-first).
- **Systems**: `pnpm typecheck/build/lint/test` continuam obrigatórios; revisão visual manual light/dark por tela.
