// Static detector for e2e skips that carry no stated reason (REQ-008, #227).
// Not a test file (the unit include glob is *.test.ts). Exercised by e2e-skips.test.ts
// (isolated) and, over the real specs, by e2e-conventions.integration.test.ts.

/** Replaces comment text with spaces (string-aware), keeping offsets and newlines. */
function blankComments(src: string): string {
  let out = ''
  let i = 0
  while (i < src.length) {
    const c = src[i]
    const n = src[i + 1]
    if (c === '/' && n === '/') {
      while (i < src.length && src[i] !== '\n') {
        out += ' '
        i++
      }
    } else if (c === '/' && n === '*') {
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) {
        out += src[i] === '\n' ? '\n' : ' '
        i++
      }
      out += '  '
      i += 2
    } else if (c === "'" || c === '"' || c === '`') {
      out += c
      i++
      while (i < src.length && src[i] !== c) {
        if (src[i] === '\\') {
          out += src[i++]
        }
        out += src[i++] ?? ''
      }
      out += src[i++] ?? ''
    } else {
      out += c
      i++
    }
  }
  return out
}

/** Splits the argument text starting after `(` at `start`; returns args and the offset after `)`. */
function splitArgs(src: string, start: number): string[] {
  const args: string[] = []
  let depth = 0
  let current = ''
  let i = start
  while (i < src.length) {
    const c = src[i]
    if (c === "'" || c === '"' || c === '`') {
      current += c
      i++
      while (i < src.length && src[i] !== c) {
        if (src[i] === '\\') current += src[i++]
        current += src[i++] ?? ''
      }
      current += src[i++] ?? ''
      continue
    }
    if (c === '(' || c === '[' || c === '{') depth++
    if (c === ')' || c === ']' || c === '}') {
      if (depth === 0) break
      depth--
    }
    if (c === ',' && depth === 0) {
      args.push(current.trim())
      current = ''
    } else {
      current += c
    }
    i++
  }
  if (current.trim() !== '') args.push(current.trim())
  return args
}

function isNonBlankStringLiteral(arg: string): boolean {
  const m = /^(['"`])([\s\S]*)\1$/.exec(arg)
  return m !== null && (m[2] ?? '').trim() !== ''
}

/**
 * Returns one entry (the offending call text) per `test.skip`, `test.fixme`,
 * `test.describe.skip` or `.skip(` call in `source` that has no non-empty reason string.
 * Comment lines are ignored. An empty array means every skip states its reason.
 */
export function findUnreasonedSkips(source: string): string[] {
  const src = blankComments(source)
  const offenders: string[] = []
  const re = /\.(?:skip|fixme)\s*\(/g
  let m: RegExpExecArray | null
  while ((m = re.exec(src)) !== null) {
    const args = splitArgs(src, m.index + m[0].length)
    // A reasoned skip is `(condition, 'reason')`: at least two args, the last a non-blank string.
    // The title form `('title', fn)` ends in a function, so it is rejected.
    const last = args[args.length - 1] ?? ''
    const ok = args.length >= 2 && isNonBlankStringLiteral(last)
    if (!ok) offenders.push(`${m[0]}${args.join(', ')})`)
  }
  return offenders
}
