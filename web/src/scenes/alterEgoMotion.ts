import { echoSkinBind } from './echoSkinMotion'
import { firstLightBind, smooth } from './flight'
import { musicTail, type MusicFrame } from './musicTail'

export const alterEgoBind = { ...echoSkinBind, hats: firstLightBind.spray }

// Echo Skin keeps jaw, chin, mouth and lid channels between orientation and position.
// Send only yaw, pitch and translation to the two rigid portraits.
export function alterHeadPoses(live: number[], echo: number[]) {
  return [live[0], live[1], live[6], live[7], echo[0], echo[1], echo[6], echo[7]]
}

// The beat clock owns the attack and return. Audio only moves the point
// where the return starts. Six-argument callers keep their timed pose.
export function alterTurn() {
  let last = -Infinity, audio = NaN, high = false, age = Infinity, start = 0, releaseAt = Infinity
  let pose = 0, closing: number | undefined
  const tail = musicTail()
  return (time: number, bpm: number, drop: number, rate: number, hold: number, reveal: number, music?: MusicFrame, attackBeats = .72) => {
    const dt = time - last
    const hand = music?.manualDrop
    const skipped = music && (hand?.reset || music.now < audio || music.now - audio > .5)
    if (dt < 0 || dt > .5 || skipped) {
      age = releaseAt = Infinity
      high = !!music && Number.isFinite(last) && drop >= .5
      start = 0
      closing = undefined
    } else age += dt * Math.min(240, Math.max(60, bpm || 150)) / 60
    last = time
    audio = music?.now ?? NaN
    const restart = hand?.action === 'start' && releaseAt !== Infinity
    const launch = drop >= .5 && (restart || (!high && age >= hold))
    if (music) {
      const sustained = tail({ ...music, bpm, drop: Number(launch), hold })
      if (!sustained && releaseAt === Infinity) {
        releaseAt = age
        // A cut during the attack must return from the last visible pose.
        if (hand?.owned && hand.action === 'release') closing = pose
      }
    }
    const attack = attackBeats / rate
    const elapsed = music ? age - releaseAt : age - hold - attack
    const opening = closing ?? start + (1 - start) * smooth(age / attack)
    pose = age === Infinity ? 0 : opening * (1 - smooth(elapsed * rate / 2.5))
    if (launch) {
      start = pose
      closing = undefined
      releaseAt = Infinity
      age = 0
    }
    high = drop >= .5 || (high && drop > .15)
    if (hand && pose > reveal) hand.busy = true
    return Math.max(reveal, pose)
  }
}
