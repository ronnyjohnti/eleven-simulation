<template>
  <div class="flex flex-col gap-5">
    <EditorDetailHeader
      :id="club.id"
      :name="club.name"
      once
      @back="$emit('back')"
      @remove="$emit('remove')"
    >
      <template #icon>
        <EditorImage type="club" :image-id="club.id" :name="club.name" :size="44" />
      </template>
    </EditorDetailHeader>
    <TabsNav v-model="tab" :tabs="tabs" />

    <EditorClubGeneral v-if="tab === 'general'" :club="club" @renamed="$emit('renamed', $event)" />
    <PlayersPanel v-else-if="tab === 'squad'" :club="club" />
    <EditorClubStadiums v-else-if="tab === 'stadiums'" :club="club" />
    <EditorClubFinances v-else-if="tab === 'finances'" :club="club" />
    <EditorClubSponsors v-else-if="tab === 'sponsors'" :club="club" />
    <EditorClubTitles v-else-if="tab === 'titles'" :club="club" />
    <EditorClubStructure v-else :club="club" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import TabsNav from '@/components/app/TabsNav.vue'
import { usePatchEditorContext, type EditorClub } from '@/composables/usePatchEditor'
import EditorClubFinances from './EditorClubFinances.vue'
import EditorClubGeneral from './EditorClubGeneral.vue'
import EditorClubSponsors from './EditorClubSponsors.vue'
import EditorClubStadiums from './EditorClubStadiums.vue'
import EditorClubStructure from './EditorClubStructure.vue'
import EditorClubTitles from './EditorClubTitles.vue'
import EditorDetailHeader from './EditorDetailHeader.vue'
import EditorImage from './EditorImage.vue'
import PlayersPanel from './PlayersPanel.vue'

const props = defineProps<{ club: EditorClub }>()
defineEmits<{ back: []; remove: []; renamed: [id: string] }>()

const { t } = useI18n()
const { players } = usePatchEditorContext()

type Tab = 'general' | 'squad' | 'stadiums' | 'finances' | 'sponsors' | 'titles' | 'structure'
const tab = ref<Tab>('general')

const tabs = computed(() => {
  const squad = players.value.filter(({ clubId }) => clubId === props.club.id).length
  const item = (id: Tab, icon: string, label: string, count?: number) => ({
    id,
    icon,
    label: count === undefined ? label : `${label} (${count})`,
  })
  return [
    item('general', 'info', t('patchEditor.tabs.general')),
    item('squad', 'groups', t('patchEditor.tabs.players'), squad),
    item('stadiums', 'stadium', t('patchEditor.tabs.stadiums')),
    item('finances', 'payments', t('patchEditor.clubTabs.finances')),
    item('sponsors', 'handshake', t('patchEditor.clubTabs.sponsors')),
    item('titles', 'emoji_events', t('patchEditor.clubs.trophies'), props.club.trophies?.length ?? 0),
    item('structure', 'fitness_center', t('patchEditor.clubTabs.structure')),
  ]
})
</script>
