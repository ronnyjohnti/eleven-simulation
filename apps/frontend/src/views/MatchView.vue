<template>
  <div class="match-command-engine flex flex-col gap-5 max-w-[1600px] mx-auto pb-16">
    <!-- Loading State -->
    <div
      v-if="loading"
      class="flex flex-col items-center justify-center p-16 text-center text-on-surface-variant gap-3"
    >
      <div class="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      <span class="font-data text-sm">{{ t('match.loading') }}</span>
    </div>

    <!-- Error State -->
    <div
      v-else-if="!match"
      class="p-8 rounded-2xl bg-surface-container-low border border-error/30 text-center text-error"
    >
      {{ matchError || t('match.notFound') }}
    </div>

    <!-- Main Match Container -->
    <template v-else>
      <!-- ============================================================== -->
      <!-- TOPO: SCOREBOARD BROADCAST HEADER + COLETIVA PÓS-JOGO (LADO A LADO) -->
      <!-- ============================================================== -->
      <div
        class="grid grid-cols-1 gap-5 items-stretch"
        :class="matchFinished ? 'lg:grid-cols-12' : 'grid-cols-1'"
      >
        <!-- SCOREBOARD BROADCAST HEADER COM ESTATÍSTICAS VERTICAIS EM BARRAS -->
        <section
          class="relative overflow-hidden rounded-2xl bg-surface-container-low border border-outline-variant/15 p-5 lg:p-6 shadow-xl flex flex-col justify-between"
          :class="matchFinished ? 'lg:col-span-7' : 'w-full'"
        >
          <div
            class="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-primary/5 blur-3xl pointer-events-none"
          />
          <div
            class="absolute -left-24 -bottom-24 w-96 h-96 rounded-full bg-secondary/5 blur-3xl pointer-events-none"
          />

          <!-- Linha Superior do Placar: Clubes, Placar e Cronômetro -->
          <div class="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-4">
            <!-- CLUBE MANDANTE -->
            <div class="flex items-center gap-3.5 w-full sm:w-1/3 justify-start min-w-0">
              <div
                class="w-14 h-14 rounded-2xl bg-surface-container-high border border-outline-variant/20 flex items-center justify-center shadow-md shrink-0 p-1.5"
              >
                <ClubCrest :club-id="match.homeClubId" :size="42" />
              </div>
              <div class="flex flex-col min-w-0">
                <div class="flex items-center gap-1.5">
                  <span class="font-headline text-base lg:text-lg font-bold text-on-surface tracking-wide truncate">
                    {{ homeClubName }}
                  </span>
                  <span
                    class="px-1.5 py-0.2 rounded bg-surface-container-highest text-on-surface-variant font-data text-[9px] uppercase font-bold"
                  >
                    {{ t('match.homeBadge') }}
                  </span>
                </div>
                <!-- Marcadores de Gol Mandante -->
                <div v-if="homeGoalEvents.length" class="flex flex-wrap items-center gap-1 mt-1">
                  <span class="material-symbols-outlined text-[13px] text-tertiary-container">sports_soccer</span>
                  <span
                    v-for="(g, idx) in homeGoalEvents"
                    :key="idx"
                    class="font-data text-[10px] text-tertiary-container"
                  >
                    {{ playerName(g.playerId) }} {{ g.minute }}'{{ idx < homeGoalEvents.length - 1 ? ',' : '' }}
                  </span>
                </div>
              </div>
            </div>

            <!-- PLACAR CENTRAL & CRONÔMETRO -->
            <div
              class="flex flex-col items-center justify-center px-6 sm:px-8 py-2 rounded-2xl bg-surface-container-lowest/80 backdrop-blur-md border border-outline-variant/20 shadow-2xl shrink-0"
            >
              <div class="flex items-center gap-2 mb-0.5">
                <span
                  class="w-2 h-2 rounded-full"
                  :class="matchFinished ? 'bg-outline' : 'bg-error animate-ping'"
                />
                <span
                  class="font-headline text-[10px] font-bold uppercase tracking-wider"
                  :class="matchFinished ? 'text-on-surface-variant' : 'text-error'"
                >
                  {{ matchFinished ? t('match.fulltime') : t('match.live') }}
                </span>
                <span class="text-outline-variant text-[10px]">•</span>
                <span class="font-data text-xs text-primary font-bold">
                  {{ matchFinished ? "90'" : currentMinuteFormatted }}
                </span>
              </div>

              <div class="flex items-center gap-3 sm:gap-4">
                <span class="font-display text-3xl sm:text-4xl font-bold text-on-surface">
                  {{ currentHomeGoals }}
                </span>
                <span class="font-headline text-2xl text-outline-variant font-bold">:</span>
                <span class="font-display text-3xl sm:text-4xl font-bold text-primary">
                  {{ currentAwayGoals }}
                </span>
              </div>

              <span
                class="px-2 py-0.5 mt-1 rounded bg-surface-container-high font-data text-[9px] text-secondary font-bold uppercase tracking-wider"
              >
                {{ currentPeriodLabel }}
              </span>
            </div>

            <!-- CLUBE VISITANTE -->
            <div class="flex items-center gap-3.5 w-full sm:w-1/3 justify-end text-right min-w-0">
              <div class="flex flex-col items-end min-w-0">
                <div class="flex items-center gap-1.5 justify-end">
                  <span
                    class="px-1.5 py-0.2 rounded bg-primary/20 text-primary font-data text-[9px] uppercase font-bold"
                  >
                    {{ t('match.awayBadge') }}
                  </span>
                  <span class="font-headline text-base lg:text-lg font-bold text-on-surface tracking-wide truncate">
                    {{ awayClubName }}
                  </span>
                </div>
                <!-- Marcadores de Gol Visitante -->
                <div v-if="awayGoalEvents.length" class="flex flex-wrap items-center gap-1 mt-1 justify-end">
                  <span class="material-symbols-outlined text-[13px] text-primary">sports_soccer</span>
                  <span
                    v-for="(g, idx) in awayGoalEvents"
                    :key="idx"
                    class="font-data text-[10px] text-primary"
                  >
                    {{ playerName(g.playerId) }} {{ g.minute }}'{{ idx < awayGoalEvents.length - 1 ? ',' : '' }}
                  </span>
                </div>
              </div>
              <div
                class="w-14 h-14 rounded-2xl bg-surface-container-high border border-outline-variant/20 flex items-center justify-center shadow-md shrink-0 p-1.5"
              >
                <ClubCrest :club-id="match.awayClubId" :size="42" />
              </div>
            </div>
          </div>

          <!-- ESTATÍSTICAS VERTICAIS DO JOGO EM BARRAS COMPARATIVAS -->
          <div class="mt-4 pt-3 border-t border-outline-variant/15 flex flex-col gap-2">
            <div class="flex items-center justify-between font-data text-[10px] text-outline uppercase font-bold px-1 mb-0.5">
              <span>{{ homeClubName }}</span>
              <span>{{ t('match.matchStats') }}</span>
              <span>{{ awayClubName }}</span>
            </div>

            <div
              v-for="st in verticalStatsList"
              :key="st.key"
              class="flex items-center justify-between gap-3 text-xs py-0.5"
            >
              <!-- Home Value -->
              <span class="w-10 text-right font-data text-xs font-bold text-on-surface shrink-0">
                {{ st.homeDisplay }}
              </span>

              <!-- Comparative Progress Bar -->
              <div class="flex-1 flex items-center gap-2 min-w-0">
                <!-- Home Bar (aligns to right) -->
                <div class="flex-1 h-1.5 bg-surface-container-highest rounded-full overflow-hidden flex justify-end">
                  <div
                    class="h-full bg-tertiary-container rounded-full transition-all duration-300"
                    :style="{ width: `${st.barHomePct}%` }"
                  />
                </div>

                <!-- Label -->
                <span class="font-data text-[10px] text-outline-variant font-semibold text-center whitespace-nowrap min-w-[85px] sm:min-w-[100px] shrink-0 uppercase tracking-wider">
                  {{ st.label }}
                </span>

                <!-- Away Bar (aligns to left) -->
                <div class="flex-1 h-1.5 bg-surface-container-highest rounded-full overflow-hidden flex justify-start">
                  <div
                    class="h-full bg-primary rounded-full transition-all duration-300"
                    :style="{ width: `${st.barAwayPct}%` }"
                  />
                </div>
              </div>

              <!-- Away Value -->
              <span class="w-10 text-left font-data text-xs font-bold text-primary shrink-0">
                {{ st.awayDisplay }}
              </span>
            </div>
          </div>
        </section>

        <!-- COLETIVA PÓS-JOGO (AO LADO DO SCOREBOARD HEADER NO PÓS-JOGO) -->
        <section
          v-if="matchFinished"
          class="lg:col-span-5 rounded-2xl bg-surface-container-low border border-outline-variant/15 p-5 shadow-xl flex flex-col justify-between gap-3"
        >
          <div class="flex flex-col gap-2.5">
            <div class="flex items-center justify-between pb-2 border-b border-outline-variant/15">
              <div class="flex items-center gap-2">
                <span class="material-symbols-outlined text-tertiary-container text-[20px]">mic</span>
                <span class="font-headline text-sm font-bold text-on-surface">{{ t('match.pressConference') }}</span>
              </div>
              <span
                class="px-2 py-0.5 rounded font-data text-[10px] font-bold uppercase tracking-wider"
                :class="
                  liveMatch.pressResolved
                    ? 'bg-primary/20 text-primary'
                    : 'bg-error/20 text-error animate-pulse'
                "
              >
                {{ liveMatch.pressResolved ? t('match.pressResolvedBadge') : t('match.pressRequiredBadge') }}
              </span>
            </div>

            <!-- Pergunta do Repórter -->
            <div class="p-3 rounded-xl bg-surface-container border border-outline-variant/15 flex flex-col gap-1">
              <span class="font-data text-[11px] text-outline font-bold">{{ t('match.pressJournalist') }}</span>
              <p class="font-body text-xs text-on-surface italic leading-relaxed">
                "{{ pressQuestionText }}"
              </p>
            </div>

            <!-- Respostas Possíveis -->
            <div class="flex flex-col gap-2">
              <button
                v-for="(ans, idx) in pressAnswers"
                :key="idx"
                type="button"
                class="text-left p-2.5 rounded-xl border transition-all flex flex-col gap-0.5"
                :class="
                  selectedPressIndex === idx
                    ? 'bg-primary/15 border-primary shadow-sm'
                    : 'bg-surface-container border-outline-variant/10 hover:bg-surface-container-high'
                "
                :disabled="liveMatch.pressResolved"
                @click="choosePressResponse(idx)"
              >
                <span class="font-headline text-xs text-on-surface font-semibold leading-tight">
                  "{{ ans.text }}"
                </span>
                <span class="font-data text-[10px] text-primary font-bold">
                  {{ ans.impact }}
                </span>
              </button>
            </div>
          </div>

          <!-- Ação Alternativa: Delegar para o Assistente -->
          <div class="pt-2 border-t border-outline-variant/15 flex flex-col gap-2">
            <button
              v-if="!liveMatch.pressResolved"
              type="button"
              class="w-full py-2 px-3 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-secondary border border-outline-variant/20 font-headline text-xs font-bold transition-all flex items-center justify-center gap-2"
              @click="delegatePressToAssistant"
            >
              <span class="material-symbols-outlined text-[18px]">support_agent</span>
              <span>{{ t('match.pressDelegate') }}</span>
            </button>

            <!-- Feedback de Conclusão -->
            <div
              v-if="liveMatch.pressResolved"
              class="p-2.5 rounded-xl bg-primary/10 border border-primary/25 flex items-center gap-2 text-primary font-data text-xs font-semibold"
            >
              <span class="material-symbols-outlined text-[18px]">check_circle</span>
              <span class="truncate">{{ pressFeedbackMessage }}</span>
            </div>
          </div>
        </section>
      </div>

      <!-- ============================================================== -->
      <!-- SIMULAÇÃO AO VIVO: PITCH 2D + CONTROLES + FEED MINUTO A MINUTO -->
      <!-- ============================================================== -->
      <div v-show="!matchFinished" class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <!-- PITCH TÁTICO 2D INTERATIVO & CONTROLES (8 COLUNAS) -->
        <div class="xl:col-span-8 flex flex-col gap-4">
          <section
            class="relative w-full rounded-2xl bg-surface-container-lowest border border-outline-variant/15 p-4 lg:p-5 shadow-2xl overflow-hidden"
          >
            <!-- Header da Prancha Tática -->
            <div class="flex flex-wrap items-center justify-between pb-3 mb-2 gap-3 border-b border-outline-variant/10">
              <div class="flex items-center gap-2">
                <span class="material-symbols-outlined text-primary text-[20px]">sports</span>
                <span class="font-headline text-sm font-bold text-on-surface">{{ t('match.tacticalRadar') }}</span>
                <span class="px-2.5 py-0.5 rounded-full bg-surface-container-high text-secondary font-data text-xs font-semibold">
                  {{ managedTactics?.formation || '4-3-3' }} {{ activeTacticalStyleLabel }}
                </span>
              </div>

              <div class="flex items-center gap-2">
                <button
                  type="button"
                  class="px-3 py-1 rounded-lg font-data text-xs transition-colors font-semibold"
                  :class="
                    layerPassingLines
                      ? 'bg-surface-container-high text-primary border border-primary/30'
                      : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
                  "
                  @click="layerPassingLines = !layerPassingLines"
                >
                  {{ t('match.passingLines', { state: layerPassingLines ? 'ON' : 'OFF' }) }}
                </button>
                <button
                  type="button"
                  class="px-3 py-1 rounded-lg font-data text-xs transition-colors font-semibold"
                  :class="
                    layerHeatMap
                      ? 'bg-surface-container-high text-secondary border border-secondary/30'
                      : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
                  "
                  @click="layerHeatMap = !layerHeatMap"
                >
                  {{ t('match.heatMaps', { state: layerHeatMap ? 'ON' : 'OFF' }) }}
                </button>
              </div>
            </div>

            <!-- CAMPO DE FUTEBOL HORIZONTAL EM SVG ESTILO BROADCAST -->
            <div
              class="relative w-full aspect-[16/10] bg-[#0c1813] rounded-xl overflow-hidden flex items-center justify-center shadow-inner border border-[#1b3d2c]"
            >
              <!-- Gramado e Demarcações SVG -->
              <svg class="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none" viewBox="0 0 1000 625">
                <rect x="0" y="0" width="125" height="625" fill="#0d1b15" opacity="0.6" />
                <rect x="250" y="0" width="125" height="625" fill="#0d1b15" opacity="0.6" />
                <rect x="500" y="0" width="125" height="625" fill="#0d1b15" opacity="0.6" />
                <rect x="750" y="0" width="125" height="625" fill="#0d1b15" opacity="0.6" />

                <!-- Linhas externas e centro -->
                <rect x="30" y="25" width="940" height="575" fill="none" stroke="#25543c" stroke-width="2.5" />
                <line x1="500" y1="25" x2="500" y2="600" stroke="#25543c" stroke-width="2.5" />
                <circle cx="500" cy="312.5" r="95" fill="none" stroke="#25543c" stroke-width="2.5" />
                <circle cx="500" cy="312.5" r="4" fill="#25543c" />

                <!-- Lado Esquerdo -->
                <rect x="30" y="145" width="160" height="335" fill="none" stroke="#25543c" stroke-width="2.5" />
                <rect x="30" y="215" width="60" height="195" fill="none" stroke="#25543c" stroke-width="2.5" />
                <path d="M 190 260 A 90 90 0 0 1 190 365" fill="none" stroke="#25543c" stroke-width="2.5" />
                <rect x="10" y="270" width="20" height="85" fill="none" stroke="#25543c" stroke-width="2" />

                <!-- Lado Direito -->
                <rect x="810" y="145" width="160" height="335" fill="none" stroke="#25543c" stroke-width="2.5" />
                <rect x="910" y="215" width="60" height="195" fill="none" stroke="#25543c" stroke-width="2.5" />
                <path d="M 810 260 A 90 90 0 0 0 810 365" fill="none" stroke="#25543c" stroke-width="2.5" />
                <rect x="970" y="270" width="20" height="85" fill="none" stroke="#25543c" stroke-width="2" />

                <!-- Linhas Dinâmicas de Passe -->
                <g v-if="layerPassingLines" class="transition-opacity duration-300">
                  <path
                    d="M 680 312 Q 740 210 790 150"
                    fill="none"
                    stroke="#75ff9e"
                    stroke-width="2.5"
                    stroke-dasharray="6,4"
                    opacity="0.8"
                  />
                  <path
                    d="M 680 312 Q 780 320 860 312"
                    fill="none"
                    stroke="#75ff9e"
                    stroke-width="3"
                    stroke-dasharray="4,4"
                    opacity="0.9"
                  />
                  <path d="M 520 220 L 680 312" fill="none" stroke="#8dcdff" stroke-width="2" opacity="0.6" />
                  <path d="M 520 400 L 680 312" fill="none" stroke="#8dcdff" stroke-width="2" opacity="0.6" />
                  <circle cx="735" cy="315" r="4.5" fill="#ffbd45" class="animate-ping" />
                </g>

                <!-- Zonas de Calor (Heat Map) -->
                <g v-if="layerHeatMap" class="transition-opacity duration-300 pointer-events-none">
                  <ellipse cx="720" cy="310" rx="140" ry="90" fill="#75ff9e" opacity="0.16" filter="blur(20px)" />
                  <ellipse cx="850" cy="300" rx="100" ry="70" fill="#ffbd45" opacity="0.2" filter="blur(25px)" />
                  <ellipse cx="620" cy="420" rx="120" ry="80" fill="#00affe" opacity="0.14" filter="blur(20px)" />
                </g>
              </svg>

              <!-- TOKENS DOS JOGADORES MANDANTE/USUÁRIO (EM CAMPO) -->
              <div
                v-for="p in startersOnPitch"
                :key="p.id"
                class="absolute select-none cursor-pointer group"
                :style="{ left: `${p.x}%`, top: `${p.y}%`, transform: 'translate(-50%, -50%)' }"
                @click="onPitchPlayerClick(p.id)"
              >
                <div class="flex flex-col items-center">
                  <!-- Token Círculo com Camisa -->
                  <div
                    class="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-surface-container-lowest border flex items-center justify-center shadow-lg transition-all group-hover:scale-125"
                    :class="
                      p.isWarning
                        ? 'border-tertiary-container shadow-tertiary-container/40'
                        : p.isStar
                          ? 'border-primary ring-2 ring-primary/40 shadow-primary/30'
                          : 'border-outline-variant/40'
                    "
                  >
                    <span
                      class="font-data text-xs font-bold"
                      :class="p.isWarning ? 'text-tertiary-container' : 'text-primary'"
                    >
                      {{ p.number }}
                    </span>

                    <!-- Alerta de Amarelo -->
                    <span
                      v-if="p.yellowCards > 0"
                      class="absolute -top-1 -right-1 w-2.5 h-3.5 bg-tertiary-container rounded-xs shadow-sm"
                      title="Cartão Amarelo"
                    />
                  </div>

                  <!-- Nome do Jogador -->
                  <span
                    class="mt-1 px-1.5 py-0.5 rounded text-[10px] sm:text-[11px] font-semibold shadow-sm whitespace-nowrap"
                    :class="
                      p.isWarning
                        ? 'bg-error-container text-on-error-container'
                        : p.isStar
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container-high/90 text-on-surface'
                    "
                  >
                    {{ p.name }} {{ p.goals > 0 ? '⚽' : '' }}
                  </span>

                  <!-- Nota Ao Vivo & Condição -->
                  <div class="flex items-center gap-1 mt-0.5">
                    <span
                      class="px-1 rounded font-data text-[9px] font-bold"
                      :class="p.rating >= 7.5 ? 'bg-primary text-on-primary' : 'bg-surface-container-highest text-secondary'"
                    >
                      {{ p.rating.toFixed(1) }}
                    </span>
                    <span
                      v-if="p.condition < 75"
                      class="px-1 rounded font-data text-[9px] bg-tertiary-container text-on-tertiary font-bold"
                    >
                      {{ p.condition }}%
                    </span>
                  </div>
                </div>
              </div>

              <!-- TOKENS DO ADVERSÁRIO (DISCRETOS) -->
              <div
                v-for="opp in opponentTokens"
                :key="opp.id"
                class="absolute select-none pointer-events-none opacity-80"
                :style="{ left: `${opp.x}%`, top: `${opp.y}%`, transform: 'translate(-50%, -50%)' }"
              >
                <div class="w-7 h-7 rounded-full bg-surface-container-lowest border border-error/50 flex items-center justify-center shadow-md">
                  <span class="font-data text-[10px] text-error font-bold">{{ opp.number }}</span>
                </div>
              </div>

              <!-- HUD DE INFORMAÇÃO RÁPIDA DE LANCE -->
              <div
                class="absolute bottom-3 left-3 px-3 py-1.5 rounded-lg bg-surface-container-lowest/90 backdrop-blur-md border border-outline-variant/20 flex items-center gap-2 shadow-lg max-w-[90%]"
              >
                <span class="w-2 h-2 rounded-full bg-primary animate-ping shrink-0" />
                <span class="font-data text-xs text-on-surface truncate">
                  {{ t('match.latestEventPrefix') }} {{ latestEventText || t('match.defaultEventText') }}
                </span>
              </div>
            </div>

            <!-- BARRA DE CONTROLE DA SIMULAÇÃO: VELOCIDADE, PLAY/PAUSE, SUBSTITUIÇÕES E PULAR -->
            <div class="mt-4 pt-3 border-t border-outline-variant/10 flex flex-wrap items-center justify-between gap-3">
              <!-- Play/Pause e Ajuste de Velocidade em Tempo Real -->
              <div class="flex items-center gap-3">
                <button
                  type="button"
                  class="w-10 h-10 rounded-xl bg-primary hover:bg-primary-container text-on-primary flex items-center justify-center shadow-lg transition-transform active:scale-95 disabled:opacity-50"
                  :title="liveMatch.isPaused ? t('match.resumeMatch') : t('match.pauseMatch')"
                  @click="toggleSimPlayback"
                >
                  <span class="material-symbols-outlined text-[24px]">
                    {{ liveMatch.isPaused ? 'play_arrow' : 'pause' }}
                  </span>
                </button>

                <!-- Seletor de Velocidade (0.5x, 1x, 2x, 4x) -->
                <div class="flex items-center rounded-xl bg-surface-container p-1 gap-1 border border-outline-variant/15">
                  <button
                    v-for="spd in speedOptions"
                    :key="spd.label"
                    type="button"
                    class="px-2.5 py-1 rounded-lg font-data text-xs font-bold transition-all"
                    :class="
                      matchSettings.duration === spd.duration
                        ? 'bg-primary text-on-primary shadow-sm'
                        : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
                    "
                    :title="spd.desc"
                    @click="setSimSpeed(spd.duration)"
                  >
                    {{ spd.label }}
                  </button>
                </div>
              </div>

              <!-- Ações Rápidas: Substituições e Pular para o Fim -->
              <div class="flex items-center gap-2">
                <button
                  v-if="isLiveMatch && isManagedTeamInMatch"
                  type="button"
                  class="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-secondary font-headline text-xs font-bold transition-colors border border-outline-variant/20 shadow-sm"
                  @click="openSubDrawer"
                >
                  <span class="material-symbols-outlined text-[18px]">swap_horiz</span>
                  <span>{{ t('match.tacticalSubs') }}</span>
                  <span
                    v-if="hasFatiguedOrCardedPlayer"
                    class="px-1.5 py-0.2 rounded-full bg-error text-on-error font-data text-[10px]"
                  >
                    {{ t('match.subAlert') }}
                  </span>
                </button>

                <button
                  type="button"
                  class="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-surface-bright hover:bg-primary hover:text-on-primary text-on-surface font-headline text-xs font-bold transition-all duration-200 border border-outline-variant/20 shadow-md"
                  @click="skipToSummary"
                >
                  <span>{{ t('match.skipToEnd') }}</span>
                  <span class="material-symbols-outlined text-[18px]">fast_forward</span>
                </button>
              </div>
            </div>
          </section>
        </div>

        <!-- LATERAL DIREITA: FEED DE LANCES & ALERTA TÁTICO (4 COLUNAS) -->
        <div class="xl:col-span-4 flex flex-col gap-4">
          <!-- Feed Minuto a Minuto -->
          <div class="rounded-2xl bg-surface-container-low border border-outline-variant/15 p-4 lg:p-5 shadow-xl flex flex-col h-[380px]">
            <div class="flex items-center justify-between pb-3 mb-2 border-b border-outline-variant/10">
              <div class="flex items-center gap-2">
                <span class="material-symbols-outlined text-secondary text-[20px]">feed</span>
                <span class="font-headline text-sm font-bold text-on-surface">{{ t('match.minuteByMinute') }}</span>
              </div>
              <span class="font-data text-[10px] font-bold uppercase tracking-wider text-primary animate-pulse">
                {{ t('match.broadcasting') }}
              </span>
            </div>

            <!-- Lista de Incidentes Rolável -->
            <div ref="feedContainer" class="overflow-y-auto space-y-2 pr-1 flex-1">
              <div
                v-for="(e, i) in displayedEvents"
                :key="i"
                class="p-2.5 rounded-xl border border-outline-variant/10 flex items-start gap-2.5 transition-colors"
                :class="
                  e.type === 'goal'
                    ? 'bg-primary/10 border-primary/30'
                    : e.type === 'yellow_card'
                      ? 'bg-tertiary-container/10 border-tertiary-container/30'
                      : e.type === 'red_card'
                        ? 'bg-error-container/20 border-error/30'
                        : 'bg-surface-container hover:bg-surface-container-high'
                "
              >
                <span
                  class="px-2 py-0.5 rounded font-data text-xs font-bold shrink-0"
                  :class="
                    e.type === 'goal'
                      ? 'bg-primary text-on-primary'
                      : e.type === 'yellow_card'
                        ? 'bg-tertiary-container text-on-tertiary'
                        : e.type === 'red_card'
                          ? 'bg-error text-on-error'
                          : 'bg-surface-container-highest text-secondary'
                  "
                >
                  {{ e.minute }}'
                </span>

                <div class="flex flex-col min-w-0">
                  <div class="flex items-center gap-1.5">
                    <span class="material-symbols-outlined text-[16px]">
                      {{ getEventIcon(e.type) }}
                    </span>
                    <span
                      class="font-headline text-xs font-bold"
                      :class="e.type === 'goal' ? 'text-primary' : 'text-on-surface'"
                    >
                      {{ getEventHeadline(e) }}
                    </span>
                  </div>
                  <span class="font-body text-xs text-on-surface-variant leading-relaxed mt-0.5">
                    {{ e.description }}
                  </span>
                </div>
              </div>

              <div
                v-if="displayedEvents.length === 0"
                class="flex flex-col items-center justify-center h-full text-on-surface-variant text-xs italic"
              >
                {{ t('match.startingEvents') }}
              </div>
            </div>
          </div>

          <!-- Alerta do Auxiliar Técnico -->
          <div
            class="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/15 shadow-xl flex flex-col gap-2.5"
          >
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-tertiary-container text-[20px]">warning</span>
              <span class="font-headline text-xs text-tertiary-container font-bold uppercase tracking-wider">
                {{ t('match.assistantAlert') }}
              </span>
            </div>
            <p class="font-body text-xs text-on-surface-variant leading-relaxed">
              {{ tacticalAdviceText }}
            </p>
            <button
              v-if="isLiveMatch && isManagedTeamInMatch"
              type="button"
              class="mt-1 w-full py-2 px-3 rounded-xl bg-tertiary-container text-on-tertiary font-data text-xs font-bold hover:brightness-110 flex items-center justify-center gap-1.5"
              @click="openSubDrawer"
            >
              <span class="material-symbols-outlined text-[16px]">swap_horiz</span>
              <span>{{ t('match.openSubs') }}</span>
            </button>
          </div>
        </div>
      </div>

      <!-- ============================================================== -->
      <!-- PÓS-JOGO: AVALIAÇÃO DO ELENCO (APENAS JOGADORES QUE JOGARAM)   -->
      <!-- ============================================================== -->
      <div v-show="matchFinished" class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <!-- RESUMO DAS AÇÕES DA PARTIDA + TABELA DE AVALIAÇÃO DOS JOGADORES (8 COLUNAS) -->
        <div class="lg:col-span-4 flex flex-col gap-6">
          <!-- AÇÕES E MOMENTOS DECISIVOS -->
          <MatchActionsSummaryCard
            :events="allEvents"
            :player-directory="playerDirectory"
            :home-club-id="match?.homeClubId || ''"
            :away-club-id="match?.awayClubId || ''"
            :home-club-name="homeClubName"
            :away-club-name="awayClubName"
          />
        </div>

        <!-- MVP (HOMEM DO JOGO) + REPERCUSSÃO (4 COLUNAS) -->
        <div class="lg:col-span-4 flex flex-col gap-4">
          <!-- CARD DO MVP (HOMEM DO JOGO) -->
          <div
            v-if="playerOfTheMatch"
            class="rounded-2xl bg-surface-container-low border border-outline-variant/15 p-5 shadow-xl flex flex-col gap-3"
          >
            <div class="flex items-center justify-between pb-2 border-b border-outline-variant/10">
              <span class="font-headline text-xs font-bold text-tertiary-container uppercase tracking-wider">
                {{ t('match.mvp') }}
              </span>
              <span class="px-2 py-0.5 rounded bg-primary text-on-primary font-data text-xs font-bold">
                {{ t('match.mvpRating', { rating: playerOfTheMatch.rating.toFixed(1) }) }}
              </span>
            </div>

            <div class="flex items-center gap-3">
              <div
                class="w-12 h-12 rounded-xl bg-surface-container-high border border-outline-variant/20 flex items-center justify-center text-primary shrink-0 cursor-pointer hover:opacity-80 transition-opacity"
                @click="goToPlayer(playerOfTheMatch.performance.playerId)"
              >
                <PlayerPhoto :player-id="playerOfTheMatch.performance.playerId" :size="50" />
              </div>
              <div class="flex flex-col min-w-0">
                <RouterLink
                  :to="{ name: 'player', params: { id: playerOfTheMatch.performance.playerId } }"
                  class="font-headline text-sm font-bold text-on-surface truncate hover:text-primary transition-colors cursor-pointer"
                >
                  {{ playerName(playerOfTheMatch.performance.playerId) }}
                </RouterLink>
                <span class="font-body text-xs text-on-surface-variant truncate">
                  {{ teamNameForPlayer(playerOfTheMatch.performance.playerId) }} • {{ t('match.matchMinutes', { minutes: playerOfTheMatch.performance.minutesPlayed }) }}
                </span>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-2 mt-1">
              <div class="p-2 rounded-xl bg-surface-container flex flex-col">
                <span class="font-data text-[10px] text-outline font-semibold uppercase">{{ t('match.matchGoals') }}</span>
                <span class="font-data text-base text-primary font-bold">
                  {{ playerOfTheMatch.performance.goals }}
                </span>
              </div>
              <div class="p-2 rounded-xl bg-surface-container flex flex-col">
                <span class="font-data text-[10px] text-outline font-semibold uppercase">{{ t('match.matchCards') }}</span>
                <span class="font-data text-base text-secondary font-bold">
                  {{ playerOfTheMatch.performance.yellowCards }}🟨
                </span>
              </div>
            </div>
          </div>

          <!-- TERMÔMETRO DO CLUBE -->
          <div class="rounded-2xl bg-surface-container-low border border-outline-variant/15 p-5 shadow-xl flex flex-col gap-3">
            <span class="font-headline text-xs font-bold text-on-surface uppercase tracking-wider">
              {{ t('match.clubThermometer') }}
            </span>
            <div class="space-y-3">
              <div class="flex flex-col gap-1">
                <div class="flex justify-between font-data text-[11px]">
                  <span class="text-on-surface">{{ t('match.boardTrust') }}</span>
                  <span class="font-bold text-primary">
                    {{ userClubWon ? '92% (Excelente)' : userClubLost ? '65% (Alerta)' : '78% (Estável)' }}
                  </span>
                </div>
                <div class="h-1.5 w-full rounded-full bg-surface-container-highest overflow-hidden">
                  <div
                    class="h-full bg-primary rounded-full transition-all duration-500"
                    :style="{ width: userClubWon ? '92%' : userClubLost ? '65%' : '78%' }"
                  />
                </div>
              </div>

              <div class="flex flex-col gap-1">
                <div class="flex justify-between font-data text-[11px]">
                  <span class="text-on-surface">{{ t('match.mediaApproval') }}</span>
                  <span class="font-bold text-secondary">
                    {{ userClubWon ? '85% (Alta)' : userClubLost ? '46% (Crítica)' : '68% (Neutra)' }}
                  </span>
                </div>
                <div class="h-1.5 w-full rounded-full bg-surface-container-highest overflow-hidden">
                  <div
                    class="h-full bg-secondary rounded-full transition-all duration-500"
                    :style="{ width: userClubWon ? '85%' : userClubLost ? '46%' : '68%' }"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- OCORRÊNCIAS MÉDICAS E DISCIPLINARES (SUSPENSÕES E LESÕES) -->
        <MatchDisciplinaryCard
          :suspended-players="matchSuspendedPlayers"
          :injured-players="matchInjuredPlayers"
          :get-club-name="getClubName"
          class="lg:col-span-12"
        />
      </div>
    </template>

    <!-- ============================================================== -->
    <!-- ESTADO 2: GAVETA DE SUBSTITUIÇÃO COM O CAMPINHO TÁTICO         -->
    <!-- ============================================================== -->
    <div
      v-if="showSubDrawer"
      class="fixed inset-0 bg-surface-container-lowest/80 backdrop-blur-md z-50 flex justify-end"
      @click.self="closeSubDrawer"
    >
      <div
        class="w-full max-w-4xl h-full bg-surface-container-low border-l border-outline-variant/20 shadow-2xl p-6 flex flex-col justify-between overflow-y-auto"
      >
        <!-- Header do Drawer -->
        <div class="flex flex-col gap-1 pb-4 border-b border-outline-variant/15">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2.5">
              <div class="w-9 h-9 rounded-xl bg-surface-container-high border border-outline-variant/20 flex items-center justify-center text-primary">
                <span class="material-symbols-outlined text-[22px]">swap_horizontal_circle</span>
              </div>
              <div class="flex flex-col">
                <span class="font-headline text-base font-bold text-on-surface">{{ t('match.tacticalSubs') }}</span>
                <span class="font-data text-xs text-on-surface-variant">
                  {{ t('match.subDrawerSubtitle', { minute: currentMinute, remaining: remainingSubs }) }}
                </span>
              </div>
            </div>

            <button
              type="button"
              class="w-8 h-8 rounded-lg bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant hover:text-on-surface"
              @click="closeSubDrawer"
            >
              <span class="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>
          <span class="font-body text-xs text-on-surface-variant mt-1">
            {{ t('match.subDrawerHint') }}
          </span>
        </div>

        <!-- Conteúdo do Drawer: Campinho Tático + Banco de Reservas -->
        <div class="flex flex-col gap-4 py-4 flex-1">
          <!-- Controles Rápidos de Formação e Estilo -->
          <div class="rounded-xl bg-surface-container p-3 flex flex-wrap items-center justify-between gap-3 border border-outline-variant/10">
            <div class="flex items-center gap-2">
              <span class="font-data text-[10px] text-outline font-bold uppercase">Formação:</span>
              <select
                :value="managedTactics?.formation || '4-3-3'"
                class="bg-surface-container-high border border-outline-variant/30 text-on-surface text-xs rounded-lg px-2 py-1 font-data"
                @change="onFormationChange"
              >
                <option v-for="f in formations" :key="f" :value="f">{{ f }}</option>
              </select>
            </div>

            <div class="flex items-center gap-1.5">
              <button
                v-for="preset in tacticalPresets"
                :key="preset.id"
                type="button"
                class="px-2 py-0.5 rounded-lg text-[10px] font-data font-bold transition-colors"
                :class="
                  managedTactics?.style === preset.style && activePresetId === preset.id
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
                "
                @click="applyPreset(preset)"
              >
                {{ preset.label }}
              </button>
            </div>
          </div>

          <p v-if="teamActionError" class="p-2.5 rounded-lg bg-error/20 border border-error/30 text-error text-xs font-semibold" role="alert">
            {{ teamActionError }}
          </p>

          <!-- GRID CENTRAL DO DRAWER: CAMPINHO (ESQUERDA) + BANCO DE RESERVAS (DIREITA) -->
          <div class="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            <!-- CAMPINHO TÁTICO VERTICAL -->
            <div class="md:col-span-6 flex flex-col gap-2">
              <div class="flex items-center justify-between px-1">
                <span class="font-data text-[10px] text-outline font-bold uppercase tracking-wider">
                  {{ t('match.pitchTitulars') }}
                </span>
                <span class="font-data text-[10px] text-primary">
                  {{ selectedOutgoingId ? t('match.playerOutgoing', { name: playerName(selectedOutgoingId) }) : t('match.clickToExit') }}
                </span>
              </div>

              <div class="relative w-full rounded-2xl bg-surface-container-lowest border border-outline-variant/20 p-2 overflow-hidden flex justify-center shadow-inner">
                <FootballPitch
                  class="w-full max-w-[320px] h-[380px] select-none"
                  orientation="vertical"
                  interactive
                  :players="pitchPlayersVertical"
                  :selected-player-id="selectedOutgoingId"
                  @select-player="(id) => selectedOutgoingId = id"
                />
              </div>
            </div>

            <!-- BANCO DE RESERVAS -->
            <div class="md:col-span-6 flex flex-col gap-2">
              <div class="flex items-center justify-between px-1">
                <span class="font-data text-[10px] text-outline font-bold uppercase tracking-wider">
                  {{ t('match.benchReservas') }}
                </span>
                <span class="font-data text-[10px] text-secondary">
                  {{ selectedIncomingId ? t('match.playerIncoming', { name: playerName(selectedIncomingId) }) : t('match.clickToEnter') }}
                </span>
              </div>

              <div class="flex flex-col gap-1.5 max-h-[380px] overflow-y-auto pr-1">
                <div
                  v-for="playerId in managedTactics?.substitutes ?? []"
                  :key="playerId"
                  class="p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2"
                  :class="
                    selectedIncomingId === playerId
                      ? 'bg-secondary/15 border-secondary shadow-sm'
                      : 'bg-surface-container border-outline-variant/10 hover:bg-surface-container-high'
                  "
                  @click="selectedIncomingId = playerId"
                >
                  <div class="flex items-center gap-2 min-w-0">
                    <div class="w-7 h-7 rounded-full bg-surface-container-lowest border border-outline-variant/30 flex items-center justify-center font-data text-xs text-secondary font-bold shrink-0">
                      {{ getPlayerShirtNumber(playerId) }}
                    </div>
                    <div class="flex flex-col min-w-0">
                      <span class="font-headline text-xs font-bold text-on-surface truncate">
                        {{ playerName(playerId) }}
                      </span>
                      <span class="font-data text-[10px] text-on-surface-variant">
                        {{ getPlayerPosition(playerId) }}
                      </span>
                    </div>
                  </div>

                  <div class="flex items-center gap-2 shrink-0">
                    <span class="font-data text-[10px] text-primary font-bold">
                      {{ getPlayerCondition(playerId) }}%
                    </span>
                    <span
                      class="px-2 py-0.5 rounded font-data text-[10px] font-bold"
                      :class="selectedIncomingId === playerId ? 'bg-secondary text-on-secondary' : 'bg-surface-container-highest text-on-surface'"
                    >
                      {{ selectedIncomingId === playerId ? t('match.subChosen') : t('match.subPick') }}
                    </span>
                  </div>
                </div>

                <div v-if="!managedTactics?.substitutes?.length" class="text-xs text-on-surface-variant p-4 text-center italic">
                  {{ t('match.noSubsAvailable') }}
                </div>
              </div>
            </div>
          </div>

          <!-- TELEMETRIA DE IMPACTO PROJETADO -->
          <div class="p-3.5 rounded-xl bg-surface-container-high border border-outline-variant/20 flex flex-col gap-1 mt-1">
            <span class="font-data text-[10px] text-outline uppercase tracking-wider font-bold">
              {{ t('match.projectedImpact') }}
            </span>
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-1.5">
                <span class="material-symbols-outlined text-primary text-[20px]">trending_up</span>
                <span class="font-headline text-xs text-primary font-bold">
                  {{ projectedImpactTitle }}
                </span>
              </div>
              <span class="font-data text-[10px] text-on-surface-variant">
                {{ subPairLabel }}
              </span>
            </div>
            <p class="font-body text-xs text-on-surface-variant leading-relaxed">
              {{ projectedImpactDescription }}
            </p>
          </div>
        </div>

        <!-- Footer do Drawer -->
        <div class="pt-4 border-t border-outline-variant/15 flex items-center justify-between gap-3">
          <button
            type="button"
            class="px-4 py-2.5 rounded-xl bg-surface-container text-on-surface-variant hover:text-on-surface font-headline text-xs font-bold transition-colors"
            @click="closeSubDrawer"
          >
            {{ t('common.cancel') }}
          </button>

          <button
            type="button"
            class="flex-1 py-2.5 px-6 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-headline text-xs uppercase font-bold tracking-wider shadow-lg flex items-center justify-center gap-2 transition-all disabled:opacity-50"
            :disabled="!selectedOutgoingId || !selectedIncomingId"
            @click="confirmSubstitution"
          >
            <span class="material-symbols-outlined text-[18px]">check_circle</span>
            <span>{{ t('match.confirmSub') }}</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type {
  Club,
  Formation,
  Match,
  MatchEvent,
  MatchStats,
  Player,
  PlayerMatchPerformance,
  PositionCode,
  TacticalInstruction,
  TacticalStyle,
} from '@eleven/shared-types'
import matchesRepo from '@/db/repositories/matchesRepo'
import clubsRepo from '@/db/repositories/clubsRepo'
import playersRepo from '@/db/repositories/playersRepo'
import { useSaveStore } from '@/stores/useSaveStore'
import { useLiveMatchStore } from '@/stores/useLiveMatchStore'
import { useMatchSettingsStore, type MatchDuration } from '@/stores/useMatchSettingsStore'
import ClubCrest from '@/components/app/ClubCrest.vue'
import FootballPitch, { type PitchPlayer } from '@/components/app/FootballPitch.vue'
import PlayerPhoto from '@/components/app/PlayerPhoto.vue'
import MatchActionsSummaryCard from '@/components/match/MatchActionsSummaryCard.vue'
import MatchDisciplinaryCard from '@/components/match/MatchDisciplinaryCard.vue'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const saveStore = useSaveStore()
const liveMatch = useLiveMatchStore()
const matchSettings = useMatchSettingsStore()

