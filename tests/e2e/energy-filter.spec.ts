import type { Page } from '@playwright/test'
import { test, expect } from './coverage-fixture'
import {
  energyButton,
  addTaskButton,
  addTaskModal,
  taskDoneToggle,
  taskItem,
  taskOpenButton,
  taskDetailModal,
  completedButton,
  completedButtonAlways,
  completedPanel,
  completedRowCheckbox,
  makeTask,
  seedTasks,
  readTasks,
  TASKS_STORAGE_KEY,
  activeElementIsBody,
} from './helpers'

// energy-filter-tasks (#260). Display-only filter: tasks above the selected energy level are hidden
// from the board, with one global reveal control. Nothing here is persisted.

test.beforeEach(async ({ page }) => {
  await page.goto('./')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
})

function revealButton(page: Page) {
  return page.getByRole('button', { name: /higher-energy/ })
}

function energyStatus(page: Page) {
  return page.locator('.energy-filter [role="status"]')
}

function sectionHeading(page: Page, name: string) {
  return page.getByRole('heading', { name, level: 2, exact: true })
}

async function reloadWith(page: Page, tasks: Record<string, unknown>[]) {
  await seedTasks(page, tasks)
  await page.reload()
}

// Now: Low, Medium, High, no-energy. Next: Medium only. Later: High only.
const MIXED = () => [
  makeTask({ id: 1, name: 'Low now', section: 'now', energyLevel: 'low', createdAt: 1000 }),
  makeTask({ id: 2, name: 'Medium now', section: 'now', energyLevel: 'medium', createdAt: 2000 }),
  makeTask({ id: 3, name: 'High now', section: 'now', energyLevel: 'high', createdAt: 3000 }),
  makeTask({ id: 4, name: 'Plain now', section: 'now', energyLevel: null, createdAt: 4000 }),
  makeTask({ id: 5, name: 'Medium next', section: 'next', energyLevel: 'medium', createdAt: 5000 }),
  makeTask({ id: 6, name: 'High later', section: 'later', energyLevel: 'high', createdAt: 6000 }),
]

test('selecting Low hides Medium and High tasks in every section, and the control reveals and re-hides them [#260:REQ-001][#260:REQ-002][#260:REQ-006][#260:REQ-007][#260:REQ-021]', async ({
  page,
}) => {
  await reloadWith(page, MIXED())
  await expect(taskItem(page, 'High later')).toBeVisible()

  await energyButton(page, 'Low').click()

  await expect(taskItem(page, 'Low now')).toBeVisible()
  await expect(taskItem(page, 'Plain now')).toBeVisible()
  for (const name of ['Medium now', 'High now', 'Medium next', 'High later']) {
    await expect(taskItem(page, name)).toHaveCount(0)
  }
  await expect(revealButton(page)).toHaveCount(1)
  await expect(revealButton(page)).toHaveText('Show 4 higher-energy tasks')
  await expect(revealButton(page)).toHaveAttribute('aria-expanded', 'false')

  // Keyboard path: WebKit does not focus a button on mouse click, so focus explicitly.
  await revealButton(page).focus()
  await page.keyboard.press('Enter')
  for (const t of MIXED()) await expect(taskItem(page, t.name as string)).toBeVisible()
  await expect(revealButton(page)).toHaveText('Hide 4 higher-energy tasks')
  await expect(revealButton(page)).toHaveAttribute('aria-expanded', 'true')
  await expect(revealButton(page)).toBeFocused()

  await revealButton(page).click()
  await expect(taskItem(page, 'High later')).toHaveCount(0)
  await expect(revealButton(page)).toHaveText('Show 4 higher-energy tasks')
})

test('Medium selected hides only High tasks; singular wording for one hidden task [#260:REQ-001][#260:REQ-007]', async ({
  page,
}) => {
  await reloadWith(page, [
    makeTask({ id: 1, name: 'Medium one', energyLevel: 'medium', createdAt: 1000 }),
    makeTask({ id: 2, name: 'High one', energyLevel: 'high', createdAt: 2000 }),
  ])
  await energyButton(page, 'Medium').click()

  await expect(taskItem(page, 'Medium one')).toBeVisible()
  await expect(taskItem(page, 'High one')).toHaveCount(0)
  await expect(revealButton(page)).toHaveText('Show 1 higher-energy task')
})

