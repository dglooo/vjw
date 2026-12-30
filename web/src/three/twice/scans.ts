// ДВА ВРЕМЕНИ · the two scans, from the files other scenes already serve: a hand (CC0) and the light ICT FaceKit head (MIT).
import { loadScan } from '../../vs3/kit/lib/model-scans.js'
import type { Raw } from './flesh'

async function face(): Promise<Raw> {
  const r = await fetch(import.meta.env.BASE_URL + 'vs3/visage/head_lo.bin')
  if (!r.ok) throw new Error('FaceKit HTTP ' + r.status)
  const raw = await r.arrayBuffer(), view = new DataView(raw)
  if (view.getUint32(0, true) !== 0x48475356) throw new Error('Invalid FaceKit file')
  const n = view.getUint32(4, true), at = 8 + n
  const { blocks }: { blocks: { name: string; offset: number; length: number; q: number }[] } = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 8, n)))
  const [pos, idx] = ['pos', 'idx'].map(k => blocks.find(b => b.name === k)!)
  return {
    pos: Float32Array.from(new Int16Array(raw.slice(at + pos.offset, at + pos.offset + 2 * pos.length)), x => x * pos.q),
    idx: new Uint16Array(raw.slice(at + idx.offset, at + idx.offset + 2 * idx.length)),
  }
}
export async function scans() {
  const [group, head] = await Promise.all([loadScan('hand'), face()]), g = group.children[0].geometry
  return { hand: { pos: g.getAttribute('position').array, idx: g.getIndex()!.array } as Raw, head }
}