// State
const loading = ref(true)
const match = ref<Match | null>(null)
const matchError = ref('')
const isLiveMatch = ref(false)
const showSubDrawer = ref(false)
const teamActionError = ref('')
const selectedOutgoingId = ref('')
const selectedIncomingId = ref('')
const playerDirectory = ref(new Map<string, Player>())
const homeClub = ref<Club | null>(null)
const awayClub = ref<Club | null>(null)
const allEvents = ref<MatchEvent[]>([])
const displayedEvents = ref<MatchEvent[]>([])
const matchFinished = ref(false)
const currentHomeGoals = ref(0)
const currentAwayGoals = ref(0)
const currentMinute = ref(0)

// Layer Toggles
const layerPassingLines = ref(true)
const layerHeatMap = ref(false)

// Replay Stats for non-live match
const replayStats = ref<MatchStats>({
  homePossession: 50,
  awayPossession: 50,
  homeShots: 0,
  awayShots: 0,
  homeShotsOnTarget: 0,
  awayShotsOnTarget: 0,
  homeFouls: 0,
  awayFouls: 0,
  homeYellowCards: 0,
  awayYellowCards: 0,
  homeRedCards: 0,
  awayRedCards: 0,
  homexG: 0,
  awayxG: 0,
})

// Speeds
const speedOptions: Array<{ label: string; desc: string; duration: MatchDuration }> = [
  { label: '0.5x', desc: 'Lenta', duration: 'slow' },
  { label: '1x', desc: 'Normal', duration: 'normal' },
  { label: '2x', desc: 'Rápida', duration: 'fast' },
  { label: '4x', desc: 'Muito Rápida', duration: 'very-fast' },
]

