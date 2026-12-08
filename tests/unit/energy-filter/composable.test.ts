import { describe, it, expect, beforeEach, vi } from 'vitest'
import { nextTick } from 'vue'

// Reveal/hidden-count state is a module-level singleton, so each test loads fresh modules. The
// real useTasks/useEnergyLevel run over jsdom's in-memory localStorage (the same convention the
// other composable.test.ts files follow).
const filterModulePath = '../../../src/composables/useEnergyFilter'

async function load() {
  const tasksMod = await import('../../../src/composables/useTasks')
  const energyMod = await import('../../../src/composables/useEnergyLevel')
  const filterMod = await import(filterModulePath)
  return {
    tasks: tasksMod.useTasks(),
    energy: energyMod.useEnergyLevel(),
    filter: filterMod.useEnergyFilter(),
    filterMod,
  }
}

type Loaded = Awaited<ReturnType<typeof load>>
type Level = 'low' | 'medium' | 'high' | null

function add(
  ctx: Loaded,
  name: string,
  energyLevel: Level,
  section: 'now' | 'next' | 'later' = 'now'
) {
  return ctx.tasks.addTask({ name, section, energyLevel })!
}

describe('useEnergyFilter', () => {
  beforeEach(() => {
    vi.resetModules()
    localStorage.clear()
  })

  it('[#260:REQ-012] starts un-revealed with nothing hidden', async () => {
    const { filter } = await load()
    expect(filter.isRevealed.value).toBe(false)
    expect(filter.hiddenCount.value).toBe(0)
    expect(filter.visibility.value).toEqual({ selectedLevel: null, revealed: false })
  })

  it('[#260:REQ-021] returns the same memoized object on every call', async () => {
    const { filter, filterMod } = await load()
    const again = filterMod.useEnergyFilter()
    expect(again).toBe(filter)
    expect(again.hiddenCount).toBe(filter.hiddenCount)
    expect(again.isRevealed).toBe(filter.isRevealed)
  })

  describe('hiddenCount', () => {
    it('[#260:REQ-001][#260:REQ-003][#260:REQ-007] counts active tasks above the selected level', async () => {
      const ctx = await load()
      add(ctx, 'L', 'low')
      add(ctx, 'M', 'medium')
      add(ctx, 'H', 'high')
      add(ctx, 'N', null)

      expect(ctx.filter.hiddenCount.value).toBe(0)
      ctx.energy.selectLevel('low')
      expect(ctx.filter.hiddenCount.value).toBe(2)
      ctx.energy.selectLevel('medium')
      expect(ctx.filter.hiddenCount.value).toBe(1)
      ctx.energy.selectLevel('high')
      expect(ctx.filter.hiddenCount.value).toBe(0)
    })

    it('[#260:REQ-007] does not count done tasks', async () => {
      const ctx = await load()
      const high = add(ctx, 'H', 'high')
      add(ctx, 'H2', 'high')
      ctx.energy.selectLevel('low')
      expect(ctx.filter.hiddenCount.value).toBe(2)
      ctx.tasks.toggleTaskDone(high.id)
      expect(ctx.filter.hiddenCount.value).toBe(1)
    })

    it('[#260:REQ-005] updates live on add, edit, un-complete and delete', async () => {
      const ctx = await load()
      ctx.energy.selectLevel('low')
      expect(ctx.filter.hiddenCount.value).toBe(0)

      const t = add(ctx, 'Medium', 'medium')
      expect(ctx.filter.hiddenCount.value).toBe(1)

      ctx.tasks.updateTask(t.id, { energyLevel: 'low' })
      expect(ctx.filter.hiddenCount.value).toBe(0)
      ctx.tasks.updateTask(t.id, { energyLevel: 'high' })
      expect(ctx.filter.hiddenCount.value).toBe(1)

      ctx.tasks.toggleTaskDone(t.id)
      expect(ctx.filter.hiddenCount.value).toBe(0)
      ctx.tasks.toggleTaskDone(t.id)
      expect(ctx.filter.hiddenCount.value).toBe(1)

      ctx.tasks.removeTask(t.id)
      expect(ctx.filter.hiddenCount.value).toBe(0)
    })

    it('[#260:REQ-007] counts tasks across all sections', async () => {
      const ctx = await load()
      add(ctx, 'A', 'high', 'now')
      add(ctx, 'B', 'high', 'next')
      add(ctx, 'C', 'medium', 'later')
      ctx.energy.selectLevel('low')
      expect(ctx.filter.hiddenCount.value).toBe(3)
    })
  })

  describe('toggleReveal', () => {
    it('[#260:REQ-006] reveals then re-hides', async () => {
      const ctx = await load()
      add(ctx, 'H', 'high')
      ctx.energy.selectLevel('low')

      ctx.filter.toggleReveal()
      expect(ctx.filter.isRevealed.value).toBe(true)
      expect(ctx.filter.visibility.value).toEqual({ selectedLevel: 'low', revealed: true })
      ctx.filter.toggleReveal()
      expect(ctx.filter.isRevealed.value).toBe(false)
    })

    it('[#260:REQ-003][#260:REQ-012] is a no-op when nothing is hidden', async () => {
      const ctx = await load()
      ctx.filter.toggleReveal()
      expect(ctx.filter.isRevealed.value).toBe(false)

      add(ctx, 'L', 'low')
      ctx.energy.selectLevel('low')
      ctx.filter.toggleReveal()
      expect(ctx.filter.isRevealed.value).toBe(false)
    })

    it('[#260:REQ-006] hiddenCount stays the same while revealed', async () => {
      const ctx = await load()
      add(ctx, 'H', 'high')
      add(ctx, 'M', 'medium')
      ctx.energy.selectLevel('low')
      ctx.filter.toggleReveal()
      expect(ctx.filter.hiddenCount.value).toBe(2)
    })
  })

  describe('reveal reset (critical)', () => {
    async function revealed() {
      const ctx = await load()
      add(ctx, 'M', 'medium')
      add(ctx, 'H', 'high')
      ctx.energy.selectLevel('low')
      ctx.filter.toggleReveal()
      expect(ctx.filter.isRevealed.value).toBe(true)
      return ctx
    }

    it('[#260:REQ-012] resets on a change from Low to Medium', async () => {
      const ctx = await revealed()
      ctx.energy.selectLevel('medium')
      expect(ctx.filter.isRevealed.value).toBe(false)
    })

    it('[#260:REQ-012] resets when the selection returns to none (second click)', async () => {
      const ctx = await revealed()
      ctx.energy.selectLevel('low')
      expect(ctx.energy.selectedLevel.value).toBeNull()
      expect(ctx.filter.isRevealed.value).toBe(false)
    })

    it('[#260:REQ-012] resets when moving to a level that hides nothing (High)', async () => {
      const ctx = await revealed()
      ctx.energy.selectLevel('high')
      expect(ctx.filter.isRevealed.value).toBe(false)
    })

    it('[#260:REQ-012] reset is synchronous (no stale revealed state observable after a tick-free change)', async () => {
      const ctx = await revealed()
      ctx.energy.selectLevel('medium')
      // No await: the state must already be reset.
      expect(ctx.filter.visibility.value.revealed).toBe(false)
    })

    it('[#260:REQ-012] a level change re-hides, so revealing again starts from hidden', async () => {
      const ctx = await revealed()
      ctx.energy.selectLevel('medium')
      expect(ctx.filter.hiddenCount.value).toBe(1)
      ctx.filter.toggleReveal()
      expect(ctx.filter.isRevealed.value).toBe(true)
    })

    it('[#260:REQ-012] is forgotten when the last hidden task is edited down', async () => {
      const ctx = await load()
      const h = add(ctx, 'H', 'high')
      ctx.energy.selectLevel('low')
      ctx.filter.toggleReveal()
      ctx.tasks.updateTask(h.id, { energyLevel: 'low' })
      expect(ctx.filter.hiddenCount.value).toBe(0)
      expect(ctx.filter.isRevealed.value).toBe(false)

      // A new above-level task starts hidden, not revealed.
      add(ctx, 'H2', 'high')
      expect(ctx.filter.hiddenCount.value).toBe(1)
      expect(ctx.filter.isRevealed.value).toBe(false)
    })

    it('[#260:REQ-012] is forgotten when the last hidden task is deleted or completed', async () => {
      const ctx = await load()
      const a = add(ctx, 'A', 'high')
      ctx.energy.selectLevel('low')
      ctx.filter.toggleReveal()
      ctx.tasks.removeTask(a.id)
      expect(ctx.filter.isRevealed.value).toBe(false)

      const b = add(ctx, 'B', 'high')
      ctx.filter.toggleReveal()
      expect(ctx.filter.isRevealed.value).toBe(true)
      ctx.tasks.toggleTaskDone(b.id)
      expect(ctx.filter.isRevealed.value).toBe(false)
      add(ctx, 'C', 'high')
      expect(ctx.filter.isRevealed.value).toBe(false)
    })

    it('[#260:REQ-012] stays revealed while the count is still above 0 after unrelated changes', async () => {
      const ctx = await revealed()
      add(ctx, 'Another high', 'high')
      await nextTick()
      expect(ctx.filter.isRevealed.value).toBe(true)
    })
  })
})
