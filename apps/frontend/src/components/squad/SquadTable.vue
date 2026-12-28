<template>
  <div class="bg-surface-container-lowest rounded-xl overflow-hidden shadow-xl flex flex-col border border-outline-variant/15">
    <!-- Sub-Bar: Perspectives & Sector Filters -->
    <div class="p-4 bg-surface-container-low flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-outline-variant/15">
      <!-- View Perspective Switcher -->
      <div class="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 scrollbar-none">
        <button
          v-for="v in perspectiveViews"
          :key="v.id"
          type="button"
          class="px-3.5 py-1.5 rounded-lg font-label-md text-xs transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1.5"
          :class="
            currentPerspective === v.id
              ? 'bg-surface-container-highest text-primary font-headline-sm shadow-sm font-semibold'
              : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
          "
          @click="currentPerspective = v.id"
        >
          <span v-if="v.icon" class="material-symbols-outlined text-[16px] text-primary">
            {{ v.icon }}
          </span>
          <span>{{ v.label }}</span>
        </button>
      </div>

      <!-- Search Bar -->
      <div class="relative w-full lg:w-72">
        <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-outline">
          search
        </span>
        <input
          v-model="searchQuery"
          class="w-full bg-surface-container-highest pl-10 pr-4 py-1.5 rounded-xl text-on-surface placeholder:text-outline font-body-sm text-xs focus:outline-none focus:ring-1 focus:ring-primary border border-outline-variant/20 transition-all"
          :placeholder="t('squad.searchPlaceholder')"
          type="text"
        />
      </div>
    </div>

    <!-- Sector Quick Chips Bar -->
    <div class="px-4 py-2.5 bg-surface-container flex items-center justify-between overflow-x-auto gap-4 border-b border-outline-variant/15 scrollbar-none">
      <div class="flex items-center gap-2">
        <span class="font-label-xs text-xs text-outline uppercase mr-1 font-semibold">
          {{ t('squad.sectors.label') }}
        </span>
        <button
          v-for="sec in sectorChips"
          :key="sec.id"
          type="button"
          class="px-2.5 py-1 rounded-lg font-label-md text-xs transition-colors cursor-pointer"
          :class="
            selectedSector === sec.id
              ? 'bg-primary text-on-primary font-bold'
              : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
          "
          @click="selectedSector = sec.id"
        >
          {{ sec.label }}
        </button>
      </div>

      <!-- Next Match Preview Pill -->
      <div
        v-if="nextOpponentClub"
        class="flex items-center gap-2 text-outline font-label-xs text-xs whitespace-nowrap"
      >
        <span>
          {{ t('squad.nextMatchPill') }}
          <strong class="text-on-surface font-data-mono">{{ nextOpponentClub.name }} {{ nextMatchIsAway ? t('squad.nextMatchAway') : t('squad.nextMatchHome') }}</strong>
        </span>
        <template v-if="calendarStore.hasDoubleMatchWeek">
          <span>•</span>
          <span class="text-secondary font-label-xs">{{ t('squad.doubleMatchWeek') }}</span>
        </template>
      </div>
    </div>

    <!-- High-Density Data Table -->
    <div class="w-full overflow-x-auto">
      <table class="w-full text-left border-collapse">
        <!-- ── THEAD: Dynamic by Perspective ────────────────────────── -->
        <thead>
          <!-- 1. OVERVIEW PERSPECTIVE -->
          <tr
            v-if="currentPerspective === 'overview'"
            class="bg-surface-container-low text-outline font-label-xs text-xs uppercase tracking-wider select-none border-b border-outline-variant/15"
          >
            <th class="py-3 px-4 text-center w-12 cursor-pointer hover:text-on-surface" @click="sortBy('shirtNumber')">
              {{ t('squad.headers.number') }}
            </th>
            <th class="py-3 px-4 min-w-[220px] cursor-pointer hover:text-on-surface" @click="sortBy('name')">
              {{ t('squad.headers.playerProfile') }}
              <span v-if="sortKey === 'name'" class="text-primary text-[10px] ml-1">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
            </th>
            <th class="py-3 px-4 min-w-[130px] cursor-pointer hover:text-on-surface" @click="sortBy('position')">
              {{ t('squad.headers.rolePositions') }}
            </th>
            <th class="py-3 px-4 text-center min-w-[80px] cursor-pointer hover:text-on-surface" @click="sortBy('overall')">
              {{ t('squad.headers.ovr') }}
              <span v-if="sortKey === 'overall'" class="text-primary text-[10px] ml-1">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
            </th>
            <th class="py-3 px-4 min-w-[140px] cursor-pointer hover:text-on-surface" @click="sortBy('fitness')">
              {{ t('squad.headers.physicalCondition') }}
            </th>
            <th class="py-3 px-4 min-w-[120px] cursor-pointer hover:text-on-surface" @click="sortBy('morale')">
              {{ t('squad.headers.morale') }}
            </th>
            <th class="py-3 px-4 text-center min-w-[110px] cursor-pointer hover:text-on-surface" @click="sortBy('appearances')">
              {{ t('squad.headers.matchesGoalsAssists') }}
            </th>
            <th class="py-3 px-4 min-w-[140px] cursor-pointer hover:text-on-surface" @click="sortBy('contract')">
              {{ t('squad.headers.contractExpiry') }}
              <span v-if="sortKey === 'contract'" class="text-primary text-[10px] ml-1">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
            </th>
            <th class="py-3 px-4 text-right min-w-[110px] cursor-pointer hover:text-on-surface" @click="sortBy('value')">
              {{ t('squad.headers.marketValue') }}
              <span v-if="sortKey === 'value'" class="text-primary text-[10px] ml-1">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
            </th>
            <th class="py-3 px-4 text-center w-12">{{ t('squad.headers.actions') }}</th>
          </tr>

          <!-- 2. ATTRIBUTES PERSPECTIVE -->
          <tr
            v-else-if="currentPerspective === 'attributes'"
            class="bg-surface-container-low text-outline font-label-xs text-xs uppercase tracking-wider select-none border-b border-outline-variant/15"
          >
            <th class="py-3 px-4 text-center w-12 cursor-pointer hover:text-on-surface" @click="sortBy('shirtNumber')">
              {{ t('squad.headers.number') }}
            </th>
            <th class="py-3 px-4 min-w-[220px] cursor-pointer hover:text-on-surface" @click="sortBy('name')">
              {{ t('squad.headers.playerProfile') }}
              <span v-if="sortKey === 'name'" class="text-primary text-[10px] ml-1">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
            </th>
            <th class="py-3 px-4 min-w-[120px] cursor-pointer hover:text-on-surface" @click="sortBy('position')">
              {{ t('squad.headers.rolePositions') }}
            </th>
            <th class="py-3 px-3 text-center min-w-[65px] cursor-pointer hover:text-on-surface" @click="sortBy('overall')">
              {{ t('squad.headers.ovr') }}
              <span v-if="sortKey === 'overall'" class="text-primary text-[10px] ml-1">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
            </th>
            <th class="py-3 px-3 text-center min-w-[60px] cursor-pointer hover:text-on-surface" @click="sortBy('finishing')">
              {{ t('squad.headers.finishing') }}
            </th>
            <th class="py-3 px-3 text-center min-w-[60px] cursor-pointer hover:text-on-surface" @click="sortBy('passing')">
              {{ t('squad.headers.passing') }}
            </th>
            <th class="py-3 px-3 text-center min-w-[60px] cursor-pointer hover:text-on-surface" @click="sortBy('defending')">
              {{ t('squad.headers.defending') }}
            </th>
            <th class="py-3 px-3 text-center min-w-[60px] cursor-pointer hover:text-on-surface" @click="sortBy('speed')">
              {{ t('squad.headers.speed') }}
            </th>
            <th class="py-3 px-3 text-center min-w-[60px] cursor-pointer hover:text-on-surface" @click="sortBy('physical')">
              {{ t('squad.headers.physical') }}
            </th>
            <th class="py-3 px-3 text-center min-w-[60px] cursor-pointer hover:text-on-surface" @click="sortBy('technique')">
              {{ t('squad.headers.technique') }}
            </th>
            <th class="py-3 px-3 text-center min-w-[60px] cursor-pointer hover:text-on-surface" @click="sortBy('reflexes')">
              {{ t('squad.headers.reflexes') }}
            </th>
            <th class="py-3 px-4 text-center w-12">{{ t('squad.headers.actions') }}</th>
          </tr>

          <!-- 3. FITNESS & MORALE PERSPECTIVE -->
          <tr
            v-else-if="currentPerspective === 'fitnessMorale'"
            class="bg-surface-container-low text-outline font-label-xs text-xs uppercase tracking-wider select-none border-b border-outline-variant/15"
          >
            <th class="py-3 px-4 text-center w-12 cursor-pointer hover:text-on-surface" @click="sortBy('shirtNumber')">
              {{ t('squad.headers.number') }}
            </th>
            <th class="py-3 px-4 min-w-[220px] cursor-pointer hover:text-on-surface" @click="sortBy('name')">
              {{ t('squad.headers.playerProfile') }}
              <span v-if="sortKey === 'name'" class="text-primary text-[10px] ml-1">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
            </th>
            <th class="py-3 px-4 min-w-[120px] cursor-pointer hover:text-on-surface" @click="sortBy('position')">
              {{ t('squad.headers.rolePositions') }}
            </th>
            <th class="py-3 px-4 min-w-[160px] cursor-pointer hover:text-on-surface" @click="sortBy('fitness')">
              {{ t('squad.headers.physicalCondition') }}
              <span v-if="sortKey === 'fitness'" class="text-primary text-[10px] ml-1">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
            </th>
            <th class="py-3 px-4 min-w-[130px]">
              {{ t('squad.headers.injuryRisk') }}
            </th>
            <th class="py-3 px-4 min-w-[140px] cursor-pointer hover:text-on-surface" @click="sortBy('morale')">
              {{ t('squad.headers.morale') }}
              <span v-if="sortKey === 'morale'" class="text-primary text-[10px] ml-1">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
            </th>
            <th class="py-3 px-4 min-w-[130px]">
              {{ t('squad.headers.readiness') }}
            </th>
            <th class="py-3 px-4 text-center w-12">{{ t('squad.headers.actions') }}</th>
          </tr>

          <!-- 4. CONTRACTS & FINANCES PERSPECTIVE -->
          <tr
            v-else-if="currentPerspective === 'contractsFinances'"
            class="bg-surface-container-low text-outline font-label-xs text-xs uppercase tracking-wider select-none border-b border-outline-variant/15"
          >
            <th class="py-3 px-4 text-center w-12 cursor-pointer hover:text-on-surface" @click="sortBy('shirtNumber')">
              {{ t('squad.headers.number') }}
            </th>
            <th class="py-3 px-4 min-w-[220px] cursor-pointer hover:text-on-surface" @click="sortBy('name')">
              {{ t('squad.headers.playerProfile') }}
              <span v-if="sortKey === 'name'" class="text-primary text-[10px] ml-1">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
            </th>
            <th class="py-3 px-4 min-w-[120px] cursor-pointer hover:text-on-surface" @click="sortBy('position')">
              {{ t('squad.headers.rolePositions') }}
            </th>
            <th class="py-3 px-4 text-center min-w-[80px] cursor-pointer hover:text-on-surface" @click="sortBy('age')">
              {{ t('squad.headers.age') }}
            </th>
            <th class="py-3 px-4 min-w-[140px] cursor-pointer hover:text-on-surface" @click="sortBy('salary')">
              {{ t('squad.headers.wages') }}
              <span v-if="sortKey === 'salary'" class="text-primary text-[10px] ml-1">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
            </th>
            <th class="py-3 px-4 min-w-[160px] cursor-pointer hover:text-on-surface" @click="sortBy('contract')">
              {{ t('squad.headers.contractExpiry') }}
              <span v-if="sortKey === 'contract'" class="text-primary text-[10px] ml-1">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
            </th>
            <th class="py-3 px-4 text-right min-w-[120px] cursor-pointer hover:text-on-surface" @click="sortBy('value')">
              {{ t('squad.headers.marketValue') }}
              <span v-if="sortKey === 'value'" class="text-primary text-[10px] ml-1">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
            </th>
            <th class="py-3 px-4 text-center w-12">{{ t('squad.headers.actions') }}</th>
          </tr>

          <!-- 5. SEASON STATS / TRAINING PERSPECTIVE -->
          <tr
            v-else
            class="bg-surface-container-low text-outline font-label-xs text-xs uppercase tracking-wider select-none border-b border-outline-variant/15"
          >
            <th class="py-3 px-4 text-center w-12 cursor-pointer hover:text-on-surface" @click="sortBy('shirtNumber')">
              {{ t('squad.headers.number') }}
            </th>
            <th class="py-3 px-4 min-w-[220px] cursor-pointer hover:text-on-surface" @click="sortBy('name')">
              {{ t('squad.headers.playerProfile') }}
              <span v-if="sortKey === 'name'" class="text-primary text-[10px] ml-1">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
            </th>
            <th class="py-3 px-4 min-w-[120px] cursor-pointer hover:text-on-surface" @click="sortBy('position')">
              {{ t('squad.headers.rolePositions') }}
            </th>
            <th class="py-3 px-4 text-center min-w-[110px] cursor-pointer hover:text-on-surface" @click="sortBy('appearances')">
              {{ t('squad.headers.matches') }}
            </th>
            <th class="py-3 px-4 text-center min-w-[80px] cursor-pointer hover:text-on-surface" @click="sortBy('goals')">
              {{ t('squad.headers.goals') }}
            </th>
            <th class="py-3 px-4 text-center min-w-[80px] cursor-pointer hover:text-on-surface" @click="sortBy('assists')">
              {{ t('squad.headers.assists') }}
            </th>
            <th class="py-3 px-4 text-center min-w-[90px] cursor-pointer hover:text-on-surface" @click="sortBy('avgRating')">
              {{ t('squad.headers.avgRating') }}
            </th>
            <th class="py-3 px-4 text-center w-12">{{ t('squad.headers.actions') }}</th>
          </tr>
        </thead>

        <!-- ── TBODY: Rows ───────────────────────────────────────────── -->
        <tbody class="divide-y divide-outline-variant/10 text-on-surface font-body-sm text-xs">
          <tr
            v-for="(player, idx) in sortedAndFilteredPlayers"
            :key="player.id"
            class="transition-colors group cursor-pointer"
            :class="idx % 2 === 0 ? 'bg-surface-container-lowest hover:bg-surface-container' : 'bg-surface-container-low hover:bg-surface-container'"
            @click="navigateToPlayer(player.id)"
          >
            <!-- 1. Shirt Number (Clickable to open number modal) -->
            <td
              class="py-3 px-4 text-center font-data-mono text-xs font-bold transition-colors"
              :class="player.shirtNumber ? 'text-primary' : 'text-outline hover:text-primary'"
              :title="t('squad.headers.changeNumber')"
              @click.stop="$emit('assign-numbers')"
            >
              {{ player.shirtNumber ? String(player.shirtNumber).padStart(2, '0') : t('squad.headers.noShirt') }}
            </td>

            <!-- 2. Athlete Profile (Photo, Name, Flag, Injury) -->
            <td class="py-3 px-4">
              <div class="flex items-center gap-3">
                <div class="relative w-9 h-9 rounded-full overflow-hidden bg-surface-container-highest shrink-0 border border-outline-variant/20">
                  <PlayerPhoto :player-id="player.id" :name="player.name" :size="36" />
                  <div
                    v-if="player.injuryMatchesRemaining"
                    class="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-error"
                  />
                </div>
                <div class="flex flex-col min-w-0">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <RouterLink
                      :to="`/game/player/${player.id}`"
                      class="font-headline-sm text-sm text-on-surface truncate group-hover:text-primary hover:underline transition-colors font-semibold"
                      @click.stop
                    >
                      {{ player.name }}
                    </RouterLink>
                    <CountryFlag :country="player.nationality" />
                    <span
                      v-if="player.injuryMatchesRemaining"
                      class="px-1.5 py-0.2 rounded bg-error-container text-error font-label-xs text-[9px] uppercase tracking-wider font-bold"
                    >
                      {{ t('squad.statusBadges.injured') }}
                    </span>
                    <span
                      v-else-if="player.fitness < 70"
                      class="px-1.5 py-0.2 rounded bg-error-container text-error font-label-xs text-[9px] uppercase tracking-wider font-bold"
                    >
                      {{ t('squad.statusBadges.rested') }}
                    </span>
                    <PlayerListingBadge :listed-for="player.listedFor" />
                    <DisciplineBadge :suspension="suspensionOf(player)" :at-risk="isAtRisk(player)" />
                  </div>
                  <span class="font-label-xs text-[11px] text-on-surface-variant">
                    {{ t('squad.kpi.ageYears', { age: player.age }) }} • {{ formatFoot(player.dominantFoot) }}
                  </span>
                </div>
              </div>
            </td>

            <!-- 3. Positions Badge -->
            <td class="py-3 px-4">
              <PositionBadge
                :position="primaryPosition(player)"
                :secondary="secondaryPosition(player)"
                size="sm"
              />
            </td>

            <!-- ── OVERVIEW SPECIFIC CELLS ── -->
            <template v-if="currentPerspective === 'overview'">
              <!-- Rating / OVR -->
              <td class="py-3 px-4 text-center">
                <span
                  class="inline-block px-2 py-0.5 rounded-lg font-data-mono text-xs font-bold shadow-xs"
                  :class="ratingBadgeClass(overall(player))"
                >
                  {{ overall(player) }}
                </span>
              </td>

              <!-- Physical Condition -->
              <td class="py-3 px-4">
                <div class="flex flex-col gap-1 w-28">
                  <div class="flex items-center justify-between font-data-mono text-xs">
                    <span class="font-bold" :class="fitnessTextClass(player.fitness)">
                      {{ Math.round(player.fitness) }}%
                    </span>
                    <span class="text-[10px]" :class="fitnessTextClass(player.fitness)">
                      {{ fitnessLabel(player.fitness) }}
                    </span>
                  </div>
                  <div class="w-full h-1.5 bg-surface-container rounded-full overflow-hidden">
                    <div
                      class="h-full rounded-full transition-all duration-300"
                      :class="fitnessBarClass(player.fitness)"
                      :style="{ width: `${Math.min(100, Math.max(0, player.fitness))}%` }"
                    />
                  </div>
                </div>
              </td>

              <!-- Morale -->
              <td class="py-3 px-4">
                <span class="font-label-md text-xs flex items-center gap-1" :class="moraleTextClass(player.morale)">
                  <span class="material-symbols-outlined text-[16px]">
                    {{ moraleIcon(player.morale) }}
                  </span>
                  {{ moraleLevelLabel(player.morale) }}
                </span>
              </td>

              <!-- Matches / G+A -->
              <td class="py-3 px-4 text-center">
                <div class="flex flex-col items-center">
                  <span class="font-data-mono text-xs text-on-surface font-semibold">
                    {{ playerStats(player).appearances }} ({{ playerStats(player).subs }})
                  </span>
                  <span class="font-label-xs text-[10px] text-primary">
                    {{ playerStats(player).goals }}G • {{ playerStats(player).assists }}A
                  </span>
                </div>
              </td>

              <!-- Contract -->
              <td class="py-3 px-4">
                <div class="flex flex-col">
                  <span class="font-data-mono text-xs text-tertiary-container font-semibold">
                    {{ formatMonthlyWage(player.salary) }}
                  </span>
                  <span class="font-label-xs text-[10px] text-on-surface-variant">
                    {{ formatContractDate(player.contractUntil) }}
                  </span>
                </div>
              </td>

              <!-- Market Value -->
              <td class="py-3 px-4 text-right font-headline-sm text-xs font-bold text-secondary">
                {{ formatMoney(player.value ?? 1000000) }}
              </td>
            </template>

            <!-- ── ATTRIBUTES SPECIFIC CELLS ── -->
            <template v-else-if="currentPerspective === 'attributes'">
              <!-- OVR -->
              <td class="py-3 px-3 text-center">
                <span
                  class="inline-block px-2 py-0.5 rounded-lg font-data-mono text-xs font-bold shadow-xs"
                  :class="ratingBadgeClass(overall(player))"
                >
                  {{ overall(player) }}
                </span>
              </td>
              <!-- Finishing -->
              <td class="py-3 px-3 text-center font-data-mono text-xs" :class="attributeColorClass(player.attributes.finishing)">
                {{ Math.round(player.attributes.finishing) }}
              </td>
              <!-- Passing -->
              <td class="py-3 px-3 text-center font-data-mono text-xs" :class="attributeColorClass(player.attributes.passing)">
                {{ Math.round(player.attributes.passing) }}
              </td>
              <!-- Defending -->
              <td class="py-3 px-3 text-center font-data-mono text-xs" :class="attributeColorClass(player.attributes.defending)">
                {{ Math.round(player.attributes.defending) }}
              </td>
              <!-- Speed -->
              <td class="py-3 px-3 text-center font-data-mono text-xs" :class="attributeColorClass(player.attributes.speed)">
                {{ Math.round(player.attributes.speed) }}
              </td>
              <!-- Physical -->
              <td class="py-3 px-3 text-center font-data-mono text-xs" :class="attributeColorClass(player.attributes.physical)">
                {{ Math.round(player.attributes.physical) }}
              </td>
              <!-- Technique -->
              <td class="py-3 px-3 text-center font-data-mono text-xs" :class="attributeColorClass(player.attributes.technique)">
                {{ Math.round(player.attributes.technique) }}
              </td>
              <!-- Reflexes -->
              <td class="py-3 px-3 text-center font-data-mono text-xs" :class="attributeColorClass(player.attributes.reflexes)">
                {{ Math.round(player.attributes.reflexes) }}
              </td>
            </template>

            <!-- ── FITNESS & MORALE SPECIFIC CELLS ── -->
            <template v-else-if="currentPerspective === 'fitnessMorale'">
              <!-- Condition Bar -->
              <td class="py-3 px-4">
                <div class="flex flex-col gap-1 w-32">
                  <div class="flex items-center justify-between font-data-mono text-xs">
                    <span class="font-bold" :class="fitnessTextClass(player.fitness)">
                      {{ Math.round(player.fitness) }}%
                    </span>
                    <span class="text-[10px]" :class="fitnessTextClass(player.fitness)">
                      {{ fitnessLabel(player.fitness) }}
                    </span>
                  </div>
                  <div class="w-full h-1.5 bg-surface-container rounded-full overflow-hidden">
                    <div
                      class="h-full rounded-full transition-all duration-300"
                      :class="fitnessBarClass(player.fitness)"
                      :style="{ width: `${Math.min(100, Math.max(0, player.fitness))}%` }"
                    />
                  </div>
                </div>
              </td>

              <!-- Injury Risk -->
              <td class="py-3 px-4">
                <span
                  class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-label-xs text-[11px]"
                  :class="injuryRiskClass(player)"
                >
                  <span class="w-1.5 h-1.5 rounded-full" :class="injuryRiskDotClass(player)" />
                  {{ injuryRiskLabel(player) }}
                </span>
              </td>

              <!-- Morale -->
              <td class="py-3 px-4">
                <span class="font-label-md text-xs flex items-center gap-1" :class="moraleTextClass(player.morale)">
                  <span class="material-symbols-outlined text-[16px]">
                    {{ moraleIcon(player.morale) }}
                  </span>
                  {{ moraleLevelLabel(player.morale) }}
                </span>
              </td>

              <!-- Readiness -->
              <td class="py-3 px-4">
                <span
                  v-if="player.injuryMatchesRemaining"
                  class="inline-flex items-center gap-1 text-error font-label-xs text-xs font-semibold"
                >
                  <span class="material-symbols-outlined text-[14px]">local_hospital</span>
                  {{ t('squad.statusBadges.injured') }}
                </span>
                <span
                  v-else-if="suspensionOf(player) > 0"
                  class="inline-flex items-center gap-1 text-error font-label-xs text-xs font-semibold"
                >
                  <span class="material-symbols-outlined text-[14px]">block</span>
                  {{ t('squad.statusBadges.suspended') }}
                </span>
                <span
                  v-else-if="player.fitness < 70"
                  class="inline-flex items-center gap-1 text-tertiary-container font-label-xs text-xs font-semibold"
                >
                  <span class="material-symbols-outlined text-[14px]">battery_alert</span>
                  {{ t('squad.statusBadges.rested') }}
                </span>
                <span v-else class="inline-flex items-center gap-1 text-primary font-label-xs text-xs font-semibold">
                  <span class="material-symbols-outlined text-[14px]">check_circle</span>
                  {{ t('squad.legend.fit') }}
                </span>
              </td>
            </template>

            <!-- ── CONTRACTS & FINANCES SPECIFIC CELLS ── -->
            <template v-else-if="currentPerspective === 'contractsFinances'">
              <td class="py-3 px-4 text-center font-data-mono text-xs">
                {{ player.age }}
              </td>
              <td class="py-3 px-4 font-data-mono text-xs text-tertiary-container font-semibold">
                {{ formatMonthlyWage(player.salary) }}
              </td>
              <td class="py-3 px-4 font-label-xs text-xs text-on-surface-variant">
                {{ formatContractDate(player.contractUntil) }}
              </td>
              <td class="py-3 px-4 text-right font-headline-sm text-xs font-bold text-secondary">
                {{ formatMoney(player.value ?? 1000000) }}
              </td>
            </template>

            <!-- ── SEASON STATS SPECIFIC CELLS ── -->
            <template v-else>
              <td class="py-3 px-4 text-center font-data-mono text-xs text-on-surface">
                {{ playerStats(player).appearances }} ({{ playerStats(player).subs }})
              </td>
              <td class="py-3 px-4 text-center font-data-mono text-xs text-primary font-bold">
                {{ playerStats(player).goals }}
              </td>
              <td class="py-3 px-4 text-center font-data-mono text-xs text-secondary font-bold">
                {{ playerStats(player).assists }}
              </td>
              <td class="py-3 px-4 text-center font-data-mono text-xs font-bold text-on-surface">
                {{ playerStats(player).appearances ? playerStats(player).averageRating.toFixed(1) : '—' }}
              </td>
            </template>

            <!-- Actions Menu Button -->
            <td class="py-3 px-4 text-center" @click.stop>
              <button
                type="button"
                class="w-7 h-7 rounded-lg hover:bg-surface-container-high flex items-center justify-center text-outline hover:text-on-surface transition-colors cursor-pointer"
                :title="t('squad.headers.actions')"
                @click="navigateToPlayer(player.id)"
              >
                <span class="material-symbols-outlined text-[18px]">more_vert</span>
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Table Footer Actions & Quick Engine Utilities -->
    <div class="p-4 bg-surface-container-low flex flex-col md:flex-row items-center justify-between gap-4 border-t border-outline-variant/15">
      <!-- Batch Actions -->
      <div class="flex flex-wrap items-center gap-2">
        <span class="font-label-xs text-xs text-outline uppercase mr-2 font-semibold">
          {{ t('squad.squadActions.collectiveActions') }}
        </span>
        <button
          type="button"
          class="px-3.5 py-1.5 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface font-label-md text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
          @click="$emit('assign-numbers')"
        >
          <span class="material-symbols-outlined text-[16px] text-primary">format_list_numbered</span>
          <span>{{ t('squad.squadActions.assignNumbers') }}</span>
        </button>
        <button
          type="button"
          class="px-3.5 py-1.5 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface font-label-md text-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          :disabled="usedActions.includes('rest')"
          :title="usedActions.includes('rest') ? t('squad.squadActions.onceAWeek') : undefined"
          @click="$emit('apply-collective-rest')"
        >
          <span class="material-symbols-outlined text-[16px] text-primary">bedtime</span>
          <span>{{ t('squad.squadActions.collectiveRest') }}</span>
        </button>
        <button
          type="button"
          class="px-3.5 py-1.5 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface font-label-md text-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          :disabled="usedActions.includes('meeting')"
          :title="usedActions.includes('meeting') ? t('squad.squadActions.onceAWeek') : undefined"
          @click="$emit('apply-team-meeting')"
        >
          <span class="material-symbols-outlined text-[16px] text-secondary">forum</span>
          <span>{{ t('squad.squadActions.teamMeeting') }}</span>
        </button>
        <button
          type="button"
          class="px-3.5 py-1.5 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface font-label-md text-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          :disabled="usedActions.includes('medical')"
          :title="usedActions.includes('medical') ? t('squad.squadActions.onceAWeek') : undefined"
          @click="$emit('apply-medical-review')"
        >
          <span class="material-symbols-outlined text-[16px] text-tertiary-container">medical_services</span>
          <span>{{ t('squad.squadActions.medicalReview') }}</span>
        </button>
      </div>

      <!-- Telemetry Legend -->
      <div class="flex items-center gap-4 text-on-surface-variant font-label-xs text-xs">
        <div class="flex items-center gap-1.5">
          <span class="w-2 h-2 rounded-full bg-primary" />
          <span>{{ t('squad.legend.fit') }}</span>
        </div>
        <div class="flex items-center gap-1.5">
          <span class="w-2 h-2 rounded-full bg-tertiary-container" />
          <span>{{ t('squad.legend.attention') }}</span>
        </div>
        <div class="flex items-center gap-1.5">
          <span class="w-2 h-2 rounded-full bg-error" />
          <span>{{ t('squad.legend.highRisk') }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useNextMatchDiscipline } from '@/composables/useNextMatchDiscipline'
