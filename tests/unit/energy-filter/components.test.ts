import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick, ref } from 'vue'
import { axe } from 'jest-axe'

// toHaveNoViolations matcher is registered globally in vitest.setup.ts.
// Must equal .waypoint/config.json's wcagTags.
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

// jsdom has no real rendering engine to evaluate color-contrast against; that check is covered
// at the Storybook and e2e layers instead.
async function expectNoAxeViolations(root: Element) {
  const results = await axe(root, {
    runOnly: { type: 'tag', values: WCAG_TAGS },
    rules: { 'color-contrast': { enabled: false } },
  })
  expect(results).toHaveNoViolations()
}

const state = {
  hiddenCount: ref(0),
  isRevealed: ref(false),
  visibility: ref({ selectedLevel: null as 'low' | 'medium' | 'high' | null, revealed: false }),
  toggleReveal: vi.fn(),
}

vi.mock('../../../src/composables/useEnergyFilter', () => ({
  useEnergyFilter: () => state,
}))

const componentPath = '../../../src/components/EnergyFilterToggle.vue'
async function loadToggle() {
  return (await import(/* @vite-ignore */ componentPath)).default
}

let mountedWrappers: VueWrapper[] = []
let extraNodes: HTMLElement[] = []

async function mountTracked() {
  const Toggle = await loadToggle()
  const wrapper = mount(Toggle, { attachTo: document.body })
  mountedWrappers.push(wrapper)
  return wrapper
}

beforeEach(() => {
  state.hiddenCount.value = 0
  state.isRevealed.value = false
  state.toggleReveal.mockReset()
})

afterEach(() => {
  mountedWrappers.forEach((w) => w.unmount())
  mountedWrappers = []
  extraNodes.forEach((n) => n.remove())
  extraNodes = []
  vi.restoreAllMocks()
})

