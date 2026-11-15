## Purpose

Define temas claro e escuro fiéis a DESIGN.md (Neuform) com tokens, variantes e comportamento de troca/persistência para toda a aplicação.

## ADDED Requirements

### Requirement: Tokens derivados de DESIGN.md

O sistema SHALL mapear `DESIGN.md` (`colors.primary #00E559`, `secondary #09090B`, `accent #38BDF8`, `background #00E559`, `surface #1A1B1E`, `text-primary #FFFFFF`, `text-secondary #A1A1AA`, `border #27272A`, `typography` Inter/JetBrains Mono, `spacing` 8/16/24/80, `rounded` 20/9999) para CSS variables semânticas (`--color-bg`, `--color-surface`, `--color-text`, `--color-text-secondary`, `--color-border`, `--color-primary`, `--color-accent`, `--radius-card`, `--radius-control`, `--radius-pill`, `--font-display`, `--font-body`, `--font-mono`).

#### Scenario: Variantes light e dark expõem os mesmos tokens
- **WHEN** o app carrega com tema `light` e depois com `dark`
- **THEN** ambos definem o mesmo conjunto de variables, mantendo os papéis distintos (bg/surface/text/border) e o contraste equivalente ao da referência

#### Scenario: Tipografia respeita DESIGN.md
- **WHEN** um heading `display-lg` ou um `label-md` é renderizado
- **THEN** usa `Inter` (display/body) e `JetBrains Mono` (label) com tamanhos/pesos de `DESIGN.md`

### Requirement: Tema claro e escuro selecionável

O sistema SHALL oferecer dois temas `light` e `dark` baseados nos mesmos tokens (inversão de `bg`/`surface`/`text`/`border`), selecionáveis via toggle e via import de `skin.json` compatível.

#### Scenario: Toggle claro/escuro
- **WHEN** usuário aciona o toggle de tema em `App.vue`, `GameLayout` ou `SettingsView`
- **THEN** o atributo `data-theme` (ou classe) no `documentElement` muda imediatamente, sem reload, e todas as páginas refletem a nova paleta

#### Scenario: Skins Neuform carregáveis
- **WHEN** o app carrega `neuform-light` / `neuform-dark` (derivados de `DESIGN.md`) ou um `skin.json` custom
- **THEN** as variables são aplicadas reativamente sem recarregar a página

### Requirement: Persistência e preferência do sistema

O tema ativo SHALL persistir em `localStorage` e, na ausência de escolha, respeitar `prefers-color-scheme`. A inicialização SHALL aplicar o tema antes do primeiro paint para evitar flash.

#### Scenario: Persistência entre sessões
- **WHEN** usuário escolhe `dark`, recarrega a página
- **THEN** o tema permanece `dark`

#### Scenario: Fallback para prefers-color-scheme
- **WHEN** não há tema salvo e o SO está em `dark`
- **THEN** o app inicia em `dark`

### Requirement: Páginas consomem apenas tokens

Todas as páginas listadas em `proposal.md` SHALL consumir apenas CSS variables/tokens (nenhuma cor `#hex`/`bg-gray-800` fixa fora dos componentes base). O contraste bg/surface/text/border SHALL permanecer distinto nos dois temas.

#### Scenario: Nenhuma cor fixa nas views
- **WHEN** `pnpm lint` / revisão visual percorre `src/views/*.vue` e `GameLayout.vue`
- **THEN** não há classes ou estilos com cores literais fora de `tokens.css` / `components/base` / `components/app`

### Requirement: Acessibilidade de contraste por tema

Cada tema SHALL manter contraste WCAG AA para texto primário/secundário sobre `bg` e `surface` nas combinações usadas nos cards e botões de `DESIGN.md`.

#### Scenario: Contraste validado
- **WHEN** `light` e `dark` são auditados com as combinações `text-primary` sobre `bg` e `surface`
- **THEN** o ratio é >= 4.5:1