// Formations
const formations: Formation[] = ['4-3-3', '4-4-2', '3-5-2', '5-4-1']

// Tactical Presets
const activePresetId = ref('')
const tacticalPresets: Array<{
  id: string
  label: string
  style: TacticalStyle
  instructions: TacticalInstruction[]
}> = [
  { id: 'all-out', label: 'Pressão Total', style: 'offensive', instructions: ['high_press', 'high_defensive_line'] },
  { id: 'balanced', label: 'Equilibrado', style: 'balanced', instructions: ['possession'] },
  { id: 'counter', label: 'Contra-Ataque', style: 'defensive', instructions: ['counter_attack', 'long_ball'] },
  { id: 'park-bus', label: 'Retranca', style: 'defensive', instructions: ['low_defensive_line'] },
]

// Press Conference State
const selectedPressIndex = ref<number | null>(null)
const pressFeedbackMessage = ref('')

// Computed properties
const isManagedTeamInMatch = computed(
  () =>
    Boolean(match.value) &&
    (match.value?.homeClubId === saveStore.currentSave?.playerClubId ||
      match.value?.awayClubId === saveStore.currentSave?.playerClubId),
)

const managedTactics = computed(() => {
  const tactics = liveMatch.currentTactics || match.value?.tactics
  const clubId = saveStore.currentSave?.playerClubId
  if (!tactics || !clubId || !match.value) return null
  if (match.value.homeClubId === clubId) return tactics.home
  if (match.value.awayClubId === clubId) return tactics.away
  return tactics.home
})

