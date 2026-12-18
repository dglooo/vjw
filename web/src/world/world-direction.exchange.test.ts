import { describe, expect, it, vi } from 'vitest'
import type { SceneDoc } from '../doc'
import { createDirectionExchange, type DirectionBinding } from './direction'
import { codec } from './portable'
import { directionCast, emptyWorld, parseWorld, type Direction, type Vec3, type WorldSpec } from './spec'

const wolf = '16ac96339d06f7def9af20d5d9b27622d61e53580dab43970c9edb1bffbe8f84'
function world(): WorldSpec {
  return {
    ...emptyWorld(), stage: 'night-shift', assets: [wolf],
    instances: [
      { id: 'second', role: 'runner', digest: wolf, visible: true, translation: [0, 0, 0], rotation: [0, 0, 0], scale: .75 },
      { id: 'first', role: 'lead', digest: wolf, visible: true, translation: [0, 0, 0], rotation: [0, 0, 0], scale: 1 },
    ],
  }
}

function direction(): Direction {
  return {
    cue: 'phrase8',
    keys: [
      { beat: 0, anchor: 'lead', yaw: -60, lift: -.5, distance: 12, fov: 65 },
      { beat: 8, anchor: 'runner', yaw: 60, lift: 1, distance: .6, fov: 25 },
      { beat: 20, anchor: 'pair', yaw: 0, lift: 0, distance: 3, fov: 48 },
      { beat: 32, anchor: 'eye', yaw: 31, lift: .035, distance: 1, fov: 30 },
    ],
  }
}

function setup() {
  const live: DirectionBinding = {
    scene: 'secret.glb', layer: 3, generation: 7, owner: 5, runtime: {}, spec: world(),
    width: 1280, height: 720, sizes: new Map<string, Vec3>([['first', [1.011, 2, 99]], ['second', [0, 1.5, 3]]]),
  }
  return Object.assign(createDirectionExchange(() => live), { live })
}
const reply = (ticket: string) => JSON.stringify({ v: 1, ticket, ...direction() })

