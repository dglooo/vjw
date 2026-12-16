# Skeptic challenge — live reaction hotkeys + MIDI (Tier 3 S2)

## TL;DR
- **BLOCKED**: 0 BLOCKER, 1 HIGH, 5 MEDIUM, 5 LOW. Variant A over B and C holds (part `_e` §2).
- **HIGH C1:** I-RK1, I-OV1 and I-PT1 are three separate gates. Pads on KeyC and Digit1 start 4 ramps per 1 s, so R2 fails at 8 presses/s split over two keys. The design states this itself (`_h`:17, D11) and defers it.
- **F-OFF is real** (`gl/post.ts`:73, :53, :61). The one-statement fix is safe on the Off path.
- **Funnels:** both reach every reader the design claims. They also reach MilkDrop through milk-sync, which the design calls out of scope (C8). They miss the natives' own `f.energy` / `f.onsets` reads: the bass key misses 18 built-in layer uses, the kick key 5 (C3).
- **RG4 holds in Chrome:** no bare-digit or bare-backquote shortcut; on a Mac ISO keyboard Chromium reports the key left of 1 as `Backquote`.

## Freshness
2026-12-16, architecture-skeptic (Opus 5.5). Design commit `44bc89d` (dev). `web/` is identical to `10e9569`: `44bc89d` touched `agents/` only.
- **Inputs:** `thoughts/spec_reaction_hotkeys.md` (Mood, Constraints, R1–R7); `agents/research/research_reaction_hotkeys_2026-12-16.md` §1–§7; `agents/system-designer/design_reaction_hotkeys_2026-12-16.md` + `_b` B1–B3, `_c` C1–C3, `_d` I1–I3, `_e`–`_h` (Variant A), `_i` (B), `_j` (C), `_k`.
- **Code** (Read/grep after `graphify explain "gain"` and `"hear"`): `app.ts`:240-367, :370-743; `bind.ts`:1-201; `gl/post.ts`:1-114; `gl/live.ts`:607-640, :715-745, :835-870; `fx/syn.ts`:40-144; `audio/vs3.ts`:10-30, :117-147; `gl/engine.ts`:204-221; `vs3/host.ts`:40-75, :260-300; `audio/donor.ts`:40-60, :100-200; `audio/features.ts`:100-150; `audio/settings.ts`:1-40, :95-135; `audio/presets.ts`:20-65; `audio/energy.ts`:8; `camera/overlay.ts`:60-100; `camera/points.ts`:112-145; `midi.ts`:1-100; `scenes/calib.ts`:1-70; `scenes/glitch.ts`:84-96; `scenes/tunnel.ts`:74-84; `scenes/particles.ts`:246-262; `milkdrop/native.ts`:41-125; `milkdrop/levels.ts`:1-45; `web/scripts/overlay-runner.mjs`:33-64; `agents/planner/plan_camera_tracking_2026-12-16_d.md`.
- **Web (RG4):** [Chrome keyboard shortcuts](https://support.google.com/chrome/answer/157179); [Chromium codereview 1943553002](https://codereview.chromium.org/1943553002) (landed, crrev 392970); [WebKit bug 244202](https://bugs.webkit.org/show_bug.cgi?id=244202); [Mozilla bug 1755096](https://bugzilla.mozilla.org/show_bug.cgi?id=1755096).
- **Notation:** `_x`:N = design part `_x`, line N. A "swing" = one luma step as the runner's `steps()` counts it (`overlay-runner.mjs`:44-58, reversal ≥ .10). "Rule (a)" = ≤ 3 swings in any closed 1 s window.

## Parts
| part | content |
|---|---|
| this file | TL;DR, Freshness |
| `_b` | §1 Findings C1–C4 |
| `_c` | §1 Findings C5–C8 |
| `_d` | §1 Findings C9–C11, §2 Checked and holding (reach) |
| `_e` | §2 (end: R7, F-OFF, I-RK1 alone, RG4, A over B and C), §3 Verdict, answers to the brief, recheck criteria |