const currentStats = computed(() => (isLiveMatch.value ? liveMatch.stats : replayStats.value))

const currentMinuteFormatted = computed(() => {
  const min = currentMinute.value
  const sec = Math.floor(Math.random() * 60)
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
})

const currentPeriodLabel = computed(() => {
  if (matchFinished.value) return 'FIM DE JOGO'
  if (currentMinute.value <= 45) return '1º TEMPO'
  return '2º TEMPO'
})

const homeGoalEvents = computed(() =>
  allEvents.value.filter((e) => e.type === 'goal' && e.clubId === match.value?.homeClubId),
)

const awayGoalEvents = computed(() =>
  allEvents.value.filter((e) => e.type === 'goal' && e.clubId === match.value?.awayClubId),
)

const latestEventText = computed(() => {
  if (displayedEvents.value.length === 0) return ''
  return displayedEvents.value[displayedEvents.value.length - 1]?.description || ''
})

const activeTacticalStyleLabel = computed(() => {
  const style = managedTactics.value?.style
  if (style === 'offensive') return 'Ofensivo'
  if (style === 'defensive') return 'Defensivo'
  return 'Equilibrado'
})

const remainingSubs = computed(() => {
  const used = allEvents.value.filter(
    (e) => e.type === 'substitution' && e.clubId === saveStore.currentSave?.playerClubId,
  ).length
  return Math.max(0, 5 - used)
})

