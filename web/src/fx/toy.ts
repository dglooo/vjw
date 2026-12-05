// VeeJay Wizard, 2026
// A toy's code string → its passes (design_gpu_engine_2026-12-04 §2.3-2.5 and C7; plan_gpu_engine steps 1.1, 3.1), pure.
// Sections `// @common`, `// @image`, `// @buffer A-D [WxH [f32]]`, `// @points N`, `// @lines N`; in a pass
// `// @channel0-3 audio|noise|A-D`; `#include <name>`.

export type ChannelSrc = 'audio' | 'noise' | 'A' | 'B' | 'C' | 'D' | 'input' | 'below' | 'camera' | 'mask' | `layer:${string}`
export interface ToyPass {
  kind: 'buffer' | 'image' | 'points' | 'lines'; name: string
  /** Its text: the `// @common` text first, includes replaced, with a `#line` at each joint (GLSL ES 3.00: the next line
   *  gets that number), so a compile log names lines of the code as written. A code without a section line or an
   *  include comes back as it is. */
  code: string
  /** Its first line in the code as written: its section line, or 1. */
  line: number
  channels: readonly [ChannelSrc, ChannelSrc, ChannelSrc, ChannelSrc]
  size?: readonly [number, number]; f32?: boolean; count?: number
}
/** `at`: a field path, as parseScene writes it. `pass`: 'A'-'D' or 'image'. `line`: of the code as written. */
export interface Issue { at?: string; pass?: string; line?: number; msg: string }

/** One node's buffers at most, in bytes (plan Q3). */
export const BUFFER_BYTES_MAX = 256 * 2 ** 20
/** A `// @points` or `// @lines` count at most (plan Q4). */
export const POINTS_MAX = 2 ** 20

const KEYWORDS = ['common', 'image', 'buffer', 'points', 'lines', 'channel0', 'channel1', 'channel2', 'channel3']
/** Each keyword's form, named in a doubtful line's warning (C7 rule 2). */
const FORMS: Record<string, string> = {
  common: '// @common', image: '// @image', buffer: '// @buffer A-D [WxH [f32]]', points: `// @points 1-${POINTS_MAX}`,
  lines: `// @lines 2-${POINTS_MAX}, even`, channel: '// @channel0-3 audio|noise|A-D',
}
// ponytail: a library file's own `#include` is not expanded; recurse here when a library file needs another one.
const INCLUDE = /^\s*#include\s*<([^>]*)>/

type Directive = { kind: 'common' | 'image' } | { kind: 'buffer'; name: string; size?: [number, number]; f32?: boolean } | { kind: 'points' | 'lines'; count: number } | { kind: 'channel'; n: number; src: ChannelSrc }
interface Section { kind: 'common' | 'image' | 'buffer' | 'points' | 'lines'; name: string; line: number; text: string[]; ch: [n: number, src: ChannelSrc, line: number][]; size?: [number, number]; f32?: boolean; count?: number }

/** a and b are equal or one insert, delete or change apart. */
function near(a: string, b: string) {
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  return Math.abs(a.length - b.length) < 2 && a.slice(a.length < b.length ? i : i + 1) === b.slice(b.length < a.length ? i : i + 1)
}

/** C7: a complete directive; a warning for a doubtful one (a keyword with bad arguments, or a word one edit from a
 *  keyword), which stays a comment; or nothing (code, or any other comment, such as gl-transitions' `// @param`).
 *  Also G's tabs (editor/sections.ts): one grammar. */
export function directive(s: string): Directive | string | undefined {
  const m = /^\s*\/\/\s*@(\w+)(.*)/.exec(s)
  if (!m) return
  const [, word, rest] = m, args = rest.trim()
  const kw = KEYWORDS.includes(word) ? word : KEYWORDS.find((k) => near(word, k))
  if (!kw) return
  if (kw === word) {
    if ((kw === 'common' || kw === 'image') && !args) return { kind: kw }
    const b = /^([A-D])(?:\s+([1-9]\d*)x([1-9]\d*)(\s+f32)?)?$/.exec(args) // f32 only after a size (C12)
    if (kw === 'buffer' && b) return { kind: 'buffer', name: b[1], ...(b[2] && { size: [+b[2], +b[3]] }), ...(b[4] && { f32: true }) }
    const n = /^[1-9]\d*$/.test(args) ? +args : 0
    if ((kw === 'points' || (kw === 'lines' && n % 2 === 0)) && n && n <= POINTS_MAX) return { kind: kw, count: n }
    if (kw.startsWith('channel') && /^(audio|noise|[A-D])$/.test(args)) return { kind: 'channel', n: +kw[7], src: args as ChannelSrc }
  }
  return `"${s.trim()}" is a comment: the form is "${FORMS[kw.replace(/\d$/, '')]}"`
}

