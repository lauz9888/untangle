import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import {
  groupActiveTasksBySection,
  getCompletionFocusTarget,
  energyRank,
  isHiddenByEnergy,
  countHiddenByEnergy,
  visibleTasks,
} from '../../../src/composables/useBoardOrdering'
import type { Task } from '../../../src/composables/useTasks'

function makeTask(overrides: Partial<Task> & { id: number }): Task {
  return {
    name: `Task ${overrides.id}`,
    section: 'now',
    description: '',
    energyLevel: null,
    estimate: { days: 0, hours: 0, minutes: 0 },
    availableFrom: null,
    dueBy: null,
    subTasks: [],
    done: false,
    createdAt: overrides.id,
    updatedAt: overrides.id,
    ...overrides,
  }
}

describe('groupActiveTasksBySection', () => {
  it('returns empty now/next/later arrays for no tasks', () => {
    expect(groupActiveTasksBySection([])).toEqual({ now: [], next: [], later: [] })
  })

  it('excludes done tasks', () => {
    const result = groupActiveTasksBySection([
      makeTask({ id: 1, done: true }),
      makeTask({ id: 2, done: false }),
    ])
    expect(result.now.map((t) => t.id)).toEqual([2])
  })

  it('groups by section', () => {
    const result = groupActiveTasksBySection([
      makeTask({ id: 1, section: 'later' }),
      makeTask({ id: 2, section: 'now' }),
      makeTask({ id: 3, section: 'next' }),
    ])
    expect(result.now.map((t) => t.id)).toEqual([2])
    expect(result.next.map((t) => t.id)).toEqual([3])
    expect(result.later.map((t) => t.id)).toEqual([1])
  })

  it('sorts each group by createdAt ascending', () => {
    const result = groupActiveTasksBySection([
      makeTask({ id: 1, createdAt: 300 }),
      makeTask({ id: 2, createdAt: 100 }),
      makeTask({ id: 3, createdAt: 200 }),
    ])
    expect(result.now.map((t) => t.id)).toEqual([2, 3, 1])
  })

  it('does not modify the input array', () => {
    const input = [makeTask({ id: 1, createdAt: 300 }), makeTask({ id: 2, createdAt: 100 })]
    const snapshot = input.map((t) => t.id)
    groupActiveTasksBySection(input)
    expect(input.map((t) => t.id)).toEqual(snapshot)
  })
})

describe('getCompletionFocusTarget', () => {
  it('returns the next not-done task in the same section', () => {
    const tasks = [makeTask({ id: 1 }), makeTask({ id: 2 }), makeTask({ id: 3 })]
    expect(getCompletionFocusTarget(tasks, 1)).toEqual({ kind: 'task', id: 2 })
    expect(getCompletionFocusTarget(tasks, 2)).toEqual({ kind: 'task', id: 3 })
  })

  it('returns the previous task when the task is last', () => {
    const tasks = [makeTask({ id: 1 }), makeTask({ id: 2 }), makeTask({ id: 3 })]
    expect(getCompletionFocusTarget(tasks, 3)).toEqual({ kind: 'task', id: 2 })
  })

  it('returns the section target when it is the only task in its section', () => {
    const tasks = [makeTask({ id: 1, section: 'next' })]
    expect(getCompletionFocusTarget(tasks, 1)).toEqual({ kind: 'section', key: 'next' })
  })

  it('ignores tasks in other sections', () => {
    const tasks = [
      makeTask({ id: 1, section: 'now' }),
      makeTask({ id: 2, section: 'next' }),
      makeTask({ id: 3, section: 'later' }),
    ]
    expect(getCompletionFocusTarget(tasks, 1)).toEqual({ kind: 'section', key: 'now' })
  })

  it('skips done tasks when choosing the next task', () => {
    const tasks = [makeTask({ id: 1 }), makeTask({ id: 2, done: true }), makeTask({ id: 3 })]
    expect(getCompletionFocusTarget(tasks, 1)).toEqual({ kind: 'task', id: 3 })
  })

  it('skips done tasks when falling back to the previous task', () => {
    const tasks = [makeTask({ id: 1 }), makeTask({ id: 2, done: true }), makeTask({ id: 3 })]
    expect(getCompletionFocusTarget(tasks, 3)).toEqual({ kind: 'task', id: 1 })
  })

  it('orders by createdAt, not array order', () => {
    const tasks = [
      makeTask({ id: 1, createdAt: 300 }),
      makeTask({ id: 2, createdAt: 100 }),
      makeTask({ id: 3, createdAt: 200 }),
    ]
    expect(getCompletionFocusTarget(tasks, 2)).toEqual({ kind: 'task', id: 3 })
  })

  it('returns the section target for an already-done task', () => {
    const tasks = [
      makeTask({ id: 1, done: true, section: 'later' }),
      makeTask({ id: 2, section: 'later' }),
    ]
    expect(getCompletionFocusTarget(tasks, 1)).toEqual({ kind: 'section', key: 'later' })
  })

  it('returns null for an unknown id', () => {
    expect(getCompletionFocusTarget([makeTask({ id: 1 })], 99)).toBeNull()
  })

  it('is data-based: a mixed board gives the same answers regardless of any collapse state', () => {
    const tasks = [
      makeTask({ id: 1, section: 'now' }),
      makeTask({ id: 2, section: 'now' }),
      makeTask({ id: 3, section: 'next' }),
      makeTask({ id: 4, section: 'later', done: true }),
    ]
    expect(getCompletionFocusTarget(tasks, 1)).toEqual({ kind: 'task', id: 2 })
    expect(getCompletionFocusTarget(tasks, 3)).toEqual({ kind: 'section', key: 'next' })
  })
})

