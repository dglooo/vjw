/** Only this edge moves. The hub can feed recording and the element can feed speakers independently. */
export function analysisInput(hub: AudioNode, bus: AudioNode) {
  let current: AudioNode | null = hub
  hub.connect(bus)
  return (next: AudioNode | null = hub) => {
    if (current === next) return
    current?.disconnect(bus)
    next?.connect(bus)
    current = next
  }
}
