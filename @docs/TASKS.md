# TASKS.md

> Backlog técnico do projeto. Gerado a partir de SPEC.md, PLAN.md e CONSTITUTION.md.
> Cada tarefa deve caber em 1 dia de trabalho ou menos.

---

## Legenda

| Campo | Valores |
|-------|---------|
| **Tipo** | `SETUP` `FEAT` `TEST` `REFACTOR` `DOCS` |
| **Camada** | `INFRA` `ENGINE` `FRONTEND` `BACKEND` `SHARED` |
| **Status** | `TODO` `WIP` `DONE` |
| **Deps** | IDs das tarefas que devem ser concluídas antes |

---

## Fase 0 — Foundation

> Objetivo: Preparar a estrutura base do monorepo antes de qualquer feature.

---

### T-001
- **Tipo**: SETUP / INFRA
- **Título**: Inicializar monorepo com pnpm workspaces
- **Descrição**: Criar `pnpm-workspace.yaml`, estrutura de pastas `apps/` e `packages/`, e `package.json` raiz com scripts globais (`dev`, `build`, `test`, `lint`).
- **Deps**: —
- **Status**: DONE

---

### T-002
- **Tipo**: SETUP / INFRA
- **Título**: Configurar Turbo pipeline (opcional)
- **Descrição**: Adicionar `turbo.json` com pipelines de `build`, `test` e `lint`. Garantir cache entre pacotes.
- **Deps**: T-001
- **Status**: DONE

---

### T-003
- **Tipo**: SETUP / SHARED
- **Título**: Criar skeleton do pacote `shared-types`
- **Descrição**: Inicializar `packages/shared-types` com `package.json`, `tsconfig.json` (strict), e `src/index.ts` vazio.
- **Deps**: T-001
- **Status**: DONE

---

### T-004
- **Tipo**: SETUP / ENGINE
- **Título**: Criar skeleton do pacote `simulation-engine`
- **Descrição**: Inicializar `packages/simulation-engine` com `package.json`, `tsconfig.json` (strict, sem lib DOM), Vitest e `src/index.ts`. Adicionar lint rule proibindo imports de `vue`, `pinia` e `window`.
- **Deps**: T-001
- **Status**: DONE

---

### T-005
- **Tipo**: SETUP / SHARED
- **Título**: Criar skeleton do pacote `database-schema`
- **Descrição**: Inicializar `packages/database-schema` com `package.json`, `tsconfig.json` e estrutura de pastas `src/schema.ts`, `src/migrations.ts`, `src/seeds/`.
- **Deps**: T-001
- **Status**: DONE

---

### T-006
- **Tipo**: SETUP / SHARED
- **Título**: Criar skeleton do pacote `localization`
- **Descrição**: Inicializar `packages/localization` com `package.json`, estrutura de pastas `pt-BR/`, `en-US/`, `es-ES/` e `index.ts` exportando os três idiomas.
- **Deps**: T-001
- **Status**: DONE

---

### T-007
- **Tipo**: SETUP / FRONTEND
- **Título**: Inicializar projeto frontend com Vue 3 + Vite + TypeScript
- **Descrição**: Criar `apps/frontend` via `npm create vue@latest`. Configurar `tsconfig.json` strict, `vite.config.ts` com alias de paths (`@/`), e remover conteúdo boilerplate.
- **Deps**: T-001
- **Status**: DONE

---

### T-008
- **Tipo**: SETUP / FRONTEND
- **Título**: Configurar Pinia no frontend
- **Descrição**: Instalar e registrar Pinia. Criar estrutura de pastas `src/stores/`. Adicionar store vazio de exemplo (`useAppStore`).
- **Deps**: T-007
- **Status**: DONE

---

### T-009
- **Tipo**: SETUP / FRONTEND
- **Título**: Configurar Vue Router no frontend
- **Descrição**: Instalar e registrar Vue Router. Criar estrutura de pastas `src/router/` e `src/views/`. Definir rotas placeholder para Inbox, Elenco, Táticas, Transferências, Finanças.
- **Deps**: T-007
- **Status**: DONE

---

### T-010
- **Tipo**: SETUP / FRONTEND
- **Título**: Configurar Vue I18n no frontend
- **Descrição**: Instalar e registrar Vue I18n. Conectar ao pacote `localization`. Configurar locale padrão `pt-BR` e fallback `en-US`.
- **Deps**: T-007, T-006
- **Status**: DONE

---

### T-011
- **Tipo**: SETUP / FRONTEND
- **Título**: Configurar DexieJS no frontend
- **Descrição**: Instalar DexieJS. Criar `src/db/index.ts` com instância do banco conectada ao `database-schema`. Exportar instância singleton.
- **Deps**: T-007, T-005
- **Status**: DONE

---

### T-012
- **Tipo**: SETUP / BACKEND
- **Título**: Inicializar projeto Laravel
- **Descrição**: Criar `apps/backend-api` com Laravel 11. Configurar `.env.example` com variáveis de PostgreSQL e Redis. Instalar Sanctum.
- **Deps**: T-001
- **Status**: DONE

---

### T-013
- **Tipo**: SETUP / BACKEND
- **Título**: Configurar Docker para backend local
- **Descrição**: Criar `docker-compose.yml` na raiz com serviços `postgres`, `redis` e `backend-api`. Garantir que `pnpm dev:backend` sobe o ambiente.
- **Deps**: T-012
- **Status**: DONE

---

### T-014
- **Tipo**: SETUP / INFRA
- **Título**: Configurar ESLint + Prettier em todos os pacotes
- **Descrição**: Configurar ESLint com regras TypeScript strict em todos os pacotes. Adicionar regra customizada para detectar strings literais em templates Vue. Configurar Prettier com config unificada na raiz.
- **Deps**: T-003, T-004, T-005, T-006, T-007
- **Status**: DONE

---

### T-015
- **Tipo**: SETUP / INFRA
- **Título**: Configurar pipeline de CI básico
- **Descrição**: Criar workflow GitHub Actions (ou equivalente) que roda `lint`, `typecheck` e `test` em todos os pacotes a cada push/PR.
- **Deps**: T-014, T-004
- **Status**: DONE

---

## Fase 1 — Tipos Compartilhados

> Objetivo: Definir contratos de dados antes de implementar qualquer lógica.

---

### T-016
- **Tipo**: FEAT / SHARED
- **Título**: Definir interface `Player` em `shared-types`
- **Descrição**: Criar `src/player.ts` com `Player`, `PlayerPosition`, `PlayerAttributes`, `PlayerHidden`, `PlayerHistoryEntry`. Exportar `PositionCode` como union type.
- **Deps**: T-003
- **Status**: DONE

---

### T-017
- **Tipo**: FEAT / SHARED
- **Título**: Definir interface `Club` em `shared-types`
- **Descrição**: Criar `src/club.ts` com `Club`, `ClubAIProfile`, `Stadium`, `YouthAcademy`, `TacticalProfile`.
- **Deps**: T-003
- **Status**: DONE

---

