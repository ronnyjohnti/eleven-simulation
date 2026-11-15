## Context

Ver `proposal.md`. Estado atual: o shell desktop já existe no código — `WindowChrome.vue`, `StatusBar.vue`, `ClubCrest.vue` (SVG) e `TopNav.vue` (2 linhas: 40px crest + 52px nav) implementados e verdes em typecheck/build/lint. Os tokens light/dark (`[data-theme]`) já estão em `tokens.css` com variáveis `$color-*` equivalentes registradas no `DESIGN.pen`. As views, porém, ainda têm layouts antigos que não correspondem aos 13 frames validados do pen, e a paridade light/dark nunca foi auditada tela a tela. O pen usa imagens geradas por IA para fotos/escudos; no código esses elementos precisam ser assets locais ou fallback vetorial (offline-first).

Restrições: nenhuma dependência nova; rotas existentes não mudam de nome; `pnpm lint/typecheck/build/test` devem permanecer verdes após cada lote.

## Goals / Non-Goals

**Goals:**

- Mapear cada frame do pen → view e reconstruir o template/estilos usando apenas componentes base + tokens.
- Extrair `FootballPitch.vue` (SVG puro) reutilizado por Táticas e Jogo Ao Vivo.
- Garantir paridade light/dark auditando cada tela nos dois modos.
- Servir fotos de jogadores de `public/` com fallback para iniciais quando o asset não existir.

**Non-Goals:**

- Novas mecânicas de jogo ou mudanças de simulação/engine.
- Substituir o sistema de skins (`useThemeStore`/skins custom) — apenas consumir os tokens.
- Responsividade mobile dedicada (o alvo é desktop, como no pen).

## Decisions

### D1 — Mapeamento direto frame → view

**Decisão:** tabela 1:1 entre frames do pen e views (Inbox→InboxView, Elenco→SquadView, Táticas→TacticsView, Treino→TrainingView, Mercado→TransfersView, Finanças→FinancesView, Scout→ScoutView, Base→YouthView, Calendário→CalendarView, Classificação→StandingsView, Jogo Ao Vivo→MatchView, Jogador→PlayerView, Saves→SavesView+NewSaveView).

**Racional:** evita ambiguidade de escopo; cada task verifica contra um frame específico.

### D2 — FootballPitch como componente SVG único

**Decisão:** criar `src/components/app/FootballPitch.vue` desenhando o campo em SVG puro (viewBox fixo, marcações brancas semitransparentes sobre verde), aceitando props `players` (array com posição x/y%, inicial, label, isGK) e `live` (modo ao vivo). Reusado em TacticsView e MatchView.

**Alternativa:** imagem gerada por IA — rejeitada: já produziu campo de futebol americano no pen e viola offline-first/previsibilidade.

### D3 — Fotos locais + fallback

**Decisão:** assets em `apps/frontend/public/players/<id>.jpg` (gerados uma vez e commitados); componente de card tenta a foto e cai para iniciais sobre `--color-surface-muted` se ausente. Escudos sempre vetoriais via `ClubCrest` (cores por clube vindas de mapa estático id→cores).

**Racional:** offline-first, sem custo de rede, e escudos SVG escalam melhor que bitmap.

### D4 — Tema verificado por tela, não por app

**Decisão:** cada task de tela inclui verificação explícita em `light` e `dark` antes de marcar concluída; auditoria final varre as 13 telas nos dois temas.

**Racional:** paridade foi requisito central do pedido e regressões são por-tela.

### D5 — Sem novas dependências de UI

**Decisão:** continuar com Tailwind via `var()` + componentes base próprios; ícones continuam SVG inline (sem lucide runtime) para manter o bundle enxuto e consistente com `TopNav`.

## Risks / Trade-offs

- **Divergência pen↔código em detalhes de espaçamento** → Mitigação: usar exclusivamente a escala de spacing dos tokens (8/16/24/80) e revisar lado a lado com o screenshot do frame.
- **Fotos faltantes gerando cards feios** → Mitigação: fallback de iniciais estilizado obrigatório em todo card de jogador.
- **Escopo grande (13 telas)** → Mitigação: lotes de tarefas independentes; gates de build/lint entre lotes.
- **Mapa de cores de clubes incompleto (só Série A seed)** → Mitigação: `ClubCrest` aceita override e cai em cores neutras do tema para clubes sem entrada.

## Migration Plan

1. Lote 1: shell + componentes compartilhados (`FootballPitch`, helpers de crest/foto).
2. Lotes 2–5: views por grupo (Inbox/Squad → Táticas/Treino → Mercado/Finanças/Scout/Base → Calendário/Classificação/Jogo/Jogador/Saves), cada lote com `vue-tsc --noEmit` + revisão visual light/dark.
3. Auditoria final de temas nas 13 telas + gates completos.
4. Rollback: revert por lote (commits separados); nenhum dado migrado.

## Open Questions

- Nenhuma pendência que mude specs ou tasks; distribuição exata das posições dos 11 tokens no campo segue formação selecionada na view (4-3-3 default igual ao pen).
