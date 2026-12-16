# Design response — reaction hotkeys, part e: §R1 diagrams

Part of `design_reaction_hotkeys_2026-12-16_response.md`.

## Component: who reads and writes the record
```mermaid
flowchart LR
  APP["app.ts<br/>lightGate = { last }"]
  APP -->|"648 camTick(now, gate)"| PT["camera.ts tick()<br/>points.tick, GAP + YIELD"]
  APP -->|"649 turn(steps, gate, t)"| TURN["turn()<br/>least recent starter first"]
  TURN --> RX["reactFrame<br/>reactions.tick"]
  TURN --> OV["camOverlayFrame<br/>stepSwitch"]
  APP -->|"673 the vs2 mix moves"| MIX["last = max(last, now - RAMP)"]
  G[("LightGate.last")]
  PT <--> G
  RX <--> G
  OV <--> G
  MIX --> G
  RX -->|"analyser to commit"| SET["settings.patch"]
  SET -.->|"next frame"| MIX
```

## Sequence: the row `react-8hz-sum`
Pads on KeyC and on Digit1, 250 ms each, 125 ms apart: 8 presses per 1 s. Times in seconds.
```mermaid
sequenceDiagram
  participant C as pad KeyC
  participant K as pad Digit1
  participant O as overlay
  participant R as reactions
  participant G as lightGate
  C->>O: 0.000 want on
  O->>G: open, the rise starts, last = 0
  K->>R: 0.125 want off
  R->>G: closed until 0.5, wait
  Note over C,K: 0.25, 0.375, 0.5 flip both wants back
  Note over O,R: 0.5 the gate is open, k = want and g = want, no start
  K->>R: 0.625 want off
  R->>G: open, the fall starts, last = 0.625
  C->>O: 0.75 want off
  O->>G: closed until 1.125, wait
  Note over C,K: 1.0 flips the overlay's want back, 1.125 nothing waits
  C->>O: 1.25 want off
  O->>G: open, the fall starts, last = 1.25
  Note over G: starts at 0, 0.625, 1.25, 1.875 = 1.6 runs per 1 s
```

## What the control shows
With a private gate per feature (the design before rev 2) the same presses start the overlay at 0, 0.75 and 1.5, and the reactions at 0.125, 0.875 and 1.625. Two starts lie 0.125 s apart. Meter G catches that on any scene (part `_i`).

## State: one reaction (rev 2, replaces `_f`:64-72)
```mermaid
stateDiagram-v2
  [*] --> On
  On --> Falling: want off, and the gate opens for the falls
  Falling --> Muted: 0.2 s passed
  Muted --> Rising: want on, no fall and no pick waits, and the gate opens
  Rising --> On: 0.2 s passed
```
"The gate" is the shared record of I-LG1. No transition starts "at once" after another start: the chord rule is gone (part `_g`).
