import { computed, effectScope, ref, watch, type ComputedRef, type Ref } from 'vue'
import { useTasks } from './useTasks'
import { useEnergyLevel } from './useEnergyLevel'
import { countHiddenByEnergy, type EnergyVisibility } from './useBoardOrdering'

export interface EnergyFilter {
  hiddenCount: ComputedRef<number>
  isRevealed: Readonly<Ref<boolean>>
  visibility: ComputedRef<EnergyVisibility>
  toggleReveal: () => void
}

let api: EnergyFilter | null = null

function build(): EnergyFilter {
  const { tasks } = useTasks()
  const { selectedLevel } = useEnergyLevel()
  const revealed = ref(false)

  const hiddenCount = computed(() => countHiddenByEnergy(tasks.value, selectedLevel.value))
  const visibility = computed<EnergyVisibility>(() => ({
    selectedLevel: selectedLevel.value,
    revealed: revealed.value,
  }))

  // Sync flush: no render may observe stale reveal state (REQ-012).
  watch(
    selectedLevel,
    () => {
      revealed.value = false
    },
    { flush: 'sync' }
  )
  watch(
    hiddenCount,
    (n) => {
      if (n === 0) revealed.value = false
    },
    { flush: 'sync' }
  )

  function toggleReveal() {
    if (hiddenCount.value === 0) return
    revealed.value = !revealed.value
  }

  return { hiddenCount, isRevealed: revealed, visibility, toggleReveal }
}

/**
 * Session-only reveal state for the energy filter (ADR 0012). Lazily built on first call inside a
 * detached effect scope, so the watchers/computeds outlive whichever component called first.
 */
export function useEnergyFilter(): EnergyFilter {
  if (!api) {
    api = effectScope(true).run(build)!
  }
  return api
}
