import { fn, expect, mocked, userEvent, within } from 'storybook/test'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import EnergyFilterToggle from './EnergyFilterToggle.vue'
import { useEnergyFilter } from '../composables/useEnergyFilter'

// Same shape as tests/unit/energy-filter/components.test.ts's mocked useEnergyFilter state.
const state = {
  hiddenCount: ref(0),
  isRevealed: ref(false),
  visibility: ref<{ selectedLevel: 'low' | 'medium' | 'high' | null; revealed: boolean }>({
    selectedLevel: null,
    revealed: false,
  }),
  toggleReveal: fn(),
}

const meta: Meta<typeof EnergyFilterToggle> = {
  title: 'Components/EnergyFilterToggle',
  component: EnergyFilterToggle,
  // In the app the board always exists with this id (the button's aria-controls target); stand in
  // for it so the isolated component does not trip axe's aria-valid-attr-value.
  decorators: [
    (story) => ({
      components: { story },
      template: '<div><story /><div id="now-next-later-board"></div></div>',
    }),
  ],
  beforeEach: () => {
    mocked(useEnergyFilter).mockReturnValue(state as unknown as ReturnType<typeof useEnergyFilter>)
  },
}
export default meta
type Story = StoryObj<typeof EnergyFilterToggle>

function seed(hiddenCount: number, revealed: boolean) {
  state.hiddenCount.value = hiddenCount
  state.isRevealed.value = revealed
  state.visibility.value = {
    selectedLevel: hiddenCount > 0 ? 'low' : null,
    revealed,
  }
  state.toggleReveal.mockReset()
}

// [#260:REQ-003][#260:REQ-006][#260:REQ-016] no button, empty always-mounted status region.
export const NoneHidden: Story = {
  beforeEach: () => seed(0, false),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.queryByRole('button')).toBeNull()
    expect(canvas.getByRole('status')).toHaveTextContent('')
  },
}

// [#260:REQ-007][#260:REQ-014][#260:REQ-015][#260:REQ-018]
export const SomeHidden: Story = {
  beforeEach: () => seed(3, false),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const button = canvas.getByRole('button', { name: 'Show 3 higher-energy tasks' })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(button).toHaveAttribute('aria-controls', 'now-next-later-board')

    await userEvent.click(button)
    expect(state.toggleReveal).toHaveBeenCalledTimes(1)

    button.focus()
    await userEvent.keyboard('{Enter}')
    expect(state.toggleReveal).toHaveBeenCalledTimes(2)

    await userEvent.keyboard(' ')
    expect(state.toggleReveal).toHaveBeenCalledTimes(3)
  },
}

// [#260:REQ-007][#260:REQ-018] singular wording.
export const OneHidden: Story = {
  beforeEach: () => seed(1, false),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.getByRole('button', { name: 'Show 1 higher-energy task' })).toBeVisible()
  },
}

// [#260:REQ-006][#260:REQ-007][#260:REQ-014][#260:REQ-018]
export const Revealed: Story = {
  beforeEach: () => seed(3, true),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const button = canvas.getByRole('button', { name: 'Hide 3 higher-energy tasks' })
    expect(button).toHaveAttribute('aria-expanded', 'true')
  },
}