import { useCalendarStore } from '@/stores/useCalendarStore'
import PlayerListingBadge from '@/components/app/PlayerListingBadge.vue'
import DisciplineBadge from '@/components/app/DisciplineBadge.vue'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { sumHistory } from '@eleven/simulation-engine'
import type { Club, Player, SquadAction } from '@eleven/shared-types'
import PlayerPhoto from '@/components/app/PlayerPhoto.vue'
import { formatMonthYear } from '@/utils/formatters'
import PositionBadge from '@/components/app/PositionBadge.vue'
import CountryFlag from '@/components/app/CountryFlag.vue'
import {
  calculatePlayerOverall,
  comparePlayerPosition,
  primaryPosition,
} from '@/utils/playerPositions'
import { formatMonthlyWage } from '@/utils/gameText'
import { formatMoney } from '@/utils/money'

const props = defineProps<{
  players: Player[]
  nextOpponentClub: Club | null
  nextMatchIsAway: boolean
  usedActions: SquadAction[]
}>()

const emit = defineEmits<{
  (e: 'apply-collective-rest'): void
  (e: 'apply-team-meeting'): void
  (e: 'apply-medical-review'): void
  (e: 'assign-numbers'): void
}>()

const calendarStore = useCalendarStore()
const { t, locale } = useI18n()
const router = useRouter()
const { suspensionOf, isAtRisk } = useNextMatchDiscipline()

