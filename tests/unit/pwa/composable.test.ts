import { describe, it, expect, vi, afterEach } from 'vitest'
import { registerServiceWorker } from '../../../src/composables/registerServiceWorker'

const flush = () => new Promise((r) => setTimeout(r, 0))

afterEach(() => vi.restoreAllMocks())

describe('registerServiceWorker', () => {
  it('[regression #239] registers sw.js under the base URL with that scope', () => {
    const register = vi.fn().mockResolvedValue({})
    registerServiceWorker({ serviceWorker: { register } }, '/untangle/')
    expect(register).toHaveBeenCalledWith('/untangle/sw.js', { scope: '/untangle/' })
  })

  it('[regression #239] ignores InvalidStateError silently', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const err = Object.assign(new Error('x'), { name: 'InvalidStateError' })
    registerServiceWorker({ serviceWorker: { register: vi.fn().mockRejectedValue(err) } }, '/')
    await flush()
    expect(warn).not.toHaveBeenCalled()
  })

  it('[regression #239] warns on any other registration failure', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    registerServiceWorker(
      { serviceWorker: { register: vi.fn().mockRejectedValue(new Error('404')) } },
      '/'
    )
    await flush()
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('[regression #239] does nothing when service workers are unsupported', () => {
    expect(() => registerServiceWorker({}, '/')).not.toThrow()
  })
})