### T-018
- **Tipo**: FEAT / SHARED
- **Título**: Definir interfaces de `Match` em `shared-types`
- **Descrição**: Criar `src/match.ts` com `Match`, `MatchResult`, `MatchEvent`, `MatchStats`, `MatchTactics`. Incluir campo `seed: number`.
- **Deps**: T-003
- **Status**: DONE

---

### T-019
- **Tipo**: FEAT / SHARED
- **Título**: Definir interfaces de `Competition` em `shared-types`
- **Descrição**: Criar `src/competition.ts` com `Competition`, `CompetitionRules`, `Round`, `Standing`, `TransferWindow`.
- **Deps**: T-003
- **Status**: DONE

---

### T-020
- **Tipo**: FEAT / SHARED
- **Título**: Definir interface `Save` em `shared-types`
- **Descrição**: Criar `src/save.ts` com `Save`, `SeasonSnapshot`, `SeasonSummary`. Incluir campo obrigatório `version: string`.
- **Deps**: T-003
- **Status**: DONE

---

### T-021
- **Tipo**: FEAT / SHARED
- **Título**: Definir interfaces de `Tactics` em `shared-types`
- **Descrição**: Criar `src/tactics.ts` com `TacticalSetup`, `Formation`, `TacticalStyle`, `TacticalInstruction`, `LineupEntry`.
- **Deps**: T-003
- **Status**: DONE

---

### T-022
- **Tipo**: FEAT / SHARED
- **Título**: Definir interfaces de `Finance` e `Staff` em `shared-types`
- **Descrição**: Criar `src/finance.ts` com `ClubFinances`, `FinanceEntry`, `Sponsorship`, `Debt`. Criar `src/staff.ts` com `StaffMember`, `StaffAttributes`, `StaffRole`.
- **Deps**: T-003
- **Status**: DONE

---

### T-023
- **Tipo**: TEST / SHARED
- **Título**: Validar que `shared-types` compila sem erros
- **Descrição**: Criar `src/index.ts` exportando todos os tipos. Rodar `tsc --noEmit` no CI. Garantir que engine e frontend conseguem importar sem erro.
- **Deps**: T-016, T-017, T-018, T-019, T-020, T-021, T-022
- **Status**: DONE

---

## Fase 2 — Schema e Seeds

> Objetivo: Definir estrutura do IndexedDB e dados iniciais.

---

### T-024
- **Tipo**: FEAT / SHARED
- **Título**: Definir schema IndexedDB v1 (tabelas principais)
- **Descrição**: Em `database-schema/src/schema.ts`, definir DexieJS schema para: `players`, `clubs`, `matches`, `competitions`, `seasons`.
- **Deps**: T-005, T-016, T-017, T-018, T-019, T-020
- **Status**: DONE

---

### T-025
- **Tipo**: FEAT / SHARED
- **Título**: Definir schema IndexedDB v1 (tabelas secundárias)
- **Descrição**: Adicionar ao schema: `staff`, `transfers`, `finances`, `training_plans`. Garantir índices secundários para queries frequentes.
- **Deps**: T-024, T-021, T-022
- **Status**: DONE

---

### T-026
- **Tipo**: FEAT / SHARED
- **Título**: Implementar sistema de migrations DexieJS
- **Descrição**: Em `database-schema/src/migrations.ts`, estruturar `db.version(1).stores(...)` com upgrade functions. Garantir que versões futuras podem ser adicionadas sem quebrar saves existentes.
- **Deps**: T-024, T-025
- **Status**: DONE

---

### T-027
- **Tipo**: FEAT / SHARED
- **Título**: Criar seed de dados: Série A brasileira (clubes)
- **Descrição**: Em `database-schema/src/seeds/brazil-serie-a.ts`, criar dados de 20 clubes com `id`, `name`, `shortName`, `reputation`, `aiProfile`. Sem dados de jogadores nesta tarefa.
- **Deps**: T-017
- **Status**: DONE

---

### T-028
- **Tipo**: FEAT / SHARED
- **Título**: Criar seed de dados: jogadores fictícios (Série A)
- **Descrição**: Gerar ~500 jogadores fictícios distribuídos nos 20 clubes da Série A. Incluir atributos, posições e contratos básicos. Usar script gerador com seed para reprodutibilidade.
- **Deps**: T-016, T-027
- **Status**: DONE

---

### T-029
- **Tipo**: TEST / SHARED
- **Título**: Testar carregamento de seeds no IndexedDB
- **Descrição**: Teste automatizado que abre banco DexieJS em memória, insere seeds, e verifica contagem e integridade dos dados.
- **Deps**: T-026, T-027, T-028
- **Status**: DONE

---

## Fase 3 — Simulation Engine Core

> Objetivo: Implementar os utilitários base do motor de simulação.

---

### T-030
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar utilitário de RNG com seed (seeded random)
- **Descrição**: Em `simulation-engine/src/utils/rng.ts`, implementar classe `SeededRandom` com método `next(): number` (0-1), `nextInt(min, max)`, `shuffle(array)`. Usar algoritmo Mulberry32 ou xorshift.
- **Deps**: T-004
- **Status**: DONE

---

### T-031
- **Tipo**: TEST / ENGINE
- **Título**: Testar determinismo do RNG
- **Descrição**: Garantir que mesma seed gera exatamente a mesma sequência de números. Testar com 10.000 iterações e comparar outputs.
- **Deps**: T-030
- **Status**: DONE

---

### T-032
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar gerador de calendário de liga
- **Descrição**: Em `simulation-engine/src/calendar/`, implementar `generateLeagueCalendar(clubs, startDate): Round[]`. Usar round-robin duplo. Respeitar restrições de datas (não jogar mesma semana que copa, etc.).
- **Deps**: T-030, T-019
- **Status**: DONE

---

### T-033
- **Tipo**: TEST / ENGINE
- **Título**: Testar gerador de calendário
- **Descrição**: Verificar que: todos os clubes jogam em casa e fora exatamente uma vez, nenhum clube joga dois jogos no mesmo dia, número total de rodadas está correto.
- **Deps**: T-032
- **Status**: DONE

---

### T-034
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar calculadora de classificação (standings)
- **Descrição**: Em `simulation-engine/src/competition/standings.ts`, implementar `calculateStandings(matches): Standing[]`. Suportar critérios: pontos, saldo de gols, gols marcados, confronto direto.
- **Deps**: T-018, T-019
- **Status**: DONE

---

### T-035
- **Tipo**: TEST / ENGINE
- **Título**: Testar calculadora de classificação
- **Descrição**: Testar desempate por saldo de gols e confronto direto. Testar com temporadas parciais e completas.
- **Deps**: T-034
- **Status**: DONE

---

### T-036
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar simulador de partida (versão stub)
- **Descrição**: Em `simulation-engine/src/match/simulator.ts`, implementar `simulateMatch(home, away, seed): MatchResult`. Versão inicial: força bruta baseada na média de atributos + random ponderado. Sem táticas ainda.
- **Deps**: T-030, T-016, T-017, T-018
- **Status**: DONE

---