test('with no selection, after deselecting, and with High selected nothing is hidden and no control shows [#260:REQ-003][#260:REQ-001]', async ({
  page,
}) => {
  await reloadWith(page, MIXED())
  for (const t of MIXED()) await expect(taskItem(page, t.name as string)).toBeVisible()
  await expect(revealButton(page)).toHaveCount(0)

  await energyButton(page, 'Low').click()
  await expect(revealButton(page)).toHaveCount(1)
  await energyButton(page, 'Low').click()
  for (const t of MIXED()) await expect(taskItem(page, t.name as string)).toBeVisible()
  await expect(revealButton(page)).toHaveCount(0)

  await energyButton(page, 'High').click()
  for (const t of MIXED()) await expect(taskItem(page, t.name as string)).toBeVisible()
  await expect(revealButton(page)).toHaveCount(0)
})

test('hiding is display-only: stored tasks are unchanged and nothing persists across a reload [#260:REQ-004][#260:REQ-012]', async ({
  page,
}) => {
  await reloadWith(page, MIXED())
  const before = await page.evaluate((k) => localStorage.getItem(k), TASKS_STORAGE_KEY)

  await energyButton(page, 'Low').click()
  await revealButton(page).click()
  await energyButton(page, 'Medium').click()
  await energyButton(page, 'Low').click()

  const after = await page.evaluate((k) => localStorage.getItem(k), TASKS_STORAGE_KEY)
  expect(after).toBe(before)
  expect((await readTasks(page)).length).toBe(6)

  await page.reload()
  for (const t of MIXED()) await expect(taskItem(page, t.name as string)).toBeVisible()
  await expect(revealButton(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Low', exact: true })).toHaveAttribute(
    'aria-pressed',
    'false'
  )
})

test('changing the energy level re-hides revealed tasks, including to a level that hides nothing [#260:REQ-012]', async ({
  page,
}) => {
  await reloadWith(page, MIXED())
  await energyButton(page, 'Low').click()
  await revealButton(page).click()
  await expect(taskItem(page, 'High later')).toBeVisible()

  await energyButton(page, 'Medium').click()
  await expect(taskItem(page, 'High later')).toHaveCount(0)
  await expect(taskItem(page, 'Medium now')).toBeVisible()
  await expect(revealButton(page)).toHaveText('Show 2 higher-energy tasks')

  // Reveal, move to High (hides nothing) and back to Low: must start hidden again.
  await revealButton(page).click()
  await energyButton(page, 'High').click()
  await expect(revealButton(page)).toHaveCount(0)
  await energyButton(page, 'Low').click()
  await expect(taskItem(page, 'High later')).toHaveCount(0)
  await expect(revealButton(page)).toHaveText('Show 4 higher-energy tasks')
})

test('a task added above the selected level stays hidden and the count rises live [#260:REQ-005]', async ({
  page,
}) => {
  await reloadWith(page, [makeTask({ id: 1, name: 'Low one', energyLevel: 'low' })])
  await energyButton(page, 'Low').click()
  await expect(revealButton(page)).toHaveCount(0)

  await addTaskButton(page).click()
  const modal = addTaskModal(page)
  await modal.getByLabel('Task name', { exact: true }).fill('Medium added')
  await modal.getByRole('button', { name: 'Medium', exact: true }).click()
  await modal.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(modal).toBeHidden()

  await expect(taskItem(page, 'Medium added')).toHaveCount(0)
  await expect(revealButton(page)).toHaveText('Show 1 higher-energy task')
})

test('editing a visible task up to High hides it on save and focus lands on the section heading [#260:REQ-005][#260:REQ-010]', async ({
  page,
}) => {
  await reloadWith(page, [makeTask({ id: 1, name: 'Low one', energyLevel: 'low' })])
  await energyButton(page, 'Low').click()

  await taskOpenButton(page, 'Low one').click()
  const modal = taskDetailModal(page)
  await modal.getByRole('button', { name: 'High', exact: true }).click()
  await modal.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(modal).toBeHidden()

  await expect(taskItem(page, 'Low one')).toHaveCount(0)
  await expect(revealButton(page)).toHaveText('Show 1 higher-energy task')
  await expect(sectionHeading(page, 'Now')).toBeFocused()
})

test('un-completing a task above the level returns it hidden and the Completed count is unaffected [#260:REQ-005][#260:REQ-009]', async ({
  page,
}) => {
  await reloadWith(page, [
    makeTask({ id: 1, name: 'Low one', energyLevel: 'low', createdAt: 1000 }),
    makeTask({ id: 2, name: 'High done', energyLevel: 'high', done: true, createdAt: 2000 }),
  ])
  await energyButton(page, 'Low').click()
  await expect(completedButton(page)).toHaveText('Completed (1)')
  await expect(revealButton(page)).toHaveCount(0)

  await completedButton(page).click()
  await expect(completedPanel(page)).toBeVisible()
  await completedRowCheckbox(page, 'High done').click()
  await page.keyboard.press('Escape')
  await expect(completedPanel(page)).toBeHidden()

  await expect(taskItem(page, 'High done')).toHaveCount(0)
  await expect(revealButton(page)).toHaveText('Show 1 higher-energy task')
  await expect(completedButtonAlways(page)).toHaveText('Completed (0)')
})

test('completing a task whose next neighbour is hidden moves focus to the nearest visible neighbour [#260:REQ-008]', async ({
  page,
}) => {
  await reloadWith(page, [
    makeTask({ id: 1, name: 'First low', energyLevel: 'low', createdAt: 1000 }),
    makeTask({ id: 2, name: 'Second low', energyLevel: 'low', createdAt: 2000 }),
    makeTask({ id: 3, name: 'Third high', energyLevel: 'high', createdAt: 3000 }),
  ])
  await energyButton(page, 'Low').click()

  await taskDoneToggle(page, 'Second low').click()
  await expect(taskItem(page, 'Second low')).toHaveCount(0)
  await expect(taskOpenButton(page, 'First low')).toBeFocused()
})

test('completing the last visible task whose neighbours are hidden focuses the section heading, not body [#260:REQ-008]', async ({
  page,
}) => {
  await reloadWith(page, [
    makeTask({ id: 1, name: 'Only low', energyLevel: 'low', createdAt: 1000 }),
    makeTask({ id: 2, name: 'Hidden high', energyLevel: 'high', createdAt: 2000 }),
  ])
  await energyButton(page, 'Low').click()

  await taskDoneToggle(page, 'Only low').click()
  await expect(taskItem(page, 'Only low')).toHaveCount(0)
  await expect(sectionHeading(page, 'Now')).toBeFocused()
  expect(await activeElementIsBody(page)).toBe(false)
})

test('a section whose tasks are all hidden shows a message that clears on reveal; an empty section shows none [#260:REQ-011]', async ({
  page,
}) => {
  await reloadWith(page, [
    makeTask({ id: 1, name: 'Low now', section: 'now', energyLevel: 'low' }),
    makeTask({ id: 2, name: 'High next', section: 'next', energyLevel: 'high' }),
  ])
  await energyButton(page, 'Low').click()

  const message = 'Tasks hidden by energy level'
  await expect(page.locator('#section-next-content').getByText(message)).toBeVisible()
  await expect(page.locator('#section-now-content').getByText(message)).toHaveCount(0)
  await expect(page.locator('#section-later-content').getByText(message)).toHaveCount(0)

  await revealButton(page).click()
  await expect(page.getByText(message)).toHaveCount(0)
  await expect(taskItem(page, 'High next')).toBeVisible()
})

test('there is exactly one reveal control and it sits outside every section [#260:REQ-021]', async ({
  page,
}) => {
  await reloadWith(page, MIXED())
  await energyButton(page, 'Low').click()

  await expect(revealButton(page)).toHaveCount(1)
  await expect(page.locator('section').getByRole('button', { name: /higher-energy/ })).toHaveCount(
    0
  )
})

test('the control is keyboard operable in tab order with a visible focus ring, and keeps focus [#260:REQ-014][#260:REQ-015][#260:REQ-017]', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Keyboard Tab order and focus ring are desktop interactions')
  await reloadWith(page, MIXED())
  await energyButton(page, 'Low').click()

  const button = revealButton(page)
  await expect(button).toHaveAttribute('type', 'button')
  await expect(button).toHaveAttribute('aria-controls', 'now-next-later-board')

  // Tab from the last header control (Completed) lands on the reveal control.
  await completedButtonAlways(page).focus()
  await page.keyboard.press('Tab')
  await expect(button).toBeFocused()

  const ring = await button.evaluate((el) => {
    const s = getComputedStyle(el)
    return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) }
  })
  expect(ring.style).not.toBe('none')
  expect(ring.width).toBeGreaterThanOrEqual(2)

  await page.keyboard.press('Enter')
  await expect(button).toHaveText('Hide 4 higher-energy tasks')
  await expect(button).toBeFocused()
  await page.keyboard.press('Space')
  await expect(button).toHaveText('Show 4 higher-energy tasks')
  await expect(button).toBeFocused()
})

