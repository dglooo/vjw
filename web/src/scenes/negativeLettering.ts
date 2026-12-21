// Original condensed and extended wordmarks drawn for Negative Type. Coordinates are
// local to each line, including the overhang where the last two letters interlock.
import { TEXT_MAX } from '../doc'
import { linesFor } from './primitivGlyphs'

export const headline = 'АТЛЕТИКА ЗВУКА'
const cuts: Record<string, [number, string[]]> = {
  АТЛЕТИКА: [264, [
    'M13 264L68 0H147L197 264H139L130 213H81L71 264ZM91 149H120L106 64Z',
    'M168 0H305V66H267V264H209V66H168Z',
    'M278 230L293 193L323 0H448V264H390V66H371L358 204L335 264H278Z',
    'M457 0H565L571 66H511V96H565V162H511V193H579L563 264H457Z',
    'M577 0H697V66H665V264H609V66H577Z',
    'M703 0H759V86L798 0H856V264H798V174L756 264H703Z',
    'M865 0H916V78L953 0H1016L957 132L1014 264H954L916 178V264H865Z',
    'M1004 264L1049 0H1126L1173 264H1116L1107 214H1066L1058 264ZM1074 149H1102L1088 66Z',
  ]],
  ЗВУКА: [278, [
    'M32 95L38 44L101 0H214L257 40V101L225 129L262 158V228L208 278H77L32 236V177H110L116 206H167L177 203V172L167 167H113V102H165L175 95V68H112L106 95Z',
    'M272 0H421L461 39V101L431 129L464 158V229L420 278H272ZM341 63V102H378L385 95V69L379 63ZM341 168V208H379L386 204V173L380 168Z',
    'M450 0H527L566 93L598 0H672L580 278H475V207H508L519 171Z',
    'M673 0H748V100L807 0H903L820 141L898 278H804L748 181V278H673Z',
    'M887 278L969 0H1086L1166 278H1073L1061 232H985L973 278ZM1002 161H1045L1024 76Z',
  ]],
}

// Square shoulders and broad, rounded bowls keep fine wires and inverted slices legible.
const poster: typeof cuts = {
  АТЛЕТИКА: [224, [
    'M5 224L54 0H109L149 224H102L95 178H58L51 224ZM64 135H89L77 48Z',
    'M138 0H246V49H213V224H171V49H138Z',
    'M231 224V171Q249 172 251 147L267 0H359V224H318V49H300L289 169Q285 224 249 224Z',
    'M370 0H466V49H412V82H463V128H412V172H468V224H370Z',
    'M473 0H577V49H545V224H504V49H473Z',
    'M583 0H620V111L654 0H692V224H653V114L619 224H583Z',
    'M703 0H741V85L772 0H816L771 107L802 224H761L741 140V224H703Z',
    'M809 224L843 0H896L936 224H891L883 178H854L848 224ZM859 135H877L867 48Z',
  ]],
  ЗВУКА: [230, [
    'M6 73Q6 0 81 0H127Q195 0 195 62Q195 99 163 111Q201 118 201 169Q201 230 130 230H80Q6 230 6 154H67Q67 176 88 176H116Q136 176 136 155Q136 137 117 137H65V91H115Q134 91 134 72Q134 54 115 54H86Q67 54 67 73Z',
    'M212 0H321Q380 0 380 60Q380 97 350 111Q384 120 384 168Q384 230 324 230H212ZM269 52V92H306Q323 92 323 72Q323 52 306 52ZM269 137V178H307Q325 178 325 158Q325 137 307 137Z',
    'M378 0H443L474 85L499 0H562L503 181Q488 230 435 230H397V176H430Q446 176 447 163Z',
    'M567 0H625V81L674 0H743L666 109L727 230H662L625 146V230H567Z',
    'M734 230L795 0H870L935 230H871L862 189H800L790 230ZM812 139H850L831 56Z',
  ]],
}

export function posterLines(text: string) {
  const phrase = text.slice(0, TEXT_MAX).normalize('NFC').trim().replace(/\s+/g, ' ').toUpperCase()
  const words = phrase.split(' ')
  return words.length === 2 && phrase.length <= 28 ? words : linesFor(phrase, 16 / 9)
}

// Rebuild only on edit. The blank gutter between rows lets the shader move
// their baselines independently without leaking ink from a neighbouring line.
export function printPoster(canvas: OffscreenCanvas, text: string, graphic: boolean) {
  const ctx = canvas.getContext('2d')!
  const rows = posterLines(text)
  const w = canvas.width, h = canvas.height / rows.length
  ctx.resetTransform()
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.font = '900 128px "Arial Black", Arial, sans-serif'
  ctx.lineJoin = 'bevel'
  ctx.lineWidth = 5
  rows.forEach((row, i) => {
    if (!row) return
    const top = h * (i + .01)
    const mark = (graphic ? poster : cuts)[row]
    if (mark) {
      ctx.setTransform(w / (graphic ? 940 : 1182), 0, 0, .98 * h / mark[0], 0, top)
      for (const path of mark[1]) ctx.fill(new Path2D(path), 'evenodd')
      return
    }
    const m = ctx.measureText(row)
    const sx = .96 * w / Math.max(1, m.actualBoundingBoxLeft + m.actualBoundingBoxRight + 5)
    const sy = .98 * h / Math.max(1, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent + 5)
    ctx.setTransform(sx, 0, 0, sy, .02 * w, top)
    const x = m.actualBoundingBoxLeft + 2.5, y = m.actualBoundingBoxAscent + 2.5
    ctx.strokeText(row, x, y)
    ctx.fillText(row, x, y)
  })
  return rows.length
}
