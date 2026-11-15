## Purpose

Contrato visual e funcional da suíte de telas do jogo conforme `DESIGN.pen`: shell desktop, componentes de domínio de futebol (escudo, campo vetorial, card de jogador) e paridade completa entre temas claro e escuro.

## ADDED Requirements

### Requirement: Shell desktop presente em todas as rotas de jogo

Toda rota dentro do jogo SHALL renderizar `WindowChrome` (traffic lights + título dinâmico `Eleven — {clube} • 11 vs 11`) no topo e `StatusBar` (auto-save, versão, dot online/offline refletindo `navigator.onLine`) no rodapé, fora das duas linhas máximas da navegação.

#### Scenario: Chrome e status visíveis
- **WHEN** qualquer view de jogo é aberta em tema claro ou escuro
- **THEN** o chrome aparece acima da navegação e a status bar abaixo do conteúdo, sem quebrar o limite de 2 linhas da nav

### Requirement: TopNav em no máximo duas linhas com escudo real

A navegação SHALL ocupar no máximo 2 linhas: linha 1 (40px) com `ClubCrest` SVG (cores primária/secundária do clube + iniciais), nome do clube, data/rodada e ações; linha 2 (52px) com itens ícone-sobre-legenda. O item ativo SHALL usar `--color-primary` com texto escuro.

#### Scenario: Nav compacta com crest
- **WHEN** o usuário navega entre as telas
- **THEN** a topbar mantém 40px com o escudo renderizado em SVG e a nav 52px com scroll horizontal, total ≤ 92px

### Requirement: Telas fiéis aos frames de DESIGN.pen

Cada view SHALL corresponder ao layout do frame homônimo em `DESIGN.pen`: Inbox (hero de confronto com dois escudos + trilha de notícias), Elenco (grid de cards com foto/iniciais, pílula de posição, OVR em destaque), Táticas (campo vetorial com 11 tokens posicionados + chips de instrução), Treino (4 cards de foco), Mercado (tabs + cards com CTA "Propor"), Finanças (stat cards + barras receitas/despesas + transações), Scout (linhas de relatório com potencial), Base (cards de jovem com "Promover"), Calendário (lista de rodadas), Classificação (tabela com líder em primary), Jogo Ao Vivo (placar central + campo ao vivo), Jogador (foto grande + barras de atributos) e Saves (lista + card de novo jogo).

#### Scenario: Layout correspondente ao mockup
- **WHEN** uma tela é comparada ao seu frame em `DESIGN.pen`
- **THEN** a hierarquia (hero/cards/tabela), densidade e componentes base usados são equivalentes

### Requirement: Fidelidade ao futebol de campo

Nenhuma tela SHALL exibir iconografia de futebol americano (yard lines, end zones, bola oval). O campo SHALL ser desenhado em vetor com marcações oficiais: linha lateral, linha do meio, círculo central com marca, grandes e pequenas áreas, meia-lua, marcas de pênalti e gols. Somente o goleiro SHALL ter tratamento distinto (dourado).

#### Scenario: Campo vetorial correto
- **WHEN** Táticas ou Jogo Ao Vivo renderiza o campo
- **THEN** as marcações são de futebol de campo e o goleiro é o único token dourado

### Requirement: Paridade de temas claro e escuro

Todas as telas SHALL funcionar nos temas `light` e `dark` via `[data-theme]`, consumindo exclusivamente tokens (`--color-*`, radius, spacing). Cores literais SHALL ser permitidas apenas em `tokens.css` e nos componentes base/app. Texto sobre `--color-primary` SHALL permanecer escuro (#09090B) nos dois temas.

#### Scenario: Auditoria por tema
- **WHEN** cada tela é alternada entre claro e escuro
- **THEN** não há texto ilegível, superfícies invertidas incorretamente nem cores literais fora dos tokens; `pnpm lint` permanece sem erros

### Requirement: Assets reais offline-first

Fotos de jogadores e escudos SHALL vir de assets estáticos locais (`public/`) ou fallback vetorial (iniciais para fotos, `ClubCrest` SVG para escudos). Nenhum elemento SHALL depender de rede.

#### Scenario: Sem rede
- **WHEN** o app roda offline
- **THEN** escudos e fotos carregam dos assets locais ou caem no fallback sem quebrar layout