const hasFatiguedOrCardedPlayer = computed(() => {
  const lineup = managedTactics.value?.lineup ?? []
  return lineup.some((entry) => {
    const condition = getPlayerCondition(entry.playerId)
    const cards = getPlayerYellowCards(entry.playerId)
    return condition < 70 || cards > 0
  })
})

const tacticalAdviceText = computed(() => {
  const lineup = managedTactics.value?.lineup ?? []
  const tiredPlayer = lineup.find((e) => getPlayerCondition(e.playerId) < 70)
  if (tiredPlayer) {
    return `${playerName(tiredPlayer.playerId)} fadigado no setor (${getPlayerCondition(tiredPlayer.playerId)}%). Recomendamos substituição.`
  }
  const bookedPlayer = lineup.find((e) => getPlayerYellowCards(e.playerId) > 0)
  if (bookedPlayer) {
    return `${playerName(bookedPlayer.playerId)} tem cartão amarelo e risco de expulsão.`
  }
  if (currentAwayGoals.value > currentHomeGoals.value && match.value?.homeClubId === saveStore.currentSave?.playerClubId) {
    return 'Estamos atrás no placar. Que tal adiantar as linhas para Pressão Total?'
  }
  return 'Equilíbrio tático mantido. Linhas compactas e boa circulação de bola.'
})