### T-037
- **Tipo**: TEST / ENGINE
- **Título**: Testar distribuição de resultados do simulador (versão stub)
- **Descrição**: Rodar 1.000 partidas com times de força igual e verificar que vitórias casa/fora/empates ficam em distribuição razoável (~45%/30%/25%). Testar que time muito superior vence com mais frequência.
- **Deps**: T-036
- **Status**: DONE

---

## Fase 4 — Core Loop (Frontend)

> Objetivo: Criar o loop mínimo jogável no frontend.

---

### T-038
- **Tipo**: FEAT / FRONTEND
- **Título**: Implementar camada DB no frontend (DexieJS service)
- **Descrição**: Criar `src/db/index.ts` exportando instância Dexie com schema v1. Criar `src/db/repositories/` com funções tipadas: `savesRepo`, `playersRepo`, `clubsRepo`, `matchesRepo`.
- **Deps**: T-011, T-024, T-025
- **Status**: DONE

---

### T-039
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar store de saves (Pinia)
- **Descrição**: `useSaveStore` com actions: `createSave()`, `loadSave(id)`, `listSaves()`, `deleteSave(id)`, `exportSave(id)`, `importSave(json)`. Auto-save não incluído nesta tarefa.
- **Deps**: T-038, T-020
- **Status**: DONE

---

### T-040
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar store de calendário e avanço de semana (Pinia)
- **Descrição**: `useCalendarStore` com state: `currentDate`, `upcomingMatches`, `completedMatches`. Action `advanceWeek()` que chama simulation-engine e persiste via DB layer.
- **Deps**: T-038, T-032, T-039
- **Status**: DONE

---

### T-041
- **Tipo**: FEAT / FRONTEND
- **Título**: Implementar auto-save ao avançar semana
- **Descrição**: Em `advanceWeek()`, ao final do processamento, persistir estado completo via DexieJS numa transação atômica. Exibir indicador visual de "salvando".
- **Deps**: T-040
- **Status**: DONE

---

### T-042
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar tela de novo save
- **Descrição**: View `/new-save` com steps: (1) selecionar modo de carreira, (2) selecionar gênero, (3) selecionar base de dados, (4) selecionar liga baseado na base selecionada, (5) selecionar clube baseado na liga selecionada. Botão "Iniciar" cria o save e redireciona para Inbox.
- **Deps**: T-009, T-039, T-027
- **Status**: DONE

---

### T-042.5
- **Tipo**: FEAT / FRONTEND
- **Título**: Carregar mundo do save (Wizard + Inicialização)
- **Descrição**: Quando o usuário cria um save, deve inicializar o mundo com clubes, jogadores, competições e calendário. A tela de novo save deve seguir um formato de passos (wizard).
- **Deps**: T-042, T-039
- **Status**: DONE

---

### T-043
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar tela de listagem de saves
- **Descrição**: View `/` com lista de saves existentes (nome, data in-game, clube, última modificação). Ações: carregar, exportar, deletar. Botão para criar novo save.
- **Deps**: T-009, T-039
- **Status**: DONE

---

### T-044
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar Inbox (tela inicial pós-save)
- **Descrição**: View `/inbox` com lista de eventos da semana: resultados, notícias, propostas, alertas. Botão "Avançar Semana" integrado. Todos os textos via i18n.
- **Deps**: T-009, T-010, T-040
- **Status**: DONE

---

### T-045
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar tela de Elenco (lista básica)
- **Descrição**: View `/squad` com tabela de jogadores: nome, posições, atributos principais, moral, condição física. Suporte a ordenação por coluna. Virtualização de lista para elencos grandes.
- **Deps**: T-009, T-010, T-038, T-016
- **Status**: DONE

---

### T-046
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar tela de Tabela de Classificação
- **Descrição**: View `/standings` exibindo tabela da liga: posição, clube, jogos, pontos, saldo de gols. Atualizar após cada rodada simulada.
- **Deps**: T-009, T-010, T-034, T-040
- **Status**: DONE

---

### T-047
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar tela de Calendário de Jogos
- **Descrição**: View `/calendar` com listagem de rodadas e partidas. Destacar próxima partida. Exibir resultados de partidas já simuladas.
- **Deps**: T-009, T-010, T-032, T-040
- **Status**: DONE

---

### T-048
- **Tipo**: TEST / FRONTEND
- **Título**: Testar fluxo completo de criar e avançar save
- **Descrição**: Teste E2E (Playwright): criar save → selecionar clube → avançar 5 semanas → verificar que tabela foi atualizada → recarregar página → verificar que save persiste.
- **Deps**: T-041, T-042, T-043, T-044, T-046
- **Status**: DONE

---


## Fase 5 — Match Engine

> Objetivo: Motor de partidas com táticas, eventos e feedback.

---

### T-049
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar calculadora de força posicional
- **Descrição**: Em `simulation-engine/src/match/strength.ts`, calcular força efetiva por setor (ataque, meio, defesa) considerando atributos dos jogadores, posição e familiaridade.
- **Deps**: T-016, T-021
- **Status**: DONE

---

### T-050
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar sistema de modificadores táticos
- **Descrição**: Em `simulation-engine/src/match/tactics.ts`, mapear cada `TacticalInstruction` para modificadores numéricos (ex: `high_press` aumenta chances de roubar bola em +15%, aumenta fadiga em +10%).
- **Deps**: T-021, T-049
- **Status**: DONE

---

### T-051
- **Tipo**: TEST / ENGINE
- **Título**: Testar impacto dos modificadores táticos
- **Descrição**: Comparar 500 partidas com `high_press` vs sem. Verificar que posse de bola e chances de gol diferem estatisticamente. Testar todos os 6 modificadores definidos no SPEC.
- **Deps**: T-050
- **Status**: DONE

---

### T-052
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar gerador de eventos de partida (gol)
- **Descrição**: Em `simulation-engine/src/match/events.ts`, implementar lógica minuto-a-minuto que gera `MatchEvent` de gol. Calcular probabilidade por minuto baseada em força efetiva e modificadores. Usar RNG com seed.
- **Deps**: T-030, T-049, T-050
- **Status**: DONE

---

### T-053
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar gerador de eventos: cartões e lesões
- **Descrição**: Adicionar ao event generator: cartão amarelo, cartão vermelho (amarelo duplo + direto), lesão. Probabilidades baseadas em estilo tático (pressão alta aumenta cartões).
- **Deps**: T-052
- **Status**: DONE

---

### T-054
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar lógica de substituições da IA
- **Descrição**: IA de substituição: trocar jogador cansado/lesionado por reserva. Aplicar substituição ao lineup e recalcular força dos setores afetados.
- **Deps**: T-053, T-049
- **Status**: DONE

---

### T-055
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar gerador de highlights táticos
- **Descrição**: Ao final da partida, gerar 2-4 `MatchEvent` do tipo `tactic_highlight` com chaves i18n. Ex: se posse > 60% → `possession_dominance`. Baseado nas estatísticas compiladas.
- **Deps**: T-052, T-053
- **Status**: DONE

---

