import { tensionMotion } from './tensionMotion'

export function eclipseMotion() {
  const move = tensionMotion()
  let busy = false, launched = 0
  return (...args: Parameters<typeof move>) => {
    const pose = move(...args)
    const hand = args[2].manualDrop
    // The latch admits an edge one frame before its eased pose moves. A manual
    // reversal starts from a moving pose and never passes through idle.
    const start = hand?.action === 'start' && hand.active
    if (hand?.busy && (!busy || start)) launched = pose.uClock
    busy = !!hand?.busy
    const uAge = pose.uClock - launched
    const uHit = busy ? Math.exp(-9 * uAge ** 2) : 0
    return { ...pose, uAge, uHit, uOpen: pose.uOpen + (1 - pose.uOpen) * .78 * uHit }
  }
}
