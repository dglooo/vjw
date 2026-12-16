# Design — reaction hotkeys, part b: the reaction table and the "lead" mapping (all variants)

Part of `design_reaction_hotkeys_2026-12-16.md` (TL;DR and Freshness there).

## B1 The reaction table (R6)
The ours ids and the donor-core ids are `Sources` keys. The donor core writes its ids into `src` in every mode (`bind.ts:38`, `audio/donor.ts:112-113`). The vs3 names are `Vs3Out` fields (`audio/vs3.ts:16`).

| reaction | ours ids | donor-core ids | vs3 fields |
|---|---|---|---|
| kick | `kick`, `kickAccent` | `syn_BassHits`, `syn_OnBeat` | `kick` |
| snare | `snare` | `syn_MidHits`, `syn_Hits` | `onMid` |
| bass | `bass`, `sub`, `reese`, `wobble`, `wobbleDepth`, `reeseLevel`, `subBody`, `reeseBody` | `syn_BassLevel`, `syn_BassPresence` | `sub` |
| lead | `mid`, `treb`, `tonal`, `voice`, `band22`, `band27` | `syn_MidLevel`, `syn_MidHighLevel`, `syn_HighLevel`, `syn_MidPresence`, `syn_MidHighPresence`, `syn_HighPresence` | `mids`, `highs`, `air` |

The rule in one line: kick = the low hits, snare = the mid hits, bass = the low levels, lead = the mid and high levels plus the melody levels. The bass row = the `bass` level plus the Sources tab's `bass` group (`bind.ts:47`).

## B2 Why "lead" maps this way
1. The app separates no sources. A lead line or a vocal shows only as level above the bass. `tonal` and `voice` are the only signals that follow melodic content (`bind.ts:49`).
2. Each analyser has ids in all four rows, so each key acts in each mode. The vs3 host takes `mids`, `highs` and `air` from the three donor levels in ours and vs2 mode (`vs3/host.ts:63-65`) and from `Vs3Out` in vs3 mode (`:55-57`). A vs3 scene answers the lead key alike in all three modes.
3. The melody ids alone make a dead key. The built-ins bind `tonal` once, `mid` twice, `treb` and `voice` never (literal `source:` bindings in `scenes/builtin.ts`).
4. `band22` and `band27` are ours' feed of `syn_MidHighLevel` and `syn_HighLevel` (`fx/syn.ts:55-56`). Without them the lead key does nothing on a SYN scene in ours mode.

Left out, with the reason:
- `pitch`: a key colour, not a level. 0 would jump the hue. `gain()` spares it too (`bind.ts:103`).
- `hats`, `syn_MidHighHits`, `syn_HighHits`: percussion. The user ordered no hats key, so 20 built-in bindings stay live (research §1). A fifth reaction is one table row and one key.
- `onset`, `energy`, `syn_Level`, `syn_Presence`, arrangement, timing, the beat LFOs, the donor macros: they follow the whole mix or the grid.
- The other 30 bands: a band binds a frequency, not an instrument.

## B3 Known limit L1: SYN scenes in ours mode
ours feeds five SYN names from a source of another row (`fx/syn.ts:52-66`):

| SYN name | ours feed | key in ours mode | key in vs2 mode |
|---|---|---|---|
| `syn_Level` | `reeseBody` | bass | none |
| `syn_MidLevel` | `reeseBody` | bass | lead |
| `syn_MidPresence` | `reeseBody` | bass | lead |
| `syn_MidHighPresence` | `hats` | none | lead |
| `syn_HighPresence` | `hats` | none | lead |

- Cause: ours stands `reeseBody` and `hats` in for the mid and high levels of a SYN scene.
- The other 11 SYN names answer the same key in both modes.
- T-RK6c pins this list, so it cannot grow unseen.
- Only Variant C removes it.
