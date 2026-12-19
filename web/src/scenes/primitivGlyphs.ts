// Original cut-corner caps. 100 units tall, 60 wide unless noted. The outlines are the ink.
// A low waist on the A and squared shoulders leave room for the second, refracted contour.
const caps: Record<string, string> = {
  A: 'M0 100L13 0H47L60 100H40L38 79H22L20 100ZM23 61H37L32 18H28Z',
  B: 'M0 0H47L59 12V41L50 49L60 58V87L47 100H0ZM20 18V40H36L40 36V22L36 18ZM20 58V82H36L40 78V62L36 58Z',
  C: 'M60 41H40V23L35 18H25L20 23V77L25 82H35L40 77V59H60V86L46 100H14L0 86V14L14 0H46L60 14Z',
  D: 'M0 0H44L60 16V84L44 100H0ZM20 18V82H33L40 75V25L33 18Z',
  E: 'M0 0H56V18H20V40H49V58H20V82H56V100H0Z',
  F: 'M0 0H56V18H20V42H49V60H20V100H0Z',
  G: 'M60 34H40V23L35 18H25L20 23V77L25 82H40V62H30V44H60V86L46 100H14L0 86V14L14 0H46L60 14Z',
  H: 'M0 0H20V40H40V0H60V100H40V59H20V100H0Z',
  I: 'M0 0H20V100H0Z',
  J: 'M40 0H60V86L46 100H14L0 86V58H20V77L25 82H35L40 77Z',
  K: 'M0 0H20V41H25L40 0H62L41 49L63 100H40L25 59H20V100H0Z',
  L: 'M0 0H20V82H54V100H0Z',
  M: 'M0 100V0H25L38 53L51 0H76V100H58V42L46 86H30L18 42V100Z',
  N: 'M0 100V0H19L42 57V0H60V100H41L18 43V100Z',
  O: 'M0 14L14 0H46L60 14V86L46 100H14L0 86ZM20 23V77L25 82H35L40 77V23L35 18H25Z',
  P: 'M0 0H47L60 13V52L47 65H20V100H0ZM20 18V47H35L40 42V23L35 18Z',
  Q: 'M0 14L14 0H46L60 14V83L54 89L65 105H43L39 100H14L0 86ZM20 23V77L25 82H35L40 77V23L35 18H25Z',
  R: 'M0 0H47L60 13V47L48 59L63 100H41L29 63H20V100H0ZM20 18V45H35L40 40V23L35 18Z',
  S: 'M60 33H40V23L35 18H25L20 23V34L25 39L48 43L60 55V86L46 100H14L0 86V67H20V77L25 82H35L40 77V65L35 60L12 56L0 44V14L14 0H46L60 14Z',
  T: 'M0 0H60V19H40V100H20V19H0Z',
  U: 'M0 0H20V77L25 82H35L40 77V0H60V86L46 100H14L0 86Z',
  V: 'M0 0H21L30 72L39 0H60L44 100H16Z',
  W: 'M0 0H19L25 65L35 16H50L60 65L66 0H85L73 100H51L42 55L34 100H12Z',
  X: 'M0 0H22L31 30L40 0H62L43 49L63 100H41L31 69L21 100H0L19 49Z',
  Y: 'M0 0H21L31 38L41 0H62L41 60V100H21V60Z',
  Z: 'M0 0H60V17L23 82H60V100H0V83L37 18H0Z',
  Б: 'M0 0H56V18H20V36H47L60 49V87L47 100H0ZM20 54V82H35L40 77V59L35 54Z',
  Г: 'M0 0H54V18H20V100H0Z',
  Д: 'M0 82H7L16 0H66V82H74V113H56V100H18V113H0ZM26 82H46V18H33Z',
  Ж: 'M0 0H21L36 41H40V0H59V41H63L78 0H99L79 49L100 100H78L63 59H59V100H40V59H36L21 100H0L20 49Z',
  З: 'M0 14L14 0H46L60 14V41L50 49L60 58V86L46 100H14L0 86V69H20V77L25 82H35L40 77V63L35 58H17V40H35L40 35V23L35 18H25L20 23V31H0Z',
  И: 'M0 0H18V57L41 0H60V100H42V43L19 100H0Z',
  Л: 'M0 100V82H7L16 0H65V100H45V18H33L26 89L15 100Z',
  П: 'M0 0H60V100H40V19H20V100H0Z',
  У: 'M0 0H21L33 47L42 0H63L41 87L28 100H3V82H19L24 76Z',
  Ф: 'M0 23L13 10H29V0H48V10H64L77 23V76L64 89H48V100H29V89H13L0 76ZM18 31V68L22 72H29V27H22ZM48 27V72H55L59 68V31L55 27Z',
  Ц: 'M0 0H20V82H40V0H60V82H68V113H50V100H0Z',
  Ч: 'M0 0H20V42L25 47H40V0H60V100H40V65H13L0 52Z',
  Ш: 'M0 0H19V82H34V0H53V82H68V0H87V100H0Z',
  Щ: 'M0 0H19V82H34V0H53V82H68V0H87V82H95V113H77V100H0Z',
  Ь: 'M0 0H20V35H47L60 48V87L47 100H0ZM20 53V82H35L40 77V58L35 53Z',
  Э: 'M0 14L14 0H46L60 14V86L46 100H14L0 86V69H20V77L25 82H35L40 77V59H15V41H40V23L35 18H25L20 23V31H0Z',
  Ю: 'M0 0H20V41H34V14L48 0H78L92 14V86L78 100H48L34 86V59H20V100H0ZM53 23V77L58 82H68L73 77V23L68 18H58Z',
  Я: 'M60 0H13L0 13V47L12 59L0 100H21L32 63H40V100H60ZM40 18V45H25L20 40V23L25 18Z',
}
caps.Й = caps.И + 'M12 -20H48V-9H12Z'
caps.Ё = caps.E + 'M5 -22H21V-9H5ZM35 -22H51V-9H35Z'
caps.Ы = caps.Ь + 'M73 0H93V100H73Z'
caps.Ъ = caps.Ь.replace('M0 0', 'M-13 0').replace('H0Z', 'H0V18H-13Z')

