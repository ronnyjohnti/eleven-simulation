## Context

Ver `proposal.md` para motivação. Estado atual: `apps/frontend/src/assets/css/tokens.css` define tokens genéricos (`--color-bg #ffffff`, `--color-accent #2563eb`), `src/stores/useThemeStore.ts` é stub (`activeSkinId: 'default'|'dark-fm'`, `loadAndApplySkin`), `src/components/base/{BaseCard,BaseTable,BaseButton,BaseModal}.vue` e `TacticalBoard.vue` existem mas não refletem `DESIGN.md`. Views (`InboxView` … `TransfersView`, `GameLayout`) usam classes Tailwind e cores literais; `GameLayout` usa `Sidebar` lateral. `DESIGN.md` (Neuform) é a fonte da verdade: `colors` primary #00E559, secondary #09090B, accent #38BDF8, background #00E559, surface #1A1B1E, text-primary #FFFFFF, text-secondary #A1A1AA, border #27272A; `typography` Inter 64/16, JetBrains Mono 12; `rounded` 20/9999; `spacing` 8/16/24/80; guardrails exigem preservar hierarquia e não achatar em grid genérico. Novo requisito: menu no topo com ícones SVG, legenda embaixo, sem emojis.

Restrições: `tailwindcss` 4.3 já presente, `vue-tsc` strict, `useThemeStore` deve continuar compatível com skins existentes (`default`, `dark-fm`, custom `skin.json`).

## Goals / Non-Goals

**Goals:**
- Traduzir `DESIGN.md` em dois temas `light`/`dark` via CSS variables, aplicados sem reload e persistidos.
- Fazer `src/components/base` e novos `src/components/app` serem a única fonte de estilo para páginas (nenhuma cor fixa fora de `tokens.css`).
- Aplicar os temas a todas as views listadas na proposal mantendo a composição, densidade e motion da referência.
- Manter compatibilidade com o skin loader atual (`neuform-light`/`neuform-dark` como skins).

**Non-Goals:**
- Refatorar lógica de domínio (Dexie, simulation-engine, backend) — apenas apresentação.
- Adicionar Three.js/WebGL além do que `DESIGN.md` já exige (efeitos ficam como camada de apoio, não como feature nova).
- Introduzir biblioteca de UI externa (shadcn, Headless UI) neste change.

## Decisions

### D1 — Tokens como CSS variables com variantes `light`/`dark`

**Decisão:** Reescrever `tokens.css` para declarar `:root` (light) e `[data-theme="dark"]` (dark) com variáveis semânticas (`--color-bg`, `--color-surface`, `--color-text`, `--color-text-secondary`, `--color-border`, `--color-primary`, `--color-accent`, `--color-secondary`, `--radius-card` 20px, `--radius-control` 20px, `--radius-pill` 9999px, `--font-display` Inter, `--font-mono` JetBrains Mono, `--spacing-*`, `--section-padding` 80px). Mapear `background` #00E559 → `light.bg` e `surface` #1A1B1E com contraste ajustado para `dark`.

**Racional:** Mantém papéis distintos bg/surface/text/border exigidos em `specs/theming` e permite `bg-[var(--color-surface)]` sem mapear Tailwind.

**Alternativa:** Mapear no `tailwind.config.ts` (`colors: { surface: 'var(--color-surface)' }`) — considerado, mas direto via `var()` evita duplicação e funciona com `vue-tsc`.

### D2 — `useThemeStore` como fonte única

**Decisão:** Evoluir stub para `activeTheme: 'light'|'dark'`, `init()` (lê `localStorage` `eleven:theme` → `prefers-color-scheme` → `light`), `setTheme()`/`toggleTheme()` que escreve `document.documentElement.dataset.theme` e `localStorage`, e `applyExternalSkin(config)` que mescla `skin.json` sobre as variables atuais. Manter `loadAndApplySkin('default'|'dark-fm')` como aliases para retrocompatibilidade (`neuform-light`/`neuform-dark`).

**Racional:** Reuso do loader existente, evita reload, e `data-theme` permite CSS puro sem JS por componente.

**Alternativa:** Classe `dark` no `body` — rejeitada, `data-theme` é mais explícito para dois temas nomeados.

### D3 — Tailwind via `var()` + `@tailwind` intacto

**Decisão:** Manter `@tailwind base/components/utilities` em `main.css` e usar utilitários com valores variáveis (`bg-[var(--color-bg)]`, `text-[var(--color-text)]`, `border-[var(--color-border)]`, `rounded-[var(--radius-card)]`). Não gerar tema Tailwind custom.

