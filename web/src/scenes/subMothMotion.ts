import { irisCoreBind } from './irisCoreMotion'

export const subMothBind = {
  ...irisCoreBind,
  sub: { ...irisCoreBind.bass, source: 'sub', attack: .012, release: .085 },
}

// Each wave gets a separate bank of grains, so the next kick cannot pull an
// expanding shell back into the speaker. The opening stroke launches one too.
export function mothStrokes() {
  const ages = new Float32Array(4).fill(2)
  let last = -Infinity, held = false, raised = false, slot = 0
  return (time: number, kick: number, open: number) => {
    const dt = time - last
    last = time
    if (dt < 0 || dt > .5) {
      ages.fill(2)
      raised = held = false
    } else {
      for (let i = 0; i < ages.length; i++) ages[i] += dt
    }
    const launch = open >= .67 && !raised
    if (launch || (kick >= .5 && !held && open > .4)) {
      slot = (slot + 1) % ages.length
      ages[slot] = 0
    }
    held = kick >= .5 || (held && kick > .15)
    raised = open >= .67 || (raised && open > .4)
    const age = ages[slot]
    const stroke = age < .55 ? 1.48 * Math.exp(-10 * age) * Math.sin(37 * age) : 0
    return { ages, stroke }
  }
}