### T-056
- **Tipo**: FEAT / ENGINE
- **Título**: Refatorar simulador: integrar eventos completos
- **Descrição**: Substituir o stub da T-036 pelo simulador completo com eventos, modificadores táticos, highlights e stats compiladas. `simulateMatch()` retorna `{ result, events, stats, highlights }`.
- **Deps**: T-052, T-053, T-054, T-055
- **Status**: DONE

---

### T-057
- **Tipo**: TEST / ENGINE
- **Título**: Testar determinismo completo do simulador
- **Descrição**: Garantir que `simulateMatch(home, away, seed)` com mesma seed retorna resultado, eventos e stats idênticos em 100% dos casos. Rodar 100 partidas e comparar hashes dos outputs.
- **Deps**: T-056
- **Status**: DONE

---

### T-058
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar tela de narração de partida (texto)
- **Descrição**: View `/match/:id` exibindo eventos em ordem cronológica com animação de digitação. Mostrar placar atualizado a cada gol. Textos via i18n.
- **Deps**: T-009, T-010, T-056
- **Status**: DONE

---

### T-059
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar painel de estatísticas de partida
- **Descrição**: Componente lateral na tela de partida: posse de bola (barra), finalizações, cartões, xG simplificado. Atualizar conforme eventos.
- **Deps**: T-058
- **Status**: DONE

---

### T-060
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar componente de highlights táticos
- **Descrição**: Exibir highlights táticos ao final da partida em cards destacados. Ex: ícone + texto "Sua pressão alta está funcionando". Animação de entrada.
- **Deps**: T-058, T-055
- **Status**: DONE

---

## Fase 6 — Táticas

> Objetivo: Interface tática completa com campinho visual.

---

### T-061
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar validador de lineup
- **Descrição**: Em `simulation-engine/src/match/lineup.ts`, validar: exatamente 11 titulares, 1 goleiro obrigatório, sem jogador duplicado, todos os jogadores pertencem ao clube.
- **Deps**: T-016, T-021
- **Status**: DONE

---

### T-062
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar calculadora de penalidade de familiaridade
- **Descrição**: Jogador atuando em posição com familiaridade < 100 recebe penalidade nos atributos. Fórmula: `efetivo = atributo * (0.7 + 0.3 * (familiarity / 100))`.
- **Deps**: T-016, T-021
- **Status**: DONE

---

### T-063
- **Tipo**: TEST / ENGINE
- **Título**: Testar validador de lineup e penalidade de familiaridade
- **Descrição**: Testar casos inválidos (sem goleiro, duplicado). Testar cálculo de penalidade para familiaridade 0, 50, 72 e 100.
- **Deps**: T-061, T-062
- **Status**: DONE

---

### T-064
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar componente de campinho tático (KonvaJS)
- **Descrição**: Componente Vue usando KonvaJS que renderiza campo de futebol com posições dos jogadores como círculos. Mostrar nome/número do jogador. Suportar formações 4-4-2, 4-3-3, 3-5-2, 5-4-1.
- **Deps**: T-009, T-021
- **Status**: DONE

---

### T-065
- **Tipo**: FEAT / FRONTEND
- **Título**: Implementar drag-and-drop no campinho tático
- **Descrição**: Arrastar jogadores entre posições no campinho. Ao soltar, atualizar lineup e exibir penalidade de familiaridade se aplicável. Highlight visual nas posições disponíveis durante drag.
- **Deps**: T-064, T-062
- **Status**: DONE

---

### T-066
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar painel de instruções táticas
- **Descrição**: Lista de checkboxes/toggles para as 6 instruções táticas. Exibir descrição do impacto ao hover. Atualizar store ao mudar instrução.
- **Deps**: T-009, T-010, T-021
- **Status**: DONE

---

### T-067
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar seletor de formação e estilo tático
- **Descrição**: Dropdown de formação (4 opções) e seletor de estilo (Ofensivo/Equilibrado/Defensivo). Ao mudar formação, reorganizar jogadores nas novas posições mantendo o máximo possível.
- **Deps**: T-064, T-066
- **Status**: DONE

---

### T-068
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar store de táticas (Pinia)
- **Descrição**: `useTacticsStore` com state: `currentSetup`, `savedSetups[]`. Actions: `updateLineup()`, `setInstruction()`, `setFormation()`, `saveSetup()`. Persistir em DexieJS.
- **Deps**: T-038, T-064, T-065, T-066, T-067
- **Status**: DONE

---

## Fase 7 — Transferências

> Objetivo: Sistema de mercado com IA de clubes.

---

### T-069
- **Tipo**: FEAT / SHARED
- **Título**: Definir interfaces de `Transfer` em `shared-types`
- **Descrição**: Criar `src/transfer.ts` com `TransferOffer`, `TransferRecord`, `TransferResponse`, `LoanDeal`, `BuyOption`. Incluir `status: 'pending' | 'accepted' | 'rejected' | 'countered'`.
- **Deps**: T-003
- **Status**: DONE

---

### T-070
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar calculadora de valor de mercado
- **Descrição**: Em `simulation-engine/src/transfer/valuation.ts`, calcular valor baseado em: atributos, idade, potencial, posição, reputação do clube. Fórmula simples e documentada.
- **Deps**: T-016, T-017
- **Status**: DONE

---

### T-071
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar avaliador de propostas (lado do clube vendedor)
- **Descrição**: Dado `ClubAIProfile`, decidir aceitar/rejeitar/contrapropor baseado em: valor recebido vs. valor de mercado, tipo do perfil (`seller` aceita mais), necessidade financeira.
- **Deps**: T-070, T-017, T-069
- **Status**: DONE

---

### T-072
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar avaliador de interesse do jogador
- **Descrição**: Jogador avalia proposta baseado em: salário oferecido vs. atual, reputação do clube comprador, titularidade provável, moral atual.
- **Deps**: T-016, T-070
- **Status**: DONE

---

### T-073
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar lógica de empréstimo e opção de compra
- **Descrição**: Criar `LoanDeal` com duração, salário compartilhado e `buyOption`. Processar retorno ao clube de origem ao fim do empréstimo. Implementar exercício de opção de compra.
- **Deps**: T-071, T-072, T-069
- **Status**: DONE

---

### T-074
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar comportamento de mercado da IA
- **Descrição**: A cada janela, clubes com `aiProfile.type = 'buyer'` buscam ativamente jogadores. `seller` aceita propostas mais facilmente. `developer` prioriza renovar jovens. Gerar `TransferOffer` automaticamente.
- **Deps**: T-071, T-072, T-073
- **Status**: DONE

---

### T-075
- **Tipo**: TEST / ENGINE
- **Título**: Testar comportamentos de IA de mercado
- **Descrição**: Verificar que: clube `seller` aceita mais propostas que `buyer`. Clube `developer` não vende jogadores com potencial > 80. Valor de mercado cresce com atributos altos.
- **Deps**: T-074
- **Status**: DONE

---

### T-076
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar hub de transferências
- **Descrição**: View `/transfers` com abas: Meu Elenco, Mercado (busca), Propostas Recebidas, Propostas Enviadas, Histórico.
- **Deps**: T-009, T-010, T-038
- **Status**: DONE

