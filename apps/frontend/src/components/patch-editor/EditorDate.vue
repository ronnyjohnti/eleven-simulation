<template>
  <label class="field">
    {{ label }}
    <input
      :value="date?.slice(0, 10)"
      type="date"
      @change="setDate(($event.target as HTMLInputElement).value)"
    />
  </label>
</template>

<script setup lang="ts">
defineProps<{ label: string }>()
const date = defineModel<string | undefined>({ required: true })

/** An emptied field keeps the date that it had. */
function setDate(day: string) {
  if (day) date.value = `${day}T00:00:00Z`
}
</script>

<style scoped src="./editor-fields.css"></style>
