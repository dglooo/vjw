# Skeptic response, part 4: detection and the string table (rev 2)

Replaces in rev 1: rule 1 items 2-4 and its assumption, the state diagram, the "first start only" edge of the flowchart, and the key in "One control". Part 1: `design_hw_profiles_2026-12-13_response.md`.

## §1 Detection (C3, C4, C9)
1. `profileOf(renderer)` returns `full` when the whole renderer string contains one of four case-sensitive substrings: `GeForce GTX`, `GeForce RTX`, `RTX A`, `Radeon RX ` (with its trailing space). Any other string returns `light`: Apple, Intel, integrated Radeon, SwiftShader, masked and empty strings. It never parses ANGLE's comma fields.
2. The app detects at every start and stores no result.
3. `localStorage['vjw.profile']` holds a hand pick only. At start the profile is the key's value when that is `light` or `full`, else `profileOf(renderer)`.
4. A badge click sets the other profile. When that equals `profileOf(renderer)`, the click removes the key (back to auto). Else it stores the pick. The badge marks a hand pick (`store.profilePicked`).
5. No key. REC ignores the click. A flip resets the governor to the new range.
6. Accepted by the lead: entry-level GeForce parts read Full (rows 3-6), and so does Firefox's sanitized bucket (row 8). The governor and the badge cover them. Too low, one click away: Apple M-Pro and Max (row 13), Intel Arc, Quadro, Radeon Pro. A Windows laptop reports the GPU that Chrome uses, so the profile follows it at each start.

```mermaid
stateDiagram-v2
  [*] --> Auto: no key
  [*] --> Hand: key is light or full
  Auto --> Auto: each start, profileOf(renderer)
  Auto --> Hand: click, store the other profile
  Hand --> Auto: click back to the detected profile, remove the key
```

## §2 The string table (the rule's spec; a table test in `quality.test.ts`)
Sources: c = the castle.io corpus (URL in the skeptic file) · a = `chromium.googlesource.com/angle/angle/+/main/scripts/extension_data/nvidia_1660_linux.json` · r = this repo's harness records (skeptic §1.1) · b = Bugzilla 1566811 (a name, not a whole string) · s = skeptic §1.1 · x = composed from the lead's `RTX A` and the corpus form, not verbatim (G8).

| # | Renderer string | Profile | Src |
|---|---|---|---|
| 1 | `ANGLE (NVIDIA, NVIDIA GeForce GTX 1070 Direct3D11 vs_5_0 ps_5_0, D3D11)` | full | c |
| 2 | `ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)` | full | c |
| 3 | `ANGLE (NVIDIA, NVIDIA GeForce GTX 1050 Ti Direct3D11 vs_5_0 ps_5_0, D3D11)` | full | c |
| 4 | `ANGLE (NVIDIA, NVIDIA GeForce GTX 1650 Direct3D11 vs_5_0 ps_5_0, D3D11)` | full | c |
| 5 | `ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 Laptop GPU Direct3D11 vs_5_0 ps_5_0, D3D11)` | full | c |
| 6 | `ANGLE (NVIDIA, NVIDIA GeForce RTX 4050 Laptop GPU Direct3D11 vs_5_0 ps_5_0, D3D11)` | full | c |
| 7 | `ANGLE (NVIDIA, Vulkan 1.1.119 (NVIDIA GeForce GTX 1660 (0x00002184)), NVIDIA-440.100.0.0)` | full | a |
| 8 | `ANGLE (NVIDIA, NVIDIA GeForce GTX 980 Direct3D11 vs_5_0 ps_5_0), or similar` | full | c |
| 9 | `ANGLE (AMD, AMD Radeon RX 6600 Direct3D11 vs_5_0 ps_5_0, D3D11)` | full | c |
| 10 | `ANGLE (AMD, Radeon RX 580 Series Direct3D11 vs_5_0 ps_5_0, D3D11)` | full | c |
| 11 | `ANGLE (NVIDIA, NVIDIA RTX A2000 Direct3D11 vs_5_0 ps_5_0, D3D11)` | full | x |
| 12 | `ANGLE (Apple, ANGLE Metal Renderer: Apple M4, Unspecified Version)` | light | r |
| 13 | `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)` | light | c |
| 14 | `Apple GPU` | light | c |
| 15 | `ANGLE (Intel, Intel(R) UHD Graphics 630 (0x00003E92) Direct3D11 vs_5_0 ps_5_0, D3D11)` | light | c |
| 16 | `ANGLE (Intel, Mesa Intel(R) UHD Graphics 600 (GLK 2), OpenGL ES 3.2)` | light | c |
| 17 | `ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001636) Direct3D11 vs_5_0 ps_5_0, D3D11)` | light | c |
| 18 | `ANGLE (AMD, AMD Radeon(TM) Vega 8 Graphics (0x000015D8) Direct3D11 vs_5_0 ps_5_0, D3D11)` | light | c |
| 19 | `AMD Radeon(TM) RX Vega 10 Graphics` | light | b |
| 20 | `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)` | light | c |
| 21 | `WebKit WebGL` | light | r |
| 22 | `Mozilla` | light | s |
| 23 | the empty string | light | - |
