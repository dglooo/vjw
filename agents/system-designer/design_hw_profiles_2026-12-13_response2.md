# Skeptic response, part 2: the governor rule (rev 2)

Replaces in rev 1: the step rule in F1 and Variant A's risk 5. Part 1: `design_hw_profiles_2026-12-13_response.md`.

## §1 Terms
- **Bill**: the GPU ms that `governor.frame` gets for a frame. Rev 2: the sum, over the scenes drawn in the frame, of each scene's median of its last 8 timer results (`engine.ts:43, 181-200`), plus the WebGPU term (`quality.ts:71`). A fade draws two scenes (`engine.ts:250-251`). Today `app.ts:673` passes the incoming scene alone (`app.ts:653`), and a new scene has no result in its first frames.
- **Timed**: the governor has received a GL bill above 0 at least once. It infers this from its input; no flag is passed. Without `EXT_disjoint_timer_query_webgl2` the map stays empty (`engine.ts:181`), so the governor is never timed.
- **Late frame**: delta > 1.5 × `refreshMs`, as today.
- **GPU-late frame**: a late frame whose bill is ≥ `gpuShare` × `refreshMs`. While the governor is not timed, every late frame is GPU-late.

## §2 The rule
| Value | Rev 2 | Status |
|---|---|---|
| `gpuShare` | .6 (10.0 ms at 60 Hz) | new `GovernorOpts` field. ⚠️ Assumption, needs confirmation: a start value |
| Window and count | more than 3 GPU-late frames in 2 s | today's numbers; only the frame class is new |
| JS test | median JS of the last 120 frames < 10 ms | unchanged |
| Steps | ×.85 down, ×1.1 up | unchanged |
| Probe wait | 10 s, ×2 per failed probe, at most 160 s | unchanged |

1. Every late frame adds 1 to `drops`, as today.
2. A late frame that is not GPU-late does nothing else. It does not enter the 2 s window, restart the calm wait or fail a probe.
3. A GPU-late frame does what every late frame does today (`quality.ts:94-104`).
4. Not timed: rules 2 and 3 are today's rule, frame for frame.

```mermaid
flowchart LR
  L["late frame: drops + 1"] --> T{"timed?"}
  T -->|no| G["GPU-late: today's path"]
  T -->|yes| B{"bill >= .6 x refreshMs?"}
  B -->|yes| G
  B -->|no| N["nothing else"]
```

## §3 What the rule gives
Each property is one Vitest case on `createGovernor`:
- P1. Timed, bill < .6 × `refreshMs`: bursts of late frames change `drops` only.
- P2. Timed: every step-down lands on a frame whose bill is ≥ .6 × `refreshMs`.
- P3. A step-down needs today's whole condition and the bill test. So rev 2 removes cuts and adds no new reason to cut.
- P4. No bill at all: the scale sequence equals today's. The existing governor tests pass unchanged.

**Why .6.**
- It is the skeptic's falsification line (C1).
- At the floor in `governed.json` the bill was .37 and .56 × `refreshMs` (p50, p95): both under the line.
- The bill is partial. The canvas-sized passes (C7), the camera's GL (2.3 ms p95, STATE HEAD L21) and the compositor are outside it. So a GPU-bound frame can bill less than one period, and the line must sit below 1.

**Why this is not a rev 3 ms gate.** The line is a share of the measured refresh period, not a ms constant. No stage, star, save or check reads it. It can only withhold a step-down (P3). The governor still has no target: without late frames, no bill moves the scale.

**Limits.**
- Stalls that the GPU did not cause still cut a scene whose bill is over the line, until the bill is under it. ⚠️ Estimate (linear in pixels through F10's two points, taken under outside load): under Light, emerald-gate bills about 10.2 ms at the ceiling (1.17 Mpx on either display) and 7.5 ms one step down. So stalls can cost it one step (.64), not the floor.
- The rule reads the bill at each late frame, not a 2 s median of it. The bill is already a median of 8 results, so it follows a scale step about 5 results late. A long burst of late frames can take one step more than the bill warrants.
- A frame that is late from unbilled GPU work is not GPU-late, and nothing cuts it. `_response3.md` §2 measures this.
- Not timed: today's misfire stays.

## §4 Contracts (delta against rev 1)
```ts
// quality.ts
export interface GovernorOpts { gpuShare: number }  // + today's fields; default .6
export interface Governor { cut(): void }           // + today's members and rev 1's reset(range?)
// PROFILES: light { min: .6, max: .75 }, full { min: .6, max: 1 }
// app.ts:673: the third argument = gpuMs of shot.from + gpuMs of shot.to (a missing value counts 0)
```
