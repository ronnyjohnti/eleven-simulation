# PLAN.md

> Documento vivo de arquitetura e planejamento técnico.
> Gerado a partir de SPEC.md e CONSTITUTION.md.

---

## Índice

1. [Visão Geral da Arquitetura](#1-visão-geral-da-arquitetura)
2. [Estrutura do Monorepo](#2-estrutura-do-monorepo)
3. [Módulos e Responsabilidades](#3-módulos-e-responsabilidades)
4. [Entidades do Domínio](#4-entidades-do-domínio)
5. [Persistência e Armazenamento](#5-persistência-e-armazenamento)
6. [Internacionalização (i18n)](#6-internacionalização-i18n)
7. [Escalabilidade](#7-escalabilidade)
8. [Fluxos Principais](#8-fluxos-principais)
9. [Riscos e Mitigações](#9-riscos-e-mitigações)
10. [Regras Constitucionais Técnicas](#10-regras-constitucionais-técnicas)

---

## 1. Visão Geral da Arquitetura

### Paradigma

O projeto adota uma arquitetura **offline-first, modular e orientada a dados**.

A internet é opcional. Toda funcionalidade essencial opera localmente via IndexedDB.

### Camadas

```
┌────────────────────────────────────────────────────┐
│                   Frontend (Vue 3)                  │
│  - Interface                                        │
│  - Estado (Pinia)                                   │
│  - Roteamento (Vue Router)                          │
│  - i18n (Vue I18n)                                  │
│  - Visualização (KonvaJS)                           │
└──────────────────────┬─────────────────────────────┘
                       │ importa diretamente
┌──────────────────────▼─────────────────────────────┐
│              simulation-engine (TypeScript puro)    │
│  - Motor de partidas                                │
│  - IA de clubes                                     │
│  - Calendário                                       │
│  - Transferências                                   │
│  - Progressão de jogadores                          │
│  - Eventos de simulação                             │
└──────────────────────┬─────────────────────────────┘
                       │ lê/escreve
┌──────────────────────▼─────────────────────────────┐
│                IndexedDB (DexieJS)                  │
│  - Um banco por save (nome inclui o saveId)         │
│  - Database de jogadores e clubes                   │
│  - Snapshots de temporada                           │
└──────────────────────┬─────────────────────────────┘
                       │ sync opcional
┌──────────────────────▼─────────────────────────────┐
│              Backend API (Laravel)                  │
│  - Autenticação (Sanctum)                           │
│  - Cloud saves                                      │
│  - Download de databases                            │
│  - Rankings (futuro)                                │
└────────────────────────────────────────────────────┘
```

### Princípios Arquiteturais

| Princípio | Decisão |
|-----------|---------|
| Offline-first | IndexedDB como fonte primária da verdade |
| Desacoplamento | simulation-engine sem dependência de Vue |
| Dados configuram comportamento | Sem lógica hardcoded de clubes/ligas |
| Determinismo | Partidas reproduzíveis via seed |
| Modding | Databases substituíveis via import/export |
| i18n obrigatório | Nenhuma string fixa no frontend |

---

## 2. Estrutura do Monorepo

```
/
├── apps/
│   ├── frontend/                  # Vue 3 + Vite + Pinia + TailwindCSS
│   │   ├── src/
│   │   │   ├── core/
│   │   │   │   ├── theme/         # Lógica do Skin Engine
│   │   │   │   ├── skins/         # Carregamento de skins
│   │   │   │   └── ui-schema/     # Definições de layout reativo
│   │   │   ├── views/             # Páginas (Inbox, Elenco, Táticas…)
│   │   │   ├── components/
│   │   │   │   ├── base/          # Componentes genéricos (BaseCard, BaseButton...)
│   │   │   │   └── football/      # Componentes de domínio (PlayerCard, TacticsBoard...)
│   │   │   ├── skins/             # Definições de skins (JSON, CSS, Assets)
│   │   │   │   ├── default/
│   │   │   │   ├── dark-fm/
│   │   │   │   └── retro-brasfoot/
│   │   │   ├── stores/            # Pinia stores (inclui Theme Store)
│   │   │   ├── composables/       # Lógica de UI reutilizável
│   │   │   ├── router/            # Vue Router
│   │   │   ├── i18n/              # Configuração Vue I18n
│   │   │   └── db/                # Camada DexieJS (fábrica por save)
│   │   └── public/
│   │       └── assets/            # WebP, ícones, uniformes
│   │
│   └── backend-api/               # Laravel
│       ├── app/
│       │   ├── Http/Controllers/
│       │   ├── Models/
│       │   └── Services/
│       ├── database/
│       │   ├── migrations/
│       │   └── seeders/
│       └── routes/
│
├── packages/
│   ├── simulation-engine/         # TypeScript puro, sem Vue
│   │   ├── src/
│   │   │   ├── match/             # Motor de partidas
│   │   │   ├── calendar/          # Geração de calendário
│   │   │   ├── transfer/          # Sistema de transferências
│   │   │   ├── player/            # Progressão e atributos
│   │   │   ├── club/              # Comportamento de clubes (IA)
│   │   │   ├── competition/       # Ligas, copas, continentais
│   │   │   ├── finance/           # Motor financeiro
│   │   │   ├── scout/             # Sistema de scout
│   │   │   ├── training/          # Sistema de treinamento
│   │   │   ├── moral/             # Sistema de moral
│   │   │   └── events/            # Event bus interno
│   │   └── tests/
│   │
│   ├── shared-types/              # Types/interfaces TypeScript compartilhados
│   │   └── src/
│   │       ├── player.ts
│   │       ├── club.ts
│   │       ├── match.ts
│   │       ├── competition.ts
│   │       ├── finance.ts
│   │       ├── save.ts
│   │       └── index.ts
│   │
│   ├── database-schema/           # Schemas DexieJS + migrations
│   │   └── src/
│   │       ├── schema.ts          # Definição das tabelas IndexedDB
│   │       ├── migrations.ts      # Versionamento do schema
│   │       └── seeds/             # Dados iniciais (Brasil, etc.)
│   │
│   └── localization/              # Arquivos de tradução
│       ├── pt-BR/
│       │   └── index.ts
│       ├── en-US/
│       │   └── index.ts
│       └── es-ES/
│           └── index.ts
│
├── pnpm-workspace.yaml
├── turbo.json                     # (opcional) pipeline de builds
└── docker-compose.yml             # Backend local
```

---

## 3. Módulos e Responsabilidades

### 3.1 `simulation-engine`

O pacote central. Deve ser **totalmente isolado** do frontend.

| Submódulo | Responsabilidade |
|-----------|-----------------|
| `match` | Simular partidas, gerar eventos, calcular xG, aplicar táticas |
| `calendar` | Gerar calendário da temporada, gerenciar janelas |
| `transfer` | Negociações, IA de mercado, cláusulas, empréstimos |
| `player` | Atributos, progressão, declínio, lesões |
| `club` | Perfil de IA, reputação, comportamento de mercado |
| `competition` | Tabelas, knockout, grupos, regras configuráveis |
| `finance` | Receitas, despesas, patrocínios, dívidas |
| `scout` | Relatórios, descoberta de talentos, base |
| `training` | Foco semanal, impacto em atributos |
| `moral` | Cálculo de moral por fatores múltiplos |
| `events` | Bus de eventos de simulação (ex: "gol marcado", "contrato assinado") |

**Regra**: Nenhuma importação de Vue, Pinia ou DOM dentro deste pacote.

### 3.2 `frontend` (Vue 3)

| Camada | Responsabilidade |
|--------|-----------------|
| `views` | Páginas da aplicação |
| `stores` (Pinia) | Estado reativo da UI + bridge para simulation-engine |
| `composables` | Lógica de UI reutilizável (ex: useTactics, useCalendar) |
| `db` (DexieJS) | Fábrica de instâncias Dexie por save; leitura/escrita no IndexedDB do save selecionado |
| `components` | Widgets reutilizáveis (campinho tático, card de jogador, etc.) |
| `router` | Navegação entre seções |
| `i18n` | Textos traduzidos |

**Regra**: A store chama o simulation-engine. O componente chama a store. Componentes não chamam o engine diretamente.

### 3.3 `backend-api` (Laravel)

| Módulo | Responsabilidade |
|--------|-----------------|
| Auth | Login, registro, tokens (Sanctum) |
| CloudSave | Upload/download de saves |
| Database | Download de databases de jogadores/ligas |
| Sync | Sincronização incremental de saves |

**Regra**: Backend não executa lógica de jogo. Apenas armazena e distribui dados.

### 3.4 `shared-types`

Tipos TypeScript consumidos tanto pelo frontend quanto pelo simulation-engine.

Garante consistência entre camadas sem acoplamento direto.

### 3.5 `database-schema`

Define o schema do IndexedDB. Versiona migrações.

Permite que seeds de dados (jogadores, clubes, ligas) sejam distribuídos separadamente.

### 3.6 `localization`

Strings de tradução organizadas por idioma.

Usadas pelo Vue I18n no frontend.

---

## 4. Entidades do Domínio

### 4.1 `Player`

```typescript
interface Player {
  id: string
  name: string
  age: number
  gender: 'male' | 'female'
  nationality: string
  dominantFoot: 'left' | 'right' | 'both'
  positions: PlayerPosition[]

  // Atributos visíveis (6-8 máximo)
  attributes: {
    finishing: number      // 0-100
    passing: number
    defending: number
    speed: number
    physical: number
    technique: number
    reflexes: number       // (para goleiros)
  }

  // Atributos ocultos
  hidden: {
    consistency: number
    bigGamePerformance: number
    potential: number
  }

  morale: number           // 0-100
  fitness: number          // 0-100
  contractUntil: string    // ISO date
  salary: number
  value: number
  clubId: string | null
  history: PlayerHistoryEntry[]
}

interface PlayerPosition {
  code: PositionCode       // 'ST' | 'RW' | 'CB' | ...
  familiarity: number      // 0-100
}
```

### 4.2 `Club`

```typescript
interface Club {
  id: string
  name: string
  shortName: string
  gender: 'male' | 'female' | 'mixed'
  reputation: number       // 0-100
  finances: ClubFinances
  stadium: Stadium
  tactics: TacticalProfile
  aiProfile: ClubAIProfile
  staffIds: string[]
  playerIds: string[]
  youthAcademy: YouthAcademy
}

interface ClubAIProfile {
  type: 'seller' | 'buyer' | 'developer' | 'opportunist'
  spendingAggression: number
  youthFocus: number
  tacticalPreference: TacticalStyle
}
```

### 4.3 `Match`

```typescript
interface Match {
  id: string
  competitionId: string
  round: number
  homeClubId: string
  awayClubId: string
  date: string
  status: 'scheduled' | 'simulated' | 'live'
  result?: MatchResult
  events: MatchEvent[]
  tactics: {
    home: MatchTactics
    away: MatchTactics
  }
  stats: MatchStats
  seed: number             // para determinismo
}

interface MatchEvent {
  minute: number
  type: 'goal' | 'yellow_card' | 'red_card' | 'substitution' | 'injury' | 'tactic_highlight'
  playerId?: string
  clubId: string
  description: string      // chave i18n
}
```

### 4.4 `Competition`

```typescript
interface Competition {
  id: string
  name: string
  type: 'league' | 'cup' | 'continental'
  gender: 'male' | 'female'
  rules: CompetitionRules
  seasonId: string
  clubIds: string[]
  rounds: Round[]
  standings?: Standing[]
}

interface CompetitionRules {
  teamCount: number
  foreignPlayerLimit: number | null
  transferWindows: TransferWindow[]
  promotionSpots: number
  relegationSpots: number
  pointsForWin: number
}
```

### 4.5 `Save`

```typescript
interface Save {
  id: string
  name: string
  version: string          // versão do schema
  createdAt: string
  updatedAt: string
  currentDate: string      // data in-game
  playerClubId: string
  careerMode: 'manager' | 'coach' | 'director'
  gender: 'male' | 'female' | 'mixed'
  seasons: SeasonSnapshot[]
}

interface SeasonSnapshot {
  seasonId: string
  year: number
  createdAt: string
  summary: SeasonSummary
}
```

### 4.6 `Finance`

```typescript
interface ClubFinances {
  balance: number
  weeklyWage: number
  transferBudget: number
  revenues: FinanceEntry[]
  expenses: FinanceEntry[]
  sponsors: Sponsorship[]
  debts: Debt[]
}

interface Sponsorship {
  type: 'master' | 'sleeve' | 'kit' | 'regional' | 'naming_rights'
  value: number
  contractUntil: string
  sponsorName: string
}
```

### 4.7 `Tactics`

```typescript
interface TacticalSetup {
  formation: Formation          // '4-4-2' | '4-3-3' | '3-5-2' | '5-4-1'
  style: TacticalStyle          // 'offensive' | 'balanced' | 'defensive'
  instructions: TacticalInstruction[]
  lineup: LineupEntry[]         // 11 titulares
  substitutes: string[]         // ids dos reservas
}

type TacticalInstruction =
  | 'high_press'
  | 'long_ball'
  | 'possession'
  | 'counter_attack'
  | 'high_defensive_line'
  | 'low_defensive_line'
```

### 4.8 `Staff`

```typescript
interface StaffMember {
  id: string
  name: string
  role: 'head_coach' | 'assistant' | 'goalkeeper_coach' | 'fitness' | 'scout' | 'doctor'
  attributes: StaffAttributes
  salary: number
  contractUntil: string
}
```

---

## 5. Persistência e Armazenamento

### 5.1 IndexedDB (DexieJS) — Fonte Primária

Todas as entidades do jogo vivem localmente no IndexedDB do save ATIVO.

#### Isolamento por Save (Multi-Database no Frontend)

- Um banco IndexedDB distinto para cada save do usuário.
- Convenção de nome: `ElevenSimulation__<saveId>` (string estável; pode incluir nome do usuário se desejado).
- O frontend mantém um "contexto de save selecionado"; todas as queries e writes acontecem contra a instância Dexie aberta para esse save.
- Lifecycle:
  - Criar: ao finalizar o wizard de novo save, abrir/criar `ElevenSimulation__<saveId>` e semear dados iniciais.
  - Alternar: ao trocar de save, fechar a instância atual e abrir a do novo save.
  - Excluir: ao deletar o save, destruir o banco correspondente.
- Migrações: cada banco possui seu próprio `version()`; ao abrir um banco legado, a rotina de migrations roda para aquele banco isoladamente.
- API de acesso: substituir singleton por fábrica `createDb(saveId)` e repassar a instância para os repositories/stores.

#### Schema das Tabelas (por save)

| Tabela | Índices primários | Índices secundários |
|--------|------------------|---------------------|
| `saves` | `id` | `updatedAt` |
| `players` | `id` | `clubId`, `nationality`, `age` |
| `clubs` | `id` | `competitionId`, `gender` |
| `matches` | `id` | `competitionId`, `date`, `homeClubId`, `awayClubId` |
| `competitions` | `id` | `seasonId`, `type`, `gender` |
| `seasons` | `id` | `saveId`, `year` |
| `staff` | `id` | `clubId`, `role` |
| `transfers` | `id` | `playerId`, `fromClubId`, `toClubId`, `date` |
| `finances` | `id` | `clubId`, `date` |
| `training_plans` | `id` | `clubId`, `weekId` |

#### Estratégia de Saves

- **Auto-save**: ao avançar cada semana
- **Save manual**: a qualquer momento
- **Snapshot de temporada**: ao final de cada temporada (somente leitura)
- **Múltiplos saves**: sem limite prático (limitado pelo espaço do browser)
- **Export/Import**: serialização JSON do save completo (com versão do schema)

#### Versionamento e Migrações

```typescript
// packages/database-schema/src/migrations.ts
export function bindSchema(db: Dexie) {
  db.version(1).stores({
    saves: 'id, updatedAt',
    players: 'id, clubId, nationality',
    // ...
  })
  db.version(2).stores({
    // migrações futuras
  }).upgrade(tx => {
    // lógica de migração
  })
}

// no frontend
// const db = new Dexie(`ElevenSimulation__${saveId}`)
// bindSchema(db)
```

### 5.2 Backend (Laravel + PostgreSQL) — Sync Opcional

Utilizado apenas para:
- Armazenar saves na nuvem (blobs JSON)
- Distribuir databases oficiais (jogadores reais, ligas)
- Rankings e funcionalidades sociais (futuro)

**Nunca bloqueia o gameplay.**

#### Estratégia de Sync

1. Frontend verifica conexão
2. Se online: envia delta de mudanças (ou save completo compactado)
3. Conflito resolvido por timestamp (`updatedAt`)
4. Pull de database ocorre apenas na inicialização ou sob demanda

### 5.3 Redis (Backend)

- Cache de sessions
- Rate limiting de API
- Filas de jobs (ex: notificações de sync)

---

## 6. Internacionalização (i18n)

### Tecnologia

Vue I18n com composables no frontend.

### Regra Obrigatória

**Nenhuma string fixa em componentes Vue.**

Toda string usa `t('chave.de.traducao')`.

### Estrutura de Chaves

```typescript
// packages/localization/pt-BR/index.ts
export default {
  ui: {
    inbox: 'Caixa de Entrada',
    squad: 'Elenco',
    tactics: 'Táticas',
    transfers: 'Transferências',
    staff: 'Staff',
    finances: 'Finanças',
    competitions: 'Competições',
    history: 'Histórico',
    settings: 'Configurações',
  },
  match: {
    events: {
      goal: '{player} marca para {club}!',
      yellow_card: 'Cartão amarelo para {player}.',
      substitution: '{out} sai, {in} entra.',
      tactic_highlight: {
        high_press_working: 'Sua pressão alta está funcionando.',
        flanks_dominated: 'Seu time domina as laterais.',
        defensive_line_exposed: 'Sua linha defensiva está exposta.',
      }
    }
  },
  tactics: {
    formations: {
      '4-4-2': '4-4-2',
      // ...
    },
    instructions: {
      high_press: 'Pressão Alta',
      long_ball: 'Bola Longa',
      possession: 'Posse de Bola',
      counter_attack: 'Contra-Ataque',
      high_defensive_line: 'Linha Alta',
      low_defensive_line: 'Linha Baixa',
    }
  },
  // ...
}
```

### Idiomas Suportados (v1)

| Código | Idioma |
|--------|--------|
| `pt-BR` | Português Brasileiro |
| `en-US` | Inglês (EUA) |
| `es-ES` | Espanhol (Espanha) |

### Formatos Regionais

- Datas: via `Intl.DateTimeFormat` com locale do idioma ativo
- Moedas: via `Intl.NumberFormat` com currency configurável por liga
- Números: separadores regionais via `Intl.NumberFormat`

---

## 7. Escalabilidade

### 7.1 Volume de Dados

| Entidade | Estimativa por save |
|----------|-------------------|
| Jogadores | 500–5.000 |
| Clubes | 20–200 |
| Partidas por temporada | 200–800 |
| Eventos por partida | 10–40 |
| Temporadas por save | 1–30+ |

IndexedDB suporta dezenas de MB sem problemas. Saves completos são compactáveis via `CompressionStream`.

### 7.2 Performance do Motor de Simulação

- Partidas simuladas em **< 50ms** cada (meta)
- Uma semana com múltiplas partidas: **< 500ms**
- Toda uma temporada: **< 30s** (modo turbo)

**Estratégias**:
- Atributos como números inteiros simples (0-100)
- Evitar cálculos de floating point desnecessários
- Seed determinístico evita recálculos
- Web Workers para simular sem bloquear a UI (fase futura)

### 7.3 Carregamento da UI

- **Code splitting** por rota (Vite lazy imports)
- **Virtualização** de listas grandes (elenco, transferências)
- **Lazy loading** de imagens de escudos e faces
- Assets em **WebP** para reduzir peso

### 7.4 Backend

- API stateless (Sanctum tokens)
- PostgreSQL com índices em `user_id` e `updated_at` nos saves
- Saves armazenados como JSON compactado (gzip)
- Escala horizontal simples (sem estado na aplicação)

### 7.5 Modding e Databases Grandes

- Databases de jogadores importadas como JSON externo
- Chunked loading: importar por liga/país
- IndexedDB suporta bulk inserts eficientemente via DexieJS `bulkAdd`

---

## 8. Fluxos Principais

### 8.1 Fluxo: Iniciar Novo Save

```
Usuário
  → Seleciona modo de carreira (Manager / Técnico / Diretor)
  → Seleciona gênero (masculino / feminino / misto)
  → Seleciona liga e clube
  → Sistema inicializa Save
      → Cria banco IndexedDB exclusivo (`ElevenSimulation__<saveId>`) e aplica migrations
      → Gera calendário da temporada (simulation-engine/calendar)
      → Carrega elenco do clube selecionado (IndexedDB)
      → Configura táticas padrão
      → Cria primeiro conjunto de Inbox items
  → Redireciona para Inbox
```

### 8.2 Fluxo: Avançar Semana

```
Usuário clica "Avançar"
  → Store verifica ações pendentes (partidas, propostas)
  → simulation-engine processa a semana:
      → Simula partidas da rodada
      → Aplica progressão de treinamento
      → Calcula moral
      → Processa vencimentos de contrato
      → Verifica lesões
      → IA de clubes age no mercado
      → Gera eventos de inbox
  → DexieJS salva estado atualizado
  → UI atualiza: tabela, resultados, inbox
```

Nota: Todo o acesso a dados ocorre no contexto do save selecionado; alternar saves troca a instância Dexie ativa.

### 8.3 Fluxo: Simular Partida

```
simulation-engine/match recebe:
  - MatchTactics (home)
  - MatchTactics (away)
  - PlayerAttributes[] (ambos elencos)
  - seed (número determinístico)

Processa:
  1. Calcula força efetiva por posição (considerando tática e familiaridade)
  2. Itera minutos (1–90 + acréscimos) por evento
  3. Para cada evento:
     - Calcula probabilidade de ocorrência (gol, falta, cartão)
     - Aplica modificadores táticos (ex: pressão alta aumenta chances)
     - Gera MatchEvent com chave i18n
  4. Compila MatchStats
  5. Retorna MatchResult + eventos + highlights táticos

Frontend consome:
  - Exibe narração textual sequenciada
  - OU exibe bolinhas animadas (KonvaJS)
  - Mostra estatísticas em tempo real
```

### 8.4 Fluxo: Transferência

```
Usuário (ou IA) inicia proposta
  → simulation-engine/transfer avalia:
      - Valor de mercado do jogador
      - Interesse do clube vendedor (aiProfile)
      - Interesse do jogador (moral, salário oferecido)
  → Gera resposta: aceitar / recusar / contraproposta
  → Se aceito:
      → Atualiza clubId do jogador
      → Gera FinanceEntry para ambos os clubes
      → Cria TransferRecord
      → Gera inbox item para o usuário
  → DexieJS persiste tudo
```

### 8.5 Fluxo: Sync com Cloud

```
Usuário conecta conta (ou inicializa app online)
  → Verifica último sync (localStorage timestamp)
  → Se save local > save remoto:
      → Serializa save → JSON → gzip
      → POST /api/saves/{id}
  → Se save remoto > save local:
      → GET /api/saves/{id}
      → Descomprime → importa no IndexedDB
  → Conflito (ambos modificados):
      → Pergunta ao usuário qual versão manter
```

### 8.6 Fluxo: Progressão de Temporada

```
Final de temporada detectado
  → simulation-engine gera SeasonSummary:
      - artilheiro, assistências, MVP
      - campeão, rebaixados, promovidos
      - prêmios financeiros distribuídos
  → Snapshot salvo (somente leitura)
  → Nova temporada inicializada:
      - Calendário gerado
      - Janela de transferências aberta
      - Contratos expirados processados
      - Jovens da base promovidos (se aplicável)
  → Inbox exibe resumo da temporada
```

---

## 9. Riscos e Mitigações

### 9.1 Risco: Complexidade do Motor de Simulação

**Risco**: Motor de partidas gera resultados inconsistentes ou pouco estratégicos.

**Mitigação**:
- Testes automatizados obrigatórios para o simulation-engine
- Seed determinístico permite reproduzir e debugar partidas específicas
- Começar simples (força bruta + random ponderado) e iterar
- Benchmarks de output: comparar distribuição de resultados com dados reais

---

### 9.2 Risco: Corrupção de Dados no IndexedDB

**Risco**: Save corrompido por falha durante escrita.

**Mitigação**:
- DexieJS usa transações ACID
- Auto-save ocorre ao fim de cada semana (estado consistente)
- Snapshots de temporada como rollback points
- Nunca escrever save parcialmente (transação tudo-ou-nada)
- Schema versionado com migrações controladas

---

### 9.3 Risco: Performance com Databases Grandes

**Risco**: Lentidão com 5.000+ jogadores no IndexedDB.

**Mitigação**:
- Índices corretamente configurados no DexieJS
- Queries paginadas para listagens
- Carregar apenas jogadores relevantes por contexto (clube ativo, lista de scout)
- Web Workers para operações pesadas de indexação

---

### 9.4 Risco: Divergência de Tipos entre Pacotes

**Risco**: Frontend e simulation-engine usam tipos incompatíveis, gerando bugs silenciosos.

**Mitigação**:
- `shared-types` como fonte única de tipos
- TypeScript strict mode em todos os pacotes
- CI valida build de todos os pacotes antes de merge
- Nenhum `any` permitido nos tipos de domínio

---

### 9.5 Risco: Internacionalização Incompleta

**Risco**: Strings hardcoded aparecem na UI, quebrando traduções.

**Mitigação**:
- ESLint rule para detectar strings literais em templates Vue
- Todos os eventos do motor de simulação usam chaves i18n (nunca strings)
- Review obrigatório de i18n em PRs de componentes novos

---

### 9.6 Risco: Compatibilidade de Saves Entre Versões

**Risco**: Update do jogo quebra saves antigos.

**Mitigação**:
- Campo `version` obrigatório em todo Save
- Sistema de migrações no `database-schema`
- Migrações testadas automaticamente
- Snapshots de temporada preservados como JSON imutável

---

### 9.7 Risco: IA de Clubes Não Coerente

**Risco**: Clubes agem de forma aleatória ou sem personalidade.

**Mitigação**:
- `ClubAIProfile` define tipo e agressividade
- Decisões da IA derivam de dados (finanças, reputação, tipo de perfil)
- Testes de comportamento: "clube vendedor deve rejeitar menos propostas"
- Revisão periódica dos perfis de IA nos dados

---

### 9.8 Risco: Escopo Expansivo (Feature Creep)

**Risco**: Adição de features viola os princípios constitucionais de simplicidade.

**Mitigação**:
- Checklist constitucional antes de qualquer nova feature (18 perguntas da CONSTITUTION.md)
- Roadmap por fases com critérios de conclusão claros
- Backlog separado para features "nice-to-have" vs "must-have"

---

### 9.9 Risco: Backend como Ponto de Falha

**Risco**: Indisponibilidade do backend afeta jogadores.

**Mitigação**:
- Backend é 100% opcional para gameplay
- Sync funciona em background sem bloquear UI
- Modo offline explícito na UI quando sem conexão
- Saves locais sempre têm prioridade

---

### 9.10 Risco: Tática sem Impacto Perceptível

**Risco**: Jogador não percebe diferença entre táticas, gameplay fica vazio.

**Mitigação**:
- Highlights táticos obrigatórios em toda partida
- Modificadores táticos documentados e testados
- Playtesting com foco em: "a tática mudou o resultado?"
- Métricas simples expostas (posse, xG, finalizações) para feedback imediato

---

## 10. Regras Constitucionais Técnicas

As seguintes regras derivam da CONSTITUTION.md e são **não negociáveis** na implementação:

| # | Regra | Implementação Técnica |
|---|-------|----------------------|
| 2 | Offline-first obrigatório | IndexedDB é fonte primária; API nunca bloqueia |
| 6 | simulation-engine desacoplado | Sem imports de Vue, Pinia ou DOM |
| 7 | Dados configuram comportamento | Clubes, ligas e regras em JSON/DB, não em código |
| 8 | i18n obrigatório | ESLint + Vue I18n + chaves em eventos do engine |
| 9 | Performance é prioridade | Metas de tempo para partida, semana e temporada |
| 14 | Saves resilientes | Versionamento + migrações + transações ACID |
| 15 | Modding e Skins | Arquitetura desacoplada via CSS Variables e JSON |
| 16 | Futebol feminino nativo | Campo `gender` em todas as entidades relevantes |
| 18 | Checklist antes de features | Processo obrigatório no fluxo de desenvolvimento |

---

## 11. Sistema de Skins (UI Architecture)

O projeto adota uma arquitetura de temas baseada em CSS Variables e JSON, permitindo a customização total da interface sem alterar o código Vue.

### Pilares
1. **Componentes Agnósticos**: Nenhum componente possui estilos fixos (cores/radius/spacing). Eles utilizam tokens (ex: `var(--bg-panel)`).
2. **CSS Variables**: Toda a identidade visual reside em variáveis no `:root` aplicadas dinamicamente.
3. **Skin Schema**: Arquivos `skin.json` definem as propriedades de cada tema.
4. **Theme Store**: Gerencia a troca de skins em tempo real e a preferência do usuário.

Para detalhes técnicos da implementação, consulte [SKINS.md](./SKINS.md).

---

*Documento atualizado com base em SPEC.md e CONSTITUTION.md.*