const same: Record<string, string> = { А: 'A', В: 'B', Е: 'E', К: 'K', М: 'M', Н: 'H', О: 'O', Р: 'P', С: 'C', Т: 'T', Х: 'X' }
const widths: Record<string, number> = { I: 20, L: 54, E: 56, F: 56, M: 76, W: 85, Л: 65, Д: 74, Ж: 100, Ф: 77, Ц: 68, Ш: 87, Щ: 95, Ы: 93, Ю: 92, Ъ: 73, ' ': 25 }
const paths = new Map<string, Path2D>()
const advance = (letter: string) => (widths[letter] ?? 60) + 15

// Keep words together. An unbroken 200-character input still fits, by splitting across rows.
export function linesFor(page: string, aspect: number) {
  const limit = Math.max(8, Math.round(Math.sqrt(page.length * aspect * 1.7)))
  const rows: string[] = []
  let line = ''
  for (const word of page.split(' ')) {
    if (line && line.length + 1 + word.length > limit) {
      rows.push(line)
      line = ''
    }
    const letters = Array.from(word)
    // Keep ordinary long words whole. Balance overlong runs so the final row isn't a single letter.
    const parts = Math.ceil(letters.length / Math.max(14, limit))
    for (let n = parts; n > 1; n--) rows.push(letters.splice(0, Math.ceil(letters.length / n)).join(''))
    line = line ? line + ' ' + word : letters.join('')
  }
  return [...rows, line]
}

// Only runs when the selected word or phrase changes. Store coverage in alpha for mip filtering.
export function raster(c: OffscreenCanvas, page: string, aspect: number) {
  const rows = linesFor(page, aspect).map(line => {
    const letters = Array.from(line, ch => same[ch] ?? ch)
    const width = letters.reduce((w, ch) => w + advance(ch), -15)
    return { letters, width }
  })
  const width = Math.max(1, ...rows.map(row => row.width))
  const top = /[ЁЙ]/.test(rows[0].letters.join('')) ? 22 : 0
  const bottom = /[ДЦЩQ]/.test(rows[rows.length - 1].letters.join('')) ? 13 : 0
  const height = top + 100 + 137 * (rows.length - 1) + bottom
  const scale = Math.min(4, 2400 / (width + 56), 1400 / (height + 64))
  c.width = Math.ceil((width + 56) * scale)
  c.height = Math.ceil((height + 64) * scale)
  const ctx = c.getContext('2d')!
  ctx.strokeStyle = 'white'
  ctx.lineJoin = 'bevel'
  ctx.lineWidth = 4.2
  ctx.font = '900 132px "Arial Black", Arial, sans-serif'
  ctx.textAlign = 'center'
  for (const [i, row] of rows.entries()) {
    let x = 28 + (width - row.width) / 2
    for (const ch of row.letters) {
      ctx.setTransform(scale, 0, -.065 * scale, scale, (x + 3.25 + (ch === 'Ъ' ? 13 : 0)) * scale, (32 + top + i * 137) * scale)
      if (caps[ch]) {
        let path = paths.get(ch)
        if (!path) {
          path = new Path2D(caps[ch])
          paths.set(ch, path)
        }
        ctx.stroke(path)
      } else if (ch !== ' ') ctx.strokeText(ch, 30, 98, 60)
      x += advance(ch)
    }
  }
  return { width, height, scale }
}
