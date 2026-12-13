# Plan HW profiles: checkpoints
Part of `agents/planner/plan_hw_profiles_2026-12-13.md` (TL;DR and Freshness are there).

## Checkpoints

### CP1 (S1 + S2): a profile is detected, shown, and sets the scale range
The thinnest end-to-end slice: renderer string, profile, governor range, badge.

**Frozen contract**
```ts
// fx/toy.ts
export const DRAW_REF: readonly [1920, 1080]
// quality.ts
export type Profile = 'light' | 'full'
export const PROFILES: Record<Profile, Pick<GovernorOpts, 'min' | 'max'>> // light .6-.75, full .6-1
export function profileOf(renderer: string): Profile
export function startProfile(stored: string | null, renderer: string): { profile: Profile; picked: boolean }
export function flipProfile(profile: Profile, renderer: string): { profile: Profile; picked: boolean }
export function profileWord(profile: Profile, picked: boolean): string // Light | Full; a hand pick adds *
export interface Governor { reset(range?: Pick<GovernorOpts, 'min' | 'max'>): void } // plus today's members
export function outputFor(mode: QualityMode, baseW: number, baseH: number): { w: number; h: number; everyOtherFrame: boolean } // 60A: w * h <= 2 073 600
// gl/caps.ts
export function rendererOf(gl: WebGL2RenderingContext): string
export const renderer: string // never a field of Caps
// store.ts
interface UiSnapshot { profile: Profile; profilePicked: boolean } // plus today's fields
// app.ts
export function switchProfile(): void
// localStorage['vjw.profile']: absent = auto; 'light' | 'full' = a hand pick
```

**User-verifiable demo.** `cd web && npm run dev`, open http://localhost:5173/, press Start, mode 60A.
1. On the M4 the status group reads `Light`, then `60A · 0.75× · 0 drops`. The scale never reads above `0.75×`.
2. Click `Light`. It reads `Full*`. The scale reads `1.00×`, and the image gets sharper.
3. Reload the page. It still reads `Full*`.
4. Click `Full*`. It reads `Light`. In DevTools, `localStorage.getItem('vjw.profile')` is `null`.
5. Press R. While REC runs, the profile button is disabled.
6. On a Full HD output, 60A now draws a 1920x1080 canvas (before: 960x540). The projector image is sharper.
7. On the Windows PC (GTX 1070 or RTX 3060) the first start reads `Full`. If it reads `Light`: hover the button, send the GPU string to the lead, and click once.

What changes for the eye on the M4's own panel: the image is softer than before. Light draws at most 1343x869 there. Today 60A draws 1728x1118. This is the user's .75.

### CP2 (S3): one cap at 1920x1080; the contract names the profile

**Frozen contract**
```ts
// library.ts: appKnown().size is DRAW_REF at every window size, mode, scale and profile
// contract.ts
export function contract(known: Known, caps: Caps, profile: Profile) // limits gains { profile }
```

**User-verifiable demo.** `npm run dev`, a small window (for example 800x600), mode 60A.
1. Nothing changes for the eye. The Import verdict of a scene (L, then Import) no longer depends on the window size.
2. The lead asks the AI contract (the repo CLI's `contract --full`, STATE HEAD L29). `limits.drawSize` is `[1920, 1080]`, and `limits.profile` is `light` on the M4.
