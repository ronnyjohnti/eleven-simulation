## Why

`DESIGN.md` define uma linguagem visual pronta (Neuform – fundo #00E559, surface #1A1B1E, primária #00E559, secondary #09090B, accent #38BDF8, Inter/JetBrains Mono, radius 20px) mas o frontend ainda usa tokens genéricos, estilos inline por view e um `useThemeStore` stub. Sem temas claro/escuro coerentes, cada página diverge visualmente e não há base para expandir o skin system.

## What Changes

- **Temas claro e escuro derivados de `DESIGN.md`**: mapear `colors`/`typography`/`spacing`/`rounded` para CSS variables (`--color-bg`, `--surface`, `--text-primary`, etc.) com duas variantes `light` e `dark` que preservam o mesmo contraste e hierarquia da referência (background/surface/text/border distintos).
- **Ativação e persistência de tema**: toggle claro/escuro em `App.vue`/`GameLayout`/`SettingsView`, persistência em `localStorage`, `prefers-color-scheme` como fallback e aplicação reativa sem reload via `useThemeStore`.
- **Componentes base onde precisar**: extrair `BaseCard`, `BaseButton`, `BasePill/Badge`, `Panel/Section`, `PageShell` (e `AppHeader`, `TopNav` — menu no topo com ícones SVG, legenda embaixo, sem emojis — onde fizer sentido) para substituir estilos inline e garantir radius/borda/sombra consistentes com `DESIGN.md`.
- **Aplicação nas páginas**: refatorar `InboxView`, `SquadView`, `PlayerView`, `MatchView`, `TacticsView`, `TrainingView`, `TransfersView`, `FinancesView`, `StaffView`, `ScoutView`, `YouthView`, `CalendarView`, `StandingsView`, `SettingsView`, `NewSaveView`, `SavesView`, `LoginView`/`RegisterView` e `GameLayout` para consumir apenas tokens e componentes base (sem cores fixas).
- **Não quebra de skin system**: manter compatibilidade com skins existentes (`default`, `dark-fm`, custom `skin.json`); `DESIGN.md` vira skin `neuform` (variantes `neuform-light` / `neuform-dark`) carregável pelo loader atual.

## Capabilities

### New Capabilities
- `theming`: sistema de temas claro/escuro baseado em `DESIGN.md` — definição de tokens, variantes, toggle, persistência e respeito a `prefers-color-scheme`.
- `ui-components`: biblioteca mínima de componentes base (`Card`, `Button`, `Pill/Badge`, `Panel`, `PageShell`) aderentes aos tokens e aos dois temas.

### Modified Capabilities
<!-- Nenhuma capability existente tem requisitos alterados; `build-health` permanece inalterado. -->

## Impact

- **Code**: `apps/frontend/src/assets/css/tokens.css`, `src/stores/useThemeStore.ts`, `src/services/*` (se houver skin loader), `src/components/base/*`, `src/components/app/*` (novos), `src/App.vue`, `src/views/GameLayout.vue`, todas as `src/views/*.vue`, `tailwind.config.*`/`postcss`.
- **APIs**: `useThemeStore` ( `activeTheme: 'light'|'dark'`, `toggleTheme()`, `setTheme()`, `init()` ), props de `BaseCard`/`BaseButton` (variantes); sem mudança em `@eleven/*`.
- **Dependencies**: nenhuma nova runtime (aproveita `vue`, `pinia`, `tailwindcss` já presentes); `Inter`/`JetBrains Mono` via `fontsource` ou `@import` se necessário.
- **Systems**: frontend dev/build, `vue-tsc` typecheck, `SettingsView` (import de skin custom), testes visuais manuais.
