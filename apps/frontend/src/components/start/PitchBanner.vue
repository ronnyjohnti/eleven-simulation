<template>
  <section class="banner relative overflow-hidden rounded-xl p-6 lg:p-8 text-on-primary">
    <div class="pitch-lines" aria-hidden="true" />
    <div class="relative"><slot /></div>
  </section>
</template>

<style scoped>
.banner {
  background: var(--color-primary);
}
/* The centre circle and halfway line of a pitch */
.pitch-lines {
  --line: color-mix(in srgb, currentColor 16%, transparent);
  position: absolute;
  inset: 0;
  background:
    linear-gradient(var(--line), var(--line)) 62% 0 / 2px 100% no-repeat,
    radial-gradient(circle, transparent 108px, var(--line) 109px 111px, transparent 112px) 62% 50% /
      240px 240px no-repeat;
}
</style>
