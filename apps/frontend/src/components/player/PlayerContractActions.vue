<template>
  <div class="flex flex-col gap-3 pt-3 border-t border-outline-variant/15">
    <div v-if="!renewing" class="flex flex-wrap items-center gap-2">
      <RowButton icon="history_edu" tone="primary" @click="openRenewal">
        {{ t('player.renewContract') }}
      </RowButton>
      <RowButton icon="person_remove" tone="danger" @click="releasing = true">
        {{ t('player.releasePlayer') }}
      </RowButton>
    </div>
    <form v-else class="flex flex-col gap-4" @submit.prevent="renew">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label class="flex flex-col min-w-0 gap-1.5 text-xs text-on-surface-variant">
          {{ t('transfers.salary') }} ({{ t('player.monthly') }})
          <MoneyInput v-model="wage" required :class="FIELD" />
        </label>
        <label class="flex flex-col min-w-0 gap-1.5 text-xs text-on-surface-variant">
          {{ t('player.contractYears') }}
          <select v-model.number="years" :class="FIELD">
            <option v-for="count in 5" :key="count" :value="count">{{ count }}</option>
          </select>
        </label>
      </div>
      <div class="flex gap-2">
        <RowButton type="submit" icon="check" tone="primary" :disabled="busy">
          {{ t('common.confirm') }}
        </RowButton>
        <RowButton icon="close" :disabled="busy" @click="renewing = false">
          {{ t('common.cancel') }}
        </RowButton>
      </div>
    </form>
    <p
      v-if="feedback"
      role="status"
      class="p-3 rounded-lg text-xs font-semibold"
      :class="feedback.isError ? 'bg-error/10 text-error' : 'bg-primary/10 text-primary'"
    >
      {{ feedback.text }}
    </p>
    <ConfirmDialog
      v-if="releasing"
      :title="t('player.releasePlayer')"
      :message="t('player.releaseConfirm')"
      :confirm-label="t('player.releaseAction')"
      :busy="busy"
      @cancel="releasing = false"
      @confirm="release"
    />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Player } from '@eleven/shared-types'
import ConfirmDialog from '@/components/app/ConfirmDialog.vue'
import MoneyInput from '@/components/app/MoneyInput.vue'
import RowButton from '@/components/app/RowButton.vue'
import { useSaveStore } from '@/stores/useSaveStore'
import { useTransferStore } from '@/stores/useTransferStore'
import { errorText, formatMonthlyWage, toMonthlyWage, toWeeklyWage } from '@/utils/gameText'

const FIELD =
  'w-full min-w-0 bg-surface-container-high border border-outline-variant/40 rounded-lg px-3 py-2 text-sm text-on-surface font-data-mono focus:border-primary focus:outline-none'

/** Renews or ends the contract of a player of the club. */
const props = defineProps<{ player: Player }>()
const emit = defineEmits<{ changed: [] }>()

const { t } = useI18n()
const router = useRouter()
const saveStore = useSaveStore()
const transferStore = useTransferStore()

const renewing = ref(false)
const releasing = ref(false)
const busy = ref(false)
const wage = ref(0)
const years = ref(2)
const feedback = ref<{ text: string; isError: boolean } | null>(null)

function openRenewal() {
  wage.value = Math.max(500, Math.round(toMonthlyWage(props.player.salary) * 1.1))
  years.value = 2
  feedback.value = null
  renewing.value = true
}

async function run(action: () => Promise<void>, failure: string) {
  busy.value = true
  feedback.value = null
  try {
    await action()
  } catch (cause) {
    feedback.value = { text: errorText(cause, failure), isError: true }
  } finally {
    busy.value = false
  }
}

const renew = () =>
  run(async () => {
    const answer = await transferStore.renewContract(
      props.player.id,
      toWeeklyWage(wage.value),
      years.value,
      saveStore.currentSave?.currentDate ?? '',
    )
    if (answer.accepted) {
      renewing.value = false
      feedback.value = { text: t('player.renewSuccess'), isError: false }
      emit('changed')
      return
    }
    const asked = answer.requestedSalary ? ` (${formatMonthlyWage(answer.requestedSalary)})` : ''
    feedback.value = { text: `${t('player.renewRejected')}${asked}`, isError: true }
  }, 'player.renewRejected')

const release = () =>
  run(async () => {
    try {
      await transferStore.releaseClubPlayer(props.player.id)
    } finally {
      releasing.value = false
    }
    await router.push({ name: 'squad' })
  }, 'player.releaseError')
</script>