test('a polite status region announces the hidden count on change without moving focus [#260:REQ-016]', async ({
  page,
}) => {
  await reloadWith(page, MIXED())
  await expect(energyStatus(page)).toHaveCount(1)
  await expect(energyStatus(page)).toHaveText('')

  await energyButton(page, 'Low').focus()
  await page.keyboard.press('Enter')
  await expect(energyStatus(page)).toHaveText('4 tasks hidden by energy level')
  await expect(energyButton(page, 'Low')).toBeFocused()

  await energyButton(page, 'Medium').click()
  await expect(energyStatus(page)).toHaveText('2 tasks hidden by energy level')

  await energyButton(page, 'High').click()
  await expect(energyStatus(page)).toHaveText('No tasks hidden by energy level')
})

test.describe('mobile viewport (375x812)', () => {
  test.use({ viewport: { width: 375, height: 812 } })

  test('control fits the viewport with no horizontal scroll and a 44px tap target [#260:REQ-019]', async ({
    page,
  }) => {
    await reloadWith(page, MIXED())
    await energyButton(page, 'Low').click()

    const button = revealButton(page)
    await expect(button).toBeVisible()
    const box = (await button.boundingBox())!
    expect(box.height).toBeGreaterThanOrEqual(44)
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(375)

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    )
    expect(overflow).toBe(false)
  })

  test('a collapsed section stays collapsed through filter changes [#260:REQ-020]', async ({
    page,
  }) => {
    await reloadWith(page, MIXED())
    const toggle = page.getByRole('button', { name: /^(Collapse|Expand) Next$/ })
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')

    await energyButton(page, 'Low').click()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await revealButton(page).click()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByRole('button', { name: /^(Collapse|Expand) Now$/ })).toHaveAttribute(
      'aria-expanded',
      'true'
    )
  })

  test('the control works by tap on touch devices [#260:REQ-019]', async ({ page, hasTouch }) => {
    test.skip(!hasTouch, 'Tap needs a touch-enabled project')
    await reloadWith(page, MIXED())
    await energyButton(page, 'Low').tap()
    await revealButton(page).tap()
    await expect(taskItem(page, 'High later')).toBeVisible()
    await revealButton(page).tap()
    await expect(taskItem(page, 'High later')).toHaveCount(0)
  })
})

test('on desktop the control does not overlap the header or the board [#260:REQ-019]', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Desktop layout (>640px) only')
  await reloadWith(page, MIXED())
  await energyButton(page, 'Low').click()

  const b = (await revealButton(page).boundingBox())!
  const header = (await page.locator('#app-header').boundingBox())!
  const board = (await page.locator('#now-next-later-board').boundingBox())!
  const overlaps = (a: typeof b, c: typeof b) =>
    !(
      a.x + a.width <= c.x ||
      c.x + c.width <= a.x ||
      a.y + a.height <= c.y ||
      c.y + c.height <= a.y
    )
  expect(overlaps(b, header)).toBe(false)
  expect(overlaps(b, board)).toBe(false)
})