// Vertical comparison stats list for the Scoreboard Broadcast Header
const verticalStatsList = computed(() => {
  const s = currentStats.value
  const homeCorners = Math.round(s.homeShots * 0.45)
  const awayCorners = Math.round(s.awayShots * 0.45)
  const homeTackles = Math.max(0, Math.round(18 + (100 - s.homePossession) * 0.15 + s.homeFouls * 0.5))
  const awayTackles = Math.max(0, Math.round(18 + (100 - s.awayPossession) * 0.15 + s.awayFouls * 0.5))
  const homeCards = s.homeYellowCards + s.homeRedCards
  const awayCards = s.awayYellowCards + s.awayRedCards

  const calcBar = (h: number, a: number) => {
    const total = h + a
    if (total === 0) return { home: 50, away: 50 }
    return {
      home: Math.round((h / total) * 100),
      away: Math.round((a / total) * 100),
    }
  }

  const pShots = calcBar(s.homeShots, s.awayShots)
  const pTarget = calcBar(s.homeShotsOnTarget, s.awayShotsOnTarget)
  const pCorners = calcBar(homeCorners, awayCorners)
  const pFouls = calcBar(s.homeFouls, s.awayFouls)
  const pPoss = { home: s.homePossession, away: s.awayPossession }
  const pTackles = calcBar(homeTackles, awayTackles)
  const pCards = calcBar(homeCards, awayCards)
  const pxG = calcBar(s.homexG, s.awayxG)

  return [
    { key: 'shots', label: 'Finalizações', homeDisplay: String(s.homeShots), awayDisplay: String(s.awayShots), barHomePct: pShots.home, barAwayPct: pShots.away },
    { key: 'shotsOnTarget', label: '(ao Gol)', homeDisplay: String(s.homeShotsOnTarget), awayDisplay: String(s.awayShotsOnTarget), barHomePct: pTarget.home, barAwayPct: pTarget.away },
    { key: 'corners', label: 'Escanteios', homeDisplay: String(homeCorners), awayDisplay: String(awayCorners), barHomePct: pCorners.home, barAwayPct: pCorners.away },
    { key: 'fouls', label: 'Faltas', homeDisplay: String(s.homeFouls), awayDisplay: String(s.awayFouls), barHomePct: pFouls.home, barAwayPct: pFouls.away },
    { key: 'possession', label: 'Posse de Bola', homeDisplay: `${s.homePossession}%`, awayDisplay: `${s.awayPossession}%`, barHomePct: pPoss.home, barAwayPct: pPoss.away },
    { key: 'tackles', label: 'Desarmes', homeDisplay: String(homeTackles), awayDisplay: String(awayTackles), barHomePct: pTackles.home, barAwayPct: pTackles.away },
    { key: 'cards', label: 'Cartões', homeDisplay: `${s.homeYellowCards}🟨${s.homeRedCards ? ' ' + s.homeRedCards + '🟥' : ''}`, awayDisplay: `${s.awayYellowCards}🟨${s.awayRedCards ? ' ' + s.awayRedCards + '🟥' : ''}`, barHomePct: pCards.home, barAwayPct: pCards.away },
    { key: 'xg', label: 'xG', homeDisplay: s.homexG.toFixed(2), awayDisplay: s.awayxG.toFixed(2), barHomePct: pxG.home, barAwayPct: pxG.away },
  ]
})

// Horizontal Pitch Slots for Lineup
const horizontalPitchSlots: Record<Formation, Array<{ x: number; y: number }>> = {
  '4-3-3': [
    { x: 92, y: 50 },
    { x: 80, y: 82 },
    { x: 82, y: 62 },
    { x: 82, y: 38 },
    { x: 80, y: 18 },
    { x: 67, y: 70 },
    { x: 70, y: 50 },
    { x: 67, y: 30 },
    { x: 38, y: 80 },
    { x: 28, y: 50 },
    { x: 38, y: 20 },
  ],
  '4-4-2': [
    { x: 92, y: 50 },
    { x: 80, y: 82 },
    { x: 82, y: 62 },
    { x: 82, y: 38 },
    { x: 80, y: 18 },
    { x: 60, y: 82 },
    { x: 64, y: 60 },
    { x: 64, y: 40 },
    { x: 60, y: 18 },
    { x: 32, y: 60 },
    { x: 32, y: 40 },
  ],
  '3-5-2': [
    { x: 92, y: 50 },
    { x: 82, y: 72 },
    { x: 84, y: 50 },
    { x: 82, y: 28 },
    { x: 62, y: 85 },
    { x: 66, y: 62 },
    { x: 70, y: 50 },
    { x: 66, y: 38 },
    { x: 62, y: 15 },
    { x: 32, y: 60 },
    { x: 32, y: 40 },
  ],
  '5-4-1': [
    { x: 92, y: 50 },
    { x: 78, y: 85 },
    { x: 82, y: 66 },
    { x: 84, y: 50 },
    { x: 82, y: 34 },
    { x: 78, y: 15 },
    { x: 58, y: 80 },
    { x: 62, y: 60 },
    { x: 62, y: 40 },
    { x: 58, y: 20 },
    { x: 28, y: 50 },
  ],
}

const startersOnPitch = computed(() => {
  const formation = managedTactics.value?.formation || '4-3-3'
  const slots = horizontalPitchSlots[formation] || horizontalPitchSlots['4-3-3']
  const lineup = managedTactics.value?.lineup || []

  return lineup.slice(0, slots.length).map((entry, index) => {
    const point = slots[index] || { x: 50, y: 50 }
    const player = playerDirectory.value.get(entry.playerId)
    const rating = getPlayerLiveRating(entry.playerId)
    const condition = getPlayerCondition(entry.playerId)
    const yellowCards = getPlayerYellowCards(entry.playerId)
    const goals = getPlayerGoals(entry.playerId)

    return {
      id: entry.playerId,
      number: player?.shirtNumber || index + 1,
      name: player?.name.split(' ').pop() || player?.name || `J${index + 1}`,
      position: entry.position,
      x: point.x,
      y: point.y,
      rating,
      condition,
      yellowCards,
      goals,
      isWarning: condition < 70 || yellowCards > 0,
      isStar: rating >= 8.0,
    }
  })
})

const opponentTokens = computed(() => [
  { id: 'opp-1', number: 1, x: 8, y: 50 },
  { id: 'opp-2', number: 2, x: 20, y: 80 },
  { id: 'opp-3', number: 3, x: 18, y: 60 },
  { id: 'opp-4', number: 4, x: 18, y: 40 },
  { id: 'opp-5', number: 6, x: 20, y: 20 },
  { id: 'opp-6', number: 7, x: 42, y: 80 },
  { id: 'opp-7', number: 8, x: 38, y: 58 },
  { id: 'opp-8', number: 10, x: 38, y: 42 },
  { id: 'opp-9', number: 11, x: 42, y: 20 },
  { id: 'opp-10', number: 9, x: 58, y: 50 },
  { id: 'opp-11', number: 17, x: 68, y: 35 },
])

// Vertical Pitch Slots for the Substitutions Drawer (matching TacticsView)
const verticalPitchSlots: Record<Formation, Array<{ x: number; y: number }>> = {
  '4-3-3': [
    { x: 50, y: 86 },
    { x: 14, y: 66 },
    { x: 36, y: 71 },
    { x: 64, y: 71 },
    { x: 86, y: 66 },
    { x: 28, y: 47 },
    { x: 50, y: 52 },
    { x: 72, y: 47 },
    { x: 18, y: 24 },
    { x: 50, y: 16 },
    { x: 82, y: 24 },
  ],
  '4-4-2': [
    { x: 50, y: 86 },
    { x: 14, y: 66 },
    { x: 36, y: 71 },
    { x: 64, y: 71 },
    { x: 86, y: 66 },
    { x: 14, y: 48 },
    { x: 36, y: 51 },
    { x: 64, y: 51 },
    { x: 86, y: 48 },
    { x: 39, y: 24 },
    { x: 61, y: 24 },
  ],
  '3-5-2': [
    { x: 50, y: 86 },
    { x: 25, y: 69 },
    { x: 50, y: 73 },
    { x: 75, y: 69 },
    { x: 10, y: 48 },
    { x: 30, y: 51 },
    { x: 50, y: 55 },
    { x: 70, y: 51 },
    { x: 90, y: 48 },
    { x: 42, y: 24 },
    { x: 58, y: 24 },
  ],
  '5-4-1': [
    { x: 50, y: 86 },
    { x: 10, y: 66 },
    { x: 30, y: 71 },
    { x: 50, y: 73 },
    { x: 70, y: 71 },
    { x: 90, y: 66 },
    { x: 17, y: 48 },
    { x: 39, y: 51 },
    { x: 61, y: 51 },
    { x: 83, y: 48 },
    { x: 50, y: 24 },
  ],
}