/** A toy's code → its passes in the order written, its issues (any one stops the compile) and its warnings (none does).
 *  Text before the first section line is the image pass, unless it is only blanks and comments (a header). */
export function splitToy(code: string, lib: ReadonlyMap<string, string>): { passes: ToyPass[]; issues: Issue[]; warnings: Issue[] } {
  const issues: Issue[] = [], warnings: Issue[] = []
  let cur: Section = { kind: 'image', name: 'image', line: 1, text: [], ch: [] }
  const all = [cur]
  let joined = false // a section line or an include: every pass gets `#line`
  code.split('\n').forEach((s, i) => {
    const line = i + 1, d = directive(s), inc = INCLUDE.exec(s)
    if (typeof d === 'string') warnings.push({ line, msg: d })
    else if (d?.kind === 'channel') {
      if (cur.kind === 'common') warnings.push({ line, msg: `"${s.trim()}" is a comment: a channel line belongs in a pass, not in // @common` })
      else cur.ch.push([d.n, d.src, line])
    } else if (d) {
      all.push(cur = { ...d, name: d.kind === 'buffer' ? d.name : d.kind, line, text: [], ch: [] })
      joined = true
    }
    if (inc) {
      joined = true
      if (!lib.has(inc[1])) issues.push({ pass: cur.kind === 'common' ? undefined : cur.name, line, msg: `unknown include <${inc[1]}>` })
    }
    cur.text.push(s)
  })
  const blank = !all[0].text.join('\n').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '').trim()
  if (all.length > 1 && blank && !all[0].ch.length) all.shift()
  const common = all.filter((x) => x.kind === 'common')
  const passes = all.flatMap((x): ToyPass[] => {
    if (x.kind === 'common') return []
    const channels: [ChannelSrc, ChannelSrc, ChannelSrc, ChannelSrc] = ['audio', 'noise', 'noise', 'noise']
    for (const [n, src] of x.ch) channels[n] = src
    const seen = new Set<string>()
    const piece = (p: Section) => [`#line ${p.line}`, ...p.text.flatMap((s, j) => {
      const inc = INCLUDE.exec(s)
      if (!inc) return [s]
      const text = seen.has(inc[1]) ? '' : lib.get(inc[1]) ?? ''
      seen.add(inc[1])
      return [text, `#line ${p.line + j + 1}`]
    })]
    const { kind, name, line, size, f32, count } = x
    return [{ kind, name, code: joined ? [...common, x].flatMap(piece).join('\n') : code, line, channels, ...(size && { size }), ...(f32 && { f32 }), ...(count && { count }) }]
  })
  for (const p of passes) {
    const first = passes.find((q) => q.name === p.name)
    if (first && first !== p) issues.push({ pass: p.name, line: p.line, msg: `${p.kind === 'buffer' ? `buffer ${p.name} is named twice` : `a second ${p.kind} pass`}; the first is at line ${first.line}` })
  }
  const names = new Set(passes.map((p) => p.name))
  for (const x of all) for (const [n, src, line] of x.ch) if (/^[A-D]$/.test(src) && !names.has(src)) issues.push({ pass: x.name, line, msg: `channel${n} reads buffer ${src}, which this code does not have` })
  if (!passes.length) issues.push({ msg: 'no pass: the code holds only // @common text' })
  return { passes, issues, warnings }
}

/** The bytes of a node's buffers: RGBA16F pairs (2 × 8 bytes a texel), an `f32` buffer's RGBA32F pair 2 × 16 (design
 *  L782); a buffer without its own size at `size`. */
export function bufferBytes(passes: readonly ToyPass[], size: readonly [number, number]) {
  return passes.reduce((bytes, p) => {
    const [w, h] = p.size ?? size
    return p.kind === 'buffer' ? bytes + (p.f32 ? 32 : 16) * w * h : bytes
  }, 0)
}