const searchQuery = ref('')
const selectedSector = ref<'all' | 'gk' | 'def' | 'mid' | 'att'>('all')
const currentPerspective = ref<'overview' | 'attributes' | 'fitnessMorale' | 'contractsFinances' | 'seasonStats' | 'training'>('overview')
const sortKey = ref<string>('overall')
const sortOrder = ref<'asc' | 'desc'>('desc')

const perspectiveViews = computed(() => [
  { id: 'overview' as const, label: t('squad.views.overview') },
  { id: 'attributes' as const, label: t('squad.views.attributes'), icon: 'bolt' },
  { id: 'fitnessMorale' as const, label: t('squad.views.fitnessMorale'), icon: 'ecg_heart' },
  { id: 'contractsFinances' as const, label: t('squad.views.contractsFinances') },
  { id: 'seasonStats' as const, label: t('squad.views.seasonStats') },
  { id: 'training' as const, label: t('squad.views.training') },
])

const sectorChips = computed(() => [
  { id: 'all' as const, label: t('squad.sectors.all', { count: props.players.length }) },
  { id: 'gk' as const, label: t('squad.sectors.goalkeepers', { count: sectorCount('GK') }) },
  { id: 'def' as const, label: t('squad.sectors.defenders', { count: sectorCount('DEF') }) },
  { id: 'mid' as const, label: t('squad.sectors.midfielders', { count: sectorCount('MID') }) },
  { id: 'att' as const, label: t('squad.sectors.forwards', { count: sectorCount('ATT') }) },
])