const pitchPlayersVertical = computed<PitchPlayer[]>(() => {
  const formation = managedTactics.value?.formation || '4-3-3'
  const slots = verticalPitchSlots[formation] || verticalPitchSlots['4-3-3']
  const lineup = managedTactics.value?.lineup || []

  return lineup.slice(0, slots.length).map((entry, index) => {
    const point = slots[index] || { x: 50, y: 50 }
    const player = playerDirectory.value.get(entry.playerId)
    return {
      id: entry.playerId,
      slot: entry.slot ?? index,
      x: point.x,
      y: point.y,
      inicial: String(player?.shirtNumber || index + 1),
      label: player?.name.split(' ').pop() || player?.name || `J${index + 1}`,
      position: entry.position as PositionCode,
      fitness: player?.fitness ?? 95,
      isGK: entry.position === 'GK',
    }
  })
})

// Projected impact inside drawer
const projectedImpactTitle = computed(() => {
  if (!selectedIncomingId.value) return 'Selecione um substituto para projetar impacto'
  const inPlayer = playerDirectory.value.get(selectedIncomingId.value)
  if (['CB', 'LB', 'RB', 'GK'].includes(inPlayer?.position || '')) {
    return '+18% Solidez Defensiva'
  }
  if (['ST', 'CF', 'LW', 'RW'].includes(inPlayer?.position || '')) {
    return '+22% Aceleração e Ameaça de Área'
  }
  return '+15% Circulação e Fôlego no Meio-Campo'
})

const subPairLabel = computed(() => {
  if (!selectedOutgoingId.value || !selectedIncomingId.value) return 'Nenhuma troca selecionada'
  return `Entra: ${playerName(selectedIncomingId.value)} / Sai: ${playerName(selectedOutgoingId.value)}`
})

const projectedImpactDescription = computed(() => {
  if (!selectedOutgoingId.value || !selectedIncomingId.value) {
    return 'Selecione os jogadores no campinho e no banco para visualizar a telemetria do ajuste tático.'
  }
  return 'Ajuste projetado para estancar a fadiga do setor e reduzir risco de segundo cartão amarelo na equipe.'
})

// POST-MATCH: Apenas os jogadores que jogaram (minutesPlayed > 0) ganham nota!
const matchPerformances = computed(
  () => match.value?.playerPerformances ?? liveMatch.playerPerformances,
)

const rankedPerformances = computed(() =>
  matchPerformances.value
    .filter((performance) => performance.minutesPlayed > 0)
    .map((performance) => ({ performance, rating: performanceRating(performance) }))
    .sort(
      (a, b) =>
        b.rating - a.rating ||
        b.performance.minutesPlayed - a.performance.minutesPlayed ||
        playerName(a.performance.playerId).localeCompare(playerName(b.performance.playerId)),
    ),
)

const playerOfTheMatch = computed(() =>
  rankedPerformances.value.find((item) => item.performance.minutesPlayed > 0),
)

const userClubWon = computed(() => {
  const pId = saveStore.currentSave?.playerClubId
  if (!pId || !match.value) return false
  if (match.value.homeClubId === pId) return currentHomeGoals.value > currentAwayGoals.value
  return currentAwayGoals.value > currentHomeGoals.value
})

const userClubLost = computed(() => {
  const pId = saveStore.currentSave?.playerClubId
  if (!pId || !match.value) return false
  if (match.value.homeClubId === pId) return currentHomeGoals.value < currentAwayGoals.value
  return currentAwayGoals.value < currentHomeGoals.value
})

const pressQuestionText = computed(() => {
  if (userClubWon.value) {
    return t('match.pressQuestions.win')
  }
  if (userClubLost.value) {
    return t('match.pressQuestions.loss')
  }
  return t('match.pressQuestions.draw')
})

const pressAnswers = computed(() => {
  if (userClubWon.value) {
    return [
      { text: t('match.pressAnswers.winTactical'), impact: t('match.pressAnswers.winTacticalImpact') },
      { text: t('match.pressAnswers.winEffort'), impact: t('match.pressAnswers.winEffortImpact') },
      { text: t('match.pressAnswers.winCalm'), impact: t('match.pressAnswers.winCalmImpact') },
    ]
  }
  if (userClubLost.value) {
    return [
      { text: t('match.pressAnswers.lossResponsibility'), impact: t('match.pressAnswers.lossResponsibilityImpact') },
      { text: t('match.pressAnswers.lossClinical'), impact: t('match.pressAnswers.lossClinicalImpact') },
      { text: t('match.pressAnswers.lossBounce'), impact: t('match.pressAnswers.lossBounceImpact') },
    ]
  }
  return [
    { text: t('match.pressAnswers.drawHard'), impact: t('match.pressAnswers.drawHardImpact') },
    { text: t('match.pressAnswers.drawChances'), impact: t('match.pressAnswers.drawChancesImpact') },
    { text: t('match.pressAnswers.drawReaction'), impact: t('match.pressAnswers.drawReactionImpact') },
  ]
})

// Navigation Guard: Enquanto estiver simulando ou antes de responder/delegar coletiva, NÃO PODE SAIR DA PARTIDA!
onBeforeRouteLeave((to, _from) => {
  if (isLiveMatch.value && !matchFinished.value) {
    window.alert(t('match.alerts.inProgress'))
    return false
  }
  if (isLiveMatch.value && matchFinished.value && !liveMatch.pressResolved) {
    if (to.name === 'player' || to.name === 'club') {
      return true
    }
    window.alert(t('match.alerts.pressRequired'))
    return false
  }
  return true
})

// Methods
function getPlayerShirtNumber(playerId: string): number {
  return playerDirectory.value.get(playerId)?.shirtNumber || 10
}

function getPlayerPosition(playerId: string): string {
  return playerDirectory.value.get(playerId)?.position || 'MC'
}

function getPlayerCondition(playerId: string): number {
  const player = playerDirectory.value.get(playerId)
  return player?.fitness ?? 95
}

function getPlayerYellowCards(playerId: string): number {
  const perf = matchPerformances.value.find((p) => p.playerId === playerId)
  return perf?.yellowCards || 0
}

function getPlayerGoals(playerId: string): number {
  const perf = matchPerformances.value.find((p) => p.playerId === playerId)
  return perf?.goals || 0
}

function getPlayerLiveRating(playerId: string): number {
  const perf = matchPerformances.value.find((p) => p.playerId === playerId)
  if (!perf) return 7.0
  return performanceRating(perf)
}

function performanceRating(performance: PlayerMatchPerformance): number {
  const playerClubId = playerDirectory.value.get(performance.playerId)?.clubId
  const won =
    playerClubId === match.value?.homeClubId
      ? currentHomeGoals.value > currentAwayGoals.value
      : currentAwayGoals.value > currentHomeGoals.value
  const lost =
    playerClubId === match.value?.homeClubId
      ? currentHomeGoals.value < currentAwayGoals.value
      : currentAwayGoals.value < currentHomeGoals.value
  return Math.max(
    1,
    Math.min(
      10,
      6 +
        (performance.minutesPlayed > 0 ? (won ? 0.4 : lost ? -0.4 : 0) : 0) +
        performance.goals * 0.9 -
        performance.yellowCards * 0.3 -
        performance.redCards * 2 -
        (performance.injured ? 0.5 : 0),
    ),
  )
}

function teamNameForPlayer(playerId: string): string {
  const clubId = playerDirectory.value.get(playerId)?.clubId
  if (clubId === match.value?.homeClubId) return homeClubName.value
  if (clubId === match.value?.awayClubId) return awayClubName.value
  return '—'
}

function getRatingColorClass(rating: number): string {
  if (rating >= 8.0) return 'text-primary'
  if (rating >= 7.0) return 'text-secondary'
  if (rating >= 6.0) return 'text-on-surface'
  return 'text-tertiary-container'
}

function getEventIcon(type: string): string {
  switch (type) {
    case 'goal':
      return 'sports_soccer'
    case 'yellow_card':
    case 'red_card':
      return 'style'
    case 'substitution':
      return 'swap_horiz'
    case 'injury':
      return 'medical_services'
    case 'shot':
    case 'chance':
      return 'target'
    default:
      return 'sports'
  }
}

function getEventHeadline(e: MatchEvent): string {
  const pName = e.playerId ? playerName(e.playerId) : ''
  switch (e.type) {
    case 'goal':
      return pName ? `${t('match.postMatch.actionGoal')} — ${pName}` : t('match.postMatch.actionGoal')
    case 'yellow_card':
      return pName ? `${t('match.postMatch.actionYellowCard')} — ${pName}` : t('match.postMatch.actionYellowCard')
    case 'red_card':
      return pName ? `${t('match.postMatch.actionRedCard')} — ${pName}` : t('match.postMatch.actionRedCard')
    case 'substitution': {
      const outName = e.playerId ? playerName(e.playerId) : '—'
      const inName = e.relatedPlayerId ? playerName(e.relatedPlayerId) : '—'
      return `${t('match.postMatch.actionSub')}: ${outName} ➔ ${inName}`
    }
    case 'injury':
      return pName ? `${t('match.postMatch.actionInjury')} — ${pName}` : t('match.postMatch.actionInjury')
    default:
      return e.type
  }
}

