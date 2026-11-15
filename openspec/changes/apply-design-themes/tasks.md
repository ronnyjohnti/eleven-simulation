## 1. Fundação de tema (tokens + store)

- [x] 1.1 Reescrever `apps/frontend/src/assets/css/tokens.css` mapeando `DESIGN.md` para `:root` (light) e `[data-theme="dark"]` (dark) com `--color-bg/surface/text/text-secondary/border/primary/accent/secondary`, `--radius-card/control/pill`, `--font-display/body/mono`, `--spacing-*` e `--section-padding`
- [x] 1.2 Evoluir `src/stores/useThemeStore.ts` para `activeTheme: 'light'|'dark'`, `init()` (localStorage `eleven:theme` → `prefers-color-scheme` → `light`), `setTheme()`/`toggleTheme()` via `documentElement.dataset.theme` + `localStorage`, e `applyExternalSkin()` mesclando `skin.json`; manter `loadAndApplySkin('default'|'dark-fm')` como aliases para `neuform-light`/`neuform-dark`
- [x] 1.3 Adicionar inicialização síncrona do tema em `src/main.ts` (antes de `app.mount`) e `<script>` inline opcional em `index.html` para evitar FOUC; registrar skins `neuform-light`/`neuform-dark` no loader existente
- [x] 1.4 Ajustar `tailwind` para uso via `var()` (`bg-[var(--color-surface)]` etc.) sem mapeamento custom e validar `pnpm --filter frontend typecheck` sem cores literais

## 2. Biblioteca base de componentes

- [x] 2.1 Robustecer `src/components/base/BaseCard.vue` (fundo `surface`, borda `border`, radius `card` 20px, sombra sutil, sem cores fixas)
- [x] 2.2 Robustecer `src/components/base/BaseButton.vue` (variantes `primary` #00E559 / `accent` #38BDF8, radius `control` 20px / `pill` 9999px, hover lift, `type`/`variant` props)
- [x] 2.3 Criar `src/components/base/BasePill.vue` e `BaseBadge.vue` (JetBrains Mono, `label-md` 12/600, radius `pill`, cores `text-secondary`/`border` sobre `surface`)
- [x] 2.4 Criar `src/components/base/Panel.vue`/`Section.vue` e `src/components/base/PageShell.vue` (gap 16, section-padding 80, max-width, stacking responsivo de `DESIGN.md`)
- [x] 2.5 Extrair componentes de app onde houver repetição: `src/components/app/AppHeader.vue` e `TopNav.vue` (menu no topo com ícones SVG, legenda embaixo, sem emojis, usado por `GameLayout.vue` — substitui `Sidebar.vue`), `StatCard.vue`/`PlayerRow.vue` se necessário, consumindo apenas tokens e base

## 3. Shell da aplicação

- [x] 3.1 Refatorar `src/App.vue` e `src/views/GameLayout.vue` para `PageShell` + `TopNav` (menu no topo, ícones SVG + legenda embaixo, sem emojis, sem `Sidebar`) + toggle claro/escuro (sem reload, com `useThemeStore`)
- [x] 3.2 Refatorar `src/views/SettingsView.vue` para controles de tema (toggle, `loadAndApplySkin`, import `skin.json` custom via `applyExternalSkin`) mantendo compatibilidade com skins existentes

## 4. Aplicação dos temas nas páginas (sem cores fixas)

- [x] 4.1 Migrar `InboxView.vue`, `SquadView.vue`, `PlayerView.vue` para `BaseCard`/`BasePill`/`Panel`/`PageShell` usando apenas tokens
- [x] 4.2 Migrar `MatchView.vue`, `TacticsView.vue` (incl. `TacticalBoard.vue`), `TrainingView.vue` para tokens e componentes base
- [x] 4.3 Migrar `TransfersView.vue`, `ScoutView.vue`, `YouthView.vue` para tokens e `Base*`
- [x] 4.4 Migrar `FinancesView.vue`, `StaffView.vue`, `CalendarView.vue`, `StandingsView.vue` para tokens e `Base*`
- [x] 4.5 Migrar `NewSaveView.vue`, `SavesView.vue`, `LoginView.vue`, `RegisterView.vue`, `HistoryView.vue`, `CompetitionsView.vue` para tokens e `PageShell`

## 5. Tipografia e motion

- [x] 5.1 Adicionar `Inter` e `JetBrains Mono` (via `@fontsource` ou `@import` em `tokens.css`) e aplicar `display-lg`/`body-md`/`label-md` nos componentes base e páginas
- [x] 5.2 Garantir motion respeita `prefers-reduced-motion` e efeitos WebGL/gradientes ficam como camada de apoio (`pointer-events:none`) atrás do conteúdo

## 6. Verificação

- [x] 6.1 Auditar que `src/views/*.vue` e `GameLayout.vue` não contêm cores literais (`#hex`, `bg-gray-*` fixo) fora de `tokens.css`/`components/base`; `pnpm lint` 0 erros
- [x] 6.2 Verificar `light`/`dark` em todas as páginas, persistência após reload, fallback `prefers-color-scheme` e import de `skin.json` custom; `pnpm typecheck` e `pnpm build` (`vue-tsc -b && vite build`) sem erros e `pnpm test` sem regressão
