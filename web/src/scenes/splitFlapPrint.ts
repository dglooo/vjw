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

// Keep untouched cards photographic. The four paints are median RGB samples
// from the plate, so no edge of the old glyph repeats across a new one.
export function printFlaps(plate: HTMLImageElement, text: string) {
  const letters = inscription(text)
  if (!letters) return plate
  const original = headline.replace(' ', '')
  const canvas = new OffscreenCanvas(plate.width, plate.height)
  const c = canvas.getContext('2d')!
  c.drawImage(plate, 0, 0)
  c.font = '900 128px "Arial Black", Arial, sans-serif'
  c.lineJoin = 'bevel'
  c.lineWidth = 5
  letters.forEach((letter, i) => {
    if (letter === original[i]) return
    const x = bounds[2*i], w = bounds[2*i+1]-x, lower = i >= 8
    const y = lower ? 460 : 57, h = lower ? 439 : 294, pin = lower ? 664 : 203
    c.fillStyle = lower ? '#f2b102' : '#171717'
    c.fillRect(x+8, y-6, w-16, h+13)
    if (letter) {
      const m = c.measureText(letter)
      const width = m.actualBoundingBoxLeft + m.actualBoundingBoxRight + 5
      const height = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent + 5
      const sx = Math.min((w - 35)/width, h/height * 1.23)
      c.save()
      c.setTransform(sx, 0, 0, h/height, x+(w-sx*width)/2, y)
      c.fillStyle = c.strokeStyle = lower ? '#121212' : '#e7d8c6'
      c.strokeText(letter, m.actualBoundingBoxLeft+2.5, m.actualBoundingBoxAscent+2.5)
      c.fillText(letter, m.actualBoundingBoxLeft+2.5, m.actualBoundingBoxAscent+2.5)
      c.restore()
    }
    c.drawImage(plate, x, pin-4, w, 8, x, pin-4, w, 8)
    for (const side of [x,x+w-17]) c.drawImage(plate, side, pin-36, 17, 72, side, pin-36, 17, 72)
  })
  return canvas
}
