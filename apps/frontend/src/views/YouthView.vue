<template>
  <PageShell>
    <div class="head">
      <h1 class="page-title">{{ t('youth.title') }}</h1>
      <BasePill>{{ t('youth.academyLevel', { level: youthStore.academyLevel }) }}</BasePill>
    </div>

    <div v-if="youthStore.isLoading" class="muted center">{{ t('common.loading') }}</div>

    <div v-else-if="youthStore.youthPlayers.length === 0" class="empty">
      <p class="muted">{{ t('youth.empty') }}</p>
    </div>

    <div v-else class="grid">
      <article v-for="p in youthStore.youthPlayers" :key="p.id" class="youth-card">
        <PlayerPhoto :player-id="p.id" :name="p.name" :size="72" />
        <h3 class="name">{{ p.name }}</h3>
        <span class="pos">{{ p.positions[0]?.code ?? '—' }} • {{ p.age }}</span>
        <span class="pot">{{ t('youth.potential', { value: p.hidden.potential }) }}</span>
        <BaseButton variant="accent" radius="control" @click="youthStore.promotePlayer(p.id)">
          {{ t('youth.promote') }}
        </BaseButton>
        <BaseButton variant="ghost" radius="control" @click="youthStore.releaseYouthPlayer(p.id)">
          {{ t('common.delete') }}
        </BaseButton>
      </article>
    </div>
  </PageShell>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useYouthStore } from '@/stores/useYouthStore'
import PageShell from '@/components/base/PageShell.vue'
import BasePill from '@/components/base/BasePill.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import PlayerPhoto from '@/components/app/PlayerPhoto.vue'

const { t } = useI18n()
const youthStore = useYouthStore()

onMounted(() => {
  youthStore.loadYouth()
})
</script>

<style scoped>
.head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.page-title {
  font-family: var(--font-display);
  font-size: 22px;
  font-weight: 500;
  color: var(--color-text);
  margin: 0;
}
.muted {
  color: var(--color-text-secondary);
  font-size: 12px;
}
.center,
.empty {
  text-align: center;
  padding: 48px 0;
}
.empty {
  border: 2px dashed var(--color-border);
  border-radius: var(--radius-card);
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: var(--spacing-sm);
}
.youth-card {
  display: grid;
  justify-items: center;
  gap: 8px;
  padding: var(--spacing-md);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
}
.name {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text);
  text-align: center;
}
.pos {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--color-text-secondary);
}
.pot {
  font-family: var(--font-display);
  font-size: 18px;
  font-weight: 600;
  color: var(--color-primary);
}
.youth-card :deep(button) {
  width: 100%;
}
</style>