**Racional:** Menor churn, `vue-tsc` aprova, e `build-health` exige `vite build` sem erros.

### D4 — Biblioteca base + extração sob demanda

**Decisão:** Robustecer `BaseCard` (surface/border/radius/shadow), `BaseButton` (`primary`/`accent`, `control`/`pill`), criar `BasePill`/`BaseBadge` (mono, label-md) e `Panel`/`PageShell` (spacing 16/80, max-width, stacking). Onde houver repetição, extrair `src/components/app/{AppHeader,TopNav,StatCard,PlayerRow,TacticalBoard}.vue` (se já existir, adaptar). `TopNav` é menu no topo (não lateral) com ícones SVG (`lucide-vue-next` ou `heroicons`), legenda embaixo do ícone, sem emojis, estado ativo via `primary`/`accent` e tokens. `Sidebar` existente será removido/substituído por `TopNav`. Views só compõem, não estilizam.

**Racional:** Satisfaz `specs/ui-components` (TopNav com ícones + legenda) e evita achatar layout em grid genérico — cada extração preserva hierarquia da referência. Top no topo melhora densidade horizontal e alinha com `DESIGN.md` (dashboard denso, não sidebar genérica).

**Alternativa:** Um único `UiKit` — rejeitado, granularidade facilita testes visuais por página. Manter `Sidebar` lateral — rejeitado pelo requisito de menu no topo.

### D5 — Fontes Inter / JetBrains Mono

**Decisão:** Importar via `fontsource` (`@fontsource/inter`, `@fontsource/jetbrains-mono`) ou `@import` no `tokens.css`, declarar `--font-display: 'Inter'` etc., e aplicar em `body`/`label`.

**Alternativa:** Google Fonts CDN — rejeitada por offline-first do jogo.

### D6 — Motion e WebGL como apoio

**Decisão:** Não adicionar canvas novo; preservar `transition`/`hover lift`/`staggered` já existentes nos cards e manter efeitos (gradientes, partículas) como camada atrás do conteúdo, `pointer-events:none`, `prefers-reduced-motion` respeitado.

**Racional:** Alinha com `DESIGN.md` Motion/WebGL e evita regressão de performance.

## Risks / Trade-offs

- **Contraste AA quebra ao inverter #00E559/#1A1B1E para light** → Mitigação: ajustar `light.text` para `#09090B` e testar ratio ≥4.5:1; escuro permanece `#FFFFFF` sobre `#1A1B1E`.
- **Tailwind `bg-[var()]` não purga em classes dinâmicas** → Mitigação: manter classes literais nas templates (não concatenar), usar `safelist` se necessário.
- **Flash de tema (FOUC)** → Mitigação: `init()` síncrono no `main.ts` antes de `app.mount`, além de `<script>` inline opcional no `index.html` que lê `localStorage`.
- **Skins custom sobrescrevem `DESIGN.md`** → Mitigação: `applyExternalSkin` mescla apenas chaves conhecidas, valida JSON e mantém fallback para `neuform`.
- **Esquecer página sem migração** → Mitigação: checklist por view em `tasks.md` e `pnpm lint` que proíbe `#hex`/`bg-gray-` fora de `components/base`.

## Migration Plan

1. Land `tokens.css` + `useThemeStore` + `Base*` (sem quebrar `default`/`dark-fm`; `neuform` adicionado, não substitui).
2. Refatorar `App.vue`/`GameLayout.vue` para `PageShell` + `TopNav` (menu no topo, ícones SVG + legenda embaixo, sem emojis) + toggle; remover `Sidebar`.
3. Migrar views em lotes (Inbox/Squad/Player → Tactics/Training → Transfers/Finances/Staff → demais) cada lote com `vue-tsc --noEmit` + revisão visual light/dark.
4. Verificar `pnpm lint/typecheck/build/test` e `prefers-color-scheme` + persistência.
5. Rollback: `documentElement.removeAttribute('data-theme')` e voltar `tokens.css` anterior; `useThemeStore` mantém alias para skins antigas, sem migração de dados.

## Open Questions

- **Nenhuma pendência que mude specs ou tasks.** Dúvida menor: `background` #00E559 idêntico a `primary` — no `light` usamos `#00E559` só para `primary`/`accent`, e `bg` vai para `#FFFFFF`/`#F5F5F0` para legibilidade; confirmar com design em follow-up visual não bloqueia o change.