describe('EnergyFilterToggle', () => {
  it('[#260:REQ-003][#260:REQ-006][#260:REQ-016] with nothing hidden renders no button but keeps an empty polite status region mounted', async () => {
    const wrapper = await mountTracked()
    expect(wrapper.find('button').exists()).toBe(false)
    const status = wrapper.find('[role="status"]')
    expect(status.exists()).toBe(true)
    expect(status.text()).toBe('')
  })

  it('[#260:REQ-007][#260:REQ-014] shows "Show 3 higher-energy tasks" as a native button with aria-expanded=false and aria-controls', async () => {
    state.hiddenCount.value = 3
    const wrapper = await mountTracked()
    const button = wrapper.find('button')

    expect(button.exists()).toBe(true)
    expect(button.element.tagName).toBe('BUTTON')
    expect(button.attributes('type')).toBe('button')
    expect(button.text()).toBe('Show 3 higher-energy tasks')
    expect(button.attributes('aria-expanded')).toBe('false')
    expect(button.attributes('aria-controls')).toBe('now-next-later-board')
  })

  it('[#260:REQ-014] the accessible name is the visible text (no aria-label or aria-labelledby override)', async () => {
    state.hiddenCount.value = 3
    const wrapper = await mountTracked()
    const button = wrapper.find('button')
    expect(button.attributes('aria-label')).toBeUndefined()
    expect(button.attributes('aria-labelledby')).toBeUndefined()
    expect(button.text()).toContain('3')
    expect(button.text()).toMatch(/^Show /)
  })

  it('[#260:REQ-007] uses the singular for exactly one hidden task', async () => {
    state.hiddenCount.value = 1
    const wrapper = await mountTracked()
    expect(wrapper.find('button').text()).toBe('Show 1 higher-energy task')
  })

  it('[#260:REQ-006][#260:REQ-007][#260:REQ-014][#260:REQ-017] when revealed shows "Hide 3 higher-energy tasks" with aria-expanded=true on the same element', async () => {
    state.hiddenCount.value = 3
    const wrapper = await mountTracked()
    const before = wrapper.find('button').element

    state.isRevealed.value = true
    await nextTick()

    const button = wrapper.find('button')
    expect(button.element).toBe(before)
    expect(button.text()).toBe('Hide 3 higher-energy tasks')
    expect(button.attributes('aria-expanded')).toBe('true')
  })

  it('[#260:REQ-007] the revealed singular reads "Hide 1 higher-energy task"', async () => {
    state.hiddenCount.value = 1
    state.isRevealed.value = true
    const wrapper = await mountTracked()
    expect(wrapper.find('button').text()).toBe('Hide 1 higher-energy task')
  })

  it('[#260:REQ-015] activating the button calls toggleReveal once', async () => {
    state.hiddenCount.value = 2
    const wrapper = await mountTracked()
    await wrapper.find('button').trigger('click')
    expect(state.toggleReveal).toHaveBeenCalledTimes(1)
  })

  describe('live region', () => {
    it('[#260:REQ-016][#260:RISK-05] announces count changes politely, does not repeat on reveal toggles, and never moves focus', async () => {
      const focusSpy = vi.spyOn(HTMLElement.prototype, 'focus')
      const wrapper = await mountTracked()
      const status = () => wrapper.find('[role="status"]')

      expect(status().text()).toBe('')
      expect(status().attributes('aria-live')).toBeUndefined()

      state.hiddenCount.value = 2
      await nextTick()
      expect(status().text()).toBe('2 tasks hidden by energy level')

      // Revealing does not change the count, so the announcement is not re-issued.
      status().element.textContent = 'sentinel'
      state.isRevealed.value = true
      await nextTick()
      expect(wrapper.find('button').text()).toBe('Hide 2 higher-energy tasks')
      expect(status().element.textContent).toBe('sentinel')

      state.hiddenCount.value = 1
      await nextTick()
      expect(status().text()).toBe('1 task hidden by energy level')

      state.hiddenCount.value = 0
      await nextTick()
      expect(status().text()).toBe('No tasks hidden by energy level')

      expect(focusSpy).not.toHaveBeenCalled()
    })

    it('[#260:REQ-016] makes no announcement on initial render when the count is already above zero', async () => {
      state.hiddenCount.value = 4
      const wrapper = await mountTracked()
      expect(wrapper.find('[role="status"]').text()).toBe('')
    })
  })

  describe('focus rescue when the control disappears', () => {
    function addSelector() {
      const panel = document.createElement('div')
      panel.className = 'energy-panel'
      panel.innerHTML = `
        <div class="energy-selector" role="group" aria-label="Energy level">
          <button type="button" class="energy-option" aria-pressed="false">Low</button>
          <button type="button" class="energy-option" aria-pressed="true">Medium</button>
          <button type="button" class="energy-option" aria-pressed="false">High</button>
        </div>`
      document.body.prepend(panel)
      extraNodes.push(panel)
      return panel
    }

    it('[#260:REQ-017] moves focus to the selected energy option when the focused button disappears', async () => {
      const panel = addSelector()
      state.hiddenCount.value = 2
      const wrapper = await mountTracked()
      ;(wrapper.find('button').element as HTMLElement).focus()
      expect(document.activeElement).toBe(wrapper.find('button').element)

      state.hiddenCount.value = 0
      await nextTick()
      await nextTick()

      expect(document.activeElement).not.toBe(document.body)
      expect(document.activeElement).toBe(panel.querySelector('[aria-pressed="true"]'))
    })

    it('[#260:REQ-017] falls back to the first energy option when none is pressed', async () => {
      const panel = addSelector()
      panel
        .querySelectorAll('.energy-option')
        .forEach((o) => o.setAttribute('aria-pressed', 'false'))
      state.hiddenCount.value = 2
      const wrapper = await mountTracked()
      ;(wrapper.find('button').element as HTMLElement).focus()

      state.hiddenCount.value = 0
      await nextTick()
      await nextTick()

      expect(document.activeElement).toBe(panel.querySelector('.energy-option'))
    })

    it('[#260:REQ-017] does not steal focus when the button was not focused', async () => {
      const panel = addSelector()
      const other = document.createElement('button')
      other.textContent = 'elsewhere'
      document.body.append(other)
      extraNodes.push(other)
      state.hiddenCount.value = 2
      await mountTracked()
      other.focus()

      state.hiddenCount.value = 0
      await nextTick()
      await nextTick()

      expect(document.activeElement).toBe(other)
      expect(panel.contains(document.activeElement)).toBe(false)
    })

    it('[#260:REQ-017] keeps focus on the button while revealing and hiding (it stays mounted)', async () => {
      state.hiddenCount.value = 2
      const wrapper = await mountTracked()
      const button = wrapper.find('button').element as HTMLElement
      button.focus()

      state.isRevealed.value = true
      await nextTick()
      expect(document.activeElement).toBe(button)
      state.isRevealed.value = false
      await nextTick()
      expect(document.activeElement).toBe(button)
    })
  })

  describe('accessibility', () => {
    it('[#260:REQ-018] has no violations with nothing hidden (empty status region only)', async () => {
      const wrapper = await mountTracked()
      await expectNoAxeViolations(wrapper.element)
    })

    it('[#260:REQ-018] has no violations with a hidden count shown', async () => {
      state.hiddenCount.value = 3
      const wrapper = await mountTracked()
      await expectNoAxeViolations(wrapper.element)
    })

    it('[#260:REQ-018] has no violations when revealed', async () => {
      // In the app the board always exists with this id; stub it so aria-controls resolves.
      const board = document.createElement('div')
      board.id = 'now-next-later-board'
      document.body.append(board)
      extraNodes.push(board)
      state.hiddenCount.value = 3
      state.isRevealed.value = true
      const wrapper = await mountTracked()
      await expectNoAxeViolations(wrapper.element)
    })
  })
})
