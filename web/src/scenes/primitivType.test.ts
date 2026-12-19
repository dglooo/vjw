import { expect, test, vi } from 'vitest'
import { BUILTIN } from './builtin'
import { linesFor } from './primitivGlyphs'
import { pagesFor, primitivType, sequence } from './primitivType'

vi.mock('../gl/engine', () => ({ fullscreenProgram: () => () => {} }))

test('PRIMITIV TYPE defaults to one letter per page, skipping whitespace and preserving repeats', () => {
  expect(primitivType.inputs.find(i => i.name === 'mode')?.default).toBe(3)
  expect(pagesFor('атлетика\n звука', 3)).toEqual([...'АТЛЕТИКАЗВУКА'])
  expect(pagesFor('е\u0308и\u0306ЁЙ', 3)).toEqual(['Ё', 'Й', 'Ё', 'Й'])
  expect(pagesFor('\t \n', 3)).toEqual([''])
  const pages = pagesFor('а\u0301ах', 3)
  const step = sequence()
  expect([0, 1, 2, 3].map(t => pages[step(t, 0, 0, 2, pages.length)])).toEqual(['А', 'А', 'Х', 'А'])
  expect(pagesFor('я', 3)).toEqual(['Я'])
})

test('PRIMITIV TYPE renders the entire title, then each word, and accepts blank edits', () => {
  const title = '  атлетика   звука  '
  expect(pagesFor(title, 0)).toEqual(['АТЛЕТИКА ЗВУКА', 'АТЛЕТИКА', 'ЗВУКА'])
  expect(pagesFor(title, 1)).toEqual(['АТЛЕТИКА', 'ЗВУКА'])
  expect(pagesFor(title, 2)).toEqual(['АТЛЕТИКА ЗВУКА'])
  expect(pagesFor('Ёж', 0)).toEqual(['ЁЖ'])
  expect(pagesFor('  ', 0)).toEqual([''])
})

test('word wrap keeps regular words together and balances a long unbroken run', () => {
  expect(linesFor('АТЛЕТИКА ЗВУКА', 16 / 9)).toEqual(['АТЛЕТИКА', 'ЗВУКА'])
  expect(linesFor('ЭЛЕКТРОНИКА', 16 / 9)).toEqual(['ЭЛЕКТРОНИКА'])
  const run = 'ABЯD'.repeat(50)
  const rows = linesFor(run, 16 / 9)
  expect(rows.join('')).toBe(run)
  expect(rows.length).toBeGreaterThan(1)
  expect(Math.max(...rows.map(r => r.length)) - Math.min(...rows.map(r => r.length))).toBeLessThanOrEqual(1)
})

test('two beats per cut, no double step on grid correction, wrap after last page', () => {
  const step = sequence()
  const indices = [0, 1.99, 2, 1.99, 2.01, 4, 6].map(b => step(b / 2, b, 120, 2, 3))
  expect(indices).toEqual([0, 0, 1, 1, 1, 2, 0])
})

test('silence runs at 120 BPM, changing tempo source keeps the current word', () => {
  const step = sequence()
  expect([0, 1, 1.99, 2].map(t => step(t, 0, 0, 4, 3))).toEqual([0, 0, 0, 1])
  expect(step(2.1, 25, 174, 4, 3)).toBe(1)
  expect(step(3.5, 29, 174, 4, 3)).toBe(2)
})

test('kick uses the shared flash gate', () => {
  expect(primitivType.flash).toEqual(['hit'])
  const gen = BUILTIN.find(b => b.id === 'builtin:primitiv-type')!.layers[0].gen
  expect(gen.ref).toBe(primitivType.id)
  expect(gen.bind?.hit).toMatchObject({ source: 'kick', min: 0, max: 1 })
})
