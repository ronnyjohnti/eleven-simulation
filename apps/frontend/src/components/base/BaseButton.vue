<template>
  <button :type="type" :class="['base-button', `variant-${variant}`, `radius-${radius}`]" :disabled="disabled">
    <slot />
  </button>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    type?: 'button' | 'submit' | 'reset'
    variant?: 'primary' | 'accent' | 'ghost'
    radius?: 'control' | 'pill'
    disabled?: boolean
  }>(),
  {
    type: 'button',
    variant: 'primary',
    radius: 'control',
    disabled: false,
  },
)
</script>

<style scoped>
.base-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--spacing-xs);
  padding: 10px 18px;
  font-family: var(--font-body);
  font-size: 14px;
  font-weight: 500;
  line-height: 1;
  border: 1px solid transparent;
  cursor: pointer;
  transition:
    transform 150ms ease,
    box-shadow 150ms ease,
    opacity 150ms ease,
    background 150ms ease;
  user-select: none;
}
.base-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none !important;
}
.base-button.radius-control {
  border-radius: var(--radius-control);
}
.base-button.radius-pill {
  border-radius: var(--radius-pill);
}
.base-button.variant-primary {
  background: var(--color-primary);
  color: var(--color-on-primary);
  border-color: var(--color-primary);
}
.base-button.variant-accent {
  background: var(--color-accent);
  color: var(--color-on-primary);
  border-color: var(--color-accent);
}
.base-button.variant-ghost {
  background: var(--color-surface);
  color: var(--color-text);
  border-color: var(--color-border);
}
.base-button:not(:disabled):hover {
  transform: translateY(-1px);
  box-shadow: var(--shadow-lift);
}
.base-button:not(:disabled):active {
  transform: translateY(0);
}

@media (prefers-reduced-motion: reduce) {
  .base-button {
    transition: none;
  }
  .base-button:not(:disabled):hover {
    transform: none;
  }
}
</style>
