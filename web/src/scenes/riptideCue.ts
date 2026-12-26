// The wave can open before the drums come back. Remember a quiet build briefly,
// then hand one strong return to flight(), which keeps its airborne lockout.
export function riptideCue() {
  let remaining = 0
  return (dt: number, fold: number, bass: number, kick: number, drop: number, suppress = false) => {
    if (suppress) {
      remaining = 0
      return drop
    }
    remaining = Math.max(0, remaining - dt)
    if (fold > .12 && bass < .45 && kick < .27) remaining = 2.5
    const returning = remaining > 0 && fold < .07 && bass > .7 && kick > .6
    if (drop > .25 || returning) remaining = 0
    return returning ? 1 : drop
  }
}
