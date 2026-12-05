// G's tabs over a toy's sections (plan_gpu_engine 7.1; design R8, L8), pure: the code stays one string, a tab is a view
// of its lines. A tab runs from its section line (fx/toy.ts's grammar) to the line before the next one. The tabs tile
// the code: the first starts at line 1, so a header (comments before the first section line) joins it, and text that
// splitToy plays as the image pass is the Image tab. A code without a section line is one tab, the whole code.
import { directive, splitToy } from '../fx/toy'

/** A section as a tab: `name` 'common', 'image', 'A'-'D', 'points' or 'lines'; its lines of the code `line` (1-based)
 *  to `line` + text's line count - 1. */
export interface Tab { name: string; line: number; text: string }

export function sections(code: string): Tab[] {
  const rows = code.split('\n'), at: [name: string, row: number][] = []
  rows.forEach((s, i) => {
    const d = directive(s)
    if (typeof d === 'object' && d.kind !== 'channel') at.push([d.kind === 'buffer' ? d.name : d.kind, i])
  })
  if (!at.length || (at[0][1] > 0 && splitToy(code, new Map()).passes[0]?.line === 1)) at.unshift(['image', 0])
  at[0][1] = 0
  return at.map(([name, i], k) => ({ name, line: i + 1, text: rows.slice(i, at[k + 1]?.[1]).join('\n') }))
}

/** The code with tab `t`'s lines (as sections() gave them) replaced by `text`; every other byte stays. */
export function replaceSection(code: string, t: { line: number; text: string }, text: string) {
  const rows = code.split('\n')
  return [...rows.slice(0, t.line - 1), text, ...rows.slice(t.line - 1 + t.text.split('\n').length)].join('\n')
}

const MAIN = 'void mainImage(out vec4 fragColor, in vec2 fragCoord) {\n    fragColor = vec4(0.0, 0.0, 0.0, 1.0);\n}\n'
/** A new section: its section line, then a body that compiles (a buffer: `// @buffer <name>`). The geometry entries'
 *  form: fx/glsl.ts wrapGeo. */
const NEW: Record<string, string> = {
  common: '// @common\n',
  image: `// @image\n${MAIN}`,
  points: `// @points 4096
void mainPoint(in int id, in int count, out vec3 pos, out float size, out vec4 color) {
    float a = 6.2831853 * float(id) / float(count); // a ring
    pos = vec3(0.6 * cos(a), 0.6 * sin(a), 0.0);
    size = 2.0;
    color = vec4(1.0);
}
`,
  lines: `// @lines 4096
void mainLine(in int id, in int count, out vec3 pos, out float width, out vec4 color) {
    float a = 6.2831853 * float((id + 1) / 2) / float(count / 2); // segment k ends at vertices 2k and 2k + 1: a ring
    pos = vec3(0.6 * cos(a), 0.6 * sin(a), 0.0);
    width = 1.0;
    color = vec4(1.0);
}
`,
}

/** The code with section `name` (a tab name the code does not hold yet) appended after a blank line. */
export function addSection(code: string, name: string) {
  return `${code}${code.endsWith('\n') ? '\n' : '\n\n'}${NEW[name] ?? `// @buffer ${name}\n${MAIN}`}`
}

/** The code with tab `t`'s (as sections() gave it) channel `n` reading `src` (plan 7.2, G's pickers): the tab's
 *  `// @channelN` line rewritten in place (the last one, which counts; any earlier one for `n` goes), or a new one after
 *  the tab's last directive line (at its top when it has none). The default source (0 audio, 1-3 noise) removes the
 *  line. Every other byte stays. */
export function setChannel(code: string, t: { line: number; text: string }, n: number, src: string) {
  const rows = t.text.split('\n'), d = rows.map((s) => directive(s))
  const hit = d.map((x) => typeof x === 'object' && x.kind === 'channel' && x.n === n), hits = hit.filter(Boolean).length
  const keep = rows.filter((_, i) => !hit[i])
  const at = hits ? hit.lastIndexOf(true) - hits + 1 : d.findLastIndex((x) => typeof x === 'object') + 1
  keep.splice(at, 0, ...(src === (n ? 'noise' : 'audio') ? [] : [`// @channel${n} ${src}`]))
  return replaceSection(code, t, keep.join('\n'))
}