function sectorCount(sector: 'GK' | 'DEF' | 'MID' | 'ATT'): number {
  return props.players.filter((p) => isPlayerInSector(p, sector)).length
}

function isPlayerInSector(player: Player, sector: 'GK' | 'DEF' | 'MID' | 'ATT'): boolean {
  const pos = primaryPosition(player)
  if (sector === 'GK') return pos === 'GK'
  if (sector === 'DEF') return ['LB', 'RB', 'CB', 'LWB', 'RWB'].includes(pos)
  if (sector === 'MID') return ['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(pos)
  if (sector === 'ATT') return ['LW', 'RW', 'ST', 'CF'].includes(pos)
  return false
}

const filteredPlayers = computed(() => {
  let list = props.players
  if (selectedSector.value !== 'all') {
    list = list.filter((p) => isPlayerInSector(p, selectedSector.value.toUpperCase() as 'GK' | 'DEF' | 'MID' | 'ATT'))
  }
  if (searchQuery.value.trim()) {
    const q = searchQuery.value.trim().toLowerCase()
    list = list.filter(
      (p) =>
        (p.name && p.name.toLowerCase().includes(q)) ||
        (primaryPosition(p) && primaryPosition(p).toLowerCase().includes(q)) ||
        String(p.shirtNumber ?? '').includes(q),
    )
  }
  return list
})

const sortedAndFilteredPlayers = computed(() => {
  const dir = sortOrder.value === 'asc' ? 1 : -1
  return [...filteredPlayers.value].sort((a, b) => {
    if (sortKey.value === 'name') {
      return a.name.localeCompare(b.name) * dir
    }
    if (sortKey.value === 'position') {
      return comparePlayerPosition(a, b) * dir
    }
    if (sortKey.value === 'fitness') {
      return (a.fitness - b.fitness) * dir
    }
    if (sortKey.value === 'morale') {
      return (a.morale - b.morale) * dir
    }
    if (sortKey.value === 'overall') {
      return (overall(a) - overall(b)) * dir
    }
    if (sortKey.value === 'age') {
      return (a.age - b.age) * dir
    }
    if (sortKey.value === 'value') {
      return ((a.value ?? 0) - (b.value ?? 0)) * dir
    }
    if (sortKey.value === 'salary') {
      return ((a.salary ?? 0) - (b.salary ?? 0)) * dir
    }
    if (sortKey.value === 'contract') {
      return a.contractUntil.localeCompare(b.contractUntil) * dir
    }
    if (sortKey.value === 'shirtNumber') {
      return ((a.shirtNumber ?? 999) - (b.shirtNumber ?? 999)) * dir
    }
    if (sortKey.value === 'finishing') {
      return (a.attributes.finishing - b.attributes.finishing) * dir
    }
    if (sortKey.value === 'passing') {
      return (a.attributes.passing - b.attributes.passing) * dir
    }
    if (sortKey.value === 'defending') {
      return (a.attributes.defending - b.attributes.defending) * dir
    }
    if (sortKey.value === 'speed') {
      return (a.attributes.speed - b.attributes.speed) * dir
    }
    if (sortKey.value === 'physical') {
      return (a.attributes.physical - b.attributes.physical) * dir
    }
    if (sortKey.value === 'technique') {
      return (a.attributes.technique - b.attributes.technique) * dir
    }
    if (sortKey.value === 'reflexes') {
      return (a.attributes.reflexes - b.attributes.reflexes) * dir
    }
    if (sortKey.value === 'appearances') {
      return (playerStats(a).appearances - playerStats(b).appearances) * dir
    }
    if (sortKey.value === 'goals') {
      return (playerStats(a).goals - playerStats(b).goals) * dir
    }
    if (sortKey.value === 'assists') {
      return (playerStats(a).assists - playerStats(b).assists) * dir
    }
    if (sortKey.value === 'avgRating') {
      return (playerStats(a).averageRating - playerStats(b).averageRating) * dir
    }
    return 0
  })
})

function sortBy(key: string): void {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc'
  } else {
    sortKey.value = key
    sortOrder.value = 'desc'
  }
}

