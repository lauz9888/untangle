<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useEnergyFilter } from '../composables/useEnergyFilter'

const { hiddenCount, isRevealed, toggleReveal } = useEnergyFilter()

const buttonRef = ref<HTMLButtonElement | null>(null)
const announcement = ref('')

const label = computed(() => {
  const n = hiddenCount.value
  const noun = n === 1 ? 'task' : 'tasks'
  return `${isRevealed.value ? 'Hide' : 'Show'} ${n} higher-energy ${noun}`
})

watch(hiddenCount, (n) => {
  announcement.value =
    n === 0
      ? 'No tasks hidden by energy level'
      : `${n} ${n === 1 ? 'task' : 'tasks'} hidden by energy level`
})

// REQ-017: if the button unmounts while focused, move focus to the energy selector (never <body>).
let rescueFocus = false
watch(
  hiddenCount,
  (n) => {
    if (n === 0 && buttonRef.value && document.activeElement === buttonRef.value) {
      rescueFocus = true
      nextTick(() => {
        if (!rescueFocus) return
        rescueFocus = false
        const target =
          document.querySelector<HTMLElement>(
            '.energy-panel .energy-option[aria-pressed="true"]'
          ) ?? document.querySelector<HTMLElement>('.energy-panel .energy-option')
        target?.focus()
      })
    }
  },
  { flush: 'pre' }
)
</script>

<template>
  <div class="energy-filter">
    <button
      v-if="hiddenCount > 0"
      ref="buttonRef"
      type="button"
      class="energy-filter-button"
      :aria-expanded="isRevealed ? 'true' : 'false'"
      aria-controls="now-next-later-board"
      @click="toggleReveal"
    >
      {{ label }}
    </button>
    <div role="status" class="sr-only">{{ announcement }}</div>
  </div>
</template>

<style scoped>
.energy-filter {
  position: relative;
  display: flex;
  justify-content: flex-end;
  padding: 0 1.5rem;
}
.energy-filter-button {
  margin-top: 0.75rem;
  font:
    0.85rem system-ui,
    sans-serif;
  padding: 0.4rem 0.9rem;
  border: 1px solid #767676;
  border-radius: 999px;
  background: #fff;
  color: #1a1a1a;
  cursor: pointer;
}
.energy-filter-button:focus-visible {
  outline: 2px solid #1a1a1a;
  outline-offset: 2px;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
@media (max-width: 640px) {
  .energy-filter {
    justify-content: stretch;
  }
  .energy-filter-button {
    width: 100%;
    min-height: 44px;
    white-space: normal;
    text-align: center;
    box-sizing: border-box;
  }
}
</style>
