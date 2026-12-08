import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'

// Integrated: the real useTasks / useEnergyLevel / useEnergyFilter / useCelebration run together
// over jsdom's real localStorage (the real storage boundary), with no mocks of our own modules.

const filterModulePath = '../../../src/composables/useEnergyFilter'
const tasksModulePath = '../../../src/composables/useTasks'
const energyModulePath = '../../../src/composables/useEnergyLevel'
const celebrationModulePath = '../../../src/composables/useCelebration'
const STORAGE_KEY = 'untangle:tasks'

let wrappers: VueWrapper[] = []

beforeEach(() => {
  vi.resetModules()
  localStorage.clear()
})

afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  vi.restoreAllMocks()
})

describe('energy filter over the real store and storage', () => {
  it('[#260:REQ-004][#260:REQ-012][#260:RISK-04] writes nothing to localStorage on level change, reveal toggle or reveal reset, and leaves the stored JSON byte-identical', async () => {
    const { useTasks } = await import(tasksModulePath)
    const { useEnergyLevel } = await import(energyModulePath)
    const { useEnergyFilter } = await import(filterModulePath)
    const tasks = useTasks()
    const energy = useEnergyLevel()
    tasks.addTask({ name: 'Low', section: 'now', energyLevel: 'low' })
    tasks.addTask({ name: 'High', section: 'next', energyLevel: 'high' })
    tasks.addTask({ name: 'Medium', section: 'later', energyLevel: 'medium' })
    const filter = useEnergyFilter()

    const before = localStorage.getItem(STORAGE_KEY)
    expect(before).not.toBeNull()
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    const removeItem = vi.spyOn(Storage.prototype, 'removeItem')

    energy.selectLevel('low')
    expect(filter.hiddenCount.value).toBe(2)
    filter.toggleReveal()
    expect(filter.isRevealed.value).toBe(true)
    filter.toggleReveal()
    filter.toggleReveal()
    energy.selectLevel('medium') // reset by level change
    expect(filter.isRevealed.value).toBe(false)
    energy.selectLevel('medium') // back to none
    energy.selectLevel('high')

    expect(setItem).not.toHaveBeenCalled()
    expect(removeItem).not.toHaveBeenCalled()
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before)
    expect(localStorage.length).toBe(1)
  })

  it('[#260:REQ-004] hidden tasks stay in the store with energyLevel, section, done and updatedAt untouched', async () => {
    const { useTasks } = await import(tasksModulePath)
    const { useEnergyLevel } = await import(energyModulePath)
    const { useEnergyFilter } = await import(filterModulePath)
    const tasks = useTasks()
    const energy = useEnergyLevel()
    const high = tasks.addTask({ name: 'High', section: 'next', energyLevel: 'high' })!
    const snapshot = JSON.stringify(tasks.tasks.value.find((t: { id: number }) => t.id === high.id))
    const filter = useEnergyFilter()

    energy.selectLevel('low')
    filter.toggleReveal()
    filter.toggleReveal()

    expect(tasks.tasks.value).toHaveLength(1)
    expect(JSON.stringify(tasks.tasks.value[0])).toBe(snapshot)
  })

  it('[#260:REQ-013] a stored task with an unknown energyLevel is treated as no energy: never counted as hidden, no throw', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        { id: 1, name: 'Bogus', section: 'now', energyLevel: 'bogus' },
        { id: 2, name: 'Numeric', section: 'now', energyLevel: 5 },
        { id: 3, name: 'Medium', section: 'now', energyLevel: 'medium' },
      ])
    )
    const { useEnergyLevel } = await import(energyModulePath)
    const { useEnergyFilter } = await import(filterModulePath)
    const { useTasks } = await import(tasksModulePath)
    const { isHiddenByEnergy } = await import('../../../src/composables/useBoardOrdering')
    expect(useTasks().tasks.value).toHaveLength(3)

    const energy = useEnergyLevel()
    const filter = useEnergyFilter()
    expect(() => energy.selectLevel('low')).not.toThrow()
    expect(filter.hiddenCount.value).toBe(1)
    for (const t of useTasks().tasks.value.filter((x: { id: number }) => x.id !== 3)) {
      expect(isHiddenByEnergy(t, 'low')).toBe(false)
    }
  })

  it('[#260:REQ-008][#260:RISK-06] completing a task whose next neighbour is hidden focuses the nearest visible one', async () => {
    const { useTasks } = await import(tasksModulePath)
    const { useEnergyLevel } = await import(energyModulePath)
    const { useCelebration } = await import(celebrationModulePath)
    const tasks = useTasks()
    const energy = useEnergyLevel()
    const a = tasks.addTask({ name: 'A', section: 'now', energyLevel: 'low' })!
    tasks.addTask({ name: 'B hidden', section: 'now', energyLevel: 'high' })
    const c = tasks.addTask({ name: 'C visible', section: 'now', energyLevel: null })!
    energy.selectLevel('low')

    const celebration = useCelebration()
    celebration.toggleTaskDoneWithCelebration(a.id)
    expect(celebration.consumeCompletionFocusTarget()).toEqual({ kind: 'task', id: c.id })
  })

  it('[#260:REQ-008][#260:RISK-06] falls back to the section heading when every other task in the section is hidden', async () => {
    const { useTasks } = await import(tasksModulePath)
    const { useEnergyLevel } = await import(energyModulePath)
    const { useCelebration } = await import(celebrationModulePath)
    const tasks = useTasks()
    const energy = useEnergyLevel()
    const a = tasks.addTask({ name: 'A', section: 'now', energyLevel: 'low' })!
    tasks.addTask({ name: 'B hidden', section: 'now', energyLevel: 'high' })
    energy.selectLevel('low')

    const celebration = useCelebration()
    celebration.toggleTaskDoneWithCelebration(a.id)
    expect(celebration.consumeCompletionFocusTarget()).toEqual({ kind: 'section', key: 'now' })
  })

  it('[#260:REQ-008][#260:REQ-006] when revealed, a hidden neighbour is a valid completion focus target', async () => {
    const { useTasks } = await import(tasksModulePath)
    const { useEnergyLevel } = await import(energyModulePath)
    const { useEnergyFilter } = await import(filterModulePath)
    const { useCelebration } = await import(celebrationModulePath)
    const tasks = useTasks()
    const energy = useEnergyLevel()
    const a = tasks.addTask({ name: 'A', section: 'now', energyLevel: 'low' })!
    const b = tasks.addTask({ name: 'B', section: 'now', energyLevel: 'high' })!
    energy.selectLevel('low')
    useEnergyFilter().toggleReveal()

    const celebration = useCelebration()
    celebration.toggleTaskDoneWithCelebration(a.id)
    expect(celebration.consumeCompletionFocusTarget()).toEqual({ kind: 'task', id: b.id })
  })
})

