// Original condensed and extended wordmarks drawn for Negative Type. Coordinates are
// local to each line, including the overhang where the last two letters interlock.
import { TEXT_MAX } from '../doc'
import { firstLightBind } from './flight'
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
export const poster: typeof cuts = {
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

// A tighter cut for the two warning bands. Match the existing 940-unit Cyrillic poster.
const advisory: typeof cuts = {
  ...poster,
  PARENTAL: [224, [
    'M6 0H72Q119 0 119 49V93Q119 140 76 140H50V224H6ZM50 42V99H63Q75 99 75 86V55Q75 42 63 42Z',
    'M106 224L140 0H202L234 224H188L184 184H155L151 224ZM159 143H180L170 49Z',
    'M242 0H306Q354 0 354 48V87Q354 113 335 124L362 224H315L294 139H286V224H242ZM286 42V100H296Q310 100 310 85V56Q310 42 296 42Z',
    'M369 0H464V43H413V88H459V130H413V181H464V224H369Z',
    'M474 224V0H517L557 106V0H596V224H553L513 119V224Z',
    'M605 0H720V45H685V224H641V45H605Z',
    'M700 224L737 0H797L831 224H785L780 184H749L745 224ZM754 143H776L765 49Z',
    'M839 0H884V180H934V224H839Z',
  ]],
  ADVISORY: [224, [
    'M6 224L40 0H104L137 224H91L86 184H56L52 224ZM61 143H82L72 49Z',
    'M145 0H207Q260 0 260 58V166Q260 224 207 224H145ZM189 42V182H200Q215 182 215 162V62Q215 42 200 42Z',
    'M264 0H311L330 157L348 0H394L358 224H301Z',
    'M400 0H445V224H400Z',
    'M455 151H498V168Q498 185 512 185Q526 185 526 169V164Q526 151 513 142L478 118Q455 102 455 72V52Q455 0 512 0Q568 0 568 54V73H525V56Q525 40 512 40Q499 40 499 56V60Q499 73 512 82L548 107Q570 122 570 152V172Q570 224 512 224Q455 224 455 171Z',
    'M579 59Q579 0 638 0Q698 0 698 59V165Q698 224 638 224Q579 224 579 165ZM624 57V167Q624 183 638 183Q653 183 653 167V57Q653 41 638 41Q624 41 624 57Z',
    'M708 0H772Q820 0 820 48V87Q820 113 801 124L828 224H781L760 139H752V224H708ZM752 42V100H762Q776 100 776 85V56Q776 42 762 42Z',
    'M813 0H860L874 81L889 0H935L897 139V224H851V139Z',
  ]],
}

export function posterLines(text: string) {
  const phrase = text.slice(0, TEXT_MAX).normalize('NFC').trim().replace(/\s+/g, ' ').toUpperCase()
  const words = phrase.split(' ')
  return words.length === 2 && phrase.length <= 28 ? words : linesFor(phrase, 16 / 9)
}

// The drum detector already gives each hat a 60 ms tail. Keep close hits distinct.
export const scarletHats = { ...firstLightBind.spray, attack: .008, release: .012 }

export function scarletPulse(hats: number, depth: number, reveal: number) {
  return (.4 + .6 * reveal) * Math.min(.05, .028 * depth * hats)
}

// Ease back to the still poster on silence. Reserve the outer margin at high gain.
export function swayDepth() {
  let active = 0
  return (depth: number, playing: boolean, dt: number) => {
    active += (Number(playing) - active) * (1 - Math.exp(-dt / .09))
    return active * Math.min(depth, .75 + .25 * depth)
  }
}

// Rebuild only on edit. The blank gutter between rows lets the shader move
// their baselines independently without leaking ink from a neighbouring line.
export function printPoster(canvas: OffscreenCanvas, text: string, style: number) {
  const ctx = canvas.getContext('2d')!
  const rows = posterLines(text)
  const pulse = (style === 9 || style === 10) && rows.join(' ') === headline
  const marks = style >= 3 ? advisory : style ? poster : cuts
  const w = canvas.width, h = canvas.height / rows.length
  ctx.resetTransform()
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.font = '900 128px "Arial Black", Arial, sans-serif'
  ctx.lineJoin = 'bevel'
  ctx.lineWidth = 5
  rows.forEach((row, i) => {
    if (!row) return
    const top = h * (i + .01)
    const mark = marks[row]
    if (mark) {
      ctx.setTransform(w / (style ? 940 : 1182), 0, 0, .98 * h / mark[0], 0, top)
      // Pulse can move interlocking neighbours independently. Alpha keeps the original print.
      for (const [j, path] of mark[1].entries()) {
        if (pulse) ctx.fillStyle = j % 2 ? '#00f' : '#f00'
        ctx.fill(new Path2D(path), 'evenodd')
      }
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
  return { rows: rows.length, pulse }
}
