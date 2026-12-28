<template>
  <div class="flex flex-col gap-5">
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <KpiTile
        :label="t('finances.sponsorDeals.active')"
        icon="handshake"
        :value="active.length"
      />
      <KpiTile
        :label="t('finances.sponsorDeals.yearly')"
        icon="payments"
        :value="formatMoney(yearly)"
      />
      <KpiTile
        :label="t('finances.sponsorDeals.weekly')"
        icon="calendar_view_week"
        :value="formatMoney(yearly / WEEKS)"
      />
    </div>
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
      <SectionPanel :title="t('finances.sponsorDeals.title')" icon="handshake">
        <p v-if="active.length === 0" class="py-4 text-center text-xs text-on-surface-variant">
          {{ t('finances.sponsorDeals.none') }}
        </p>
        <SponsorRow v-for="sponsor in active" :key="sponsor.type" :sponsor="sponsor">
          <span class="text-xs text-on-surface-variant">
            {{ t('finances.sponsorDeals.until', { date: formatGameDate(sponsor.contractUntil) }) }}
          </span>
        </SponsorRow>
      </SectionPanel>
      <SectionPanel :title="t('finances.sponsorDeals.offers')" icon="mark_email_unread">
        <p v-if="offers.length === 0" class="py-4 text-center text-xs text-on-surface-variant">
          {{ t('finances.sponsorDeals.noOffers') }}
        </p>
        <SponsorRow v-for="{ offer, bonus } in offers" :key="offer.type" :sponsor="offer">
          <span class="text-xs text-on-surface-variant">
            {{ t('finances.sponsorDeals.until', { date: formatGameDate(offer.contractUntil) }) }} •
            {{ t('finances.sponsorDeals.bonus', { value: formatMoney(bonus) }) }}
          </span>
          <template #action>
            <BaseButton :disabled="busy" @click="$emit('sign', offer)">
              {{ t('finances.sponsorDeals.sign') }}
            </BaseButton>
          </template>
        </SponsorRow>
      </SectionPanel>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, Company, Sponsorship } from '@eleven/shared-types'
import { generateSponsorOffers, hashSeed, signSponsorDeal } from '@eleven/simulation-engine'
import BaseButton from '@/components/base/BaseButton.vue'
import KpiTile from '@/components/app/KpiTile.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'
import SponsorRow from './SponsorRow.vue'
import { isSponsorActive } from '@/utils/finances'
import { formatGameDate } from '@/utils/gameText'
import { formatMoney } from '@/utils/money'

const WEEKS = 52

const props = defineProps<{ club: Club; date: string; saveId: string; companies: Company[]; busy: boolean }>()

defineEmits<{ sign: [offer: Sponsorship] }>()

const { t } = useI18n()

const active = computed(() =>
  props.club.finances.sponsors.filter((sponsor) => isSponsorActive(sponsor, props.date)),
)
const yearly = computed(() => active.value.reduce((sum, sponsor) => sum + sponsor.value, 0))

/** An expired deal frees its place on the shirt for a new offer. */
const offers = computed(() => {
  const taken = new Set(active.value.map((sponsor) => sponsor.type))
  const seed = hashSeed(`${props.saveId}:${props.club.id}:sponsors`)
  return generateSponsorOffers(props.club, props.date, seed, props.companies)
    .filter((offer) => !taken.has(offer.type))
    .map((offer) => ({
      offer,
      bonus:
        signSponsorDeal(props.club, offer, props.date).finances.balance -
        props.club.finances.balance,
    }))
})
</script>