describe('detached effect scope (first caller unmounts)', () => {
  async function setup() {
    const { useTasks } = await import(tasksModulePath)
    const { useEnergyLevel } = await import(energyModulePath)
    const tasks = useTasks()
    const energy = useEnergyLevel()
    const filterModule = await import(filterModulePath)

    let captured: ReturnType<typeof filterModule.useEnergyFilter> | null = null
    const Consumer = defineComponent({
      setup() {
        captured = filterModule.useEnergyFilter()
        return () => h('div')
      },
    })
    const first = mount(Consumer)
    wrappers.push(first)
    return { tasks, energy, filterModule, first, getFilter: () => captured! }
  }

  it('[#260:RISK-02][#260:RISK-03][#260:REQ-012] reveal still resets on a level change after the first caller component unmounts', async () => {
    const { tasks, energy, first, getFilter } = await setup()
    tasks.addTask({ name: 'M', section: 'now', energyLevel: 'medium' })
    tasks.addTask({ name: 'H', section: 'now', energyLevel: 'high' })
    energy.selectLevel('low')
    getFilter().toggleReveal()
    expect(getFilter().isRevealed.value).toBe(true)

    first.unmount()
    wrappers = wrappers.filter((w) => w !== first)

    energy.selectLevel('medium')
    expect(getFilter().isRevealed.value).toBe(false)
    expect(getFilter().hiddenCount.value).toBe(1)
  })

  it('[#260:RISK-02][#260:RISK-03][#260:REQ-012] hiddenCount still updates and reveal still resets at count 0 after the first caller unmounts', async () => {
    const { tasks, energy, first, getFilter } = await setup()
    const h1 = tasks.addTask({ name: 'H', section: 'now', energyLevel: 'high' })!
    energy.selectLevel('low')
    getFilter().toggleReveal()

    first.unmount()
    wrappers = wrappers.filter((w) => w !== first)

    tasks.addTask({ name: 'H2', section: 'now', energyLevel: 'high' })
    expect(getFilter().hiddenCount.value).toBe(2)
    tasks.removeTask(h1.id)
    expect(getFilter().hiddenCount.value).toBe(1)
    const remaining = tasks.tasks.value[0]
    tasks.updateTask(remaining.id, { energyLevel: 'low' })
    expect(getFilter().hiddenCount.value).toBe(0)
    expect(getFilter().isRevealed.value).toBe(false)
  })

  it('[#260:RISK-02] a second consumer mounted afterwards sees the same live state', async () => {
    const { tasks, energy, filterModule, first, getFilter } = await setup()
    tasks.addTask({ name: 'H', section: 'now', energyLevel: 'high' })
    first.unmount()
    wrappers = wrappers.filter((w) => w !== first)

    let second: ReturnType<typeof filterModule.useEnergyFilter> | null = null
    const Second = defineComponent({
      setup() {
        second = filterModule.useEnergyFilter()
        return () => h('div')
      },
    })
    wrappers.push(mount(Second))
    energy.selectLevel('low')

    expect(second).toBe(getFilter())
    expect(second!.hiddenCount.value).toBe(1)
    second!.toggleReveal()
    expect(getFilter().isRevealed.value).toBe(true)
  })
})