function overall(player: Player): number {
  return Math.round(calculatePlayerOverall(player))
}

function secondaryPosition(player: Player): string | null {
  if (player?.positions && player.positions.length > 1) {
    const sorted = [...player.positions].sort((a, b) => (b.familiarity ?? 0) - (a.familiarity ?? 0))
    return sorted[1]?.code ?? null
  }
  return null
}

function formatFoot(foot?: 'left' | 'right' | 'both'): string {
  if (foot === 'left') return t('squad.filters.leftFoot')
  if (foot === 'both') return t('squad.filters.bothFeet')
  return t('squad.filters.rightFoot')
}


function formatContractDate(iso?: string): string {
  return t('squad.until', { date: iso ? formatMonthYear(iso, locale.value) : '—' })
}

function fitnessTextClass(val: number): string {
  if (val >= 85) return 'text-primary'
  if (val >= 70) return 'text-tertiary-container'
  return 'text-error'
}

function fitnessBarClass(val: number): string {
  if (val >= 85) return 'bg-primary'
  if (val >= 70) return 'bg-tertiary-container'
  return 'bg-error'
}

function fitnessLabel(val: number): string {
  if (val >= 95) return t('squad.conditionLabels.great')
  if (val >= 85) return t('squad.conditionLabels.good')
  if (val >= 70) return t('squad.conditionLabels.alert')
  return t('squad.conditionLabels.exhausted')
}

