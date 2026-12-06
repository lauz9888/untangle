import { test, expect } from './coverage-fixture'
import { addTaskButton, addTaskModal, sectionContent, sectionToggle } from './helpers'

// Touch parity (workflow-required-test-coverage, #227:REQ-010): the same outcomes as the click
// paths in now-next-later.spec.ts and add-task-modal.spec.ts, driven by tap() on a touch device.

test.skip(
  ({ isMobile }) => !isMobile,
  'touch interactions need the mobile projects (hasTouch); the desktop projects have no touch input'
)

test.beforeEach(async ({ page }) => {
  await page.goto('./')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
})

test('touch: tapping a section toggle collapses and then expands the section [#227:REQ-010]', async ({
  page,
}) => {
  await expect(sectionContent(page, 'now')).toBeVisible()

  await sectionToggle(page, 'Now').tap()
  await expect(sectionContent(page, 'now')).toBeHidden()
  await expect(sectionToggle(page, 'Now')).toHaveAttribute('aria-label', 'Expand Now')

  await sectionToggle(page, 'Now').tap()
  await expect(sectionContent(page, 'now')).toBeVisible()
  await expect(sectionToggle(page, 'Now')).toHaveAttribute('aria-label', 'Collapse Now')
})

test('touch: tapping Add task opens the modal and its Close button closes it [#227:REQ-010]', async ({
  page,
}) => {
  await addTaskButton(page).tap()
  const modal = addTaskModal(page)
  await expect(modal).toBeVisible()

  await modal.getByRole('button', { name: 'Close', exact: true }).tap()
  await expect(modal).toBeHidden()
})