describe('energy filter helpers', () => {
  type Level = 'low' | 'medium' | 'high'
  const levels: (Level | null)[] = [null, 'low', 'medium', 'high']

  describe('energyRank', () => {
    it('[#260:REQ-001] ranks low < medium < high as 0, 1, 2', () => {
      expect(energyRank('low')).toBe(0)
      expect(energyRank('medium')).toBe(1)
      expect(energyRank('high')).toBe(2)
    })

    it.each([null, undefined, 'bogus', '', 5, 'LOW', {}])(
      '[#260:REQ-013] returns null for %j without throwing',
      (value) => {
        expect(energyRank(value)).toBeNull()
      }
    )
  })

  describe('isHiddenByEnergy matrix', () => {
    // selected x task -> hidden
    const expected: Record<string, boolean> = {
      'none/low': false,
      'none/medium': false,
      'none/high': false,
      'none/none': false,
      'low/low': false,
      'low/medium': true,
      'low/high': true,
      'low/none': false,
      'medium/low': false,
      'medium/medium': false,
      'medium/high': true,
      'medium/none': false,
      'high/low': false,
      'high/medium': false,
      'high/high': false,
      'high/none': false,
    }
    for (const selected of levels) {
      for (const taskLevel of levels) {
        const key = `${selected ?? 'none'}/${taskLevel ?? 'none'}`
        it(`[#260:REQ-001][#260:REQ-002][#260:REQ-003] selected ${selected ?? 'none'}, task ${taskLevel ?? 'none'} -> hidden ${expected[key]}`, () => {
          expect(isHiddenByEnergy({ energyLevel: taskLevel }, selected)).toBe(expected[key])
        })
      }
    }

    it('[#260:REQ-013] a task with an unknown stored energyLevel is never hidden', () => {
      const bogus = { energyLevel: 'bogus' } as unknown as Pick<Task, 'energyLevel'>
      for (const selected of levels) {
        expect(isHiddenByEnergy(bogus, selected)).toBe(false)
      }
    })
  })

  describe('countHiddenByEnergy', () => {
    it('[#260:REQ-007] counts only active (not done) tasks above the selected level', () => {
      const tasks = [
        makeTask({ id: 1, energyLevel: 'medium' }),
        makeTask({ id: 2, energyLevel: 'high' }),
        makeTask({ id: 3, energyLevel: 'high', done: true }),
        makeTask({ id: 4, energyLevel: 'low' }),
        makeTask({ id: 5, energyLevel: null }),
      ]
      expect(countHiddenByEnergy(tasks, 'low')).toBe(2)
      expect(countHiddenByEnergy(tasks, 'medium')).toBe(1)
      expect(countHiddenByEnergy(tasks, 'high')).toBe(0)
    })

    it('[#260:REQ-003] is 0 when no level is selected', () => {
      const tasks = [makeTask({ id: 1, energyLevel: 'high' })]
      expect(countHiddenByEnergy(tasks, null)).toBe(0)
    })
  })

  describe('visibleTasks', () => {
    const tasks = [
      makeTask({ id: 1, energyLevel: 'high' }),
      makeTask({ id: 2, energyLevel: 'low' }),
      makeTask({ id: 3, energyLevel: null }),
      makeTask({ id: 4, energyLevel: 'medium' }),
    ]

    it('[#260:REQ-001][#260:REQ-002] with Low selected and not revealed keeps only low and no-energy tasks, in order', () => {
      const result = visibleTasks(tasks, { selectedLevel: 'low', revealed: false })
      expect(result.map((t) => t.id)).toEqual([2, 3])
    })

    it('[#260:REQ-006] when revealed returns every task in the original order', () => {
      const result = visibleTasks(tasks, { selectedLevel: 'low', revealed: true })
      expect(result.map((t) => t.id)).toEqual([1, 2, 3, 4])
    })

    it('[#260:REQ-004] does not mutate its input', () => {
      const input = tasks.map((t) => ({ ...t }))
      const snapshot = JSON.parse(JSON.stringify(input))
      visibleTasks(input, { selectedLevel: 'low', revealed: false })
      expect(input).toEqual(snapshot)
    })
  })

  describe('properties', () => {
    const energyArb = fc.constantFrom<Level | null>(null, 'low', 'medium', 'high')
    const taskListArb = fc.array(
      fc.record({
        id: fc.integer({ min: 1, max: 10_000 }),
        energyLevel: energyArb,
        done: fc.boolean(),
      }),
      { maxLength: 30 }
    )
    const toTasks = (rows: { id: number; energyLevel: Level | null; done: boolean }[]) =>
      rows.map((r, i) => makeTask({ ...r, id: i + 1, createdAt: i + 1 }))

    it('[#260:REQ-001][#260:REQ-002][#260:REQ-004] unrevealed visibleTasks is exactly the tasks not above the selected level, a non-reordered subsequence, without mutating input', () => {
      fc.assert(
        fc.property(taskListArb, energyArb, (rows, selected) => {
          const tasks = toTasks(rows)
          const snapshot = JSON.stringify(tasks)
          const result = visibleTasks(tasks, { selectedLevel: selected, revealed: false })
          const rank = (l: Level | null) =>
            l === null ? null : ['low', 'medium', 'high'].indexOf(l)
          const expectedIds = tasks
            .filter((t) => {
              const tr = rank(t.energyLevel)
              const sr = rank(selected)
              return !(tr !== null && sr !== null && tr > sr)
            })
            .map((t) => t.id)
          expect(result.map((t) => t.id)).toEqual(expectedIds)
          expect(JSON.stringify(tasks)).toBe(snapshot)
        })
      )
    })

    it('[#260:REQ-003] with no level or High selected, every task stays visible', () => {
      fc.assert(
        fc.property(taskListArb, fc.constantFrom<Level | null>(null, 'high'), (rows, selected) => {
          const tasks = toTasks(rows)
          const result = visibleTasks(tasks, { selectedLevel: selected, revealed: false })
          expect(result.map((t) => t.id)).toEqual(tasks.map((t) => t.id))
        })
      )
    })

    it('[#260:REQ-013] any energyLevel value outside the enum is never hidden and never throws', () => {
      const outside = fc
        .anything()
        .filter((v) => v !== 'low' && v !== 'medium' && v !== 'high' && v !== null)
      fc.assert(
        fc.property(outside, energyArb, (value, selected) => {
          const task = { energyLevel: value } as unknown as Pick<Task, 'energyLevel'>
          expect(isHiddenByEnergy(task, selected)).toBe(false)
        })
      )
    })
  })

  describe('getCompletionFocusTarget with visibility', () => {
    const visibility = { selectedLevel: 'low' as const, revealed: false }

    it('[#260:REQ-008] skips a hidden next neighbour and focuses the nearest visible next one', () => {
      const tasks = [
        makeTask({ id: 1, energyLevel: 'low' }),
        makeTask({ id: 2, energyLevel: 'high' }),
        makeTask({ id: 3, energyLevel: null }),
      ]
      expect(getCompletionFocusTarget(tasks, 1, visibility)).toEqual({ kind: 'task', id: 3 })
    })

    it('[#260:REQ-008] falls back to the nearest visible previous neighbour when no visible next exists', () => {
      const tasks = [
        makeTask({ id: 1, energyLevel: 'low' }),
        makeTask({ id: 2, energyLevel: 'low' }),
        makeTask({ id: 3, energyLevel: 'high' }),
      ]
      expect(getCompletionFocusTarget(tasks, 2, visibility)).toEqual({ kind: 'task', id: 1 })
    })

    it('[#260:REQ-008] falls back to the section heading when every neighbour is hidden', () => {
      const tasks = [
        makeTask({ id: 1, energyLevel: 'low' }),
        makeTask({ id: 2, energyLevel: 'high' }),
        makeTask({ id: 3, energyLevel: 'medium', section: 'next' }),
      ]
      expect(getCompletionFocusTarget(tasks, 1, visibility)).toEqual({
        kind: 'section',
        key: 'now',
      })
    })

    it('[#260:REQ-008] never returns a hidden task id', () => {
      const tasks = [
        makeTask({ id: 1, energyLevel: 'high' }),
        makeTask({ id: 2, energyLevel: 'high' }),
        makeTask({ id: 3, energyLevel: 'high' }),
      ]
      const target = getCompletionFocusTarget(tasks, 2, visibility)
      expect(target).toEqual({ kind: 'section', key: 'now' })
    })

    it('[#260:REQ-008] retains the completed task itself even when it would be hidden', () => {
      const tasks = [
        makeTask({ id: 1, energyLevel: 'high' }),
        makeTask({ id: 2, energyLevel: 'low' }),
      ]
      expect(getCompletionFocusTarget(tasks, 1, visibility)).toEqual({ kind: 'task', id: 2 })
    })

    it('[#260:REQ-006][#260:REQ-008] when revealed, hidden neighbours are valid targets', () => {
      const tasks = [
        makeTask({ id: 1, energyLevel: 'low' }),
        makeTask({ id: 2, energyLevel: 'high' }),
      ]
      expect(getCompletionFocusTarget(tasks, 1, { selectedLevel: 'low', revealed: true })).toEqual({
        kind: 'task',
        id: 2,
      })
    })

    it('[#260:REQ-008] omitting visibility keeps the existing behaviour', () => {
      const tasks = [
        makeTask({ id: 1, energyLevel: 'low' }),
        makeTask({ id: 2, energyLevel: 'high' }),
      ]
      expect(getCompletionFocusTarget(tasks, 1)).toEqual({ kind: 'task', id: 2 })
    })
  })
})