const matchSuspendedPlayers = computed(() => {
  const suspended: Array<{
    playerId: string
    player: Player | undefined
    clubId: string
    reason: string
  }> = []

  for (const perf of matchPerformances.value) {
    if (perf.redCards > 0 || perf.yellowCards >= 2) {
      const player = playerDirectory.value.get(perf.playerId)
      const clubId = player?.clubId ?? (allEvents.value.find((e) => e.playerId === perf.playerId)?.clubId || '')
      suspended.push({
        playerId: perf.playerId,
        player,
        clubId,
        reason: perf.redCards > 0
          ? t('match.postMatch.actionRedCard')
          : t('match.postMatch.suspensionNotice'),
      })
    }
  }

  for (const ev of allEvents.value) {
    if (ev.type === 'red_card' && ev.playerId) {
      if (!suspended.some((s) => s.playerId === ev.playerId)) {
        const player = playerDirectory.value.get(ev.playerId)
        suspended.push({
          playerId: ev.playerId,
          player,
          clubId: ev.clubId,
          reason: t('match.postMatch.actionRedCard'),
        })
      }
    }
  }

  return suspended
})

const matchInjuredPlayers = computed(() => {
  const injured: Array<{
    playerId: string
    player: Player | undefined
    clubId: string
    minute?: number
  }> = []

  for (const perf of matchPerformances.value) {
    if (perf.injured) {
      const player = playerDirectory.value.get(perf.playerId)
      const injuryEv = allEvents.value.find((e) => e.type === 'injury' && e.playerId === perf.playerId)
      const clubId = player?.clubId ?? (injuryEv?.clubId || '')
      injured.push({
        playerId: perf.playerId,
        player,
        clubId,
        minute: injuryEv?.minute,
      })
    }
  }

  for (const ev of allEvents.value) {
    if (ev.type === 'injury' && ev.playerId) {
      if (!injured.some((inj) => inj.playerId === ev.playerId)) {
        const player = playerDirectory.value.get(ev.playerId)
        injured.push({
          playerId: ev.playerId,
          player,
          clubId: ev.clubId,
          minute: ev.minute,
        })
      }
    }
  }

  return injured
})

function getClubName(clubId: string): string {
  if (clubId === match.value?.homeClubId) return homeClubName.value
  if (clubId === match.value?.awayClubId) return awayClubName.value
  return clubId
}

function onPitchPlayerClick(playerId: string) {
  if (!isLiveMatch.value || !isManagedTeamInMatch.value) return
  selectedOutgoingId.value = playerId
  openSubDrawer()
}

function openSubDrawer() {
  showSubDrawer.value = true
  teamActionError.value = ''
  if (isLiveMatch.value) {
    liveMatch.pause()
  }
}

function closeSubDrawer() {
  showSubDrawer.value = false
  selectedOutgoingId.value = ''
  selectedIncomingId.value = ''
  teamActionError.value = ''
  if (isLiveMatch.value && !matchFinished.value) {
    liveMatch.resume()
  }
}

function toggleSimPlayback() {
  if (!isLiveMatch.value || matchFinished.value) return
  if (liveMatch.isPaused) {
    liveMatch.resume()
  } else {
    liveMatch.pause()
  }
}

function setSimSpeed(duration: MatchDuration) {
  matchSettings.setDuration(duration)
}

async function onFormationChange(event: Event) {
  const form = (event.target as HTMLSelectElement).value as Formation
  await liveMatch.setTactics({ formation: form })
}

async function applyPreset(preset: (typeof tacticalPresets)[number]) {
  activePresetId.value = preset.id
  await liveMatch.setTactics({ style: preset.style, instructions: preset.instructions })
}

async function confirmSubstitution() {
  if (!selectedOutgoingId.value || !selectedIncomingId.value) return
  try {
    await liveMatch.substitute(selectedOutgoingId.value, selectedIncomingId.value)
    closeSubDrawer()
  } catch (cause) {
    teamActionError.value = cause instanceof Error ? cause.message : String(cause)
  }
}

function choosePressResponse(index: number) {
  if (liveMatch.pressResolved) return
  selectedPressIndex.value = index
  liveMatch.resolvePress()
  const answer = pressAnswers.value[index]
  pressFeedbackMessage.value = answer?.impact ?? t('match.pressResolvedBadge')
}

function delegatePressToAssistant() {
  if (liveMatch.pressResolved) return
  liveMatch.delegatePress()
  pressFeedbackMessage.value = t('match.pressDelegateFeedback')
}

function concludeAndExitMatch() {
  if (!liveMatch.pressResolved) {
    window.alert(t('match.alerts.pressRequiredToFinish'))
    return
  }
  router.push({ name: 'home' })
}

function goToPlayer(playerId: string): void {
  router.push({ name: 'player', params: { id: playerId } })
}

function skipToSummary() {
  if (isLiveMatch.value) {
    liveMatch.finishImmediately()
    matchFinished.value = true
    currentMinute.value = 90
    displayedEvents.value = liveMatch.events.filter((e) => e.type !== 'tactic_highlight')
    currentHomeGoals.value = liveMatch.score.homeGoals
    currentAwayGoals.value = liveMatch.score.awayGoals
  } else {
    finishNarration()
  }
}

function finishNarration() {
  if (eventTimer) clearInterval(eventTimer)
  matchFinished.value = true
  displayedEvents.value = allEvents.value.filter((e) => e.type !== 'tactic_highlight')
  currentMinute.value = 90
  if (match.value?.result) {
    currentHomeGoals.value = match.value.result.homeGoals
    currentAwayGoals.value = match.value.result.awayGoals
  }
  if (match.value?.stats) {
    replayStats.value = { ...match.value.stats }
  }
}

function playerName(playerId: string): string {
  const player = playerDirectory.value.get(playerId)
  return player?.displayName || player?.name || playerId
}

let eventTimer: number | undefined

watch(
  () => liveMatch.minute,
  (minute) => {
    if (!isLiveMatch.value) return
    currentMinute.value = minute
    allEvents.value = liveMatch.events
    displayedEvents.value = liveMatch.events.filter((event) => event.type !== 'tactic_highlight')
    currentHomeGoals.value = liveMatch.score.homeGoals
    currentAwayGoals.value = liveMatch.score.awayGoals
    matchFinished.value = liveMatch.finished
  },
)

watch(
  () => matchSettings.minuteInterval,
  () => {
    if (!isLiveMatch.value && eventTimer !== undefined && !matchFinished.value) {
      startNarration()
    }
  },
)

function startNarration() {
  if (eventTimer !== undefined) clearInterval(eventTimer)
  eventTimer = window.setInterval(() => {
    currentMinute.value++
    const minEvents = allEvents.value.filter(
      (e) => e.minute === currentMinute.value && e.type !== 'tactic_highlight',
    )
    if (minEvents.length > 0) {
      displayedEvents.value.push(...minEvents)
      minEvents.forEach((e) => {
        if (e.type === 'goal') {
          if (e.clubId === match.value?.homeClubId) currentHomeGoals.value++
          else currentAwayGoals.value++
        }
      })
    }
    updateProportionalStats(currentMinute.value)
    if (currentMinute.value >= 90) finishNarration()
  }, matchSettings.minuteInterval)
}

function updateProportionalStats(minute: number) {
  if (!match.value) return
  const fs = match.value.stats
  if (!fs) return
  const f = Math.min(minute / 90, 1)
  replayStats.value = {
    homePossession: fs.homePossession || 50,
    awayPossession: fs.awayPossession || 50,
    homeShots: Math.floor(fs.homeShots * f),
    awayShots: Math.floor(fs.awayShots * f),
    homeShotsOnTarget: Math.floor(fs.homeShotsOnTarget * f),
    awayShotsOnTarget: Math.floor(fs.awayShotsOnTarget * f),
    homeFouls: Math.floor(fs.homeFouls * f),
    awayFouls: Math.floor(fs.awayFouls * f),
    homeYellowCards: Math.floor(fs.homeYellowCards * f),
    awayYellowCards: Math.floor(fs.awayYellowCards * f),
    homeRedCards: Math.floor(fs.homeRedCards * f),
    awayRedCards: Math.floor(fs.awayRedCards * f),
    homexG: fs.homexG * f,
    awayxG: fs.awayxG * f,
  }
}

onMounted(async () => {
  try {
    const matchId = route.params.id as string

    if (matchId) {
      const m = await matchesRepo.getById(matchId)

      if (m) {
        match.value = m

        if (m.status === 'live') {
          await liveMatch.startMatch(
            m,
            saveStore.currentSave?.playerClubId ?? '',
            saveStore.currentSave?.id ?? '',
          )
          isLiveMatch.value = true
          currentMinute.value = liveMatch.minute
          allEvents.value = liveMatch.events
          displayedEvents.value = liveMatch.events.filter(
            (event) => event.type !== 'tactic_highlight',
          )
          currentHomeGoals.value = liveMatch.score.homeGoals
          currentAwayGoals.value = liveMatch.score.awayGoals
          matchFinished.value = liveMatch.finished
        } else {
          if (m.events) allEvents.value = [...m.events].sort((a, b) => a.minute - b.minute)
          if (m.result) {
            currentHomeGoals.value = 0
            currentAwayGoals.value = 0
          }
          startNarration()
        }
      } else {
        matchError.value = t('match.notFound')
      }
    }
  } catch (cause) {
    matchError.value = cause instanceof Error ? cause.message : String(cause)
  } finally {
    loading.value = false
  }
})

onUnmounted(() => {
  if (eventTimer) clearInterval(eventTimer)
})
</script>

<style scoped>
::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
::-webkit-scrollbar-track {
  background: transparent;
}
::-webkit-scrollbar-thumb {
  background: var(--color-surface-container-highest, #303542);
  border-radius: 9999px;
}
::-webkit-scrollbar-thumb:hover {
  background: var(--color-outline-variant, #3b4a3d);
}
</style>
