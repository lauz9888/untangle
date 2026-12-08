import { Given, When, Then } from '@cucumber/cucumber'
import assert from 'node:assert/strict'
import type { EnergyWorld } from '../support/world'
import type { EnergyLevel } from '../../src/composables/useEnergyLevel'
import { groupActiveTasksBySection } from '../../src/composables/useBoardOrdering'
import { SECTION_DEFS, type SectionKey } from '../../src/composables/useSectionCollapse'

// Drives useTasks/useEnergyLevel/useEnergyFilter together (the same singletons the board
// and EnergyFilterToggle share). `useEnergyFilter` and `visibleTasks` do not exist yet, so
// they are loaded lazily with require() inside steps: only these scenarios fail (with the
// missing implementation), not the whole Cucumber run, and ts-node does not type-fail on them.

function keyForLabel(label: string): SectionKey {
  const def = SECTION_DEFS.find((d) => d.label === label)
  if (!def) throw new Error(`No Now/Next/Later section named "${label}"`)
  return def.key
}

function filter(): {
  hiddenCount: { value: number }
  isRevealed: { value: boolean }
  visibility: { value: { selectedLevel: EnergyLevel | null; revealed: boolean } }
  toggleReveal: () => void
} {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod = require('../../src/composables/useEnergyFilter')
  return mod.useEnergyFilter()
}

function visibleBoardNames(world: EnergyWorld): string[] {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const ordering = require('../../src/composables/useBoardOrdering')
  const grouped = groupActiveTasksBySection(world.tasks.tasks.value)
  const visibility = filter().visibility.value
  const names: string[] = []
  for (const key of ['now', 'next', 'later'] as const) {
    names.push(
      ...ordering.visibleTasks(grouped[key], visibility).map((t: { name: string }) => t.name)
    )
  }
  return names
}

function parseQuotedList(rawList: string): string[] {
  return rawList.split(',').map((entry) => entry.trim().replace(/^"|"$/g, ''))
}

let originalSnapshot: { name: string; section: string; energyLevel: unknown }[] = []

Given(
  'I have added a task named {string} to {string} with energy {string}',
  function (this: EnergyWorld, name: string, sectionLabel: string, level: string) {
    this.tasks.addTask({
      name,
      section: keyForLabel(sectionLabel),
      energyLevel: level as EnergyLevel,
    })
    originalSnapshot = this.tasks.tasks.value.map((t) => ({
      name: t.name,
      section: t.section,
      energyLevel: t.energyLevel,
    }))
  }
)

Given(
  'I have added a task named {string} to {string} with no energy level',
  function (this: EnergyWorld, name: string, sectionLabel: string) {
    this.tasks.addTask({ name, section: keyForLabel(sectionLabel), energyLevel: null })
    originalSnapshot = this.tasks.tasks.value.map((t) => ({
      name: t.name,
      section: t.section,
      energyLevel: t.energyLevel,
    }))
  }
)

When(
  'I add a task named {string} to {string} with energy {string}',
  function (this: EnergyWorld, name: string, sectionLabel: string, level: string) {
    this.tasks.addTask({
      name,
      section: keyForLabel(sectionLabel),
      energyLevel: level as EnergyLevel,
    })
    originalSnapshot = this.tasks.tasks.value.map((t) => ({
      name: t.name,
      section: t.section,
      energyLevel: t.energyLevel,
    }))
  }
)

When('I select the energy level {string}', function (this: EnergyWorld, level: string) {
  this.energy.selectLevel(level as EnergyLevel)
})

When('I reveal the higher-energy tasks', function () {
  filter().toggleReveal()
})

Then(/^the visible board tasks should be: (.+)$/, function (this: EnergyWorld, rawList: string) {
  assert.deepEqual([...visibleBoardNames(this)].sort(), parseQuotedList(rawList).sort())
})

Then('the energy filter hidden count should be {int}', function (expected: number) {
  assert.equal(filter().hiddenCount.value, expected)
})

Then('the higher-energy tasks should be revealed', function () {
  assert.equal(filter().isRevealed.value, true)
})

Then('the higher-energy tasks should not be revealed', function () {
  assert.equal(filter().isRevealed.value, false)
})

Then(
  'every task should still have its original energy level and section',
  function (this: EnergyWorld) {
    const actual = this.tasks.tasks.value.map((t) => ({
      name: t.name,
      section: t.section,
      energyLevel: t.energyLevel,
    }))
    assert.deepEqual(actual, originalSnapshot)
  }
)

Then(
  'the task {string} should be in the {string} section of the store, not done',
  function (this: EnergyWorld, name: string, sectionLabel: string) {
    const task = this.tasks.tasks.value.find((t) => t.name === name)
    assert.ok(task, `No task named "${name}"`)
    assert.equal(task!.section, keyForLabel(sectionLabel))
    assert.equal(task!.done, false)
  }
)