function injuryRiskClass(player: Player): string {
  if (player.injuryMatchesRemaining || player.fitness < 70) return 'bg-error-container text-error font-bold'
  if (player.fitness < 85) return 'bg-surface-container-high text-tertiary-container'
  return 'bg-surface-container-high text-primary'
}

function injuryRiskDotClass(player: Player): string {
  if (player.injuryMatchesRemaining || player.fitness < 70) return 'bg-error'
  if (player.fitness < 85) return 'bg-tertiary-container'
  return 'bg-primary'
}

function injuryRiskLabel(player: Player): string {
  if (player.injuryMatchesRemaining || player.fitness < 70) return t('squad.injuryRiskLabels.high')
  if (player.fitness < 85) return t('squad.injuryRiskLabels.moderate')
  return t('squad.injuryRiskLabels.low')
}

function moraleTextClass(val: number): string {
  if (val >= 85) return 'text-primary'
  if (val >= 70) return 'text-on-surface'
  if (val >= 50) return 'text-tertiary-container'
  return 'text-error'
}

function moraleIcon(val: number): string {
  if (val >= 85) return 'sentiment_very_satisfied'
  if (val >= 70) return 'sentiment_satisfied'
  if (val >= 50) return 'sentiment_neutral'
  return 'sentiment_dissatisfied'
}

