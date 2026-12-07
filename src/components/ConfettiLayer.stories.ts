import { fn, expect, mocked } from 'storybook/test'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import ConfettiLayer from './ConfettiLayer.vue'
import { useCelebration } from '../composables/useCelebration'

interface FakePiece {
  id: number
  left: number
  delay: number
  duration: number
  size: number
  color: string
  rotation: number
  drift: number
  shape: 'rect' | 'circle'
}

const COLORS = ['#e63946', '#f4a261', '#2a9d8f', '#457b9d', '#9b5de5', '#f15bb5']

function fixturePieces(n: number): FakePiece[] {
  return Array.from({ length: n }, (_, i) => ({
    id: i,
    left: (i * 13) % 100,
    delay: (i % 5) * 0.1,
    duration: 2.5 + (i % 4) * 0.2,
    size: 6 + (i % 7),
    color: COLORS[i % COLORS.length]!,
    rotation: (i * 37) % 360,
    drift: ((i % 9) - 4) * 15,
    shape: i % 2 === 0 ? 'rect' : 'circle',
  }))
}

const state = {
  celebrationMessage: ref<string | null>(null),
  celebrationId: ref(0),
  confettiPieces: ref<FakePiece[]>([]),
  confettiBurstId: ref(0),
  removeConfettiPiece: fn(),
  completionFocusTarget: ref(null),
  celebrate: fn(),
  dismissCelebration: fn(),
  pauseDismiss: fn(),
  resumeDismiss: fn(),
  consumeCompletionFocusTarget: fn(),
  toggleTaskDoneWithCelebration: fn(),
}

const meta: Meta<typeof ConfettiLayer> = {
  title: 'Components/ConfettiLayer',
  component: ConfettiLayer,
  // Every other story is captured at desktop and mobile widths; the confetti
  // layer is not width-responsive, so only the desktop baseline is taken.
  parameters: { visual: { mobile: false } },
  beforeEach: () => {
    mocked(useCelebration).mockReturnValue(state as unknown as ReturnType<typeof useCelebration>)
  },
}
export default meta
type Story = StoryObj<typeof ConfettiLayer>

export const Idle: Story = {
  beforeEach: () => {
    state.confettiPieces.value = []
    state.confettiBurstId.value = 0
  },
  play: async ({ canvasElement }) => {
    expect(canvasElement.querySelector('[data-testid="confetti-layer"]')).toBeNull()
  },
}

export const Bursting: Story = {
  beforeEach: () => {
    state.confettiPieces.value = fixturePieces(24)
    state.confettiBurstId.value = 1
  },
  play: async ({ canvasElement }) => {
    const layer = canvasElement.querySelector('[data-testid="confetti-layer"]')!
    expect(layer).not.toBeNull()
    expect(layer.getAttribute('aria-hidden')).toBe('true')
    expect(layer.querySelectorAll('.confetti-piece')).toHaveLength(24)
    expect(layer.querySelectorAll('[tabindex], a, button, input, select, textarea')).toHaveLength(0)
    expect(getComputedStyle(layer).pointerEvents).toBe('none')
    // Animations are disabled for visual regression, which leaves every piece
    // parked off-screen; give each a fixed scatter so the screenshot is stable.
    layer.querySelectorAll<HTMLElement>('.confetti-piece').forEach((piece, id) => {
      piece.style.top = `${(id * 7) % 80}vh`
      piece.style.transform = 'none'
    })
    // The headless browser emulates prefers-reduced-motion: reduce, which hides the whole layer
    // (display: none); force it visible so the baseline shows the pieces. Assertions are above.
    ;(layer as HTMLElement).style.display = 'block'
  },
}