---

### T-077
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar buscador/filtro de jogadores no mercado
- **Descrição**: Filtros: posição, idade, valor máximo, nacionalidade. Ordenação por atributo. Paginação de resultados. Exibir valor estimado de mercado.
- **Deps**: T-076, T-070
- **Status**: DONE

---

### T-078
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar fluxo de criação de proposta de compra
- **Descrição**: Modal/wizard: selecionar jogador → definir valor da oferta → definir salário oferecido → confirmar. Exibir probabilidade estimada de aceitação.
- **Deps**: T-077, T-071, T-072
- **Status**: DONE

---

### T-079
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar fluxo de resposta a propostas recebidas
- **Descrição**: Inbox item para proposta recebida. Tela de negociação: aceitar, recusar, contrapropor. Exibir histórico de negociação.
- **Deps**: T-076, T-071
- **Status**: DONE

---

### T-080
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar tela de histórico de transferências do clube
- **Descrição**: Tabela de `TransferRecord` do clube: jogador, tipo (compra/venda/empréstimo), valor, data. Filtro por temporada.
- **Deps**: T-076, T-069
- **Status**: DONE

---

## Fase 8 — Finanças

> Objetivo: Motor financeiro realista e simplificado.

---

### T-081
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar calculadora de folha salarial semanal
- **Descrição**: Em `simulation-engine/src/finance/wages.ts`, somar salários de todos os jogadores e staff ativos. Processar bônus de vitória/artilharia se aplicável.
- **Deps**: T-016, T-022
- **Status**: DONE

---

### T-082
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar calculadora de receitas de bilheteria
- **Descrição**: Receita baseada em: capacidade do estádio, taxa de ocupação (função de reputação e desempenho recente), valor do ingresso (função de divisão).
- **Deps**: T-017, T-022
- **Status**: DONE

---

### T-083
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar distribuição de premiações por competição
- **Descrição**: Ao final de cada fase, distribuir prêmios financeiros baseados no `CompetitionRules`. Valores configuráveis nos dados da competição.
- **Deps**: T-019, T-022
- **Status**: DONE

---

### T-084
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar sistema de patrocínios
- **Descrição**: Processar `Sponsorship[]` do clube. Receita semanal derivada de contratos ativos. Expirar contratos e gerar inbox item quando vencer. Tipo `naming_rights` afeta nome do estádio.
- **Deps**: T-017, T-022
- **Status**: DONE

---

### T-085
- **Tipo**: TEST / ENGINE
- **Título**: Testar motor financeiro end-to-end
- **Descrição**: Simular temporada completa e verificar: folha salarial debitada semanalmente, receitas de bilheteria acumuladas, prêmios distribuídos ao final. Verificar que `balance` é consistente.
- **Deps**: T-081, T-082, T-083, T-084
- **Status**: DONE

---

### T-086
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar tela de visão geral financeira
- **Descrição**: View `/finances` com: saldo atual, orçamento de transferências, folha salarial semanal, projeção para próximo mês. Cards visuais com tendência (↑↓).
- **Deps**: T-009, T-010, T-038, T-022
- **Status**: DONE

---

### T-087
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar breakdown de receitas e despesas
- **Descrição**: Componentes de gráfico simples (barras ou listas) mostrando fontes de receita e categorias de despesa no mês/temporada. Sem bibliotecas de gráficos pesadas — preferir SVG nativo ou canvas simples.
- **Deps**: T-086
- **Status**: DONE

---

### T-088
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar tela de gestão de patrocínios
- **Descrição**: Listar contratos ativos com prazo e valor. Exibir propostas de novos patrocínios quando geradas pela IA. Ação para aceitar/recusar proposta.
- **Deps**: T-086, T-084
- **Status**: DONE

---

## Fase 9 — Progressão de Jogadores

> Objetivo: Evolução, declínio, lesões e moral.

---

### T-089
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar curva de crescimento de jovens
- **Descrição**: Em `simulation-engine/src/player/progression.ts`, jovens (< 23 anos) com potencial alto evoluem atributos semanalmente baseado em tempo de jogo e treinamento. Fórmula com curva logarítmica.
- **Deps**: T-016
- **Status**: DONE

---

### T-090
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar curva de declínio de veteranos
- **Descrição**: Jogadores > 30 anos perdem atributos físicos gradualmente. Jogadores > 33 perdem atributos técnicos. Velocidade de declínio inversamente proporcional ao atributo `fitness` histórico.
- **Deps**: T-016
- **Status**: DONE

---

### T-091
- **Tipo**: TEST / ENGINE
- **Título**: Testar progressão e declínio ao longo de temporadas
- **Descrição**: Simular 5 temporadas para um jogador de 18 anos e um de 34 anos. Verificar que jovem evolui e veterano declina dentro de intervalos esperados.
- **Deps**: T-089, T-090
- **Status**: DONE

---

### T-092
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar gerador de lesões
- **Descrição**: A cada rodada, probabilidade de lesão por jogador baseada em: `fitness` atual, intensidade tática (alta pressão = maior risco), idade. Lesão define duração em semanas.
- **Deps**: T-016, T-050
- **Status**: DONE

---

### T-093
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar calculadora de moral
- **Descrição**: Em `simulation-engine/src/moral/`, calcular `morale` do jogador baseado em: resultados recentes (últimas 5 partidas), salário em dia, tempo de jogo, elogios/críticas do técnico.
- **Deps**: T-016
- **Status**: DONE

---

### T-094
- **Tipo**: TEST / ENGINE
- **Título**: Testar gerador de lesões e calculadora de moral
- **Descrição**: Testar que: pressão alta gera mais lesões que posse de bola. Moral cai após 5 derrotas seguidas. Jogador sem jogo por 4 semanas tem moral reduzida.
- **Deps**: T-092, T-093
- **Status**: DONE

---

### T-095
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar tela de perfil do jogador
- **Descrição**: View `/player/:id` com: foto/avatar (WebP), atributos em barras visuais, histórico de temporadas, contrato, moral e condição física atual.
- **Deps**: T-009, T-010, T-045
- **Status**: DONE

---

### T-096
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar indicadores de moral e condição física no elenco
- **Descrição**: Na tela de elenco, adicionar colunas/ícones visuais para moral (emoji ou cor) e fitness (barra). Destacar jogadores lesionados.
- **Deps**: T-045, T-092, T-093
- **Status**: DONE

---

## Fase 10 — Treinamento e Scout

> Objetivo: Foco semanal de treinamento e descoberta de talentos.

---

### T-097
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar sistema de treinamento semanal
- **Descrição**: Em `simulation-engine/src/training/`, processar `TrainingPlan` semanal com foco (físico/técnico/tático/descanso). Aplicar bônus de crescimento correspondente e ajustar `fitness`.
- **Deps**: T-016, T-089
- **Status**: DONE

---

