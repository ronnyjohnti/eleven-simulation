## 1. Shell e componentes compartilhados

- [x] 1.1 Verificar `WindowChrome` + `StatusBar` em todas as rotas de jogo via `GameLayout` (chrome acima da nav, status abaixo do conteúdo) e ajustar `max-height` do `.top` para 92px (40 crest row + 52 nav)
- [x] 1.2 Criar `src/components/app/FootballPitch.vue` em SVG puro: touchline, linha do meio, círculo central com marca, grandes/pequenas áreas, meias-luas, marcas de pênalti e gols; props `players` ({x,y,inicial,label,isGK}[]) e `live`
- [x] 1.3 Criar mapa estático clube→cores do escudo (id→primary/secondary/iniciais) para `ClubCrest` com fallback neutro, e helper de foto de jogador (`public/players/<id>.jpg` → fallback iniciais)

## 2. Lote A — Inbox e Elenco

- [x] 2.1 Reconstruir `InboxView` conforme frame 01: hero de confronto (dois escudos 64px + "FLA vs PAL — Sáb 16:00" + local/rodada) e trilha de 3 news cards com tag mono (PROPOSTA/SCOUT/DM); verificar light/dark
- [x] 2.2 Reconstruir `SquadView` conforme frame 02: título + grid de Player Cards (foto/iniciais 64px circular, nome 13px, pílula de posição mono, OVR 22px em primary, barra de forma) usando BaseCard/BasePill; verificar light/dark

## 3. Lote B — Táticas e Treino

- [x] 3.1 Reconstruir `TacticsView` conforme frame 03: seletor de formação em pílula + `FootballPitch` com 11 tokens posicionados (GK dourado) + painel lateral 360px com chips de instrução (ativo em primary); verificar light/dark
- [x] 3.2 Reconstruir `TrainingView` conforme frame 04: 4 cards de foco (Físico/Técnico/Tático/Descanso) com card ativo em primary e texto escuro, percentual e descrição; verificar light/dark

## 4. Lote C — Mercado, Finanças, Scout e Base

- [x] 4.1 Reconstruir `TransfersView` conforme frame 05: tabs em pílulas (Mercado ativo) + grid de cards com foto/iniciais, nome, posição mono, valor em primary e CTA "Propor" accent pill; manter fluxo de oferta existente; verificar light/dark
- [x] 4.2 Reconstruir `FinancesView` conforme frame 06: stat cards centralizados + card de barras receitas/despesas (barras primary/accent por altura) + lista de transações com valores coloridos; verificar light/dark
- [x] 4.3 Reconstruir `ScoutView` conforme frame 07: linhas de relatório (foto 48px, nome, potencial em primary, estrelas) dentro de cards; verificar light/dark
- [x] 4.4 Reconstruir `YouthView` conforme frame 08: grid de Youth Cards (foto 72px, nome, posição, POT em primary, botão Promover accent); verificar light/dark

## 5. Lote D — Calendário, Classificação, Jogo, Jogador e Saves

- [x] 5.1 Reconstruir `CalendarView` conforme frame 09: lista de rodadas em cards (rodada mono secundária, jogo body, dia em primary); verificar light/dark
- [x] 5.2 Reconstruir `StandingsView` conforme frame 10: header mono (# Clube P V SG) + linhas com líder em primary/texto escuro; verificar light/dark
- [x] 5.3 Reconstruir `MatchView` conforme frame 11: placar central (clubes 18px + placar 32px primary) + `FootballPitch` modo live + narração existente preservada; verificar light/dark
- [x] 5.4 Reconstruir `PlayerView` conforme frame 12: foto 96px + identidade à esquerda (360px) e barras de atributos à direita (label 100px + barra primary + valor mono); verificar light/dark
- [x] 5.5 Reconstruir `SavesView`/`NewSaveView` conforme frame 13: lista de saves com CTA Carregar + card lateral Novo Jogo com CTA accent; verificar light/dark

## 6. Auditoria de temas e gates

- [x] 6.1 Auditar as 13 telas nos temas light e dark alternando `[data-theme]`: contraste do texto sobre primary/surface, sem cores literais fora de tokens/base (grep `#hex|bg-gray` em views), i18n para strings novas (pt-BR/en-US/es-ES)
- [x] 6.2 Rodar `pnpm typecheck` (6/6), `pnpm build` (vue-tsc -b && vite build), `pnpm lint` (0 erros) e `pnpm test` sem regressão; revisão visual final comparando cada view ao seu frame no pen