describe('T3 persisted direction', () => {
  it('round-trips a real portable model and rejects an invalid take inside a bundle', async () => {
    const fs = 'node:fs'
    const { readFileSync } = await import(/* @vite-ignore */ fs)
    const bytes = new Uint8Array(readFileSync('public/models/Wolf.glb'))
    const input = { ...world(), direction: direction() }
    const scene: SceneDoc = {
      v: 1, id: 'example', name: 'Example', star: false,
      layers: [{ gen: { ref: 'native/world' }, world: input, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
    }
    const file = await codec({ scenes: [scene], blobs: new Map([[wolf, new Blob([bytes])]]) })
    if (!(file instanceof Blob)) throw Error('Expected a portable file')
    const imported = await codec(file)
    if (imported instanceof Blob) throw Error('Expected imported scenes')
    expect(imported.scenes[0].layers[0].world).toStrictEqual(input)
    const data = JSON.parse(await file.text())
    data.scenes[0].layers[0].world.direction.ticket = 'transient'
    await expect(codec(new Blob([JSON.stringify(data)]))).rejects.toThrow(/direction.ticket/)
  })

  it('checks role and local calibration independently of IDs, order or stage alone', () => {
    const spec = world()
    const take = direction()
    const read = () => parseWorld({ ...spec, direction: take })
    expect(directionCast(spec).actors.map(a => a.id)).toEqual(['first', 'second'])
    const copy = read().direction!
    copy.keys[0].yaw++
    expect(take.keys[0].yaw).toBe(-60)
    spec.instances.reverse()
    expect(read().direction).toStrictEqual(take)
    spec.assets.push('a'.repeat(64))
    spec.instances[0].digest = spec.assets[1]
    expect(read).toThrow(/anchor/)
    spec.instances[0].digest = wolf
    delete spec.instances[0].role
    expect(read).toThrow(/anchor/)
    expect(directionCast(spec).staged).toBe(false)
  })

  it('rejects hidden or absent anchors and unknown persisted fields', () => {
    const spec = world()
    for (const extra of [{ preview: true }, { v: 1 }, { ticket: 'old' }]) {
      expect(() => parseWorld({ ...spec, direction: { ...direction(), ...extra } })).toThrow(/direction/)
    }
    spec.instances[0].visible = false
    expect(() => parseWorld({ ...spec, direction: direction() })).toThrow(/anchor/)
    expect(directionCast(spec).anchors).toEqual(['lead', 'eye'])
    expect(() => parseWorld({ ...emptyWorld(), direction: direction() })).toThrow(/anchor/)
  })
})

describe('T5 local exchange', () => {
  it('exports only quantized geometry, bounded framing and a fresh random ticket', () => {
    const { request, live } = setup()
    const read = vi.fn()
    Object.defineProperty(live.spec, 'asset', { get: read })
    Object.defineProperty(live.spec.instances[1], 'filename', { get: read })
    const payload = request()
    expect(payload).toStrictEqual({
      v: 1, ticket: expect.stringMatching(/^[a-f0-9]{32}$/), aspect: 16 / 9,
      cast: [[.51, 1, 32], [0, .75, 1.5]], anchors: ['lead', 'runner', 'pair', 'eye'], crossing: [8, 20],
    })
    expect(request().ticket).not.toBe(payload.ticket)
    expect(read).not.toHaveBeenCalled()
    live.width = 1
    expect(request).toThrow(/viewport/)
    live.width = 720
    live.sizes = new Map()
    expect(request).toThrow(/load/)
    live.spec.instances = []
    expect(request).toThrow(/Show/)
  })

  it('limits generic casts to visible actors and protects offered anchors from mutation', () => {
    const { live, request, accept } = setup()
    delete live.spec.stage
    for (const actor of live.spec.instances) delete actor.role
    live.spec.instances[0].visible = false
    const one = request()
    expect(one).toMatchObject({ anchors: ['lead'], crossing: null, cast: [[.51, 1, 32]] })
    one.anchors.push('runner', 'pair', 'eye')
    expect(() => accept(reply(one.ticket), vi.fn())).toThrow(/anchor/)
    const keys = direction().keys.map(k => ({ ...k, anchor: 'lead' }))
    const manual = { cue: 'manual', keys }
    expect(accept(JSON.stringify({ ...manual, v: 1, ticket: one.ticket }), vi.fn())).toStrictEqual(manual)
    live.spec.instances[0].visible = true
    expect(request().anchors).toEqual(['lead', 'runner', 'pair'])
    expect(directionCast(live.spec).actors).toEqual(live.spec.instances)
  })

  it('enforces the UTF-8 cap before parsing, including multibyte input', () => {
    const { request, accept } = setup()
    const valid = reply(request().ticket).padEnd(8192)
    expect(() => accept(valid + ' ', vi.fn())).toThrow(/8 KiB/)
    expect(() => accept('я'.repeat(4097), vi.fn())).toThrow(/8 KiB/)
    expect(accept(valid, vi.fn())).toStrictEqual(direction())
  })

  it('refuses extra or missing fields and invalid cue or version without consuming', () => {
    const { request, accept } = setup()
    const row = { v: 1, ticket: request().ticket, ...direction() }
    const validate = vi.fn()
    for (const extra of [
      { glb: [1] }, { filename: 'Wolf.glb' }, { url: 'https://example.org' }, { code: 'alert()' },
      { v: '1' }, { v: 2 }, { ticket: 7 }, { cue: 'phrase' }, { cue: ['manual'] }, { keys: undefined },
    ]) expect(() => accept(JSON.stringify({ ...row, ...extra }), validate)).toThrow()
    expect(validate).not.toHaveBeenCalled()
    expect(accept(JSON.stringify(row), validate)).toStrictEqual(direction())
  })

  it('rejects ordering, count, coercion, out-of-range keys and unknown fields at both boundaries', () => {
    const { live, request, accept } = setup()
    const ticket = request().ticket
    const { keys } = direction()
    const invalid = [
      { anchor: 'camera' }, { yaw: '1' }, { yaw: -61 }, { yaw: 60.01 }, { yaw: Infinity }, { lift: NaN },
      { lift: -.51 }, { lift: 1.1 }, { lift: false }, { distance: .59 }, { distance: 12.1 },
      { fov: 24.9 }, { fov: 65.1 }, { fov: undefined }, { code: 'run' },
      { beat: 0 }, { beat: 20 }, { beat: 21 }, { beat: 1.5 }, { beat: '8' },
    ]
    const ten = Array.from({ length: 10 }, (_, i) => ({ ...keys[0], beat: i === 9 ? 32 : i }))
    for (const rows of [
      ...invalid.map(patch => [keys[0], { ...keys[1], ...patch }, ...keys.slice(2)]),
      [{ ...keys[0], beat: 1 }, ...keys.slice(1)], [...keys.slice(0, 3), { ...keys[3], beat: 31 }],
      [keys[0], keys[2], keys[3]], [...ten.slice(0, 9), keys[2], keys[3]],
    ]) {
      const take = { cue: 'manual', keys: rows }
      expect(() => parseWorld({ ...live.spec, direction: take })).toThrow(/direction.keys/)
      expect(() => accept(JSON.stringify({ v: 1, ticket, ...take }), vi.fn())).toThrow(/reply.keys/)
    }
    expect(accept(JSON.stringify({ v: 1, ticket, cue: 'manual', keys: ten }), vi.fn()).keys).toEqual(ten)
  })

  it('keeps a failed reply editable and retires both phases on an owner change, even on return', () => {
    const exchange = setup()
    const path = vi.fn()
    const first = exchange.request()
    expect(exchange.ticket).toBe(first.ticket)
    expect(() => exchange.accept('{', path)).toThrow(SyntaxError)
    expect(exchange.ticket).toBe(first.ticket)
    exchange.invalidate()
    expect(exchange.ticket).toBeUndefined()
    expect(() => exchange.accept(reply(first.ticket), path)).toThrow(/new take/)
    const second = exchange.request()
    expect(() => exchange.accept(reply(first.ticket), path)).toThrow(/expired/)
    expect(path).not.toHaveBeenCalled()
    const take = exchange.accept(reply(second.ticket), path)
    expect(exchange.ticket).toBeUndefined()
    exchange.invalidate()
    expect(() => exchange.check(take)).toThrow(/new take/)
    expect(path).toHaveBeenCalledTimes(1)
  })

  it('consumes only after successful path validation and expires the pending take on reissue', () => {
    const { request, accept, check, invalidate } = setup()
    const old = reply(request().ticket)
    const text = reply(request().ticket)
    expect(() => accept(old, vi.fn())).toThrow(/ticket/)
    expect(() => accept(text, () => { throw Error('collision') })).toThrow(/collision/)
    const take = accept(text, vi.fn())
    expect(() => accept(text, vi.fn())).toThrow(/used/)
    check(take)
    const another = reply(request().ticket)
    expect(() => check(take)).toThrow()
    invalidate()
    expect(() => accept(another, vi.fn())).toThrow()
  })

  it.each<[(live: DirectionBinding) => void]>([
    [live => live.scene = 'other'], [live => live.layer++], [live => live.generation++], [live => live.owner++],
    [live => live.runtime = {}], [live => live.spec = world()], [live => live.width++],
    [live => { live.width /= 2; live.height /= 2 }], [live => live.spec.instances[0].visible = false],
    [live => live.spec.instances[1].translation[0]++], [live => live.sizes = new Map()],
    [live => live.sizes.get('first')![0] += .0001],
  ])('invalidates reply and pending binding on change %#', change => {
    for (const pending of [false, true]) {
      const { request, accept, check, live } = setup()
      const text = reply(request().ticket)
      const take = pending ? accept(text, vi.fn()) : null
      change(live)
      const use = () => take ? check(take) : accept(text, vi.fn())
      expect(use).toThrow()
      expect(use).toThrow(/Request a new take/)
    }
  })
})
