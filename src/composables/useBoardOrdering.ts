import type { SectionKey } from './useSectionCollapse'
import type { Task } from './useTasks'
import { ENERGY_LEVEL_OPTIONS, type EnergyLevel } from './useEnergyLevel'

export interface EnergyVisibility {
  selectedLevel: EnergyLevel | null
  revealed: boolean
}

const ENERGY_ORDER: string[] = ENERGY_LEVEL_OPTIONS.map((o) => o.value)

/** Rank of a valid energy level (low < medium < high); anything else is null (treated as no energy). */
export function energyRank(value: unknown): number | null {
  if (typeof value !== 'string') return null
  const index = ENERGY_ORDER.indexOf(value)
  return index === -1 ? null : index
}

export function isHiddenByEnergy(
  task: Pick<Task, 'energyLevel'>,
  selectedLevel: EnergyLevel | null
): boolean {
  const selected = energyRank(selectedLevel)
  if (selected === null) return false
  const rank = energyRank(task.energyLevel)
  return rank !== null && rank > selected
}

export function countHiddenByEnergy(tasks: Task[], selectedLevel: EnergyLevel | null): number {
  let count = 0
  for (const task of tasks) {
    if (!task.done && isHiddenByEnergy(task, selectedLevel)) count++
  }
  return count
}

export function visibleTasks(tasks: Task[], visibility: EnergyVisibility): Task[] {
  if (visibility.revealed) return tasks
  return tasks.filter((t) => !isHiddenByEnergy(t, visibility.selectedLevel))
}

export type FocusTarget = { kind: 'task'; id: number } | { kind: 'section'; key: SectionKey }

export function groupActiveTasksBySection(tasks: Task[]): Record<SectionKey, Task[]> {
  const grouped: Record<SectionKey, Task[]> = { now: [], next: [], later: [] }
  for (const task of tasks) {
    if (!task.done) {
      grouped[task.section].push(task)
    }
  }
  for (const key of Object.keys(grouped) as SectionKey[]) {
    grouped[key].sort((a, b) => a.createdAt - b.createdAt)
  }
  return grouped
}

export function getCompletionFocusTarget(
  tasks: Task[],
  taskId: number,
  visibility?: EnergyVisibility
): FocusTarget | null {
  const task = tasks.find((t) => t.id === taskId)
  if (!task) {
    return null
  }
  let list = groupActiveTasksBySection(tasks)[task.section]
  if (visibility) {
    const shown = new Set(visibleTasks(list, visibility).map((t) => t.id))
    list = list.filter((t) => t.id === taskId || shown.has(t.id))
  }
  const index = list.findIndex((t) => t.id === taskId)
  if (index === -1) {
    return { kind: 'section', key: task.section }
  }
  const neighbour = list[index + 1] ?? list[index - 1]
  if (neighbour) {
    return { kind: 'task', id: neighbour.id }
  }
  return { kind: 'section', key: task.section }
}

/**
 * Intentionally unreachable: nothing may import or call this. It exists so the combined
 * coverage run has a statement every layer must report at zero hits (see
 * docs/adr/0009-coverage-method-v3-calibration-and-class-reconciliation.md).
 */
export function coverageCalibrationUnreachable(): number {
  return 0 // coverage-calibration-statement
}