### T-098
- **Tipo**: TEST / ENGINE
- **Título**: Testar impacto do treinamento nos atributos
- **Descrição**: Verificar que: foco físico aumenta `physical` e `speed` mais que outros atributos. Foco descanso recupera `fitness`. Nenhum treinamento degrada atributos.
- **Deps**: T-097
- **Status**: DONE

---

### T-099
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar gerador de relatórios de scout
- **Descrição**: Em `simulation-engine/src/scout/`, gerar `ScoutReport` com atributos parcialmente revelados (baseado na habilidade do olheiro). Ocultar atributos `hidden` completamente.
- **Deps**: T-016, T-022
- **Status**: DONE

---

### T-100
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar gerador de jovens da base
- **Descrição**: A cada temporada, gerar 3-5 jogadores jovens (15-17 anos) para cada clube via `YouthAcademy`. Atributos baseados na qualidade da academia + random com seed.
- **Deps**: T-016, T-017, T-030
- **Status**: DONE

---

### T-101
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar tela de plano de treinamento
- **Descrição**: View `/training` com seletor de foco para a semana atual. Exibir projeção de impacto nos atributos. Salvar plano via store.
- **Deps**: T-009, T-010, T-097
- **Status**: DONE

---

### T-102
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar tela de relatórios de scout
- **Descrição**: View `/scout` com lista de relatórios disponíveis. Cada relatório exibe atributos conhecidos e um range para os desconhecidos. Ação para solicitar novo scouting.
- **Deps**: T-009, T-010, T-099
- **Status**: DONE

---

### T-103
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar tela de categorias de base
- **Descrição**: View `/youth` listando jogadores da academia. Ação para promover ao elenco principal. Exibir potencial estimado (com imprecisão).
- **Deps**: T-009, T-010, T-100
- **Status**: DONE

---

## Fase 11 — Internacionalização

> Objetivo: Cobertura completa de i18n em todos os textos.

---

### T-104
- **Tipo**: FEAT / SHARED
- **Título**: Criar chaves i18n para UI principal (pt-BR)
- **Descrição**: Em `localization/pt-BR/index.ts`, cobrir todas as seções de navegação, ações comuns (salvar, cancelar, confirmar), mensagens de erro e estados vazios.
- **Deps**: T-006
- **Status**: TODO

---

### T-105
- **Tipo**: FEAT / SHARED
- **Título**: Criar chaves i18n para eventos de partida (pt-BR)
- **Descrição**: Adicionar ao `pt-BR`: todas as chaves de `MatchEvent.description` incluindo gols, cartões, substituições e highlights táticos com interpolação de variáveis.
- **Deps**: T-104
- **Status**: TODO

---

### T-106
- **Tipo**: FEAT / SHARED
- **Título**: Criar chaves i18n para transferências e finanças (pt-BR)
- **Descrição**: Cobrir: estados de proposta, tipos de contrato, categorias financeiras, mensagens de negociação.
- **Deps**: T-104
- **Status**: TODO

---

### T-107
- **Tipo**: FEAT / SHARED
- **Título**: Traduzir todos os arquivos i18n para en-US
- **Descrição**: Criar `en-US/index.ts` com todas as chaves definidas em pt-BR traduzidas para inglês americano. Garantir paridade de chaves.
- **Deps**: T-104, T-105, T-106
- **Status**: TODO

---

### T-108
- **Tipo**: FEAT / SHARED
- **Título**: Traduzir todos os arquivos i18n para es-ES
- **Descrição**: Criar `es-ES/index.ts` com todas as chaves traduzidas para espanhol (Espanha). Garantir paridade de chaves.
- **Deps**: T-104, T-105, T-106
- **Status**: TODO

---

### T-109
- **Tipo**: REFACTOR / FRONTEND
- **Título**: Auditoria de strings hardcoded no frontend
- **Descrição**: Varrer todos os componentes `.vue` buscando strings literais em templates e scripts. Substituir por `t('chave')`. Ativar ESLint rule `vue-i18n/no-raw-text`.
- **Deps**: T-107
- **Status**: TODO

---

### T-110
- **Tipo**: TEST / SHARED
- **Título**: Testar paridade de chaves entre idiomas
- **Descrição**: Script/teste que carrega os 3 idiomas e verifica que todas as chaves de pt-BR existem em en-US e es-ES. Falhar se houver chave ausente.
- **Deps**: T-107, T-108
- **Status**: DONE

---

## Fase 12 — Staff

> Objetivo: Comissão técnica com impacto nos sistemas.

---

### T-111
- **Tipo**: FEAT / ENGINE
- **Título**: Implementar impacto dos atributos de staff nos sistemas
- **Descrição**: Atributo do preparador físico reduz lesões. Atributo do goleiro-treinador acelera crescimento de goleiros. Atributo do olheiro melhora precisão dos relatórios.
- **Deps**: T-022, T-092, T-099
- **Status**: DONE

---

### T-112
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar tela de gestão de staff
- **Descrição**: View `/staff` listando membros da comissão técnica com atributos e contrato. Ações: contratar (mercado de staff), demitir, renovar.
- **Deps**: T-009, T-010, T-038, T-022
- **Status**: DONE

---

## Fase 13 — Backend e Sync

> Objetivo: API de cloud save e autenticação.

---

### T-113
- **Tipo**: FEAT / BACKEND
- **Título**: Criar migration e model de `users`
- **Descrição**: Migration com `id`, `name`, `email`, `password`, `email_verified_at`, `timestamps`. Configurar Sanctum para autenticação via token.
- **Deps**: T-012
- **Status**: DONE

---

### T-114
- **Tipo**: FEAT / BACKEND
- **Título**: Criar migration e model de `saves`
- **Descrição**: Migration com `id`, `user_id`, `name`, `version`, `payload` (JSON/text), `checksum`, `updated_at`. Índice em `user_id` + `updated_at`.
- **Deps**: T-113
- **Status**: DONE

---

