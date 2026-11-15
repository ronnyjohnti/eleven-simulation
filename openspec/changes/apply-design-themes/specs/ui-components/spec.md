## Purpose

Fornecer componentes base reutilizáveis (Card, Button, Pill/Badge, Panel, PageShell) que encapsulam `DESIGN.md` e funcionam nos temas claro/escuro.

## ADDED Requirements

### Requirement: BaseCard conforme DESIGN.md

`BaseCard` SHALL usar `surface` com borda sutil (`border`), radius `card` (20px) e sombra correspondente ao `DESIGN.md`, sem expor cores fixas; SHALL respeitar `data-theme`.

#### Scenario: Card nos dois temas
- **WHEN** um `BaseCard` é renderizado em `light` e em `dark`
- **THEN** o fundo é `var(--color-surface)`, borda `var(--color-border)`, radius `var(--radius-card)` e o contraste com o texto interno é preservado

### Requirement: BaseButton com variantes primary/accent

`BaseButton` SHALL oferecer variantes `primary` (usa `primary` #00E559) e `accent` (usa `accent` #38BDF8) com radius `control` (20px) ou `pill` (9999px) conforme `DESIGN.md`; hover SHALL ser `lift` sutil, não troca de paleta.

#### Scenario: Variantes de botão
- **WHEN** `BaseButton` é usado como `primary` e `accent` em ambos os temas
- **THEN** cada variante usa a cor correta de `DESIGN.md`, mantém texto legível e preserva o radius esperado

### Requirement: Pill/Badge para labels e metadata

Componente `Pill`/`Badge` SHALL usar `JetBrains Mono`, `label-md` (12px/600), radius `pill`, e cores `text-secondary`/`border` sobre `surface` para metadados (ex.: posição, status).

#### Scenario: Badge técnico
- **WHEN** um `Pill` com `JOG | 72` é exibido em `SquadView` ou `ScoutView`
- **THEN** a tipografia é mono, o fundo respeita o tema e o componente é legível em `light`/`dark`

### Requirement: Panel/Section e PageShell

`Panel`/`Section` SHALL agrupar `Card`s com `section-padding` (80px) e `gap` (16px) de `DESIGN.md`; `PageShell` SHALL prover `max-width`, direção de grid e stacking responsivo idênticos à referência, sem recriar seções genéricas.

#### Scenario: Composição de página
- **WHEN** `FinancesView` ou `TacticsView` usa `PageShell` + `Panel`
- **THEN** o ritmo vertical, densidade de cards e empilhamento responsivo coincidem com a composição do HTML de referência

### Requirement: Componentes criados onde precisar

Onde uma view repete estrutura (ex.: `AppHeader`, `TopNav` — menu no topo com ícones SVG, legenda embaixo, sem emojis —, `StatCard`, `PlayerRow`), o sistema SHALL extrair um componente em `src/components/app/*` que consuma apenas tokens e os componentes base. Ícones SHALL ser SVG (ex.: `lucide-vue-next` ou `heroicons`), nunca emojis.

#### Scenario: Extração sob demanda
- **WHEN** `GameLayout` contém header/top-nav/linha repetida
- **THEN** existe um componente dedicado (`AppHeader.vue`, `TopNav.vue`, etc.) usado pelas páginas, sem duplicação de estilos

#### Scenario: TopNav com ícones e legenda
- **WHEN** `TopNav` é renderizado em `light` e `dark`
- **THEN** cada item exibe ícone SVG acima e legenda abaixo, sem emojis, com estado ativo usando `primary`/`accent` e acessível via tokens
