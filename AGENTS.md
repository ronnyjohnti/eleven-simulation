# Diretrizes para Agentes de Desenvolvimento (AGENTS.md)

Este documento estabelece os padrões e práticas obrigatórias para agentes de IA e desenvolvedores que trabalham no projeto **Eleven Simulation**.

---

## 1. Modularização, Componentes e Partials

1. **Análise Prévia Obrigatória**:
   - Antes de criar qualquer código de interface, verifique sempre se já não existe um componente compatível no diretório `components/` (`app/`, `dashboard/`, `squad/`, `tactics/`, `inbox/`, etc.).
   - Se uma estrutura visual ou funcionalidade for repetida ou tiver mais de 50-80 linhas dedicadas dentro de uma view, avalie se deve se tornar um componente reutilizável ou um componente local/partial.

2. **Decomposição em Componentes e Partials**:
   - Nunca crie views monolíticas (>300 linhas de template/lógica).
   - Divida as telas em blocos lógicos coesos:
     - Componentes de domínio (ex: `SquadTable.vue`, `SquadHeader.vue`, `SquadKpiCards.vue`, `SquadAdvancedFilters.vue`, `SquadNumberModal.vue`).
     - Componentes atômicos e compartilhados em `components/app/` (ex: `PositionBadge.vue`, `CountryFlag.vue`, `ClubCrest.vue`, `PlayerPhoto.vue`).
     - Modais e popups isolados em seus próprios arquivos SFC.

3. **Reutilização de Design System & Cores**:
   - Respeite as classes de tema Material You/Tailwind definidas no projeto (`bg-surface-container-low`, `bg-surface-container-highest`, `text-primary`, `text-secondary`, `text-tertiary-container`, `text-error`, etc.).
   - Padrão de cores para posições de jogadores:
     - **Nunca utilize classes genéricas de tema (primary, secondary, tertiary, error)** para as tags/badges de posições dos jogadores.
     - Utilize sempre as **cores próprias dos quadrantes do campo** (`FootballPitch`), definidas nos design tokens:
       - **Goleiros (GK)**: Laranja (`var(--color-position-goalkeeper)`, `#f97316`).
       - **Defensores (CB, LB, RB, LWB, RWB, etc.)**: Azul (`var(--color-position-defense)`, `#3b82f6`).
       - **Meio-campistas (CDM, CM, CAM, LM, RM, etc.)**: Verde (`var(--color-position-midfield)`, `#22c55e`).
       - **Atacantes (ST, CF, LW, RW, etc.)**: Vermelho (`var(--color-position-attack)`, `#ef4444`).
     - Utilize sempre o componente `<PositionBadge />` para garantir essa consistência visual em todo o jogo.

---

## 2. Internacionalização (i18n) Rigorosa

1. **Zero Textos Chumbados**:
   - É estritamente proibido incluir textos estáticos em arquivos Vue ou scripts de exibição ao usuário.
   - Todo e qualquer texto, rótulo, dica de ferramenta, cabeçalho de tabela e mensagem de erro deve usar `t('...')`.

2. **Paridade de Idiomas**:
   - Sempre adicione chaves em `packages/localization/src/pt-BR/index.ts` primeiro.
   - Replique as chaves em `packages/localization/src/en-US/index.ts` e `packages/localization/src/es-ES/index.ts`.
   - Garanta que `pnpm --filter @eleven/localization typecheck` passe sem erros.

---

## 3. Precisão Numérica e Formatação

1. **Formatação de Números**:
   - Nunca exiba números de ponto flutuante com múltiplas casas decimais soltas (ex: `84.341294821%` ou `7.8333333333`).
   - Percentuais de condição física e moral devem sempre ser inteiros arredondados: `Math.round(val)`.
   - Ratings gerais (OVR) devem ser inteiros (ex: `78`, `84`), ou com 1 casa decimal quando se tratar de notas médias de partidas (ex: `7.4`).
   - Moedas e salários devem usar `formatCompactNumber` (ex: `R$ 100k/mês`, `€ 1.5M`).

2. **Numeração de Camisas**:
   - A coluna de número deve refletir o número real da camisa do jogador (`player.shirtNumber`).
   - Não use o índice da linha `(idx + 1)` como substituto do número da camisa. Caso o jogador não tenha camisa definida, exiba `—` e forneça a opção de definir/editar o número.

---

## 4. Testes e Integridade

1. Antes de finalizar qualquer alteração, valide:
   - `pnpm --filter @eleven/localization typecheck`
   - `pnpm --filter frontend typecheck`
   - `pnpm --filter frontend test`
   - `pnpm --filter frontend build`