### T-115
- **Tipo**: FEAT / BACKEND
- **Título**: Implementar rotas de autenticação
- **Descrição**: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`. Retornar token Sanctum. Validação com Form Requests.
- **Deps**: T-113
- **Status**: DONE

---

### T-116
- **Tipo**: FEAT / BACKEND
- **Título**: Implementar endpoint de upload de save
- **Descrição**: `POST /api/saves` e `PUT /api/saves/{id}`. Receber payload gzipado, validar checksum, persistir. Retornar `{ id, updated_at }`.
- **Deps**: T-114, T-115
- **Status**: DONE

---

### T-117
- **Tipo**: FEAT / BACKEND
- **Título**: Implementar endpoints de listagem e download de save
- **Descrição**: `GET /api/saves` (lista com metadata sem payload) e `GET /api/saves/{id}` (payload completo). Autorizar apenas saves do usuário autenticado.
- **Deps**: T-116
- **Status**: DONE

---

### T-118
- **Tipo**: FEAT / BACKEND
- **Título**: Implementar lógica de detecção de conflito
- **Descrição**: No upload, comparar `updated_at` do payload com o do banco. Se banco for mais recente, retornar `409 Conflict` com metadata de ambas as versões.
- **Deps**: T-116
- **Status**: SKIPPED
  - Nota: A sincronização adotada é Last-Write-Wins conforme decisão do cliente; detecção de conflito não é necessária neste escopo.

---

### T-119
- **Tipo**: TEST / BACKEND
- **Título**: Testar endpoints de save (upload, download, conflito)
- **Descrição**: Testes Feature do Laravel: upload com sucesso, upload conflitante retorna 409, download de save de outro usuário retorna 403.
- **Deps**: T-117, T-118
- **Status**: DONE
  - Nota: T-118 foi SKIPPED (LWW, sem conflito); os testes cobrem CRUD completo e isolamento por usuário.

---

### T-120
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar store de autenticação (Pinia)
- **Descrição**: `useAuthStore` com state: `user`, `token`, `isAuthenticated`. Actions: `login()`, `register()`, `logout()`. Persistir token no `localStorage`.
- **Deps**: T-008, T-115
- **Status**: DONE

---

### T-121
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar telas de login e registro
- **Descrição**: Views `/login` e `/register` com formulários validados. Redirecionar para saves após autenticação. Exibir erro de credenciais inválidas via i18n.
- **Deps**: T-009, T-010, T-120
- **Status**: DONE

---

### T-122
- **Tipo**: FEAT / FRONTEND
- **Título**: Implementar serviço de sync com cloud
- **Descrição**: `src/services/sync.ts` com lógica: comparar `updatedAt` local vs. remoto → upload ou download → tratar conflito via modal de escolha. Executar em background sem bloquear UI.
- **Deps**: T-039, T-120, T-116, T-117, T-118
- **Status**: DONE

---

### T-123
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar indicador de status de sync na UI
- **Descrição**: Ícone na navbar indicando: offline, sincronizado, sincronizando, conflito. Tooltip com última sincronização.
- **Deps**: T-122
- **Status**: DONE

---

### T-124
- **Tipo**: TEST / FRONTEND
- **Título**: Testar comportamento offline
- **Descrição**: Teste E2E com network offline: jogo deve iniciar e avançar semanas normalmente. Ao reconectar, sync deve disparar automaticamente.
- **Deps**: T-122, T-123
- **Status**: DONE

---

## Fase 14 — Modding e Import/Export

> Objetivo: Databases customizadas e portabilidade de saves.

---

### T-125
- **Tipo**: FEAT / SHARED
- **Título**: Definir schema JSON de database importável
- **Descrição**: Criar `database-schema/src/import-schema.ts` definindo o formato JSON para importação de: jogadores, clubes, competições. Incluir validação com Zod.
- **Deps**: T-005, T-016, T-017, T-019
- **Status**: DONE

---

### T-126
- **Tipo**: FEAT / FRONTEND
- **Título**: Implementar serviço de importação de database
- **Descrição**: `src/services/database-importer.ts`: ler arquivo JSON, validar contra schema, inserir via DexieJS `bulkAdd` em chunks de 100. Exibir barra de progresso.
- **Deps**: T-038, T-125
- **Status**: DONE

---

### T-127
- **Tipo**: FEAT / FRONTEND
- **Título**: Implementar serviço de exportação de save
- **Descrição**: `src/services/save-exporter.ts`: serializar save completo para JSON, compactar via `CompressionStream`, oferecer download via `<a href>`. Incluir versão do schema no arquivo.
- **Deps**: T-039
- **Status**: DONE

---

### T-128
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar tela de import/export de databases e saves
- **Descrição**: View `/settings/data` com seções: Exportar Save, Importar Save, Importar Database. Drag-and-drop de arquivo JSON. Feedback de progresso e erros de validação.
- **Deps**: T-126, T-127
- **Status**: DONE

---

## Fase 15 — Refactors

> Melhorias técnicas necessárias ao longo do desenvolvimento.

---

### T-129
- **Tipo**: REFACTOR / ENGINE
- **Título**: Mover simulação de partidas para Web Worker
- **Descrição**: Encapsular `simulateMatch()` em Web Worker para não bloquear a thread principal durante simulação de múltiplas partidas. Frontend recebe resultado via mensagem.
- **Deps**: T-056
- **Status**: DONE

---

### T-130
- **Tipo**: REFACTOR / FRONTEND
- **Título**: Refatorar camada DB para padrão Repository
- **Descrição**: Substituir queries DexieJS diretas nas stores por classes Repository com interface tipada. Ex: `PlayerRepository.findByClub(clubId)`. Facilita testes unitários das stores.
- **Deps**: T-038
- **Status**: DONE

---

### T-131
- **Tipo**: REFACTOR / ENGINE
- **Título**: Definir API pública do `simulation-engine`
- **Descrição**: Criar `packages/simulation-engine/src/index.ts` exportando apenas as funções públicas necessárias. Mover implementações internas para subpastas com barrel exports privados. Evitar vazamento de internals.
- **Deps**: T-056, T-074, T-097
- **Status**: DONE

---

### T-132
- **Tipo**: REFACTOR / SHARED
- **Título**: Adicionar validação de schema em runtime com Zod
- **Descrição**: Para todas as writes no IndexedDB, validar o objeto contra o schema Zod correspondente antes de persistir. Lançar erro descritivo em desenvolvimento, logar silenciosamente em produção.
- **Deps**: T-130, T-023
- **Status**: DONE

---

### T-133
- **Tipo**: REFACTOR / FRONTEND
- **Título**: Auditoria de performance: queries IndexedDB
- **Descrição**: Usar DevTools para identificar queries lentas no DexieJS. Verificar que índices secundários estão sendo usados. Substituir full-table scans por queries indexadas.
- **Deps**: T-130
- **Status**: DONE

---

### T-134
- **Tipo**: REFACTOR / BACKEND
- **Título**: Adicionar compressão gzip aos payloads de save
- **Descrição**: No upload, descompactar gzip antes de persistir (ou armazenar compactado). No download, retornar compactado com header `Content-Encoding: gzip`. Reduzir tamanho dos saves em ~70%.
- **Deps**: T-116, T-117
- **Status**: DONE

---

### T-135
- **Tipo**: REFACTOR / INFRA
- **Título**: Configurar TypeScript strict em todos os pacotes
- **Descrição**: Garantir que todos os `tsconfig.json` têm `"strict": true`, `"noUncheckedIndexedAccess": true`, `"exactOptionalPropertyTypes": true`. Corrigir todos os erros resultantes.
- **Deps**: T-003, T-004, T-005, T-006, T-007
- **Status**: DONE

---

## Fase 16 — Isolamento por Save — Multi-Database (Frontend)

> Objetivo: Fazer com que cada save utilize um banco IndexedDB distinto no frontend e que todo acesso a dados ocorra no contexto do save selecionado.

---

### T-136
- **Tipo**: FEAT / FRONTEND
- **Título**: Fábrica de DB por save (`createDb(saveId)`) no frontend
- **Descrição**: Substituir a instância singleton de Dexie por uma fábrica que cria/abre `IndexedDB` com nome `ElevenSimulation__<saveId>`. Garantir fechamento/limpeza ao alternar/deletar saves.
- **Deps**: T-011, T-038, T-039
- **Status**: DONE

---

### T-137
- **Tipo**: REFACTOR / FRONTEND
- **Título**: Adaptar repositories e stores para receber instância de DB (contexto do save)
- **Descrição**: Refatorar `savesRepo`, `playersRepo`, `clubsRepo`, etc., e stores (`useSaveStore`, `useCalendarStore`, `useTacticsStore`, …) para operar sobre a instância Dexie do save ativo.
- **Deps**: T-136
- **Status**: DONE

---

### T-138
- **Tipo**: FEAT / SHARED
- **Título**: Exportar função `bindSchema(db)` no `database-schema`
- **Descrição**: Expor utilitário que recebe uma instância Dexie e aplica versões/tabelas/migrations, permitindo reaproveitamento do schema em múltiplos bancos (um por save).
- **Deps**: T-026
- **Status**: DONE

---

### T-139
- **Tipo**: TEST / FRONTEND
- **Título**: Teste E2E de isolamento entre saves
- **Descrição**: Playwright: criar Save A e Save B; inserir dados distintos; alternar entre saves e validar que os dados exibidos pertencem somente ao banco do save selecionado. Verificar persistência após reload.
- **Deps**: T-136, T-137
- **Status**: DONE

---

### T-140
- **Tipo**: FEAT / FRONTEND
- **Título**: Composable `useActiveDb()` para gerenciar contexto de save
- **Descrição**: Criar composable que observa o save selecionado, abre/fecha a instância Dexie correspondente, e expõe `db` reativo para repositories/stores.
- **Deps**: T-136
- **Status**: DONE

---

### T-141
- **Tipo**: SETUP / FRONTEND
- **Título**: Configurar TailwindCSS no frontend
- **Descrição**: Instalar `tailwindcss`, `postcss` e `autoprefixer`. Inicializar `tailwind.config.ts` e configurar diretivas `@tailwind` no arquivo CSS principal.
- **Deps**: T-007
- **Status**: DONE

---

## Fase 17 — Skin System Architecture (FootMai)

> Objetivo: Implementar a arquitetura de temas baseada em CSS Variables e JSON conforme SKINS.md.

---

### T-142
- **Tipo**: FEAT / FRONTEND
- **Título**: Definir Design Tokens (CSS Variables)
- **Descrição**: Criar `src/assets/css/tokens.css` com variáveis para cores (`bg`, `text`, `accent`), espaçamento, radius e fontes. Mapear cores do Tailwind para estas variáveis.
- **Deps**: T-141
- **Status**: DONE

---

### T-143
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar Theme Store (Pinia)
- **Descrição**: Implementar `useThemeStore` para gerenciar a skin ativa. Action `updateThemeVariables` para aplicar as variáveis do `skin.json` ao `documentElement`.
- **Deps**: T-008, T-142
- **Status**: DONE

---

### T-144
- **Tipo**: FEAT / FRONTEND
- **Título**: Implementar Skin Engine (Loader)
- **Descrição**: Criar serviço que carrega dinamicamente `skin.json` e arquivos de estilo de uma pasta de skin. Garantir que a troca seja reativa e sem reload.
- **Deps**: T-143
- **Status**: DONE

---

### T-145
- **Tipo**: FEAT / FRONTEND
- **Título**: Criar Componentes Base Agnósticos
- **Descrição**: Implementar `BaseCard`, `BaseButton`, `BaseTable` e `BaseModal` em `src/components/base/` usando apenas tokens de CSS Variables (sem classes de cores fixas).
- **Deps**: T-142, T-144
- **Status**: DONE

---

### T-146
- **Tipo**: FEAT / FRONTEND
- **Título**: Implementar Skins Default e Dark FM
- **Descrição**: Criar pastas `src/skins/default` e `src/skins/dark-fm` com suas respectivas definições JSON e CSS. Validar troca entre elas na UI em tempo real.
- **Deps**: T-144
- **Status**: DONE

---

### T-147
- **Tipo**: REFACTOR / FRONTEND
- **Título**: Adaptar componentes de domínio para o sistema de skins
- **Descrição**: Refatorar `PlayerCard`, `LeagueTable` e outros componentes em `src/components/football/` para usar os componentes Base e respeitar o `density` do tema.
- **Deps**: T-145, T-146
- **Status**: DONE

---

### T-148
- **Tipo**: TEST / FRONTEND
- **Título**: Testar persistência e aplicação de temas
- **Descrição**: Teste unitário e E2E garantindo que o tema selecionado persiste entre sessões (LocalStorage) e é aplicado corretamente ao iniciar a aplicação.
- **Deps**: T-143, T-144
- **Status**: DONE

---

### T-149
- **Tipo**: FEAT / FRONTEND
- **Título**: Suporte a Skins Externas (Modding)
- **Descrição**: Implementar lógica para carregar skins de pastas externas ou via upload de arquivos, permitindo que a comunidade adicione novos temas sem alterar o código.
- **Deps**: T-144, T-128
- **Status**: DONE

---

## Resumo por Fase

| Fase                   | Tarefas       | Tipo dominante                   |
|------------------------|---------------|----------------------------------|
| 0 — Foundation         | T-001 a T-015 | SETUP                            |
| 1 — Tipos              | T-016 a T-023 | FEAT / SHARED                    |
| 2 — Schema             | T-024 a T-029 | FEAT / SHARED                    |
| 3 — Engine Core        | T-030 a T-037 | FEAT + TEST / ENGINE             |
| 4 — Core Loop UI       | T-038 a T-048 | FEAT + TEST / FRONTEND           |
| 5 — Match Engine       | T-049 a T-060 | FEAT + TEST / ENGINE + FRONTEND  |
| 6 — Táticas            | T-061 a T-068 | FEAT + TEST / ENGINE + FRONTEND  |
| 7 — Transferências     | T-069 a T-080 | FEAT + TEST / ENGINE + FRONTEND  |
| 8 — Finanças           | T-081 a T-088 | FEAT + TEST / ENGINE + FRONTEND  |
| 9 — Progressão         | T-089 a T-096 | FEAT + TEST / ENGINE + FRONTEND  |
| 10 — Treinamento/Scout | T-097 a T-103 | FEAT + TEST / ENGINE + FRONTEND  |
| 11 — i18n              | T-104 a T-110 | FEAT + TEST / SHARED + FRONTEND  |
| 12 — Staff             | T-111 a T-112 | FEAT / ENGINE + FRONTEND         |
| 13 — Backend/Sync      | T-113 a T-124 | FEAT + TEST / BACKEND + FRONTEND |
| 14 — Modding           | T-125 a T-128 | FEAT / SHARED + FRONTEND         |
| 15 — Refactors         | T-129 a T-135 | REFACTOR                         |
| 16 — Isolamento Saves  | T-136 a T-140 | FEAT + REFACTOR / FRONTEND       |
| 17 — Skin System       | T-141 a T-149 | SETUP + FEAT + TEST / FRONTEND   |

---

*Documento gerado a partir de SPEC.md, PLAN.md e CONSTITUTION.md.*
