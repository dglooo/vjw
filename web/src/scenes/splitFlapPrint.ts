import { headline } from './negativeLettering'

// Left and right edges of the thirteen cards, in original plate pixels.
export const bounds = [
  20,235, 254,439, 457,650, 670,865, 884,1069, 1083,1266, 1286,1466, 1483,1660,
  15,338, 353,660, 674,993, 1007,1322, 1337,1664,
]

export function inscription(text: string) {
  const phrase = text.normalize('NFC').trim().toUpperCase().replace(/\s+/g, ' ')
  if (!phrase || phrase === headline) return
  const [top, ...rest] = phrase.split(' ')
  const row = (letters: string[], length: number) => {
    const pad = Math.max(0, Math.floor((length-letters.length)/2))
    return Array.from({ length }, (_, i) => letters[i-pad] ?? '')
  }
  return [...row([...top], 8), ...row(rest.length ? [...rest.join('')] : [...top].slice(8), 5)]
}

// Only an edited inscription needs printing. Borrow the pigments from the
// bare card and the stem of Т, then put the original hardware back on top.
export function printFlaps(plate: HTMLImageElement, text: string) {
  const letters = inscription(text)
  if (!letters) return plate
  const canvas = new OffscreenCanvas(plate.width, plate.height)
  const c = canvas.getContext('2d')!
  c.drawImage(plate, 0, 0)
  const paint = (x: number, y: number, w: number, h: number) => {
    const swatch = new OffscreenCanvas(w, h)
    swatch.getContext('2d')!.drawImage(plate, x, y, w, h, 0, 0, w, h)
    return c.createPattern(swatch, 'repeat')!
  }
  const black = paint(381, 216, 45, 116), cream = paint(326, 215, 40, 131), gold = paint(485, 724, 42, 87)
  c.font = '900 128px "Arial Black", Arial, sans-serif'
  c.lineJoin = 'bevel'
  c.lineWidth = 5
  letters.forEach((letter, i) => {
    const x = bounds[2*i], w = bounds[2*i+1]-x, lower = i >= 8
    const y = lower ? 460 : 57, h = lower ? 439 : 294, pin = lower ? 664 : 203
    c.fillStyle = lower ? gold : black
    c.fillRect(x+8, y-6, w-16, h+13)
    if (letter) {
      const m = c.measureText(letter)
      const width = m.actualBoundingBoxLeft + m.actualBoundingBoxRight + 5
      const height = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent + 5
      const sx = Math.min((w - 35)/width, h/height * 1.23)
      c.save()
      c.setTransform(sx, 0, 0, h/height, x+(w-sx*width)/2, y)
      c.fillStyle = c.strokeStyle = lower ? black : cream
      c.strokeText(letter, m.actualBoundingBoxLeft+2.5, m.actualBoundingBoxAscent+2.5)
      c.fillText(letter, m.actualBoundingBoxLeft+2.5, m.actualBoundingBoxAscent+2.5)
      c.restore()
    }
    c.drawImage(plate, x, pin-4, w, 8, x, pin-4, w, 8)
    for (const side of [x,x+w-17]) c.drawImage(plate, side, pin-36, 17, 72, side, pin-36, 17, 72)
  })
  return canvas
}
