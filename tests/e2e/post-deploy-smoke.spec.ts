import { test, expect } from './coverage-fixture'
import {
  addTaskButton,
  addTaskModal,
  completedButton,
  completedRowButton,
  energyButton,
  makeTask,
  seedTasks,
  sectionContent,
  taskDoneToggle,
  taskItem,
} from './helpers'

// Post-deploy smoke flows (workflow-required-test-coverage, #227). Each runs against the live
// site via `npm run test:smoke` (BASE_URL), so they use relative URLs only, touch only the
// visitor's own browser localStorage, and clear it before and after.

// Derived from helpers to keep this file's only Playwright import the coverage fixture.
type Page = Parameters<typeof addTaskButton>[0]

async function clearStorage(page: Page) {
  await page.evaluate(() => localStorage.clear())
}

test.beforeEach(async ({ page }) => {
  await page.goto('./')
  await clearStorage(page)
  await page.reload()
})

test.afterEach(async ({ page }) => {
  try {
    await clearStorage(page)
  } catch {
    // A failed page must not mask the real failure.
  }
})

async function addTask(page: Page, name: string) {
  await addTaskButton(page).click()
  const modal = addTaskModal(page)
  await modal.getByLabel('Task name', { exact: true }).fill(name)
  await modal.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(modal).toBeHidden()
}

test('@smoke app loads, shows the heading and three sections, with no console or page errors [#227:REQ-002]', async ({
  page,
}) => {
  const consoleErrors: string[] = []
  const pageErrors: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })
  page.on('pageerror', (err) => pageErrors.push(err.message))

  await page.goto('./')

  await expect(page.getByRole('heading', { name: 'Untangle' })).toBeVisible()
  for (const name of ['Now', 'Next', 'Later']) {
    await expect(page.getByRole('heading', { name, level: 2, exact: true })).toBeVisible()
  }
  expect(consoleErrors).toEqual([])
  expect(pageErrors).toEqual([])
})

test('@smoke adding a task shows it in Now and it survives a reload [#227:REQ-002]', async ({
  page,
}) => {
  const name = 'Smoke add task'
  await addTask(page, name)
  await expect(taskItem(page, name)).toBeVisible()
  await expect(sectionContent(page, 'now').getByText(name)).toBeVisible()

  await page.reload()

  await expect(sectionContent(page, 'now').getByText(name)).toBeVisible()
})

test('@smoke completing a task removes it from the board, lists it as Completed, and survives a reload [#227:REQ-002]', async ({
  page,
}) => {
  const name = 'Smoke complete task'
  await addTask(page, name)
  await expect(taskItem(page, name)).toBeVisible()

  await taskDoneToggle(page, name).click()

  await expect(taskItem(page, name)).toHaveCount(0)
  await completedButton(page).click()
  await expect(completedRowButton(page, name)).toBeVisible()

  await page.reload()

  await expect(taskItem(page, name)).toHaveCount(0)
  await completedButton(page).click()
  await expect(completedRowButton(page, name)).toBeVisible()
})

test('@smoke energy filter hides higher-energy tasks, reveals and re-hides them [#260:REQ-001][#260:REQ-002][#260:REQ-006][#260:REQ-007]', async ({
  page,
}) => {
  await seedTasks(page, [
    makeTask({ id: 1, name: 'Smoke low', energyLevel: 'low', createdAt: 1000 }),
    makeTask({ id: 2, name: 'Smoke plain', energyLevel: null, createdAt: 2000 }),
    makeTask({ id: 3, name: 'Smoke high', energyLevel: 'high', section: 'later', createdAt: 3000 }),
  ])
  await page.reload()
  await expect(taskItem(page, 'Smoke high')).toBeVisible()

  await energyButton(page, 'Low').click()
  await expect(taskItem(page, 'Smoke low')).toBeVisible()
  await expect(taskItem(page, 'Smoke plain')).toBeVisible()
  await expect(taskItem(page, 'Smoke high')).toHaveCount(0)
  const reveal = page.getByRole('button', { name: /higher-energy/ })
  await expect(reveal).toHaveText('Show 1 higher-energy task')

  await reveal.click()
  await expect(taskItem(page, 'Smoke high')).toBeVisible()
  await expect(reveal).toHaveText('Hide 1 higher-energy task')

  await reveal.click()
  await expect(taskItem(page, 'Smoke high')).toHaveCount(0)
})