function moraleLevelLabel(val: number): string {
  if (val >= 95) return t('squad.moraleLevels.perfect')
  if (val >= 85) return t('squad.moraleLevels.excellent')
  if (val >= 75) return t('squad.moraleLevels.veryGood')
  if (val >= 65) return t('squad.moraleLevels.good')
  if (val >= 50) return t('squad.moraleLevels.unsettled')
  return t('squad.moraleLevels.poor')
}

function ratingBadgeClass(ovr: number): string {
  if (ovr >= 85) return 'bg-primary/20 text-primary border border-primary/30 font-bold'
  if (ovr >= 75) return 'bg-secondary/20 text-secondary border border-secondary/30 font-semibold'
  return 'bg-surface-container-high text-on-surface'
}

function attributeColorClass(val: number): string {
  if (val >= 85) return 'text-primary font-bold'
  if (val >= 75) return 'text-secondary font-semibold'
  if (val >= 65) return 'text-on-surface'
  return 'text-outline'
}

/** Season in progress, or the last one until the first match of the next. */
const lastSeason = computed(() =>
  props.players.reduce(
    (last, player) =>
      (player.history ?? []).reduce((max, { seasonId }) => (seasonId > max ? seasonId : max), last),
    '',
  ),
)

function playerStats(player: Player) {
  const entries = (player.history ?? []).filter((entry) => entry.seasonId === lastSeason.value)
  return { ...sumHistory(entries), subs: 0 }
}

function navigateToPlayer(id: string): void {
  router.push({ name: 'player', params: { id } })
}
</script>
