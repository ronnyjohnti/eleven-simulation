<template>
  <div class="bg-surface-container-lowest rounded-xl p-5 space-y-4 shadow-md border border-outline-variant/15">
    <!-- Header -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2.5">
        <span class="material-symbols-outlined text-secondary text-[22px]">mail</span>
        <span class="font-headline-sm text-base text-on-surface">
          Diretoria &amp; Comunicados Urgentes
        </span>
      </div>
      <div class="flex items-center gap-2">
        <span
          v-if="unreadCount > 0"
          class="px-2 py-0.5 rounded bg-error/15 text-error font-label-xs text-[10px] font-bold"
        >
          {{ unreadCount }} não {{ unreadCount === 1 ? 'lida' : 'lidas' }}
        </span>
        <button
          v-if="unreadCount > 0"
          type="button"
          class="font-label-xs text-[11px] text-secondary hover:underline cursor-pointer"
          @click="$emit('mark-all-read')"
        >
          Marcar lidas
        </button>
      </div>
    </div>

    <!-- Category Filter Pills -->
    <div class="flex flex-wrap items-center gap-1.5">
      <button
        v-for="cat in filterOptions"
        :key="cat.value"
        type="button"
        class="px-2.5 py-1 rounded-full font-label-xs text-[11px] transition-colors cursor-pointer"
        :class="
          selectedCategory === cat.value
            ? 'bg-primary text-on-primary font-bold'
            : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
        "
        @click="$emit('update:selectedCategory', cat.value)"
      >
        {{ cat.label }}
      </button>
    </div>

    <!-- Messages List -->
    <div v-if="messages.length === 0" class="py-8 text-center text-on-surface-variant text-sm">
      Nenhuma mensagem encontrada para este filtro.
    </div>

    <div v-else class="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
      <div
        v-for="msg in messages"
        :key="msg.id"
        class="p-3.5 rounded-xl bg-surface-container-low hover:bg-surface-container transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer border"
        :class="msg.read ? 'border-transparent' : 'border-primary/25'"
        @click="$emit('open', msg)"
      >
        <div class="flex items-start gap-3 min-w-0">
          <div
            class="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
            :class="iconStyle(msg.category).box"
          >
            <span class="material-symbols-outlined text-[18px]" :class="iconStyle(msg.category).text">
              {{ iconStyle(msg.category).icon }}
            </span>
          </div>
          <div class="flex flex-col min-w-0">
            <div class="flex items-center gap-2">
              <span
                v-if="!msg.read"
                class="w-2 h-2 rounded-full bg-primary shrink-0"
                title="Não lida"
              />
              <span class="font-headline-sm text-sm text-on-surface truncate">
                {{ msg.title }}
              </span>
            </div>
            <p class="font-body-sm text-xs text-on-surface-variant line-clamp-1 mt-0.5">
              {{ msg.subtitle }}
            </p>
            <div class="flex items-center gap-2 mt-1">
              <span class="font-label-xs text-[10px] text-outline uppercase">
                {{ categoryLabel(msg.category) }}
              </span>
              <span class="text-outline text-[10px]">•</span>
              <span class="font-data-mono text-[10px] text-outline">
                {{ formatDate(msg.date) }}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          class="px-3 py-1.5 rounded-lg font-label-md text-xs font-semibold shrink-0 transition-colors cursor-pointer self-end sm:self-center"
          :class="
            msg.options && !msg.selectedOptionId
              ? 'bg-primary text-on-primary hover:bg-primary-container'
              : 'bg-surface-container-highest text-on-surface hover:bg-surface-bright'
          "
          @click.stop="$emit('open', msg)"
        >
          {{ actionLabel(msg) }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { InboxCategory, InboxMessage } from '@eleven/shared-types'

interface Props {
  messages: InboxMessage[]
  selectedCategory: 'all' | InboxCategory
  unreadCount: number
}

defineProps<Props>()

defineEmits<{
  (e: 'open', msg: InboxMessage): void
  (e: 'mark-all-read'): void
  (e: 'update:selectedCategory', value: 'all' | InboxCategory): void
}>()

const filterOptions: Array<{ value: 'all' | InboxCategory; label: string }> = [
  { value: 'all', label: 'Todas' },
  { value: 'transfer', label: 'Mercado' },
  { value: 'match', label: 'Jogos' },
  { value: 'press', label: 'Imprensa' },
  { value: 'locker_room', label: 'Vestiário' },
  { value: 'medical', label: 'DM' },
  { value: 'finance', label: 'Finanças' },
  { value: 'scout', label: 'Scout' },
]

const CATEGORY_LABELS: Record<InboxCategory, string> = {
  match: 'JOGO',
  transfer: 'MERCADO',
  scout: 'SCOUT',
  medical: 'DM',
  youth: 'BASE',
  competition: 'COMPETIÇÃO',
  fifa: 'FIFA',
  finance: 'FINANÇAS',
  press: 'IMPRENSA',
  locker_room: 'VESTIÁRIO',
}

function categoryLabel(category: InboxCategory): string {
  return CATEGORY_LABELS[category] ?? category.toUpperCase()
}

function iconStyle(category: InboxCategory): { icon: string; box: string; text: string } {
  switch (category) {
    case 'transfer':
      return { icon: 'swap_horiz', box: 'bg-secondary/15', text: 'text-secondary' }
    case 'medical':
      return { icon: 'medical_services', box: 'bg-error/15', text: 'text-error' }
    case 'press':
      return { icon: 'record_voice_over', box: 'bg-tertiary-container/15', text: 'text-tertiary-container' }
    case 'finance':
      return { icon: 'payments', box: 'bg-primary/15', text: 'text-primary' }
    case 'scout':
      return { icon: 'radar', box: 'bg-secondary/15', text: 'text-secondary' }
    case 'locker_room':
      return { icon: 'forum', box: 'bg-tertiary-container/15', text: 'text-tertiary-container' }
    default:
      return { icon: 'notifications', box: 'bg-surface-container-high', text: 'text-primary' }
  }
}

function actionLabel(msg: InboxMessage): string {
  if (msg.options && msg.options.length > 0 && !msg.selectedOptionId) return 'Responder'
  if (msg.category === 'transfer') return 'Negociar'
  if (msg.category === 'medical') return 'Ver Laudo'
  return 'Abrir'
}

function formatDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10)
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
}
</script>
