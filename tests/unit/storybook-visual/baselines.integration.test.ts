import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { toId, storyNameFromExport } from 'storybook/internal/csf'
import { screenshotName } from '../../../.storybook/visual-mode'

// Integrated: reads the real story files and (in the gated group) the real baseline directory.

const root = path.resolve(__dirname, '../../..')
const componentsDir = path.join(root, 'src/components')
const screenshotsDir = path.join(componentsDir, '__screenshots__')

interface Expected {
  file: string
  name: string
}

function expectedBaselines(): { desktop: Expected[]; mobile: Expected[]; stories: number } {
  const desktop: Expected[] = []
  const mobile: Expected[] = []
  let stories = 0
  const files = fs
    .readdirSync(componentsDir)
    .filter((f) => f.endsWith('.stories.ts'))
    .sort()
  for (const file of files) {
    const text = fs.readFileSync(path.join(componentsDir, file), 'utf8')
    const title = /title:\s*'([^']+)'/.exec(text)?.[1]
    if (!title) throw new Error(`no title in ${file}`)
    const noMobile = /visual:\s*\{\s*mobile:\s*false\s*\}/.test(text)
    const exports = [...text.matchAll(/^export const (\w+)\b/gm)].map((m) => m[1]!)
    for (const exp of exports) {
      stories++
      const id = toId(title, storyNameFromExport(exp))
      desktop.push({ file, name: `${screenshotName(id, 'desktop')}-chromium-linux.png` })
      if (!noMobile)
        mobile.push({ file, name: `${screenshotName(id, 'mobile')}-chromium-linux.png` })
    }
  }
  return { desktop, mobile, stories }
}

describe('expected baseline set derived from story files', () => {
  it('[#241:REQ-001][#241:REQ-002] yields 54 desktop + 52 mobile = 106 unique names', () => {
    const { desktop, mobile, stories } = expectedBaselines()
    expect(stories).toBe(54)
    expect(desktop).toHaveLength(54)
    expect(mobile).toHaveLength(52)
    const all = [...desktop, ...mobile].map((e) => `${e.file}/${e.name}`)
    expect(new Set(all).size).toBe(106)
  })

  it('[#241:REQ-002] ConfettiLayer stories have desktop baselines only', () => {
    const { desktop, mobile } = expectedBaselines()
    expect(desktop.filter((e) => e.file === 'ConfettiLayer.stories.ts')).toHaveLength(2)
    expect(mobile.filter((e) => e.file === 'ConfettiLayer.stories.ts')).toHaveLength(0)
  })
})

describe.skipIf(process.env.UNTANGLE_VISUAL_INVENTORY !== '1')('baselines on disk', () => {
  const { desktop, mobile } = expectedBaselines()
  const expected = [...desktop, ...mobile]

  function onDisk(): string[] {
    if (!fs.existsSync(screenshotsDir)) return []
    const out: string[] = []
    for (const dir of fs.readdirSync(screenshotsDir)) {
      const full = path.join(screenshotsDir, dir)
      if (!fs.statSync(full).isDirectory()) continue
      for (const f of fs.readdirSync(full)) out.push(`${dir}/${f}`)
    }
    return out.sort()
  }

  it('[#241:REQ-001][#241:REQ-002][#241:REQ-017] disk matches the expected set exactly (106, none missing, none orphaned)', () => {
    const want = expected.map((e) => `${e.file}/${e.name}`).sort()
    const have = onDisk()
    expect(want.filter((w) => !have.includes(w))).toEqual([])
    expect(have.filter((h) => !want.includes(h))).toEqual([])
    expect(have).toHaveLength(106)
  })

  it('[#241:RISK-08] only -chromium-linux.png files are committed', () => {
    for (const f of onDisk()) expect(f).toMatch(/-chromium-linux\.png$/)
  })

  it('[#241:REQ-020] reports total baseline size', () => {
    let bytes = 0
    for (const f of onDisk()) bytes += fs.statSync(path.join(screenshotsDir, f)).size
    console.info(`baseline total bytes: ${bytes}`)
    expect(bytes).toBeGreaterThan(0)
  })
})
