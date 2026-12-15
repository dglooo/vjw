# Ad-hoc: fake-camera clip for hand + face tracking (G8)

## TL;DR
- Best pair, both from Wikimedia Commons by Uprising Man: **Alphabets – Ghanaian Sign Language (CC0)** and **Public Holidays in Ghana (CC0)**. Both are frontal, one signer, plain wall, 1080p, 30 fps.
- Alphabets covers face only / no hand (0–2.0 s), 1 hand (≈2.5–48 s), and an open palm turning to the side (≈9–11 s). Holidays covers face + 2 hands and fast moves.
- Missing: an empty frame with no person, a measured 0→70° turn of an open hand, and a clean single hand (in Alphabets the second hand sits low in the frame, partly visible).

## Freshness
2026-12-16. Metadata from the Commons API (imageinfo/extmetadata). I downloaded the files to `scratchpad/tracking-clip/dl/` and checked them with ffprobe. The ffmpeg contact sheets are in `scratchpad/tracking-clip/sheets/` (timestamps verified by eye on those sheets). All four files have an audio track: strip it with `-an`, and never commit audio.

## §1 Candidates
| # | File (page → direct URL) | Licence · author | Video | Segments (approximate s) |
|---|---|---|---|---|
| 1 | [page](https://commons.wikimedia.org/wiki/File:Alphabets_-_Ghanaian_Sign_Language.webm) · https://upload.wikimedia.org/wikipedia/commons/d/d8/Alphabets_-_Ghanaian_Sign_Language.webm | CC0 · Uprising Man | VP9 1920×1080, 30 fps, 51.1 s, 11.2 MB | face only / no hand 0–2.0 (arms down, below the frame) and 50.5–51; 1 hand raised ≈2.5–48 (fingerspelling A–Z; the 2nd hand rests at the bottom edge ⚠️ may be detected); open palm "B" 9.0–10.5 → turned sideways "C" ≈11 (angle ⚠️ unmeasured); letter graphics appear on the right ≈8–49 |
| 2 | [page](https://commons.wikimedia.org/wiki/File:Public_Holidays_in_Ghana_-_sign_language_interpretation.webm) · https://upload.wikimedia.org/wikipedia/commons/7/76/Public_Holidays_in_Ghana_-_sign_language_interpretation.webm | CC0 · Uprising Man | AV1 1878×1056, 30 fps, 77.5 s, 62.4 MB | face + 2 hands almost throughout; fast moves with motion blur ≈42, 45, 66, 69; arms crossed ≈18, 24, 30, 75; caption lower-left 0–6 and 60–66; wider shot (smaller face) |
| 3 | [page](https://commons.wikimedia.org/wiki/File:Nigerian_national_anthem_in_Nigerian_Sign_Language.webm) · https://upload.wikimedia.org/wikipedia/commons/2/21/Nigerian_national_anthem_in_Nigerian_Sign_Language.webm | CC BY-SA 4.0 · Sayvhior | VP9 1080×1920 **portrait**, 60 fps, 31.0 s, 8.8 MB | face + 2 hands, close and large, 0–31; a raised hand moves fast ≈0–3; no hand-free segment |
| 4 | [page](https://commons.wikimedia.org/wiki/File:Sovereign_States_in_Africa_-_Ghanaian_Sign_Language.webm) · https://upload.wikimedia.org/wikipedia/commons/9/97/Sovereign_States_in_Africa_-_Ghanaian_Sign_Language.webm | CC0 · Uprising Man | AV1 1878×1056, 30 fps, 133.7 s, 44.0 MB | face + 2 hands; heavy blur ≈30, 45, 55; hands at the waist ≈10, 25, 40, 90, 120; the lighting shifts and a door sits at the right edge (busier) |
| 5 | [page](https://commons.wikimedia.org/wiki/File:Anteroom._Geb%C3%A4rdensprache_in_Musikvideos.webm) | CC BY-SA 4.0 · ÖGLB-Benutzer | 1920×1080, 460.6 s, 266 MB | not downloaded; segments ⚠️ unverified |

## §2 Recommendation and gaps
- Best: #1 Alphabets for the face-only, 1-hand and palm-turn segments, plus #2 Holidays for the 2-hand and fast segments. Both are CC0, so they need no attribution header (provenance is still recorded). Both are landscape, close to the 1280×720 fake camera. #3 is the backup for a close face + 2 hands, but it is portrait and CC BY-SA.
- Still missing: (a) an empty frame with no person; (b) a strict open-hand turn from 0 to 70° (#1 only goes from palm-front to the sideways C shape, and the angle is not measured); (c) a strict single-hand segment (in #1 the low second hand may count as a hand).
- implication: segment (a) could be made from a crop of the plain wall or a still frame. I did not test whether MediaPipe detects any hands in #1 at 0–2 s or in its 1-hand span.
