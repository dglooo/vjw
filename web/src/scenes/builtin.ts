import type { Binding } from '../bind'
import type { LayerDoc, SceneDoc } from '../doc'
import { SYN_BIND } from '../fx/syn'
import { acidWeaveBind } from './acidWeaveMotion'
import { deadSignalBind } from './deadSignalMotion'
import { liveBoxBind } from './blackBoxLiveMotion'
import { jawsBind } from './jawsMotion'
import { exchangeBind } from './exchangeMotion'
import { alterEgoBind } from './alterEgoMotion'
import { scarletHats } from './negativeLettering'
import { irisCoreBind } from './irisCoreMotion'
import { echoSkinBind } from './echoSkinMotion'
import { facetsBind } from './facetsMotion'
import { faceCutsBind } from './faceCutsMotion'
import { membraneBind } from './membraneMotion'
import { eyesBind } from './wallOfEyesMotion'
import { stereoBind } from './stereoLensesMotion'
import { splitFlapBind } from './splitFlapMotion'
import { unzipBind } from './unzipMotion'
import { choirBind } from './choirMotion'
import { pressureBind } from './pressureMotion'
import { subMothBind } from './subMothMotion'
import { firstLightBind } from './flight'
import { galaxyBind } from './galaxyFlight'
import { mantisBind } from './mantisMotion'
import { silkWebBind } from './silkWebMotion'
import { wildBind } from './wildformData'
import { rootsBind } from './rootsMotion'
import { ridgeBind } from './ridgelineMotion'
import { phaseShiftBind } from './phaseShiftMotion'
import { tensionBind } from './tensionMotion'
import { densityBind } from './density'
import { torsionBind } from './torsionMotion'
import { plungeBind } from './plungeMotion'
import { sectionBind } from './sectionMotion'
import { MILK_SCENES, spread } from '../milkdrop/presets'

// own/bloom's VJW_BIND (plan_td_look.md S1.4), for the two scenes that end on it; ⚡ = VJW_FLASH, ≤3 onsets/s
const BLOOM: Record<string, Binding> = {
  threshold: { source: 'build', amount: 1, attack: 1, release: 1, min: 0.35, max: 0.15 }, // a build lowers it (min > max inverts)
  glow: { source: 'kick', amount: 1, attack: 0, release: 0.2, min: 0, max: 1 }, // ⚡ a kick pulses the glow
  level: { source: 'drop', amount: 1, attack: 0, release: 1.5, min: 0, max: 1 }, // ⚡ the drop floods it
  rampShift: { source: 'bar', shape: 'saw', amount: 1, attack: 0, release: 0, min: 0, max: 1 }, // the tint turns once a bar
}

// native/particles in its scenes (S4.1): its onsets and bass live in its code (motion only); these add the bass class, a
// build and the kick's heat (⚡ = its flash input, ≤3 onsets/s: the only light a hit adds, I-FL1).
const PARTICLES: Record<string, Binding> = {
  swirl: { source: 'reese', amount: 1, attack: 0.05, release: 0.4, min: 1.5, max: 3.5 }, // the bass spins the disc
  glow: { source: 'build', amount: 1, attack: 1, release: 2, min: 2, max: 4 }, // a build heats the bloom
  hit: { source: 'kick', amount: 1, attack: 0, release: 0.2, min: 0, max: 1 }, // ⚡ a kick heats the points
}

const WIREFORM: Record<string, Binding> = {
  explode: { source: 'build', amount: 1, attack: 1, release: 0.15, min: 0, max: 0.8 }, // the build lets the quads drift apart
  next: { source: 'drop', amount: 1, attack: 0, release: 0.1, min: 0, max: 1 }, // the drop flies them back together as the next surface
  pulse: { source: 'kick', amount: 1, attack: 0, release: 0.2, min: 0, max: 0.25 }, // a kick runs a wave over the grid
  twist: { source: 'reese', amount: 1, attack: 0.05, release: 0.4, min: 0, max: 1.2 }, // Auto-style's one: the reese corkscrews it
  scale: { source: 'sub', amount: 1, attack: 0.05, release: 0.3, min: 0.85, max: 1.1 }, // the sub breathes the surface
  hue: { source: 'snare', amount: 1, attack: 0, release: 0.3, min: 0.5, max: 0.85 }, // a snare walks the colour
  sparkle: { source: 'hats', amount: 1, attack: 0, release: 0.08, min: 0, max: 0.5 }, // hats twinkle the grid
  yaw: { source: 'lfo', shape: 'saw', rate: 0.04, amount: 1, attack: 0, release: 0, min: 0, max: 1 }, // one full turn per 25 s (the saw wraps: the orbit stays continuous)
}

// native/tunnel, native/spectrum and native/glitch in every scene (I-FL1): ⚡ hit = their flash input (≤3 onsets/s), the
// only light a hit adds (their onsets and the beat pulse lit them before).
const KICK_HIT: Record<string, Binding> = { hit: { source: 'kick', amount: 1, attack: 0, release: 0.2, min: 0, max: 1 } }

/** A synScene's bindings: SYN_BIND's, by name; a name SYN feeds otherwise (a raw: the beat toggles, Intensity) is left out. */
const syn = (...names: string[]): Record<string, Binding> => Object.fromEntries(names.filter((n) => SYN_BIND[n]).map((n) => [n, SYN_BIND[n]]))
// A ⚡ hit that lights a whole synScene frame: its rise over 40 ms (post.ts HOT_RISE's reason: a frame takes 34 % of the
// step). I-FL1 on dnb174-arr, 30 s, luma steps > .10 at attack 0 → 40 ms: Alien Cavern 11 → 1, Dispersion 27 → 1.
// × 6: the slowed rise still reaches 1 (≥ .996 at any hit phase; × 1 it peaked at .55, so a donor step(0.99, hit) never
// fired): the envelope holds the target at 1 for τ·ln 6 = 215 ms, then the release.
const SOFT_SNARE: Binding = { ...SYN_BIND.syn_Hits, attack: 0.04, amount: 6 }
const SOFT_KICK: Binding = { ...SYN_BIND.syn_BassHits, attack: 0.04, amount: 6 }

// The melody (dsp_genre_melodic §6; user 2026-11-21 «как на это реагируем, мелодики»), added beside each scene's own
// bindings. `pitch` (k/12; a class wins after it leads 1 s) turns a hue over ≤ .3 of the wheel, gliding 0.5 s each way:
// colour only, ≤ 1 change a second, B → C glides back instead of jumping. `tonal` (pads, vocals, leads) eases a shape:
// broader, softer, more flowing when melodic. Neither drives light (no ⚡, brightness, exposure or opacity).
const pitchHue = (min: number, max: number): Binding => ({ source: 'pitch', amount: 1, attack: 0.5, release: 0.5, min, max })
const tonalShape = (min: number, max: number): Binding => ({ source: 'tonal', amount: 1, attack: 0.4, release: 1, min, max })

// Built-in scenes (design E4): JSON-compatible literals, so tsc checks them and doc.test.ts round-trips them. Immutable:
// edits go to a copy. The order is the autopilot's: the natives, then the combinations, with the MilkDrop scenes
// spread evenly among them (BUILTIN, at the end).
// Bindings (design_td_look.md policy, rebind S4.1): drums, sub and build/drop bound directly; the bass class on `reese`,
// which Auto-style moves per genre; no `onset`/`treb`. A file's VJW_BIND stays its suggestion for a new node.
const OWN: readonly SceneDoc[] = [
  {
    v: 1, id: 'builtin:tunnel', name: 'Tunnel', star: true,
    layers: [{ gen: { ref: 'native/tunnel', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:spectrum', name: 'Spectrum', star: true,
    layers: [{ gen: { ref: 'native/spectrum', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:particles', name: 'Particles', star: true,
    // res 0.5: GPU p95 with kicks 6.4 → 3.2 ms at 1728×1118 (S4.2b); the points scale with the layer height
    layers: [{ gen: { ref: 'native/particles', bind: PARTICLES }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.5 }],
  },
  {
    v: 1, id: 'builtin:glitch', name: 'Glitch', star: true,
    layers: [{ gen: { ref: 'native/glitch', bind: { ...KICK_HIT, hue: pitchHue(0.5, 0.8), pixel: tonalShape(14, 6) } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }], // the melody fines the mosaic
  },
  {
    v: 1, id: 'builtin:kaleido-tunnel', name: 'Kaleido tunnel', star: true,
    layers: [{
      gen: { ref: 'native/tunnel', bind: KICK_HIT },
      fx: [{
        ref: 'isf/Kaleidoscope',
        values: { center: [0.5, 0.5] }, // the file's default is the corner
        bind: { angle: { source: 'kick', amount: 1, attack: 0, release: 0.15, min: 0, max: 0.125 } }, // ≤ 45° on a kick
      }],
      blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  {
    v: 1, id: 'builtin:vhs-tunnel', name: 'VHS tunnel', star: true,
    layers: [{
      gen: { ref: 'native/tunnel', bind: KICK_HIT },
      fx: [
        // A worn tape's steady RGB split (the file's .02), jittered by the hats.
        { ref: 'isf/Chromatic Aberration', bind: { amount: { source: 'hats', amount: 1, attack: 0, release: 0.06, min: 0.02, max: 0.04 } } },
        { ref: 'isf/VHS Glitch', bind: { yScanlineAmount: { source: 'kick', amount: 1, attack: 0, release: 0.2, min: 0, max: 0.8 } } }, // tracking skew on a kick
        { ref: 'own/flash', bind: { flash: { source: 'kick', amount: 1, attack: 0, release: 0.1, min: 0, max: 0.9 } } }, // CP1 demo
      ],
      blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  {
    // Two filters at most over the spectrum: a third took the scene from 3.7 to 6.4 ms GPU p95 at 1728×1118 (S4.4).
    v: 1, id: 'builtin:crt-spectrum', name: 'CRT spectrum', star: true,
    layers: [{
      gen: { ref: 'native/spectrum', bind: KICK_HIT },
      fx: [
        { ref: 'own/scanlines' },
        // Last, so the scanlines bend with the glass, which bulges on the bass.
        { ref: 'isf/v002-CRT-Displacement', bind: { Amount: { source: 'reese', amount: 1, attack: 0, release: 0.2, min: 0.3, max: 0.8 } } },
      ],
      blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  {
    v: 1, id: 'builtin:pixel-strobe', name: 'Pixel strobe', star: true,
    layers: [{
      gen: { ref: 'native/tunnel', bind: KICK_HIT },
      fx: [
        { ref: 'isf/Pixellate', bind: { cell_size: { source: 'kick', amount: 1, attack: 0, release: 0.2, min: 0.008, max: 0.025 } } }, // bigger pixels on a kick
        { ref: 'isf/Posterize', values: { numColors: 5 } },
        // On for the first ~6 % of every bar (≈ 80 ms at 174 BPM): the saw falls 1 → 0 over the bar, a bool is on at ≥ 0.5.
        // Once a bar, not a beat (I-FL1 fa2-): one step per strobe even with its slewed fall, so 3 a second plus the
        // drop's own flash made 7 luma steps > .10 in its second.
        { ref: 'own/strobe', bind: { strobe: { source: 'bar', shape: 'saw', amount: 1, attack: 0, release: 0, min: 0, max: 0.53 } } },
      ],
      blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  // 3D / geometry (S4.2): one generator per scene, so each shows before layers composite (S3.3); `res` and the layer
  // speed binding take effect from S3.3 too.
  {
    v: 1, id: 'builtin:flythrough', name: 'Flythrough', star: true,
    layers: [{
      gen: { ref: 'own/flythrough', bind: { glow: { source: 'sub', amount: 1, attack: 0.02, release: 0.25, min: 0.3, max: 2 }, hue: pitchHue(0.4, 0.7), sway: tonalShape(0.3, 0.9) } }, // the melody sways the flight
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.5,
      bind: { speed: { source: 'reese', amount: 1, attack: 0.05, release: 0.5, min: 0.7, max: 2 } }, // faster flight on bass
    }],
  },
  {
    v: 1, id: 'builtin:truchet', name: 'Truchet', star: true,
    layers: [{
      gen: {
        ref: 'isf/Truchet Tile',
        values: { color1: [1, 0.25, 0.7, 1], color2: [0.03, 0, 0.08, 1], lineMode: true },
        bind: { tSize: { source: 'sub', amount: 1, attack: 0.02, release: 0.3, min: 0.06, max: 0.1 } }, // the maze breathes
      },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.75,
    }],
  },
  {
    v: 1, id: 'builtin:particles-over-tunnel', name: 'Particles over tunnel', star: true,
    layers: [
      { gen: { ref: 'native/tunnel', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 },
      { gen: { ref: 'native/particles', bind: PARTICLES }, fx: [], blend: 'add', opacity: 0.9, speed: 1, res: 0.5 },
    ],
  },
  {
    v: 1, id: 'builtin:trails-spectrum', name: 'Trails spectrum', star: true,
    layers: [{
      gen: { ref: 'native/spectrum', bind: KICK_HIT },
      fx: [{
        ref: 'isf/Long Exposure',
        values: { absorptionRate: 0.1, dischargeRate: 0.12 }, // longer, softer trails
        bind: { dischargeRate: { source: 'build', amount: 1, attack: 1, release: 2, min: 0.12, max: 0.05 } }, // a build lengthens them (min > max inverts)
      }],
      blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  {
    // The Shadertoy node's own fixture (S3.4): inline `mainImage` code, as a paste. iChannel0 row 0 is the FFT, 512 bins
    // up to Nyquist, so x = 0.004 reads bins 1–2 (≈ 45–95 Hz): the kick swells the rings. No light from that raw bin
    // (a toy has no ⚡ input): col × (.5 + .7 bass) stepped the frame-mean luma > .10 up to 20 per 1 s (I-FL1).
    v: 1, id: 'builtin:toy-plasma', name: 'Toy plasma', star: true,
    layers: [{
      gen: {
        ref: 'toy/plasma', credit: 'VeeJay Wizard',
        code: `// Toy plasma (VeeJay Wizard, own): four sine fields through a cosine palette.
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 p = (2.0 * fragCoord - iResolution.xy) / iResolution.y;
    float bass = texture(iChannel0, vec2(0.004, 0.25)).r;
    float t = iTime * 0.5;
    float v = sin(p.x * 3.0 + t) + sin(p.y * 2.5 - t * 1.3) + sin((p.x + p.y) * 2.0 + t * 0.7)
            + sin(length(p) * (7.0 - 3.0 * bass) - t * 2.0);
    vec3 col = 0.5 + 0.5 * cos(v * 1.6 + vec3(0.0, 2.1, 4.2) + iTime * 0.15);
    fragColor = vec4(col, 1.0);
}`,
      },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  // Feedback / kaleidoscope / mirrors (S4.1).
  {
    v: 1, id: 'builtin:slit-scan', name: 'Slit scan', star: true,
    layers: [{
      gen: { ref: 'native/tunnel', bind: KICK_HIT },
      fx: [
        { ref: 'isf/Sine Warp Tile', bind: { angle: { source: 'lfo', shape: 'saw', rate: 0.03, amount: 1, attack: 0, release: 0, min: 0, max: 1 } } },
        { ref: 'own/echo', bind: { speed: { source: 'kick', amount: 1, attack: 0.02, release: 0.3, min: 2, max: 10 } } }, // the stream rushes on a kick
      ],
      blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  {
    v: 1, id: 'builtin:kaleido-maze', name: 'Kaleido maze', star: true,
    layers: [{
      gen: {
        ref: 'isf/Truchet Tile',
        values: { color1: [0.03, 0, 0.08, 1], color2: [0.2, 0.9, 1, 1], lineMode: true }, // color2 is the line
        bind: { tSize: { source: 'sub', amount: 1, attack: 0.02, release: 0.3, min: 0.06, max: 0.1 } },
      },
      fx: [
        {
          ref: 'isf/Kaleidoscope Tile',
          bind: {
            rotation: { source: 'lfo', shape: 'saw', rate: 0.05, amount: 1, attack: 0, release: 0, min: 0, max: 1 }, // one turn per 20 s
            angle: { source: 'kick', amount: 1, attack: 0.02, release: 0.3, min: 0, max: 0.08 },
          },
        },
        { ref: 'isf/Comet Tails', values: { dischargeRate: 0.08 } },
      ],
      blend: 'normal', opacity: 1, speed: 1, res: 0.75,
    }],
  },
  {
    v: 1, id: 'builtin:feedback-ring', name: 'Feedback ring', star: true,
    layers: [{
      gen: { ref: 'native/spectrum', bind: KICK_HIT },
      fx: [
        { ref: 'isf/Mirror', values: { horizontal: false, vertical: true } }, // bars from the top and the bottom
        {
          ref: 'isf/Circular Feedback Mask',
          values: { maskRadius: 0.22, fadeRate: 0.6 },
          bind: {
            twirlAmount: { source: 'kick', amount: 1, attack: 0.02, release: 0.3, min: 0.01, max: 0.08 }, // the rings spiral on a kick
            feedbackRate: { source: 'snare', amount: 1, attack: 0, release: 0.2, min: 3, max: 10 },
          },
        },
      ],
      blend: 'normal', opacity: 1, speed: 1, res: 0.5,
    }],
  },
  {
    v: 1, id: 'builtin:rainbow-trails', name: 'Rainbow trails', star: true,
    layers: [{
      gen: { ref: 'native/spectrum', bind: KICK_HIT },
      fx: [{ ref: 'own/trails', bind: { rise: { source: 'kick', amount: 1, attack: 0.02, release: 0.3, min: 1, max: 8 } } }], // kicks blow the trails up
      blend: 'normal', opacity: 1, speed: 1, res: 0.5,
    }],
  },
  // Liquids / metal (S4.3): procedural, plus feedback advection (smoke), no Navier–Stokes (design E8). The noise-heavy
  // generators run at res 0.5–0.75.
  {
    v: 1, id: 'builtin:fluid', name: 'Fluid', star: true,
    layers: [{
      gen: { ref: 'own/domain-warp', bind: { warp: { source: 'reese', amount: 1, attack: 0.05, release: 0.4, min: 1, max: 2.2 }, hue: pitchHue(0.15, 0.45), scale: tonalShape(1.15, 0.8) } }, // folds deeper on bass, broadens on the melody
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.5,
    }],
  },
  {
    v: 1, id: 'builtin:lava-smoke', name: 'Lava smoke', star: true,
    layers: [{
      gen: { ref: 'own/metaballs', bind: { size: { source: 'sub', amount: 1, attack: 0.03, release: 0.3, min: 0.9, max: 1.3 }, hue: pitchHue(0.86, 1) } }, // warm only: yellow-orange → red
      fx: [{ ref: 'own/smoke', bind: { curl: { source: 'reese', amount: 1, attack: 0.05, release: 0.5, min: 0.2, max: 0.7 }, eddies: tonalShape(4, 2) } }], // the blobs steam, in broader eddies on the melody
      blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  {
    v: 1, id: 'builtin:ink', name: 'Ink', star: true,
    layers: [{
      gen: { ref: 'own/ink', bind: { spread: { source: 'sub', amount: 1, attack: 0.05, release: 0.5, min: 0.4, max: 0.75 } } }, // the clouds swell
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.5,
    }],
  },
  // TD look (Stage 2d, plan_td_look.md): TD's feedback chains as own files; the bindings repeat each file's VJW_BIND.
  // The bass class binds `reese` (design ruling 2026-11-05); Auto-style moves only it, to wobble under Dubstep.
  {
    v: 1, id: 'builtin:td-feedback', name: 'TD feedback', star: true,
    layers: [{
      gen: { ref: 'native/spectrum', bind: KICK_HIT },
      fx: [{
        ref: 'own/td-feedback',
        bind: {
          zoom: { source: 'kick', amount: 1, attack: 0, release: 0.25, min: 1.012, max: 1.035 }, // pumps on a kick
          hueStep: { source: 'snare', amount: 1, attack: 0, release: 0.3, min: 5, max: 15 }, // a snare sweeps the colours
          edge: { source: 'hats', amount: 1, attack: 0, release: 0.1, min: 0.25, max: 0.6 },
          displace: { source: 'reese', amount: 1, attack: 0.05, release: 0.4, min: 0.006, max: 0.025 }, // Auto-style's one
          fade: { source: 'build', amount: 1, attack: 1, release: 2, min: 0.95, max: 0.98 }, // a build lengthens the trails
          reset: { source: 'drop', amount: 1, attack: 0, release: 1.5, min: 0, max: 1 }, // the drop wipes them
        },
      }, { ref: 'own/bloom', bind: BLOOM }],
      blend: 'normal', opacity: 1, speed: 1, res: 0.5, // the spectrum at ½: the effects still run at full size (S1.4 budget)
    }],
  },
  {
    v: 1, id: 'builtin:edge-rings', name: 'Edge rings', star: true,
    layers: [{
      gen: { ref: 'native/tunnel', bind: KICK_HIT },
      fx: [{
        ref: 'own/edge-rings',
        bind: {
          scale: { source: 'kick', amount: 1, attack: 0, release: 0.3, min: 1.002, max: 1.012 }, // a kick pushes the rings out
          hueStep: { source: 'snare', amount: 1, attack: 0, release: 0.3, min: -1, max: -8 }, // a snare steps their colour
          gain: { source: 'sub', amount: 1, attack: 0.1, release: 0.6, min: 1.03, max: 1.08 }, // the sub swells them
          edge: { source: 'reese', amount: 1, attack: 0.05, release: 0.3, min: 0.15, max: 0.4 }, // Auto-style's one
          reset: { source: 'drop', amount: 1, attack: 0, release: 1.5, min: 0, max: 1 }, // the drop wipes them
        },
      }],
      blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  {
    v: 1, id: 'builtin:bloom-glitch', name: 'Bloom glitch', star: true, // no bass-class binding, so Auto-style changes nothing
    layers: [{ gen: { ref: 'native/glitch', bind: { ...KICK_HIT, hue: pitchHue(0.5, 0.8), pixel: tonalShape(14, 6) } }, fx: [{ ref: 'own/bloom', bind: BLOOM }], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:light-tunnel', name: 'Light tunnel', star: true,
    layers: [{
      gen: { ref: 'native/tunnel', bind: KICK_HIT }, // its rings keep the mouth round (the spectrum's bars square it off: S1.6)
      fx: [{
        ref: 'own/light-tunnel',
        bind: {
          radius: { source: 'sub', amount: 1, attack: 0.05, release: 0.4, min: 0.3, max: 0.6 }, // the sub opens the mouth
          twirl: { source: 'reese', amount: 1, attack: 0.05, release: 0.4, min: 0, max: 4 }, // Auto-style's one
          centerX: { source: 'bar', shape: 'sine', amount: 1, attack: 0, release: 0, min: 0.45, max: 0.55 }, // sways once a bar
        },
      }, {
        ref: 'own/radial-blur',
        bind: {
          strength: { source: 'kick', amount: 1, attack: 0, release: 0.18, min: 0.04, max: 0.3 }, // a kick jumps to light speed
          centerX: { source: 'bar', shape: 'sine', amount: 1, attack: 0, release: 0, min: 0.45, max: 0.55 }, // the zoom follows the mouth
        },
      }],
      blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  {
    v: 1, id: 'builtin:flow-smear', name: 'Flow smear', star: true,
    layers: [{
      gen: { ref: 'native/spectrum', bind: KICK_HIT }, // its bars move on their own (the tunnel moves everywhere, so it all trailed: S1.7)
      fx: [{
        ref: 'own/flow-smear',
        bind: {
          force: { source: 'reese', amount: 1, attack: 0.05, release: 0.3, min: 0.5, max: 3 }, // Auto-style's one: the streaks stretch
          decay: { source: 'build', amount: 1, attack: 1, release: 2, min: 0.92, max: 0.97 }, // a build lengthens them
          tint: { source: 'hats', amount: 1, attack: 0, release: 0.12, min: 0, max: 0.35 }, // hats turn their colour
        },
      }],
      blend: 'normal', opacity: 1, speed: 1, res: 0.5, // the spectrum at ½, flow-smear still at full size (S1.4's lever)
    }],
  },
  {
    v: 1, id: 'builtin:reaction-diffusion', name: 'Reaction-diffusion', star: true,
    layers: [{
      gen: { ref: 'native/spectrum', bind: KICK_HIT }, // its bars seed the coral
      fx: [{
        ref: 'own/reaction-diffusion',
        bind: {
          seed: { source: 'sub', amount: 1, attack: 0.02, release: 0.25, min: 0.3, max: 0.6 }, // a steady bed grows it, the sub speeds it up
          kill: { source: 'reese', amount: 1, attack: 0.1, release: 0.6, min: 0.062, max: 0.064 }, // Auto-style's one: mazes ↔ spots
          feed: { source: 'build', amount: 1, attack: 2, release: 2, min: 0.0545, max: 0.04 }, // a build starves it
          palette: { source: 'snare', amount: 1, attack: 0, release: 0.3, min: 0, max: 0.15 }, // a snare turns the colours
          reset: { source: 'drop', amount: 1, attack: 0, release: 1.5, min: 0, max: 1 }, // the drop wipes it to a splash
        },
      }],
      blend: 'normal', opacity: 1, speed: 1, res: 0.5, // the spectrum at ½ (RD itself runs at ½ and colours at full size)
    }],
  },
  {
    v: 1, id: 'builtin:rgba-delay', name: 'RGBA delay', star: true,
    layers: [{
      gen: { ref: 'native/tunnel', bind: KICK_HIT }, // its rings move everywhere, so every edge fringes
      fx: [{
        ref: 'native/rgba-delay', // the def's bind (scenes/history.ts), repeated: built-ins stay JSON literals
        bind: {
          spread: { source: 'reese', amount: 1, attack: 0.05, release: 0.3, min: 1, max: 12 }, // Auto-style's one: the split widens
          rotate: { source: 'snare', amount: 1, attack: 0, release: 0.1, min: 0, max: 1 }, // a snare cycles the channel order
        },
      }],
      blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  {
    v: 1, id: 'builtin:time-machine', name: 'Time machine', star: true,
    layers: [{
      gen: {
        ref: 'isf/Truchet Tile', // static on its own: the kick zooms it, so the rings have a past to show
        values: { color1: [1, 0.25, 0.7, 1], color2: [0.03, 0, 0.08, 1], lineMode: true },
        bind: { tSize: { source: 'kick', amount: 1, attack: 0.02, release: 0.3, min: 0.06, max: 0.1 } },
      },
      fx: [{
        ref: 'native/time-machine', // the def's bind (scenes/history.ts), repeated: built-ins stay JSON literals
        values: { tint: 0.9 }, // ≈ TD's example, 330° of hue across the history: the rings show in colour, pink is the present
        bind: {
          swirl: { source: 'reese', amount: 1, attack: 0.05, release: 0.3, min: 0, max: 1 }, // Auto-style's one: the rings twist
          depth: { source: 'build', amount: 1, attack: 1, release: 1, min: 0.3, max: 1 }, // a build reaches further back
          phase: { source: 'beat', shape: 'saw', amount: 1, attack: 0, release: 0, min: 0, max: 1 }, // one sweep per beat
        },
      }],
      blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  {
    v: 1, id: 'builtin:slit-scan-ring', name: 'Slit scan ring', star: true, // the history ring's; builtin:slit-scan is the echo one
    layers: [{
      gen: { ref: 'native/spectrum', bind: KICK_HIT }, // every row up the stage is an older frame: the bars smear upward through time
      fx: [{
        ref: 'native/slit-scan', // the def's bind (scenes/history.ts), repeated: built-ins stay JSON literals
        bind: {
          span: { source: 'sub', amount: 1, attack: 0.05, release: 0.5, min: 8, max: 31 }, // the sub stretches the smear back
          wave: { source: 'reese', amount: 1, attack: 0.05, release: 0.3, min: 0, max: 0.3 }, // Auto-style's one: the slit bends
        },
      }],
      blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  {
    v: 1, id: 'builtin:swarm', name: 'Swarm', star: true,
    layers: [{
      gen: {
        ref: 'native/swarm', // the def's bind (scenes/points.ts), repeated: built-ins stay JSON literals
        bind: {
          burst: { source: 'kick', amount: 1, attack: 0, release: 0.1, min: 0, max: 3 }, // a kick bursts the swarm outward
          hueStep: { source: 'snare', amount: 1, attack: 0, release: 0.3, min: 0, max: 0.2 }, // a snare turns the colours
          sparkle: { source: 'hats', amount: 1, attack: 0, release: 0.08, min: 0, max: 0.5 }, // hats twinkle the points
          size: { source: 'sub', amount: 1, attack: 0.05, release: 0.3, min: 1.5, max: 3 }, // the sub swells them
          turbulence: { source: 'reese', amount: 1, attack: 0.05, release: 0.4, min: 0.2, max: 2 }, // Auto-style's one: the bass stirs the swirls
          trail: { source: 'build', amount: 1, attack: 1, release: 2, min: 0.85, max: 0.97 }, // a build lengthens the trails
          spawn: { source: 'drop', amount: 1, attack: 0, release: 0.1, min: 0, max: 1 }, // the drop: all reborn at once, the threads gather anew
        },
      },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.75,
    }],
  },
  {
    v: 1, id: 'builtin:scatter', name: 'Scatter', star: true,
    layers: [{
      gen: { ref: 'native/tunnel', bind: KICK_HIT }, // its rings and colours give every square something to carry
      fx: [{
        ref: 'native/scatter', // the def's bind (scenes/points.ts), repeated: built-ins stay JSON literals
        bind: {
          burst: { source: 'kick', amount: 1, attack: 0, release: 0.1, min: 0, max: 2 }, // a kick punches the squares outward
          size: { source: 'sub', amount: 1, attack: 0.05, release: 0.3, min: 0.9, max: 1.4 }, // the sub swells them
          scatter: { source: 'reese', amount: 1, attack: 0.05, release: 0.35, min: 0, max: 0.12 }, // Auto-style's one: the bass tears the image
          spring: { source: 'build', amount: 1, attack: 1, release: 2, min: 40, max: 12 }, // a build loosens it: the squares float
          explode: { source: 'drop', amount: 1, attack: 0, release: 0.1, min: 0, max: 1 }, // the drop blasts the image apart, sprung back
        },
      }],
      blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  // TD wave 2, S2.2 (CP2): pointillize — the scatter's dots mode: the spectrum as round additive sprites that burst on
  // kicks, scatter on the reese and blast on the drop. The binds repeat the def (scenes/points.ts); the bass class rides
  // `reese`: Auto-style moves it to wobble under Dubstep.
  {
    v: 1, id: 'builtin:pointillize', name: 'Pointillize', star: true, // Auto: reese (scatter; wobble under Dubstep)
    layers: [{
      gen: { ref: 'native/spectrum', bind: KICK_HIT }, // its bars give the dots their colours
      fx: [{
        ref: 'native/scatter', // the def's bind (scenes/points.ts), repeated: built-ins stay JSON literals
        values: { dots: 1, sizeVar: 0.7 },
        bind: {
          burst: { source: 'kick', amount: 1, attack: 0, release: 0.1, min: 0, max: 2 }, // a kick bursts the dots
          size: { source: 'sub', amount: 1, attack: 0.05, release: 0.3, min: 0.9, max: 1.4 }, // the sub swells them
          scatter: { source: 'reese', amount: 1, attack: 0.05, release: 0.35, min: 0, max: 0.12 }, // Auto-style's one: the bass scatters them
          spring: { source: 'build', amount: 1, attack: 1, release: 2, min: 40, max: 12 }, // a build loosens it
          explode: { source: 'drop', amount: 1, attack: 0, release: 0.1, min: 0, max: 1 }, // the drop blasts them apart
        },
      }],
      blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  // CP4 (2b S4.4): the S4.1–S4.3 pixel effects as scenes. The binds repeat each file's VJW_BIND (built-ins stay JSON
  // literals); the ⚡ ones (bars' and led-grid's glow) are the file's VJW_FLASH, gated to ≤3 onsets/s. The bass class
  // rides `reese` (mosaic's jitter): Auto-style moves it to wobble under Dubstep.
  {
    v: 1, id: 'builtin:bars', name: 'Bars', star: true,
    layers: [{
      gen: {
        ref: 'own/bars',
        values: { shape: 2, gain: 0.7 }, // mirror; gain < 1 keeps the bass bands off the audio texture's −30 dB ceiling on a loud drop (S4.1)
        bind: {
          glow: { source: 'kick', amount: 1, attack: 0, release: 0.15, min: 0, max: 1 }, // ⚡
          hue: { source: 'snare', amount: 1, attack: 0, release: 0.3, min: 0, max: 0.25 },
          thickness: { source: 'sub', amount: 1, attack: 0.05, release: 0.4, min: 0.3, max: 1 },
          spin: { source: 'bar', shape: 'saw', amount: 1, attack: 0, release: 0, min: 0, max: 1 },
          smoothing: { source: 'build', amount: 1, attack: 1, release: 2, min: 0.15, max: 0.6 },
        },
      },
      fx: [{ ref: 'own/bloom', bind: BLOOM }], // the TD/MilkDrop bar's soft glow (S1.4's pair)
      blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  {
    v: 1, id: 'builtin:led-grid', name: 'LED grid', star: true,
    layers: [{
      gen: { ref: 'native/tunnel', bind: KICK_HIT }, // the moving gen under both pixels
      fx: [
        {
          ref: 'own/mosaic', // square cells: the shards the wall shows
          bind: {
            cell: { source: 'kick', amount: 1, attack: 0, release: 0.2, min: 0.03, max: 0.05 },
            jitter: { source: 'reese', amount: 1, attack: 0.05, release: 0.4, min: 0, max: 0.8 }, // Auto-style's one (wobble under Dubstep)
            outline: { source: 'hats', amount: 1, attack: 0, release: 0.08, min: 0, max: 0.1 },
          },
        },
        {
          ref: 'own/led-grid',
          bind: {
            dot: { source: 'sub', amount: 1, attack: 0.05, release: 0.4, min: 0.5, max: 1 },
            glow: { source: 'kick', amount: 1, attack: 0, release: 0.15, min: 0, max: 1 }, // ⚡
            levels: { source: 'build', amount: 1, attack: 1, release: 2, min: 4, max: 12 },
          },
        },
      ],
      blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  {
    v: 1, id: 'builtin:ascii', name: 'ASCII', star: true, // no bass-class binding, so Auto-style changes nothing
    layers: [{
      gen: { ref: 'native/tunnel', bind: KICK_HIT }, // its rings give the glyphs something to chase
      fx: [{
        ref: 'isf/ASCII Art',
        bind: {
          size: { source: 'kick', amount: 1, attack: 0, release: 0.2, min: 0.1, max: 0.25 },
          gamma: { source: 'build', amount: 1, attack: 1, release: 2, min: 1, max: 2 },
        },
      }],
      blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  // TD wave 2 (plan_td_wave2.md S1.1): the top-10 S-cost trio. The binds repeat each file's VJW_BIND; the bass class
  // rides `reese` (Auto-style: wobble under Dubstep).
  {
    v: 1, id: 'builtin:superformula', name: 'Superformula', star: true, // Auto: reese (n1)
    layers: [{
      gen: {
        ref: 'own/superformula',
        bind: {
          m: { source: 'snare', amount: 1, attack: 0, release: 0.3, min: 10, max: 14 }, // a snare steps the lobe count
          n1: { source: 'reese', amount: 1, attack: 0.05, release: 0.3, min: 1, max: 3 }, // Auto-style's one: the bass rounds the lobes
          scale: { source: 'kick', amount: 1, attack: 0, release: 0.15, min: 0.7, max: 1 }, // the kick pumps the size
          glow: { source: 'sub', amount: 1, attack: 0.02, release: 0.4, min: 0, max: 1 }, // the sub lights the halo
          preset: { source: 'drop', amount: 1, attack: 0, release: 1.5, min: 0, max: 3 }, // the drop sweeps the (n2, n3) presets
        },
      },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  {
    v: 1, id: 'builtin:tiny-planet', name: 'Tiny planet', star: true, // Auto: reese (twist)
    layers: [{
      gen: { ref: 'native/spectrum', bind: KICK_HIT }, // its bars give the wrap something to turn
      fx: [{
        ref: 'own/polar',
        bind: {
          rotation: { source: 'lfo', shape: 'saw', rate: 0.05, amount: 1, attack: 0, release: 0, min: 0, max: 1 }, // one turn per 20 s; the saw's wrap is a full turn, so it never jumps
          offset: { source: 'kick', amount: 1, attack: 0, release: 0.1, min: 0, max: 0.12 }, // the kick pumps the wrap
          twist: { source: 'reese', amount: 1, attack: 0, release: 0.3, min: 0, max: 1.5 }, // Auto-style's one: the bass spirals the rows
        },
      }],
      blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  {
    v: 1, id: 'builtin:grad-map', name: 'Grad map', star: true, // no bass-class binding, so Auto-style changes nothing
    layers: [{
      gen: { ref: 'native/spectrum', bind: KICK_HIT }, // its luma is the ramp's input
      fx: [{
        ref: 'own/gradient',
        bind: {
          rampShift: { source: 'snare', amount: 1, attack: 0, release: 0.3, min: 0, max: 1 }, // a snare steps the ramp
          bias: { source: 'sub', amount: 1, attack: 0.05, release: 0.3, min: 0, max: 1 }, // the sub lifts the operating point
          dryWet: { source: 'build', amount: 1, attack: 1, release: 2, min: 0, max: 1 }, // a build takes over the colours
        },
      }],
      blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  // TD wave 2, S1.2: the plan's two fractal built-ins (julia trap + mandelbrot over the spectrum) were dropped at
  // the gate (billed p95 18.5/6.2 ms at the locked Iter 32/res .25, over the 5 ms budget for starred scenes; lead
  // ruling 2026-11-07) — own/julia stays in the catalog as an L-class effect.
  // TD wave 2, S1.3: the last three CP1 looks. The binds repeat each file's VJW_BIND; the bass class rides `reese`
  // (Auto-style: wobble under Dubstep) where a scene has one.
  {
    v: 1, id: 'builtin:phaser', name: 'Phaser', star: true, // no bass-class binding, so Auto-style changes nothing
    layers: [{
      gen: { ref: 'native/spectrum', bind: KICK_HIT }, // the moving gen the wipe reads
      fx: [{
        ref: 'own/phaser',
        values: { treat: 1 }, // the treated copy B: hue +180 (the plan's scene value)
        bind: {
          t: { source: 'build', amount: 1, attack: 1, release: 2, min: 0, max: 1 }, // the wipe sweeps through the build
          map: { source: 'drop', amount: 1, attack: 0, release: 0.1, min: 0, max: 2 }, // the drop flicks snake → grid → diamond
        },
      }],
      blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  {
    v: 1, id: 'builtin:diff-feedback', name: 'Diff feedback', star: true, // no bass-class binding, so Auto-style changes nothing
    layers: [{
      gen: { ref: 'native/spectrum', bind: KICK_HIT }, // its moving bars are what the ghost keeps up with
      fx: [{
        ref: 'own/diff-feedback',
        bind: {
          k: { source: 'build', amount: 1, attack: 1, release: 2, min: 0.85, max: 0.97 }, // a build holds the ghost longer
          zoom: { source: 'kick', amount: 1, attack: 0, release: 0.1, min: 0.004, max: 0.02 }, // a kick punches the tunnel
          hue: { source: 'snare', amount: 1, attack: 0, release: 0.3, min: 0, max: 0.3 }, // a snare turns the rings
          glow: { source: 'kick', amount: 1, attack: 0, release: 0.2, min: 0, max: 0.5 }, // ⚡ a kick flashes the field, gated ≤ 3/s
        },
      }],
      blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  {
    v: 1, id: 'builtin:stars', name: 'Stars', star: true, // Auto: reese (scroll; wobble under Dubstep)
    layers: [{
      gen: {
        ref: 'own/stars', values: { galaxy: true },
        bind: {
          prob: { source: 'hats', amount: 1, attack: 0, release: 0.1, min: 0.06, max: 0.35 }, // hats turn the diffraction spikes
          radius: { source: 'kick', amount: 1, attack: 0, release: 0.1, min: 0.06, max: 0.3 }, // kick pushes into the foreground
          scroll: { source: 'reese', amount: 1, attack: 0, release: 0.3, min: 0, max: 0.3 }, // the bass scrolls the field (Auto-style's one)
          mode: { source: 'drop', amount: 1, attack: 0, release: 1.5, min: 0, max: 1 }, // the drop re-rolls stars ↔ polka
        },
      },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  // TD wave 2, S2.1 (CP2): the stereo XY scope — L→x, R→y Lissajous over waveLR (a mono file degenerates to a line,
  // so the figure shots use the stereo build, S0.2). The binds repeat the def (scenes/scope.ts); the bass class rides
  // `reese` (rotSpeed): Auto-style moves it to wobble under Dubstep.
  {
    v: 1, id: 'builtin:xy-scope', name: 'XY scope', star: true, // Auto: reese (rotSpeed; wobble under Dubstep)
    layers: [{
      gen: {
        ref: 'native/scope', // the def's bind (scenes/scope.ts), repeated: built-ins stay JSON literals
        bind: {
          scale: { source: 'sub', amount: 1, attack: 0.02, release: 0.4, min: 0.65, max: 1.35 }, // the sub breathes the figure
          rotSpeed: { source: 'reese', amount: 1, attack: 0, release: 0.3, min: 0, max: 1 }, // Auto-style's one: the bass spins the trail
          hue: { source: 'snare', amount: 1, attack: 0, release: 0.3, min: 0.35, max: 0.65 }, // a snare walks the colour
          trail: { source: 'build', amount: 1, attack: 1, release: 2, min: 0.85, max: 0.97 }, // a build stretches the trail
        },
      },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  // TD wave 2, S2.3 (CP2): the plexus web — the CPU nodes drift on slow orbits and connect within `dist`, the closer
  // the pair, the brighter the line; the sub widens the web, the lfo breathes the drift (a lead-assumed binding set,
  // confirm at the CP2 demo). The binds repeat the def (scenes/plexus.ts); no bass-class binding, so Auto-style
  // changes nothing.
  {
    v: 1, id: 'builtin:plexus', name: 'Plexus', star: true,
    layers: [{
      gen: {
        ref: 'native/plexus', // the def's bind (scenes/plexus.ts), repeated: built-ins stay JSON literals
        bind: {
          drift: { source: 'lfo', shape: 'sine', rate: 0.05, amount: 1, attack: 0, release: 0, min: 0, max: 1 }, // a 20 s breath of drift
          dist: { source: 'sub', amount: 1, attack: 0.05, release: 0.3, min: 0.18, max: 0.45 }, // the sub widens the web
          size: { source: 'kick', amount: 1, attack: 0, release: 0.1, min: 2, max: 5 }, // a kick swells the nodes
          hue: { source: 'snare', amount: 1, attack: 0, release: 0.3, min: 0.35, max: 0.65 }, // a snare walks the colour
        },
      },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  // TD wave 2, S3.3 (CP3): quick wins q3 + q2 — the spectrum posterised into 8-colour hard regions (color-threshold),
  // the reds inverting on the snare (rgb-contrast). Two filters at most over the spectrum: a third took a scene from
  // 3.7 to 6.4 ms GPU p95 at 1728×1118 (S4.4). The binds repeat each file's VJW_BIND; no bass-class binding, so
  // Auto-style changes nothing.
  {
    v: 1, id: 'builtin:poster', name: 'Poster', star: true,
    layers: [{
      gen: { ref: 'native/spectrum', bind: KICK_HIT },
      fx: [
        { ref: 'own/color-threshold', bind: { tR: { source: 'sub', amount: 1, attack: 0.05, release: 0.3, min: 0.3, max: 0.6 } } }, // the sub opens the reds' threshold
        { ref: 'own/rgb-contrast', bind: { cR: { source: 'snare', amount: 1, attack: 0, release: 0.3, min: 1, max: -5 } } }, // a snare inverts the reds (min > max inverts)
      ],
      blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  // TD wave 2, S3.4 (CP3): quick-win group 1 — the spectrum solarized (the S3.1 donor: the build opens the
  // inversion, the drop flips it), then relit as fake relief with an lfo-swept light angle and sub-driven depth
  // (own/emboss — the donor Emboss declares `varying`, design fact 8, so it was never a copy). Two fx over the
  // spectrum (R6); the binds repeat each file's VJW_BIND; no bass-class binding, so Auto-style changes nothing.
  {
    v: 1, id: 'builtin:solar-emboss', name: 'Solar emboss', star: true,
    layers: [{
      gen: { ref: 'native/spectrum', bind: KICK_HIT },
      fx: [
        {
          ref: 'isf/Solarize',
          bind: {
            centerBrightness: { source: 'build', amount: 1, attack: 1, release: 2, min: 0.35, max: 0.65 }, // the build opens the inversion (S3.1)
            inverse: { source: 'drop', amount: 1, attack: 0, release: 0, min: 0, max: 1 }, // the drop flips it (S3.1)
          },
        },
        {
          ref: 'own/emboss',
          bind: {
            angle: { source: 'lfo', shape: 'sine', rate: 0.05, amount: 1, attack: 0, release: 0, min: 0, max: 1 }, // the light sweeps, one turn per 20 s
            k: { source: 'sub', amount: 1, attack: 0.05, release: 0.3, min: 0.3, max: 0.05 }, // the sub deepens the relief (reversed: k is the normal's z, min > max)
          },
        },
      ],
      blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  // TD wave 2, S3.5 (CP3): quick-win group 3 — the spectrum's red channel bleeds at ¼ res (own/rgba-blur: the
  // coloured halos of the q11 pair), then the red band's hue is swapped to a target that walks on a saw
  // (own/change-color in q6 mode — the S3.1 verification froze it: the donor Color Replacement has no
  // hue-offset input, its band centre and target are unbindable vec4s). Two fx over the spectrum (R6); the
  // binds repeat each file's VJW_BIND; the bass class rides `reese` (Auto-style: wobble under Dubstep).
  {
    v: 1, id: 'builtin:halo', name: 'Halo', star: true, // Auto: reese (size; wobble under Dubstep)
    layers: [{
      gen: { ref: 'native/spectrum', bind: KICK_HIT },
      fx: [
        { ref: 'own/rgba-blur', bind: { size: { source: 'reese', amount: 1, attack: 0.05, release: 0.4, min: 0.9, max: 2.0 } } }, // the red halo blooms on bass
        { ref: 'own/change-color', values: { mode: 1, hue: 0 }, bind: { target: { source: 'lfo', shape: 'saw', rate: 0.05, amount: 1, attack: 0, release: 0, min: 0, max: 1 } } }, // q6: the red band retints as the saw walks
      ],
      blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  {
    v: 1, id: 'builtin:wildform', name: 'Wildform', star: true,
    layers: [{
      gen: { ref: 'native/wildform', bind: wildBind },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
    post: { ref: 'native/finish', values: { exposure: 1.4, bloom: 0.37, radius: 2.1, vignette: 0.22 } },
  },
  {
    v: 1, id: 'builtin:wildform2', name: 'Wildform 2.0', star: true,
    layers: [{
      gen: { ref: 'native/wildform2', bind: wildBind },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
    post: { ref: 'native/finish', values: { exposure: 1.36, bloom: 0.43, radius: 2.1, vignette: 0.22 } },
  },
  {
    v: 1, id: 'builtin:wildform-director', name: 'Wildform Director', star: true,
    layers: [{
      gen: {
        ref: 'native/wildform2', values: { directed: true },
        bind: { ...wildBind, cameraEnergy: { source: 'energy', amount: 1, attack: 0, release: 0, min: 0, max: 1 } },
      },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
    post: { ref: 'native/finish', values: { exposure: 1.36, bloom: 0.43, radius: 2.1, vignette: 0.22 } },
  },
  // Scene wave 3, S0.2 (CP0) + S1.0 (CP1, user: «ахуенно сделан, но для DnB нет динамики»): Spirit — DnB. 65k
  // glowing points hold a wolf in its 3D relief (depth .35 static); the picture orbits and drifts left–right on its
  // own lfo sines (yaw / pan), a build loosens it into a drifting cloud from the .15 floor, the drop slams the cloud
  // into an eagle (and the next drop back), a kick sends a tighter ring through the shape (release .12), a snare
  // turns its colour, hats only twinkle. The binds repeat the def (scenes/creatures.ts; plan § Scenes row 1, ⚠️
  // assumptions until the CP1 demo); the bass class rides `reese` (swirl): Auto-style moves it to wobble under
  // Dubstep. trail is the row's static; hold is 32 bars (the S0.2 ruling: the row's shorter hold morphed the wolf
  // away at the canonical 16-bar intro's end, just before the build).
  {
    v: 1, id: 'builtin:spirit', name: 'Spirit', star: true, // Auto: reese (swirl; wobble under Dubstep)
    layers: [{
      gen: {
        ref: 'native/creatures', values: { set: 0, trail: 0.5, hold: 32, depth: 0.35 }, // wolf ↔ eagle; S1.0: the 3D relief on by default; 32 bars (the S0.2 ruling)
        bind: {
          scatter: { source: 'build', amount: 1, attack: 1, release: 0.15, min: 0.15, max: 0.9 }, // S1.0: the floor .15 — the points always breathe; a build loosens the animal into a cloud
          next: { source: 'drop', amount: 1, attack: 0, release: 0.1, min: 0, max: 1 }, // the drop slams the cloud into the next animal
          pulse: { source: 'kick', amount: 1, attack: 0, release: 0.12, min: 0, max: 1 }, // S1.0: release .12 — the harder, tighter kick punch; a ring through the shape
          hue: { source: 'snare', amount: 1, attack: 0, release: 0.3, min: 0.52, max: 0.72 }, // a snare turns the colour
          swirl: { source: 'reese', amount: 1, attack: 0.05, release: 0.4, min: 0.05, max: 0.4 }, // Auto-style's one: S1.0: .05→.4 — the bass stirs the shape
          size: { source: 'sub', amount: 1, attack: 0.05, release: 0.3, min: 2.5, max: 4.5 }, // the sub swells the points
          sparkle: { source: 'hats', amount: 1, attack: 0, release: 0.08, min: 0, max: 0.5 }, // hats twinkle them
          yaw: { source: 'lfo', shape: 'sine', rate: 0.06, amount: 1, attack: 0, release: 0, min: -0.09, max: 0.09 }, // S1.0: the autonomous slow orbit, a 16.7 s breath, never edge-on
          pan: { source: 'lfo', shape: 'sine', rate: 0.04, amount: 1, attack: 0, release: 0, min: -0.35, max: 0.35 }, // S1.0: the autonomous left–right drift, a 25 s breath, no stage clip at the extremes
        },
      },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  // Scene wave 3, S1.1 (CP1): Chase — rave. The streak regime over row 1 (plan § Scenes): trail .95 keeps the motion
  // history and the swirl floor of .06 makes the points always run along the noise field — short streaks at rest,
  // long ones on the reese. 65k points hold a prowling panther; the build scatters them, the drop slams them into a
  // stag. The binds repeat the def plus the row's yaw (⚠️ assumptions until the CP1 demo); the bass class rides
  // `reese` (swirl): Auto-style moves it to wobble under Dubstep.
  {
    v: 1, id: 'builtin:chase', name: 'Chase', star: true, // rave · Auto: reese (swirl; wobble under Dubstep)
    layers: [{
      gen: {
        ref: 'native/creatures', values: { set: 1, trail: 0.95, depth: 0.35, hold: 8 }, // panther ↔ stag; the streak trail, the 3D relief, 8 bars
        bind: {
          scatter: { source: 'build', amount: 1, attack: 1, release: 0.15, min: 0, max: 1.2 }, // the build tears the panther into a running cloud
          next: { source: 'drop', amount: 1, attack: 0, release: 0.1, min: 0, max: 1 }, // the drop slams the cloud into the stag
          pulse: { source: 'kick', amount: 1, attack: 0, release: 0.2, min: 0, max: 1 }, // a kick sends a ring through it
          hue: { source: 'snare', amount: 1, attack: 0, release: 0.3, min: 0.08, max: 0.2 }, // a snare turns the colour
          swirl: { source: 'reese', amount: 1, attack: 0.05, release: 0.4, min: 0.06, max: 0.45 }, // Auto-style's one: the floor keeps the streaks running
          size: { source: 'sub', amount: 1, attack: 0.05, release: 0.3, min: 1.2, max: 2.2 }, // the sub swells the points
          sparkle: { source: 'hats', amount: 1, attack: 0, release: 0.08, min: 0, max: 0.5 }, // hats twinkle them
          yaw: { source: 'lfo', shape: 'sine', rate: 0.06, amount: 1, attack: 0, release: 0, min: -0.09, max: 0.09 }, // a slow autonomous orbit
          pan: { source: 'lfo', shape: 'sine', rate: 0.04, amount: 1, attack: 0, release: 0, min: -0.35, max: 0.35 }, // S1.1 follow: the autonomous left–right drift (S1.0's pan input), a 25 s breath, no stage clip at the extremes
        },
      },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  // Scene wave 3, S1.2 (CP1): Abyss — DnB. The 3D regime over row 1 (plan § Scenes row 3): static depth .35 (the
  // 3D volume on by default) and trail .7 (a little motion history in the depth); the camera sways on its own lfo
  // sine — a flat silhouette must never turn edge-on. 65k points hold a shark; the build scatters them, the drop
  // slams them into a jellyfish. The binds repeat row 1 with the row's hue / swirl / size / yaw (⚠️ assumptions
  // until the CP1 demo); the bass class rides `reese` (swirl): Auto-style moves it to wobble under Dubstep.
  {
    v: 1, id: 'builtin:abyss', name: 'Abyss', star: true, // DnB · Auto: reese (swirl; wobble under Dubstep)
    layers: [{
      gen: {
        ref: 'native/creatures', values: { set: 2, trail: 0.7, depth: 0.35, hold: 32 }, // shark ↔ jellyfish; the 3D volume, the camera sway, 32 bars (the S0.2 ruling)
        bind: {
          scatter: { source: 'build', amount: 1, attack: 1, release: 0.15, min: 0.15, max: 0.9 }, // the floor .15 — the points always breathe; a build loosens the shark into a cloud
          next: { source: 'drop', amount: 1, attack: 0, release: 0.1, min: 0, max: 1 }, // the drop slams the cloud into the jellyfish
          pulse: { source: 'kick', amount: 1, attack: 0, release: 0.12, min: 0, max: 1 }, // a kick sends a tighter ring through it
          hue: { source: 'snare', amount: 1, attack: 0, release: 0.3, min: 0.55, max: 0.62 }, // a snare turns the colour (deep blue)
          swirl: { source: 'reese', amount: 1, attack: 0.05, release: 0.4, min: 0.02, max: 0.2 }, // Auto-style's one: the bass stirs the volume gently
          size: { source: 'sub', amount: 1, attack: 0.05, release: 0.3, min: 2, max: 4 }, // the sub swells the points
          sparkle: { source: 'hats', amount: 1, attack: 0, release: 0.08, min: 0, max: 0.5 }, // hats twinkle them
          yaw: { source: 'lfo', shape: 'sine', rate: 0.07, amount: 1, attack: 0, release: 0, min: -0.09, max: 0.09 }, // the camera sway, a 14.3 s breath, never edge-on
          pan: { source: 'lfo', shape: 'sine', rate: 0.04, amount: 1, attack: 0, release: 0, min: -0.35, max: 0.35 }, // the autonomous left–right drift
        },
      },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  // Scene wave 3, S1.3 (CP1): Dust — techno. The ink/dust regime over row 1 (plan § Scenes row 4): 1 px points at
  // sat .15 — grain, not glow — and `wisp` sheds a few % of the points far along the swirl field with the sub, so
  // the strays stream off the body. 65k points hold an owl; the build scatters them (the row's 0→.7, no floor),
  // the drop slams them into a butterfly. The binds repeat row 1 with the row's hue / swirl / pulse / scatter and
  // its wisp (⚠️ assumptions until the CP1 demo); no size bind (the grain stays 1 px); the bass class rides `reese`
  // (swirl): Auto-style moves it to wobble under Dubstep.
  {
    v: 1, id: 'builtin:dust', name: 'Dust', star: true, // techno · Auto: reese (swirl; wobble under Dubstep)
    layers: [{
      gen: {
        ref: 'native/creatures', values: { set: 3, size: 1, sat: 0.15, trail: 0.6, depth: 0.35, hold: 32 }, // owl ↔ butterfly; the 1 px ink grain, the relief, 32 bars (the S0.2 ruling: the row's 16 was a planner slip)
        bind: {
          scatter: { source: 'build', amount: 1, attack: 1, release: 0.15, min: 0, max: 0.7 }, // the row's 0→.7 — a build loosens the owl into a grain cloud
          next: { source: 'drop', amount: 1, attack: 0, release: 0.1, min: 0, max: 1 }, // the drop slams the cloud into the butterfly
          pulse: { source: 'kick', amount: 1, attack: 0, release: 0.12, min: 0, max: 0.6 }, // the row's 0→.6 — a kick sends a ring through the grain
          hue: { source: 'snare', amount: 1, attack: 0, release: 0.3, min: 0.09, max: 0.12 }, // the row's .09→.12 — a snare turns the ink
          swirl: { source: 'reese', amount: 1, attack: 0.05, release: 0.4, min: 0.03, max: 0.3 }, // Auto-style's one: the row's .03→.3 — the bass stirs the grain
          wisp: { source: 'sub', amount: 1, attack: 0.05, release: 0.4, min: 0.2, max: 0.8 }, // the sub sheds the strays off the body
          sparkle: { source: 'hats', amount: 1, attack: 0, release: 0.08, min: 0, max: 0.5 }, // hats twinkle the grain
          yaw: { source: 'lfo', shape: 'sine', rate: 0.06, amount: 1, attack: 0, release: 0, min: -0.09, max: 0.09 }, // row 1's orbit (the row does not override the rate)
          pan: { source: 'lfo', shape: 'sine', rate: 0.04, amount: 1, attack: 0, release: 0, min: -0.35, max: 0.35 }, // the autonomous left–right drift
        },
      },
      // The row's "low bloom" is the native's own internal bloom (GLOW 3): own/bloom as an fx pass read +≈3.3 ms at
      // layer res 1 in the same session (billed 7.35 vs 4.07 for the fx-free abyss), over the 5 ms gate — skipped.
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  // Scene wave 3, S1.4 (CP1): Zodiac — techno. The line regime on native/plexus (plan § Scenes row 5): the nodes'
  // homes are the dragon / snake stroke samples (shape 5 = SETS[4]); the build lets the nodes wander off the
  // strokes (wander .15→1), the sub widens the web, the drop slams the constellation into the snake. The binds are
  // row 5's (⚠️ assumptions until the CP1 demo); hold 32 (the S0.2 ruling: the row's 16 was a planner slip). The
  // def's bind (scenes/plexus.ts) stays the classic four — builtin:plexus at shape 0 is the frozen pair.
  {
    v: 1, id: 'builtin:zodiac', name: 'Zodiac', star: true, // techno · Auto: reese (drift; wobble under Dubstep)
    layers: [{
      gen: {
        ref: 'native/plexus', values: { shape: 5, hold: 32 }, // dragon ↔ snake; 32 bars (the S0.2 ruling)
        bind: {
          drift: { source: 'reese', amount: 1, attack: 0.05, release: 0.4, min: 0.2, max: 1 }, // Auto-style's one: the row's .2→1 — the bass speeds the orbits
          dist: { source: 'sub', amount: 1, attack: 0.05, release: 0.3, min: 0.06, max: 0.15 }, // row 5's .08→.2 narrowed (the S1.4 pair-count lever): the clustered stroke nodes hold 6–12 neighbours at rest (measured ≈ 10.3 dragon / 10.5 snake at .06), the sub still visibly widens the web
          size: { source: 'kick', amount: 1, attack: 0, release: 0.1, min: 2, max: 5 }, // a kick swells the nodes
          pulse: { source: 'kick', amount: 1, attack: 0, release: 0.2, min: 0, max: 0.06 }, // a kick punches the web out
          hue: { source: 'snare', amount: 1, attack: 0, release: 0.3, min: 0.1, max: 0.16 }, // a snare turns the ink
          wander: { source: 'build', amount: 1, attack: 1, release: 0.15, min: 0.15, max: 1 }, // the row's .15→1 — a build lets the nodes drift off the strokes
          next: { source: 'drop', amount: 1, attack: 0, release: 0.1, min: 0, max: 1 }, // the drop slams the lines into the snake
        },
      },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  // Scene wave 3, S3.1 (CP3): Wireform — techno. TD's parametric meshes as a glowing wire surface that orbits
  // (plan § Scenes row 8): kicks run a wave over the grid, the reese corkscrews it, through the build the quads
  // drift apart along their normals, and at the drop they fly back together as the next surface (hold 8 bars —
  // row 8's choreography, the S1.0 creatures-only hold ruling does not apply). The binds repeat the def
  // (scenes/wireform.ts; ⚠️ assumptions until the CP3 demo); the bass class rides `reese` (twist): Auto-style
  // moves it to wobble under Dubstep.
  {
    v: 1, id: 'builtin:wireform', name: 'Wireform', star: true, // techno · Auto: reese (twist; wobble under Dubstep)
    layers: [{
      gen: {
        ref: 'native/wireform', values: { pitch: 0.06, hold: 8 }, // static pitch (row 8), the 8-bar hold (row 8)
        bind: WIREFORM,
      },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  // Scene wave 3, S3.2 (CP3): Vortex — rave. TD's force look: a tilted spiral disc of 65k trailing points.
  // The velocity relaxes toward a force field (a tangential spin, the 1/√r falloff, an inward pull, a curl
  // noise); the reese spins it up, the sub breathes the pull, kicks punch it outward, and the drop runs the
  // nova's envelope — the disc blasts out and re-forms (plan § Scenes row 9). The binds repeat the def
  // (scenes/vortex.ts; ⚠️ assumptions until the CP3 demo); the bass class rides `reese` (spin): Auto-style
  // moves it to wobble under Dubstep.
  {
    v: 1, id: 'builtin:vortex', name: 'Vortex', star: true, // rave · Auto: reese (spin; wobble under Dubstep)
    layers: [{
      gen: {
        ref: 'native/vortex', values: { pitch: 0.17 }, // static pitch (row 9)
        bind: {
          spin: { source: 'reese', amount: 1, attack: 0.05, release: 0.4, min: 0.4, max: 2.5 }, // Auto-style's one: the reese spins the disc up
          pull: { source: 'sub', amount: 1, attack: 0.05, release: 0.3, min: 0.6, max: 0.25 }, // the sub breathes it (the pull eases on a swell)
          burst: { source: 'kick', amount: 1, attack: 0, release: 0.15, min: 0, max: 1.5 }, // a kick punches the disc outward
          hue: { source: 'snare', amount: 1, attack: 0, release: 0.3, min: 0, max: 0.25 }, // a snare walks the colour
          sparkle: { source: 'hats', amount: 1, attack: 0, release: 0.08, min: 0, max: 0.5 }, // hats twinkle the points
          trail: { source: 'build', amount: 1, attack: 1, release: 2, min: 0.88, max: 0.97 }, // a build lengthens the trails
          nova: { source: 'drop', amount: 1, attack: 0, release: 0.1, min: 0, max: 1 }, // the drop: the blast out and the re-form
          yaw: { source: 'lfo', shape: 'saw', rate: 0.03, amount: 1, attack: 0, release: 0, min: 0, max: 1 }, // one orbit per 33 s (the saw wraps: the orbit stays continuous)
        },
      },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  // Scene wave 3, S3.3 (CP3): Orb — DnB. TD's displaced point sphere: 60k static unit vectors, no TF state.
  // The sub swells and roughens the surface (amp, freq), each kick runs a shock shell across it (spike), the
  // reese corkscrews it (twist), and the drop shatters the radius and it falls back (shatter, plan § Scenes
  // row 10). The binds repeat the def (scenes/orb.ts; ⚠️ assumptions until the CP3 demo); the bass class
  // rides `reese` (twist): Auto-style moves it to wobble under Dubstep.
  {
    v: 1, id: 'builtin:orb', name: 'Orb', star: true, // DnB · Auto: reese (twist; wobble under Dubstep)
    layers: [{
      gen: {
        ref: 'native/orb',
        bind: {
          amp: { source: 'sub', amount: 1, attack: 0.05, release: 0.3, min: 0.08, max: 0.35 }, // the sub swells and roughens the sphere
          spike: { source: 'kick', amount: 1, attack: 0, release: 0.2, min: 0, max: 0.5 }, // each kick runs a shock shell across it
          twist: { source: 'reese', amount: 1, attack: 0.05, release: 0.4, min: 0, max: 1 }, // Auto-style's one: the reese corkscrews it
          freq: { source: 'build', amount: 1, attack: 1, release: 0.3, min: 1.5, max: 5 }, // the build roughens the swell
          hue: { source: 'snare', amount: 1, attack: 0, release: 0.3, min: 0.58, max: 0.8 }, // a snare walks the colour
          sparkle: { source: 'hats', amount: 1, attack: 0, release: 0.08, min: 0, max: 0.5 }, // hats twinkle the points
          shatter: { source: 'drop', amount: 1, attack: 0, release: 0.1, min: 0, max: 1 }, // the drop shatters and rebuilds it
          yaw: { source: 'lfo', shape: 'saw', rate: 0.05, amount: 1, attack: 0, release: 0, min: 0, max: 1 }, // one orbit per 20 s (the saw wraps: continuous)
        },
      },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  // Scene wave 3, S2.1 rework (CP2, design_laser_rework.md Variant A; the old analytic ISF fan was rejected by
  // the user 2026-11-14 — own/laser-grid.fs keeps its header note). Isobars (user 2026-11-15: the trace look stays
  // as its own scene, not a laser; `builtin:laser-grid` is free for the pending laser scene): traced beams — a per-frame
  // 96² mirror-symmetric emitter-lattice field, the step-lookup into K bands, the marching-squares trace, and
  // real-width additive ribbons (bright thin core, wide faint skirt) + the ⅛-res tent haze. The poses tick on
  // the bar saw (4/bar); the level chase is light-neutral (P7: the same count of levels lit on every step, the
  // light distributed ∝ q·ρ·w·L per frame), so the picture re-poses and chases while the frame never blinks as
  // a whole. Brightness on a hit only through the ⚡ trio (gated ≤ 3/s). The binds repeat the def
  // (scenes/isobars.ts; ⚠️ row-6 assumptions, confirm at the CP2 demo); the bass class rides `reese` (scan).
  {
    v: 1, id: 'builtin:isobars', name: 'Isobars', star: true, // techno · Auto: reese (scan; wobble under Dubstep)
    layers: [{
      gen: {
        ref: 'native/isobars',
        values: { mode: 0, steps: 4, K: 5, haze: 0.5 }, // the grid regime; a pose per beat; 5 bands (the build ramps 3 → 6)
        bind: {
          phase: { source: 'bar', shape: 'saw', amount: 1, attack: 0, release: 0, min: 0, max: 1 }, // the bar runs the poses: a tick per beat
          K: { source: 'build', amount: 1, attack: 1, release: 0.3, min: 3, max: 6 }, // the build densifies the contours into the drop
          amp: { source: 'sub', amount: 1, attack: 0.05, release: 0.3, min: 0, max: 1 }, // the sub reaches the blobs
          scan: { source: 'reese', amount: 1, attack: 0.05, release: 0.4, min: 0, max: 1 }, // Auto-style's one: the moiré drift = the wall scan
          dash: { source: 'hats', amount: 1, attack: 0, release: 0.06, min: 0, max: 1 }, // the hats run the light-neutral level chase
          hue: { source: 'snare', amount: 1, attack: 0, release: 0.25, min: 0, max: 0.25 }, // a snare walks green → white
          width: { source: 'kick', amount: 1, attack: 0, release: 0.12, min: 0, max: 0.6 }, // ⚡ a kick pops the beams
          hit: { source: 'kick', amount: 1, attack: 0, release: 0.12, min: 0, max: 0.5 }, // ⚡ a kick lifts the light
          burst: { source: 'drop', amount: 1, attack: 0, release: 0.4, min: 0, max: 1 }, // ⚡ the drop full-opens: all K levels, the widest pose, the chase stopped
        },
      },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  // Rave Lasers (RL S3 spike, design_rave_lasers.md Variant A + rev 2; creative_rave_lasers.md): a DnB festival laser
  // rig in haze. 23 fixed emitters (truss row, side towers, floor row, booth pair), hair-thin beams; the figures cut on
  // the bar (Fan / Grid loud, Sheet + Lone beams quiet), the build closes them into a square cage, the drop shoots every
  // emitter at the viewer. The binds repeat the def (scenes/lasers.ts), `burst` before `hit` (SR-5: the gate's tie).
  {
    v: 1, id: 'builtin:rave-lasers', name: 'Rave Lasers', star: true, // dnb · Auto: reese (scissor; wobble under Dubstep)
    layers: [{
      gen: {
        ref: 'native/lasers',
        values: { layout: 0, green: 0.7, white: 0.3, red: 0, haze: 0.5 },
        bind: {
          open: { source: 'sub', amount: 1, attack: 0.04, release: 0.3, min: 0, max: 1 }, // the sub opens the fans
          scissor: { source: 'reese', amount: 1, attack: 0.03, release: 0.15, min: 0, max: 1 }, // Auto-style's one: neighbour fans scissor
          converge: { source: 'build', amount: 1, attack: 0.15, release: 0.8, min: 0, max: 1 }, // the build ramp into the cage
          flick: { source: 'hats', amount: 1, attack: 0, release: 0.18, min: 0, max: 1 }, // the hats: the chase's dark share
          pop: { source: 'kick', amount: 1, attack: 0, release: 0.14, min: 0, max: 1 }, // a kick snaps the spread, jumps the chase
          snap: { source: 'snare', amount: 1, attack: 0, release: 0.11, min: 0, max: 1 }, // a snare: the Grating burst, the chase reverses
          climax: { source: 'drop', amount: 1, attack: 0, release: 0.4, min: 0, max: 1 }, // the drop latch (geometry, ungated)
          burst: { source: 'drop', amount: 1, attack: 0, release: 0.4, min: 0, max: 1 }, // ⚡ white cores (listed before hit: the tie)
          hit: { source: 'kick', amount: 1, attack: 0, release: 0.14, min: 0, max: 1 }, // ⚡ core light +40 %
        },
      },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  {
    v: 1, id: 'builtin:breakline', name: 'First Light', star: true,
    layers: [{ gen: { ref: 'native/breakline', bind: firstLightBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:riptide', name: 'Riptide', star: true,
    layers: [{ gen: { ref: 'native/riptide', bind: firstLightBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:recursion', name: 'РЕКУРСИЯ', star: false,
    layers: [{ gen: { ref: 'native/recursion', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:mantis', name: 'Mantis', star: true,
    layers: [{ gen: { ref: 'native/mantis', bind: mantisBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:silk-web', name: 'ПАУТИНА', star: false,
    layers: [{ gen: { ref: 'native/silk-web', bind: silkWebBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:galaxy-trip-v1', name: 'Galaxy Trip V1', star: true,
    layers: [{ gen: { ref: 'native/galaxy-trip-v1', bind: galaxyBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:galaxy-trip-v2', name: 'Galaxy Trip V2', star: true,
    layers: [{ gen: { ref: 'native/galaxy-trip-v2', bind: galaxyBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:galaxy-trip-v3', name: 'Galaxy Trip V3', star: true,
    layers: [{ gen: { ref: 'native/galaxy-trip-v3', bind: galaxyBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // Neuro Serpent (W4 S3 spike, design_neuro_serpent.md Variant A + the L223 fallback; creative_neuro_serpent.md): one
  // open chrome band-tube coiling in lit fog; the build winds it, the drop whips it. The binds repeat the def
  // (scenes/serpent.ts); `presence` stays bound to reeseLevel for the absence wind (flag OFF).
  {
    v: 1, id: 'builtin:neuro-serpent', name: 'Neuro Serpent', star: true, // dnb
    layers: [{
      gen: {
        ref: 'native/serpent',
        values: { orbit: 1, yaw: 30, pitch: 12, zoom: 1 },
        bind: {
          bass: { source: 'band8', amount: 1, attack: 0.06, release: 0.3, min: 0, max: 1 }, // B: twist, ripple, flex, scale
          presence: { source: 'reeseLevel', amount: 1, attack: 0, release: 0, min: 0, max: 1 }, // the absence wind (OFF)
          reese: { source: 'reese', amount: 1, attack: 0.03, release: 0.2, min: 0, max: 1 }, // the burst (the larger)
          wobble: { source: 'wobble', amount: 1, attack: 0.03, release: 0.2, min: 0, max: 1 },
          sub: { source: 'sub', amount: 1, attack: 0.04, release: 0.4, min: 0, max: 1 }, // the thickness
          kick: { source: 'kick', amount: 1, attack: 0, release: 0, min: 0, max: 1 }, // a ring pair per rise
          snare: { source: 'snare', amount: 1, attack: 0, release: 0, min: 0, max: 1 }, // a snap per rise
          hats: { source: 'hats', amount: 1, attack: 0, release: 0, min: 0, max: 1 }, // glints + the shiver
          build: { source: 'build', amount: 1, attack: 0, release: 0, min: 0, max: 1 }, // the floor of W
          drop: { source: 'drop', amount: 1, attack: 0, release: 0.4, min: 0, max: 1 }, // the whip (ungated)
          flare: { source: 'drop', amount: 1, attack: 0, release: 0.4, min: 0, max: 1 }, // ⚡ the after-flare
        },
      },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  // Amen Shatter (W4 S3 spike, design_amen_shatter.md Variant A + rev 2; creative_amen_shatter.md): jungle. A glowing
  // ring plate cut on a 16 × 10 lattice: the kick shoves bands, the snare cracks strips, the hats tick cells, the bar's
  // last snare slams it whole; the build rolls frozen strips across, the drop holds clean, then shatters wide. One
  // layer, the native only. The binds repeat the def (scenes/shatter.ts), `burst` first (the gate's tie).
  {
    v: 1, id: 'builtin:amen-shatter', name: 'Amen Shatter', star: true, // dnb (jungle)
    layers: [{
      gen: {
        ref: 'native/amen-shatter',
        values: { seams: 1, seed: 3 },
        bind: {
          kick: { source: 'kick', amount: 1, attack: 0, release: 0, min: 0, max: 1 }, // raw: the core finds the rises
          snare: { source: 'snare', amount: 1, attack: 0, release: 0, min: 0, max: 1 },
          hats: { source: 'hats', amount: 1, attack: 0, release: 0, min: 0, max: 1 },
          build: { source: 'build', amount: 1, attack: 0.2, release: 0.5, min: 0, max: 1 }, // the roll
          drop: { source: 'drop', amount: 1, attack: 0, release: 0, min: 0, max: 1 }, // the recipe (ungated)
          bass: { source: 'band6', amount: 1, attack: 0.03, release: 0.3, min: 0, max: 1 }, // ring + sheen brightness
          sub: { source: 'sub', amount: 1, attack: 0.08, release: 0.6, min: 0, max: 1 }, // the push-in
          burst: { source: 'drop', amount: 1, attack: 0, release: 0.4, min: 0, max: 1 }, // ⚡ the shatter's seams (listed first: the tie)
          kickFlare: { source: 'kick', amount: 1, attack: 0, release: 0.15, min: 0, max: 1 }, // ⚡ amber band seams
          snareFlare: { source: 'snare', amount: 1, attack: 0, release: 0.18, min: 0, max: 1 }, // ⚡ cyan strip seams
        },
      },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  // Donor synScenes (fx/syn.ts, research_donor_visual_system_2.md §3): the scene's own bound syn_* floats, by SYN_BIND
  // (fx/syn.test.ts: every one bound); ⚡ = the file's VJW_FLASH. res: the raymarch cost, billed p95 on M4 1728×1117 @2
  // (the 5 ms budget of a starred scene): beats 14.9 → 10.8 ms (res .5 → .25), twister 9.6 → 7.5, kaleido 5.3 → 3.5 (.4).
  {
    // Library-only (unstarred, the flash-audit rule): I-FL1 4–5 luma steps in 1 s at dnb174-arr's drop (the frame
    // falls from luma .86 over 3 frames; the hit's own ⚡ stays ≤ 2/s) and billed p95 10.8 ms at the res floor.
    v: 1, id: 'builtin:beats-in-4d', name: 'Beats in 4D', star: false, // dnb · mrange, CC0
    layers: [{
      gen: {
        ref: 'syn/beats_in_4d',
        values: { bass_mix: [0.4, 0.6] }, // B = .4·level³ + .6·hit³ (the donor's .7/.7): the exp(6·B) flash term less white
        // the level moves over .8 s: a build's bass ramp steps the exp(6·B) light less (I-FL1 8 → 4 steps in 1 s); ⚡ the hit
        bind: { ...syn('syn_BassHits'), syn_BassLevel: { ...SYN_BIND.syn_BassLevel, attack: 0.8, release: 0.8 } },
      },
      // res .85 (was .25, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85,
    }],
  },
  {
    v: 1, id: 'builtin:dark-twister', name: 'Dark Twister', star: true, // dnb · mrange, CC0
    // res .85 (was .25, 2026-11-19, agents/guides/guide_syn_res_085.md): max_steps 90 → 60
    layers: [{ gen: { ref: 'syn/dark_twister', bind: syn('syn_BassLevel', 'syn_BassHits', 'syn_Hits', 'syn_BassPresence', 'syn_MidPresence', 'syn_MidHighPresence') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }], // ⚡ syn_BassHits
  },
  {
    v: 1, id: 'builtin:kaleidowhoa-man', name: 'KaleidoWHOA, MAN', star: true, // dnb · Meebs (syn_BeatTime: the beat count, unbound)
    // res .85 (was .4, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    // the melody: color_selector is a hue offset (its HSV hue + it), complexity the fold's x scale
    layers: [{ gen: { ref: 'syn/kaleidowhoa_man', bind: { ...syn('syn_OnBeat', 'syn_BassLevel', 'syn_Presence', 'syn_HighHits', 'syn_Level'), color_selector: pitchHue(2.7, 3), complexity: tonalShape(1.2, 0.8) } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  // Port lane B2a (2026-11-17): the scenes with clocks and manual control decisions (each file's header says which).
  {
    v: 1, id: 'builtin:meta-experiment-3', name: 'Meta Experiment 3', star: true, // dnb · aiekick, CC BY-NC-SA 3.0 · I-FL1 1/s, billed p95 1.43 ms
    // one cell full screen (the donor opens on its 12-cell picker), the clock wound by the bass and the hats
    layers: [{ gen: { ref: 'syn/meta_experiment_3', values: { TURN_ME_DOWN: 0, auto_zoom: 1, bass_mix: 0.6, highs_mix: 0.5, constant_mix: 0.25 }, bind: syn('syn_Presence', 'syn_HighHits', 'syn_BassLevel', 'syn_BassHits') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:min-max-hex', name: 'Min Max Hex', star: false, // dnb · Meebs ⚡ syn_HighHits · Library-only: billed p95 8.63 ms (res 1), 9.28 (res .75) > 7.5; I-FL1 2/s
    // res .85 (was .75, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/min_max_hex', bind: syn('syn_BPMSin2', 'syn_HighHits', 'syn_Presence', 'syn_BassLevel', 'syn_HighPresence', 'syn_OnBeat', 'syn_Hits', 'syn_Level') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:overload', name: 'Overload', star: false, // dnb · Alex Rowe · Library-only: billed p95 7.82 ms (res .5), 7.61 (res .4) > 7.5; I-FL1 1/s
    // syn_HighLevel tops at .4: the rings' level is pow(level, 3.5 + 5·high), and DnB's hats would keep them dark
    // res .85 (was .4, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/overload', bind: { ...syn('syn_BassLevel', 'syn_BassHits', 'syn_HighHits', 'syn_Level', 'syn_MidHits', 'syn_Presence'), syn_HighLevel: { ...SYN_BIND.syn_HighLevel, max: 0.4 } } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:beamers', name: 'Beamers', star: false, // dnb · sheltron · Library-only: billed p95 12.99 ms (res 1), 10.62 (res .5) > 7.5, not pixel-bound in this session; I-FL1 2/s (1 at res 1)
    // res .85 (was .5, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/beamers', bind: syn('syn_Presence', 'syn_BassPresence', 'syn_BassHits', 'syn_BassLevel', 'syn_Level', 'syn_HighLevel') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:fractilian-foundation', name: 'Fractilian Foundation', star: true, // dnb · mojovideotech, CC BY-NC-SA 3.0 · I-FL1 1/s, billed p95 6.68 ms
    // the melody: colorModifier shifts the palette index, fractal_softness the rings' frequency (lower = softer)
    layers: [{ gen: { ref: 'syn/fractilian_foundation', bind: { ...syn('syn_Presence', 'syn_BPMSin4', 'syn_ToggleOnBeat', 'syn_Level', 'syn_BassLevel'), colorModifier: pitchHue(0.7, 1), fractal_softness: tonalShape(0.28, 0.12) } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:hex-array', name: 'Hex Array', star: true, // dnb · sheltron (syn_BeatTime: the beat count, unbound) · I-FL1 1/s, billed p95 4.77 ms
    // res .85 (was .5, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/hex_array' }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:gpu-melter', name: 'GPU Melter', star: true, // dnb · Meebs ⚡ syn_HighHits · I-FL1 3/s, billed p95 1.61 ms at res .4 (7.45 at res .5: the two readings disagree, re-measure alone)
    // res .85 (was .4, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/gpu_melter', bind: syn('syn_BassLevel', 'syn_HighHits', 'syn_MidPresence', 'syn_OnBeat', 'syn_BassPresence', 'syn_HighPresence', 'syn_Level') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:neuron-proximitors', name: 'Neuron Proximitors', star: true, // dnb · patu x Meebs ⚡ syn_HighHits · I-FL1 3/s, billed p95 4.33 ms
    // res .85 (was .25, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/neuron_proximitors', bind: syn('syn_OnBeat', 'syn_Level', 'syn_Hits', 'syn_BassLevel', 'syn_HighHits', 'syn_HighLevel') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:thresholder', name: 'Thresholder', star: true, // dnb · Kyle Grover ⚡ syn_BassHits · I-FL1 1/s, billed p95 3.79 ms
    // res .85 (was .5, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/thresholder', bind: syn('syn_BPMSin4', 'syn_BassHits', 'syn_BassLevel', 'syn_MidHighLevel', 'syn_HighPresence', 'syn_HighLevel', 'syn_MidLevel', 'syn_BassPresence', 'syn_Presence', 'syn_MidHighPresence', 'syn_Hits', 'syn_Level') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:exoplanet', name: 'EXOplanet', star: true, // dnb · Meebs ft. WAHa_06x36 · I-FL1 2/s, billed p95 6.43 ms
    // syn_Intensity (the planet's radius, 2 + 9·x) = SYN's max(energy, build, drop): big in a drop's body, small in a break
    // res .85 (was .25, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/exoplanet', bind: { ...syn('syn_BPMSin4', 'syn_HighHits', 'syn_BassLevel', 'syn_BassHits', 'syn_HighLevel', 'syn_Level') } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  // Donor port lane B1b (2026-11-17). The star rule of that run: I-FL1 ≤ 3 luma steps in 1 s (30 s audit on
  // dnb174-arr) AND billed p95 ≤ 7.5 ms (20 s + the own/flash tail, M4 1728×1117 @2, five lanes on the GPU, so the
  // numbers read high: a scene near the limit was run twice and is starred only if both runs pass). The donor's
  // transition uniforms (cReg*, direction, sides, config, …) are panel sliders at the donor's first values.
  {
    v: 1, id: 'builtin:nova', name: 'Nova', star: true, // dnb · Felix Woitzel · I-FL1 1/s · billed p95 5.45 ms
    layers: [{ gen: { ref: 'syn/nova', bind: syn('syn_BassHits', 'syn_HighHits', 'syn_RandomOnBeat', 'syn_MidLevel', 'syn_OnBeat', 'syn_ToggleOnBeat', 'syn_HighLevel', 'syn_BassLevel', 'syn_HighPresence', 'syn_MidPresence', 'syn_BassPresence', 'syn_BPMTri2', 'syn_BPMConfidence', 'syn_Presence', 'syn_Level') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }], // ⚡ syn_HighHits
  },
  {
    v: 1, id: 'builtin:pop', name: 'Pop', star: false, // dnb · Meebs · Library-only: billed p95 7.38 and 8.17 ms in two runs (med 2.19, 4.72), I-FL1 3/s
    layers: [{ gen: { ref: 'syn/pop', bind: syn('syn_RandomOnBeat', 'syn_HighLevel', 'syn_HighPresence', 'syn_BPMTri2', 'syn_BassLevel', 'syn_BassPresence', 'syn_Presence', 'syn_Level') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:quicksand', name: 'Quicksand', star: true, // dnb · Meebs · I-FL1 1/s · billed p95 4.47 ms
    layers: [{ gen: { ref: 'syn/quicksand', bind: syn('syn_MidHighHits', 'syn_Presence', 'syn_OnBeat', 'syn_BPMSin2', 'syn_HighHits', 'syn_Intensity') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }], // ⚡ syn_HighHits
  },
  {
    v: 1, id: 'builtin:rearranged', name: 'Rearranged', star: true, // dnb · Meebs · I-FL1 1/s · billed p95 1.51 ms
    layers: [{ gen: { ref: 'syn/rearranged', bind: syn('syn_Presence', 'syn_BassLevel', 'syn_OnBeat', 'syn_HighHits', 'syn_Level') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }], // ⚡ syn_OnBeat
  },
  {
    v: 1, id: 'builtin:sprinkles', name: 'Sprinkles', star: true, // dnb · sheltron ft. Meebs · I-FL1 2/s · billed p95 4.07 ms
    // res .85 (was .5, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/sprinkles', bind: syn('syn_HighHits', 'syn_BassLevel') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:square-shoals', name: 'SquareShoals', star: false, // dnb · Alex Rowe · Library-only: billed p95 7.86 and 4.38 ms in two runs (med 1.47, 2.59), I-FL1 1/s
    // res .85 (was .5, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/square_shoals', bind: syn('syn_Hits', 'syn_HighHits', 'syn_OnBeat', 'syn_BassLevel', 'syn_ToggleOnBeat', 'syn_Level') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:sun-set', name: 'Sun_Set', star: true, // dnb · Meebs · I-FL1 2/s · billed p95 5.82 ms
    layers: [{ gen: { ref: 'syn/sun_set', bind: syn('syn_Presence', 'syn_MidPresence', 'syn_HighHits', 'syn_HighLevel', 'syn_OnBeat', 'syn_BassHits', 'syn_BassPresence', 'syn_MidLevel', 'syn_BassLevel') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }], // ⚡ syn_BassHits
  },
  {
    v: 1, id: 'builtin:turbo-encabulator-fluid', name: 'Turbo Encabulator Fluid', star: false, // dnb · cornusammonis · Library-only: billed p95 6.94 and 11.16 ms in two runs (med 5.88, 10.23), I-FL1 1/s
    // res .85 (was .5, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/turbo_encabulator_fluid', bind: syn('syn_BPMTri2', 'syn_BPMConfidence', 'syn_BassPresence', 'syn_ToggleOnBeat', 'syn_Level', 'syn_HighHits', 'syn_BassHits', 'syn_OnBeat', 'syn_Presence', 'syn_HighPresence', 'syn_HighLevel', 'syn_BassLevel', 'syn_MidLevel') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:circles5', name: 'Circles5', star: true, // dnb · Keijiro Takahashi · I-FL1 3/s · billed p95 4.82 ms
    layers: [{ gen: { ref: 'syn/circles5', bind: syn('syn_BassHits', 'syn_BassLevel', 'syn_BassPresence') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:hills-eels', name: 'Hills, Eels', star: true, // dnb · Victor S. · I-FL1 1/s · billed p95 3.29 ms
    // res .85 (was .5, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/hills_eels', bind: syn('syn_BassLevel', 'syn_MidPresence', 'syn_MidHighPresence', 'syn_HighPresence', 'syn_Intensity', 'syn_BassHits', 'syn_MidHits', 'syn_MidHighHits') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  // Adapter step 2's proofs (IMAGES, the media stub, syn_Spectrum), res .25, I-FL1 PASS both. Billed p95 with other lanes
  // on the GPU (it only adds time: the lower run bounds the cost): geode 5.5 ms (≤ 7.5: starred), hexagons 7.7 / 12.6 ms
  // (Library-only until a solo run).
  {
    v: 1, id: 'builtin:voronoi-geode', name: 'Voronoi Geode', star: true, // dnb · Shane (IMAGES: agate1/agate2)
    // res .85 (was .25, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/voronoi_geode', bind: syn('syn_HighHits', 'syn_Presence', 'syn_BassHits', 'syn_Level') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }], // ⚡ syn_BassHits
  },
  {
    v: 1, id: 'builtin:bouncy-hexagons', name: 'Bouncy Hexagons', star: false, // dnb · mrange, CC0 (syn_Spectrum, IMAGES t_fbm)
    // res .85 (was .25, 2026-11-19, agents/guides/guide_syn_res_085.md): max_marches_1 90 → 60
    layers: [{ gen: { ref: 'syn/bouncy_hexagons', bind: syn('syn_BassPresence', 'syn_MidLevel', 'syn_MidHighLevel', 'syn_Level') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  // Lane B1a (2026-11-17, the bulk import): 10 more. A hit that lights the frame rides the snare or the kick, never the
  // hats (⚡ lets 3 onsets/s through: hats would pass at random). The feedback scenes run at res .5 (the donor's own
  // pass sizes on a 3456-wide stage: their patterns are sized in texels) or, over the budget there, lower.
  // Measured as shipped: I-FL1 = the most luma steps > .10 in any 1 s (dnb174-arr, 30 s; ≤ 3 passes) and the billed p95
  // (M4 1728×1117 @2 with 5 lanes on the GPU, so this run's star line was 7.5 ms): PLUS 3 · 6.64 ms, Alien Cavern 1 ·
  // 6.01, Canvas 1 · 2.13, Churning 1 · 2.35, Compound Iris 2 · 3.06 (11.98 at res .5), Dispersion 1 · 4.71, Fluid Body
  // 1 · 4.04 (13.25 at .5), Glassier 2 · 6.25 (11.61 at .5), Milk Honey 1 · 2.96; Glob 3 · 5.39, Library-only (below).
  {
    v: 1, id: 'builtin:plus', name: 'PLUS', star: true, // dnb · Meebs
    layers: [{ gen: { ref: 'syn/PLUS', bind: { ...syn('syn_Level'), syn_HighHits: SYN_BIND.syn_Hits } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }], // ⚡ syn_HighHits ← snare
  },
  {
    v: 1, id: 'builtin:alien-cavern', name: 'Alien Cavern', star: true, // dnb · aiekick, CC BY-NC-SA 3.0
    layers: [{
      gen: { ref: 'syn/alien_cavern', values: { flashing: 1 }, bind: { ...syn('syn_Presence', 'syn_BPMSin4', 'syn_BassLevel', 'syn_Level'), syn_HighHits: SOFT_SNARE } }, // ⚡ syn_HighHits ← snare: the ridges light up
      // res .85 (was .25, 2026-11-19, agents/guides/guide_syn_res_085.md): march cap 200 → 120
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85,
    }],
  },
  {
    v: 1, id: 'builtin:canvas', name: 'Canvas', star: true, // dnb · ⚡ syn_OnBeat (the kick), syn_BPMTri
    layers: [{
      gen: {
        ref: 'syn/canvas',
        // the kick's whole-frame light at half (the feedback takes 17 % of it per frame: a luma step under .10) and
        // short (.1 s: black again before the next kick)
        values: { beat_flasher_on: 0.5 },
        // syn_BPMTri (⚡, read by bpm_flasher_on only, which is off) is parked at amount 0: its 2.9 onsets/s at 174 BPM
        // would spend the scene's flash budget, and the kick's light would be refused at random
        bind: { ...syn('syn_BPMConfidence', 'syn_RandomOnBeat', 'syn_BassLevel', 'syn_Level'), syn_OnBeat: { ...SYN_BIND.syn_OnBeat, release: 0.1 }, syn_BPMTri: { ...SYN_BIND.syn_BPMTri, amount: 0 } },
      },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  {
    v: 1, id: 'builtin:churning', name: 'Churning', star: true, // dnb · Victor S.
    layers: [{
      gen: { ref: 'syn/churning', values: { colRegSel: 0.1 }, bind: { ...syn('syn_HighLevel', 'syn_BassLevel', 'syn_BassHits', 'syn_ToggleOnBeat', 'syn_RandomOnBeat', 'syn_BPMTri2', 'syn_Level', 'syn_HighPresence', 'syn_BassPresence'), syn_HighHits: SYN_BIND.syn_Hits } }, // syn_HighHits ← snare
      // res .85 (was .5, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85,
    }],
  },
  {
    v: 1, id: 'builtin:compound-iris', name: 'Compound Iris', star: true, // dnb · Meebs
    // res .85 (was .35, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/compound_iris', bind: syn('syn_BassPresence', 'syn_MidPresence', 'syn_BPMSin2', 'syn_HighPresence', 'syn_HighHits', 'syn_Level', 'syn_BassLevel') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:dispersion', name: 'Dispersion', star: true, // dnb · cornusammonis
    // res .85 (was .5, 2026-11-19, agents/guides/guide_syn_res_085.md): SAMPLES 34 → 16
    layers: [{ gen: { ref: 'syn/dispersion', bind: { ...syn('syn_BassLevel', 'syn_Presence', 'syn_HighLevel', 'syn_Level'), syn_HighHits: SOFT_KICK } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }], // ⚡ syn_HighHits ← kick: the stripes pump
  },
  {
    v: 1, id: 'builtin:fluid-body', name: 'Fluid Body', star: true, // dnb · Victor S.
    // res .85 (was .33, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/fluid_body', bind: syn('syn_BassHits', 'syn_MidLevel', 'syn_MidHighLevel', 'syn_HighHits') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:glassier', name: 'Glassier', star: true, // dnb · Felix Woitzel
    layers: [{
      gen: { ref: 'syn/glassier', values: { cReg4: 1 }, bind: { ...syn('syn_BassHits', 'syn_RandomOnBeat', 'syn_OnBeat', 'syn_ToggleOnBeat', 'syn_HighLevel', 'syn_BassLevel', 'syn_BassPresence', 'syn_Level'), syn_HighHits: SYN_BIND.syn_Hits } }, // syn_HighHits ← snare: the brush's push
      // res .85 (was .35, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85,
    }],
  },
  {
    // Library-only (unstarred, the flash-audit rule): the snare's glow is most of its light. I-FL1 read 3, 4 and 4
    // steps in 1 s at rises of 0 and 40 ms, and 3 (the cap, in the snare roll) at the 80 ms kept here: no margin.
    v: 1, id: 'builtin:glob', name: 'Glob', star: false, // dnb · Nimitz
    // res .85 (was .5, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/glob', bind: { ...syn('syn_Level'), syn_HighHits: { ...SOFT_SNARE, attack: 0.08 }, syn_BassHits: { ...SOFT_KICK, attack: 0.08 } } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }], // ⚡ syn_HighHits ← snare, syn_BassHits (the kick)
  },
  {
    v: 1, id: 'builtin:milk-honey-smoke-bile', name: 'Milk, Honey, Smoke, Bile', star: true, // dnb · Victor S.
    layers: [{
      // ⚡ syn_BassHits at full: the kick's drag drop is what keeps the field in blobs (softened to .8 over 3 frames, it
      // went flat within 12 s)
      gen: { ref: 'syn/milk_honey_smoke_bile', bind: syn('syn_HighLevel', 'syn_HighPresence', 'syn_MidLevel', 'syn_BassHits', 'syn_MidPresence', 'syn_MidHighLevel', 'syn_MidHighPresence', 'syn_RandomOnBeat', 'syn_OnBeat', 'syn_Level') },
      // res .85 (was .5, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85,
    }],
  },
  // Lane B2b (clocks + manual-control decisions; each file's header says what its script.js / bang / traveler became).
  // Starred = I-FL1 (max luma steps > .10 in 1 s, 30 s of dnb174-arr) <= 3 and billed p95 <= 7.5 ms (5 lanes on the GPU,
  // M4 1728x1118), on adapter step 2: hue-review 1 / 3.7 ms, inkshot 2 / 4.9, lattix 1 / 3.7, myoplasm 2 / 5.0,
  // scaffold-fractal 3 / 5.9, deeper 1 / 6.0. Library-only (frame time): swarm-meebs 3 / 8.7, entombed 1 / 13.1.
  {
    v: 1, id: 'builtin:hue-review', name: 'Hue Review', star: true, // dnb · Meebs · ⚡ syn_Hits (the snare's ring), syn_BassHits
    layers: [{ gen: { ref: 'syn/hue_review', bind: syn('syn_Hits', 'syn_Presence', 'syn_HighHits', 'syn_BassHits', 'syn_OnBeat', 'syn_BassLevel', 'syn_HighLevel') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:inkshot', name: 'Ink Shot', star: true, // dnb · Meebs · ⚡ syn_BassHits
    layers: [{ gen: { ref: 'syn/inkshot', bind: syn('syn_HighHits', 'syn_BassHits', 'syn_BassLevel', 'syn_RandomOnBeat', 'syn_BassPresence', 'syn_Level', 'syn_HighLevel', 'syn_MidHighLevel') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:lattix', name: 'Lattix', star: true, // dnb · Anonymous (the kick lunges the camera: a clock)
    // res .85 (was .5, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/lattix', bind: syn('syn_OnBeat', 'syn_Presence', 'syn_HighHits', 'syn_BassLevel', 'syn_BassHits') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:myoplasm', name: 'Myoplasm', star: true, // dnb · Alex Rowe
    layers: [{ gen: { ref: 'syn/myoplasm', bind: syn('syn_BassLevel', 'syn_BassHits', 'syn_BassPresence', 'syn_HighLevel', 'syn_Level') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:scaffold-fractal', name: 'Scaffold Fractal', star: true, // dnb · Meebs (after kabuto / s1e) · ⚡ syn_HighHits
    // res .85 (was .5, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/scaffold_fractal', bind: syn('syn_Presence', 'syn_HighHits', 'syn_Level', 'syn_HighLevel') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:swarm-meebs', name: 'Swarm (Meebs)', star: false, // dnb · Meebs (40 particles: a FLOAT state row); builtin:swarm is our own
    // res .85 (was .5, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/swarm', bind: syn('syn_HighHits', 'syn_Presence', 'syn_BPMSin2', 'syn_Level') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }], // Library-only: billed p95 8.7 ms at res .5 (40 particles per pixel; 15.5 ms at res 1, the governor steps to .6)
  },
  {
    v: 1, id: 'builtin:deeper', name: 'Deeper', star: true, // dnb · Meebs (the bass flies the corridor: a clock)
    layers: [{
      gen: {
        ref: 'syn/deeper',
        // the donor's thumbnail look (its defaults are a bare grey corridor): colour, spiral bumps, the beams that
        // swell with the hats and wave with the bass, the walls breathing per two bars. light_chaser stays off (its
        // light jumps back to the near walls at each bar start; not measured with the slowed hats below)
        values: { colorful: 1, walls_texture: 0.5, beams_on: 1, many_beams: 1, beam_glow: 0.12, undulating: 1 },
        // the hats swell the beams (and their glow) over .12 s, not in one frame (I-FL1 on dnb174-arr: 5 luma steps in
        // 1 s and 22 in 30 s at attack 0, 1 and 1 here). res: billed p95 11.1 ms at 1 (its raymarch pass is .53 of it)
        bind: { ...syn('syn_BassLevel', 'syn_HighPresence', 'syn_Presence', 'syn_BassPresence'), syn_HighHits: { ...SYN_BIND.syn_HighHits, attack: 0.12, release: 0.3 } },
      },
      // res .85 (was .6, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85,
    }],
  },
  {
    // Library-only: billed p95 13.1 ms at res .25 (14.5 at .5, 13.3 at .3: each with the governor at .6, so few scale-1
    // samples; its 50-step raymarch is 7.5 of 11.6 ms at res .3). Re-measure with the GPU alone before starring.
    v: 1, id: 'builtin:entombed-silicon-dreams', name: 'Entombed Silicon Dreams', star: false, // dnb · mrange, CC0 · ⚡ syn_BassHits (the ring = our FFT)
    // res .85 (was .25, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/entombed_silicon_dreams', bind: syn('syn_BassLevel', 'syn_BassHits') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  // Lane B3a (IMAGES scenes on adapter step 2; each file's header says what its script.js / transitions / media became).
  // Starred = I-FL1 (max luma steps > .10 in 1 s, 30 s of dnb174-arr) <= 3 and billed p95 <= 7.5 ms (5 lanes on the GPU,
  // M4 1728x1118, the lowest run): biopsy 3 / 5.4 ms, biopsy-v2 2 / 4.7, boreal 1 / 6.6, cloudten 2 / 6.3, cosmic-dust
  // 2 / 5.2, dynamical-flame 3 / 7.2, gaussian-smoothlife 2 / 6.5, glitch-meebs 3 / 4.8, hexoplanet 1 / 6.1.
  {
    // inOrOut -1: the bass zooms in (the donor re-rolls it per transition; at its first value, 1, our bass level pulls
    // the field in over the wrapped edges faster than it grows: an empty frame round the picture)
    v: 1, id: 'builtin:biopsy', name: 'Biopsy', star: true, // dnb · Meebs ft. Flexi · ⚡ syn_HighHits
    layers: [{ gen: { ref: 'syn/biopsy', values: { inOrOut: -1 }, bind: syn('syn_HighHits', 'syn_HighPresence', 'syn_BassPresence', 'syn_BassLevel', 'syn_BPMTri2', 'syn_MidHighPresence', 'syn_Presence', 'syn_MidPresence', 'syn_Level', 'syn_MidLevel', 'syn_MidHighLevel', 'syn_HighLevel') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:biopsy-v2', name: 'Biopsy V2', star: true, // dnb · Meebs ft. Flexi · ⚡ syn_HighHits (inOrOut: as Biopsy)
    layers: [{ gen: { ref: 'syn/biopsy_v2', values: { inOrOut: -1 }, bind: syn('syn_HighHits', 'syn_HighPresence', 'syn_BassPresence', 'syn_BassLevel', 'syn_BassHits', 'syn_MidHighPresence', 'syn_MidPresence', 'syn_Presence', 'syn_MidLevel', 'syn_MidHighLevel', 'syn_HighLevel') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    // the donor's script re-rolls its three dropdowns per transition; held here on colour tears, moving in, waving (its
    // defaults are the still white feathers). res: billed p95 8.6 ms at 1
    v: 1, id: 'builtin:boreal', name: 'Boreal', star: true, // dnb · Alex Rowe (the scanner's phase: a clock)
    // res .85 (was .75, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/boreal', values: { image_select: 2, wind_movement: 0, warp_type: 0 }, bind: syn('syn_Intensity', 'syn_MidHighPresence', 'syn_BassHits', 'syn_BassPresence', 'syn_BassLevel', 'syn_HighHits', 'syn_Level') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    // res: billed p95 10.4 ms at 1 (its clouds are a third of the layer: soft at .5)
    v: 1, id: 'builtin:cloudten', name: 'Cloud Ten', star: true, // dnb · nimitz (the level flies the camera: a clock)
    // res .85 (was .5, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/cloudten', bind: syn('syn_Presence', 'syn_HighPresence', 'syn_BassPresence', 'syn_Level') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:cosmic-dust', name: 'Cosmic Dust', star: true, // dnb · Kali x Meebs · ⚡ syn_HighHits, syn_MidHighHits (res: billed p95 12.7 ms at 1)
    // res .85 (was .5, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/cosmic_dust', bind: syn('syn_BassLevel', 'syn_MidLevel', 'syn_HighHits', 'syn_MidHighHits', 'syn_HighPresence', 'syn_MidPresence', 'syn_Level', 'syn_HighLevel') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:dynamical-flame', name: 'Dynamical Flame', star: true, // dnb · cornusammonis · ⚡ syn_HighHits
    layers: [{ gen: { ref: 'syn/dynamical_flame', bind: syn('syn_BassLevel', 'syn_HighHits', 'syn_Presence') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    // res: billed p95 8.8 ms at 1 (two 101-tap blurs). scale 1.13 keeps the donor's cell size on screen at res .75 (its
    // kernel is in texels: 1.3 x sqrt(.75)). The hits rise over 40 ms, the picture's on the snare (I-FL1 on dnb174-arr,
    // 30 s, as SYN binds them: the drop's first hit steps the luma up and back in two frames, 4 steps in 1 s with the
    // two every scene shows at the drop; 2 here)
    v: 1, id: 'builtin:gaussian-smoothlife', name: 'Gaussian SmoothLife', star: true, // dnb · cornusammonis · ⚡ syn_HighHits ← snare, syn_BassHits ← kick
    // res .85 (was .75, 2026-11-19, agents/guides/guide_syn_res_085.md): scale 1.13 → 1.2 (kernel in texels: 1.3 x sqrt(.85))
    layers: [{ gen: { ref: 'syn/gaussian_smoothlife', values: { scale: 1.2 }, bind: { ...syn('syn_Presence', 'syn_BassLevel'), syn_HighHits: SOFT_SNARE, syn_BassHits: SOFT_KICK } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:glitch-meebs', name: 'Glitch (Meebs)', star: true, // dnb · Meebs ft. XOR · ⚡ syn_OnBeat, syn_HighHits; builtin:glitch is our own
    layers: [{ gen: { ref: 'syn/glitch', bind: syn('syn_OnBeat', 'syn_BassPresence', 'syn_HighPresence', 'syn_Presence', 'syn_HighHits', 'syn_BassLevel', 'syn_BassHits', 'syn_BPMTri', 'syn_Hits', 'syn_Level') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    // the donor's thumbnail look: the camera close over the pole, full bumps (its defaults show the whole ball). The
    // bumps follow the sub (bass_bump 0); the donor's default flips them per beat (syn_ToggleOnBeat: our beat LFO scales
    // with the tempo confidence, so they lie flat on a weak grid). res: billed p95 13.5 ms at .5, 8.1 at .35 (its march
    // takes up to 1000 short steps)
    v: 1, id: 'builtin:hexoplanet', name: 'HEXOplanet', star: true, // dnb · aiekick, CC BY-NC-SA 3.0 · ⚡ syn_Hits
    // res .85 (was .25, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/hexoplanet', values: { elevation: 3.2, size_bumps: 1, bass_bump: 0 }, bind: syn('syn_BassLevel', 'syn_ToggleOnBeat', 'syn_Hits', 'syn_Level') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  // Lane B3b (IMAGES scenes; each file's header says what its script.js / bang / reversed range became). A hit that
  // lights the frame rides the snare (SOFT_SNARE), never the hats. Res: .5 where the scene is sized in its pass's
  // pixels (the fields of Vein Melter, Shrouded and Molten, REDRUM's drips): the donor's own pass sizes on a 3456-wide
  // stage; else what the frame time allows.
  // Measured as shipped: I-FL1 = the most luma steps > .10 in any 1 s (dnb174-arr, 30 s; <= 3 passes) and the billed
  // p95 (M4 1728x1117 @2, other lanes on the GPU, so the lowest run; this run's star line was 7.5 ms): replik8 2 ·
  // 4.09 ms (12.13 at res 1), Stained Glass 1 · 4.49 (11.34 at res 1), Transparent Isoslices 2 · 5.11 (6.23 at .35),
  // KIFS Flythrough 1 · 4.44 (3.6 at .5), REDRUM 3 · 3.35, Vein Melter 2 · 4.09, Shrouded 1 · 3.2, Molten 2 · 3.52.
  {
    v: 1, id: 'builtin:replik8', name: 'replik8', star: true, // dnb · Meebs · ⚡ syn_HighHits ← snare (with `flashing` on)
    // res .85 (was .6, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/replik8', bind: { ...syn('syn_Presence', 'syn_BassPresence', 'syn_HighLevel', 'syn_BassLevel'), syn_HighHits: SOFT_SNARE } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:stained-glass', name: 'Stained Glass', star: true, // dnb · Meebs (IMAGES colorNoise)
    // syn_RandomOnBeat: SYN's per-beat value, flipped over the beat's first 15 % (adapter step 3: a raw on our grid at
    // full swing; the binding that eased it over .83 s like script.js's random_spot is gone)
    // res .85 (was .5, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/stained_glass', bind: { ...syn('syn_Presence', 'syn_BassLevel', 'syn_BassPresence', 'syn_HighLevel') } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:transparent-isoslices', name: 'Transparent Isoslices', star: true, // dnb · Shane · ⚡ syn_HighHits ← snare
    // res .85 (was .3, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/transparent_isoslices', bind: { ...syn('syn_OnBeat', 'syn_MidPresence', 'syn_MidLevel', 'syn_BassLevel', 'syn_HighLevel'), syn_HighHits: SOFT_SNARE } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:kifs-flythrough', name: 'KIFS Flythrough', star: true, // dnb · Shane (the bass flies the camera: a clock)
    // res .85 (was .6, 2026-11-19, agents/guides/guide_syn_res_085.md): maxIterationsShad 16 → 8
    layers: [{ gen: { ref: 'syn/kifs_flythrough', bind: syn('syn_BassLevel', 'syn_BassPresence', 'syn_BassHits') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:redrum', name: 'REDRUM', star: true, // dnb · Meebs · ⚡ syn_HighHits ← snare
    // more_blood 2 (the donor's top): at its default 1 the frame stays near black here (median luma .004 on dnb174-arr):
    // the donor also splats on a hat hit >= .99, which our 40 ms snare rise never reaches, so the kick alone splats
    // res .85 (was .5, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/redrum', values: { more_blood: 2 }, bind: { ...syn('syn_BassLevel', 'syn_Presence', 'syn_OnBeat', 'syn_Level', 'syn_HighLevel'), syn_HighHits: SOFT_SNARE } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:vein-melter', name: 'Vein Melter', star: true, // dnb · cornusammonis (a FLOAT field, 40 advection steps)
    // paint1_on: the donor's brush at the centre, so the field hears the music (the hats push it out, the bass pulls
    // it in); off (the donor's default) only the bar-long heartbeat moves it
    // res .85 (was .5, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/vein_melter', values: { paint1_on: 1 }, bind: syn('syn_HighHits', 'syn_BassLevel') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:shrouded', name: 'Shrouded', star: true, // dnb · Felix Woitzel ft. Meebs · ⚡ syn_HighHits ← snare
    // res .85 (was .5, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/shrouded', bind: { ...syn('syn_Presence', 'syn_BassLevel', 'syn_BPMSin2', 'syn_MidHighPresence', 'syn_BassPresence', 'syn_HighPresence', 'syn_MidPresence', 'syn_MidLevel', 'syn_MidHighLevel', 'syn_HighLevel'), syn_HighHits: SOFT_SNARE } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:molten', name: 'Molten', star: true, // dnb · Meebs ft. Flexi · ⚡ syn_HighHits ← snare (the camera: clocks)
    // res .85 (was .5, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/molten', bind: { ...syn('syn_BassLevel', 'syn_HighPresence', 'syn_BassPresence', 'syn_BPMSin4', 'syn_MidPresence', 'syn_HighLevel', 'syn_Level'), syn_HighHits: SOFT_SNARE } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  // Lane B4b (the media-stub batch; each file's header says what its script.js / bang / image became). Our detector's
  // logic (user 2026-11-18): the syn(...) defaults (kick = bass hits, snare = any / mid hits, hats = high hits, subBody /
  // reeseBody / energy = levels and presence, the beat grid = beat steps); a size or intensity control rides a source:
  // bound here to `build` (a swell) or `drop` (a hit) where the scene has one (adapter step 3: a built-in may bind its
  // controls too), else syn_Intensity in the body (SYN's max(energy, build, drop)).
  // Starred = I-FL1 (max luma steps > .10 in 1 s, 30 s of dnb174-arr) <= 3 and billed p95 <= 7.5 ms (M4 1728x1118, the
  // lowest run; the GPU was shared, the reference scene wireform+flash read 4.6-6.4 ms): tunnel-beauty-6 1 / 7.33 ms,
  // waterly 2 / 5.99, traced-tunnel 1 / 5.4, raymarched-reflections 1 / 4.75. Library-only (frame time): terrain-lattice
  // 1 / 7.9 at res .6 (12.3 at its .8).
  {
    v: 1, id: 'builtin:tunnel-beauty-6', name: 'Tunnel Beauty 6', star: true, // dnb · aiekick, CC BY-NC-SA 3.0 · ⚡ syn_OnBeat ← kick: the far walls light up
    // overrides: syn_OnBeat's 40 ms rise (a light); diameter ← build (.35 → .525): the tunnel swells through a build.
    // res: billed p95 7.33 ms at .6 (9.59 at .75, 9.47 at 1, each with the GPU shared): raise it after a solo re-measure
    // res .85 (was .6, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/tunnel_beauty_6', bind: { ...syn('syn_Presence', 'syn_BassPresence', 'syn_BPMSin4', 'syn_HighLevel', 'syn_BassLevel'), syn_OnBeat: SOFT_KICK, diameter: { source: 'build', amount: 1, attack: 1, release: 2, min: 0.35, max: 0.525 } } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:waterly', name: 'Waterly', star: true, // dnb · FabriceNeyret2 / Shady Headstash, CC BY-NC-SA 3.0 (the levels and the drums wind the flow: a clock; energy churns it: syn_Intensity). No override
    layers: [{ gen: { ref: 'syn/waterly', bind: syn('syn_Level', 'syn_Presence', 'syn_Hits', 'syn_BassPresence', 'syn_BassHits', 'syn_Intensity') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    // Library-only: billed p95 7.9 ms at res .6 and 12.3 at .8 with these values (7.91 at .8 with the donor's defaults),
    // each with the GPU shared (the reference scene read 4.6 ms). Re-measure with the GPU alone before starring.
    // perturbation 2 (the donor's height at energy .5) read 11.4 ms with the governor at .85: left at 1.
    v: 1, id: 'builtin:terrain-lattice', name: 'Terrain Lattice', star: false, // dnb · Shane (the kick swells the pipes). No override
    // the donor's own switches: auto_perturb = the terrain's height x energy; split_amt .5 with its auto_split = a red /
    // cyan fringe x the sub cubed (loud sub only; at 1 the pipes read as an anaglyph through a whole drop)
    // res .85 (was .8, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/terrain_lattice', values: { auto_perturb: 1, split_amt: 0.5 }, bind: syn('syn_OnBeat', 'syn_Presence', 'syn_BassLevel', 'syn_Level') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:traced-tunnel', name: 'Traced Tunnel', star: true, // dnb · Shane · ⚡ syn_HighHits ← snare (auto_flasher only)
    // overrides: syn_HighHits ← snare, 40 ms rise (a light on the hats would flicker); FOV ← build (1 → .55): the lens
    // widens through a build. res .75 (was .25, the mush): the file traces 1 sample per pixel, not 8 (its header), so 9 x
    // the pixels cost the same billed time. Same-session 20 s holds, GPU shared: .25 x 8 samples p95 6.7 ms, .75 6.3,
    // .85 7.2, 1 8.4 (7.0 with the GPU quiet): raise res here if the frame time allows
    // res .85 (was .75, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/traced_tunnel', bind: { ...syn('syn_Presence', 'syn_BPMSin2', 'syn_BassLevel', 'syn_Level', 'syn_MidHighLevel', 'syn_HighLevel'), syn_HighHits: SOFT_SNARE, FOV: { source: 'build', amount: 1, attack: 1, release: 2, min: 1, max: 0.55 } } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:raymarched-reflections', name: 'Raymarched Reflections', star: true, // dnb · Shane (the sub flies the cubes: a clock)
    // override: pulse_pillars ← drop (1 → 0): the drop fuses the cubes into pillars (the donor's bang); geometry, no light
    // res .85 (was .25, 2026-11-19, agents/guides/guide_syn_res_085.md): maxIterationsShad 24 → 12
    layers: [{ gen: { ref: 'syn/raymarched_reflections', bind: { ...syn('syn_BassLevel'), pulse_pillars: { source: 'drop', amount: 1, attack: 0.04, release: 1.5, min: 1, max: 0 } } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  // Lane B4b, the six media scenes: Library-only, each NEEDS A MEDIA INPUT (backlog 8, video files as a source). The
  // adapter's media is a black stub, so they draw their no-media fallback or nothing; parse + compile checked, not
  // flash- or frame-time-measured (measure them when media lands, before starring).
  {
    v: 1, id: 'builtin:equirectangular', name: 'Equirectangular', star: false, // needs a media input · Shady Headstash (no media: its own tile on a sphere)
    layers: [{ gen: { ref: 'syn/equirectangular' }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:sinusoidal-warp', name: 'Sinusoidal Warp', star: false, // needs a media input · Shane / Shady Headstash, CC BY-NC-SA 3.0 (no media: a textureless warp)
    layers: [{ gen: { ref: 'syn/sinusoidal_warp', bind: syn('syn_Level', 'syn_Hits', 'syn_BassPresence') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:videofx-directionalblur', name: 'VideoFX Directional Blur', star: false, // needs a media input · the donor app (no media: a zoom-blurred grid)
    layers: [{ gen: { ref: 'syn/videofx_directionalblur', bind: syn('syn_ToggleOnBeat', 'syn_Level', 'syn_BassLevel') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:raw-video', name: 'Raw Video', star: false, // needs a media input · the donor app (no media: black)
    layers: [{ gen: { ref: 'syn/raw_video' }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:videofx-1', name: 'VideoFX 1', star: false, // needs a media input · the donor app (no media: its stripes) · ⚡ syn_HighHits ← snare (circle_pix only)
    layers: [{ gen: { ref: 'syn/videofx_1', bind: { ...syn('syn_BassLevel', 'syn_Level'), syn_HighHits: SOFT_SNARE } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:pxl-sort-1', name: 'Pxl Sort 1', star: false, // needs a media input · Meebs (no media: black; the kick refreshes the smear)
    layers: [{ gen: { ref: 'syn/pxl_sort_1', bind: syn('syn_HighHits', 'syn_OnBeat') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // synScene adapter step 3: the ports its features unblocked (each file's header says what its script.js became).
  {
    v: 1, id: 'builtin:logo-grid-pulses', name: 'Logo Grid Pulses', star: true, // UFFFD x Meebs · ⚡ syn_BassHits, syn_OnBeat · the logo: our wordmark (IMAGES) · I-FL1 2/s, billed p95 5.22 ms
    // the auto re-roll knobs at 0: the donor's default modes (diagonal lines x zigzag) hold; some re-rolled pairs leave the
    // frame almost empty (fill up x expanding waves). Raise them to .15 for the donor's re-roll (every 32 bars here).
    // res .85 (was .5, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/logo_grid_pulses', values: { grid_auto_transition: 0, pulse_auto_transition: 0 }, bind: syn('syn_BassLevel', 'syn_BPMSin4', 'syn_BPMConfidence', 'syn_HighHits', 'syn_OnBeat', 'syn_BassHits', 'syn_Level') }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:lost-in-the-sauce', name: 'Lost in the Sauce', star: true, // Keijiro Takahashi x Meebs · ⚡ syn_OnBeat (no media: the side lines feed it) · I-FL1 1/s, billed p95 3.72 ms
    // res .85 (was .5, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    // the melody: hue_adjust turns the lines' HSV hue, scale the feedback displacement's noise (lower = broader)
    layers: [{ gen: { ref: 'syn/lost_in_the_sauce', bind: { ...syn('syn_OnBeat', 'syn_BassLevel', 'syn_Level'), hue_adjust: pitchHue(0, 0.3), scale: tonalShape(0.6, 0.35) } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    // Library-only: the donor's audio monitor (spectrum, waveform, the level trail, the input meter), a tool, not a look
    v: 1, id: 'builtin:audio-indicators', name: 'Audio Indicators', star: false, // the donor app's built-in monitor
    layers: [{ gen: { ref: 'syn/audio_indicators' }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // Donor port lane B4a (2026-11-18, on adapter step 3; no media input yet: syn_Media is black). Starred = I-FL1 (max luma steps
  // > .10 in 1 s, 30 s of dnb174-arr) <= 3 and billed p95 <= 7.5 ms (the shipped config, the GPU shared with two other
  // agents, M4 1728x1118); each entry carries its numbers.
  // Our detector's logic (user 2026-11-18): the syn() defaults (the kick = the bass hits, the snare = the mid / any
  // hits, the hats = the high hits, subBody / reeseBody / energy = the levels and presence, the beat grid = the beat
  // steps), each scene's own audio switches through `values`, and its size and bang controls bound to build / drop.
  {
    v: 1, id: 'builtin:filter-blown', name: 'Filter Blown', star: true, // dnb · Meebs · ⚡ syn_OnBeat (the kick's diamond lines) · I-FL1 2/s, billed p95 3.32 ms
    // control binds: motion_blur ← build (a build holds the trails longer), manual_animation ← drop (the donor's bang: a burst of lines)
    layers: [{ gen: { ref: 'syn/filter_blown', bind: { ...syn('syn_BPMSin2', 'syn_BPMConfidence', 'syn_BassLevel', 'syn_HighHits', 'syn_OnBeat', 'syn_BPMSin4', 'syn_Presence', 'syn_HighLevel'), motion_blur: { source: 'build', amount: 1, attack: 1, release: 2, min: 0.5, max: 0.3 }, manual_animation: { source: 'drop', amount: 1, attack: 0.04, release: 1.5, min: 0, max: 1 } } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:fuzzy-signal', name: 'Fuzzy Signal', star: true, // dnb · Meebs · ⚡ syn_HighHits (the hats' CMY glitch) · I-FL1 3/s, billed p95 5.18 ms at res .25 (9.01 at .3, 11.87 at .5)
    // control binds: glitch_constant ← build (the signal breaks up through a build), anger_shake ← drop (the donor's bang: the picture shakes)
    // res .85 (was .25, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/fuzzy_signal', bind: { ...syn('syn_Presence', 'syn_HighHits', 'syn_BassLevel'), glitch_constant: { source: 'build', amount: 1, attack: 1, release: 2, min: 0, max: 0.6 }, anger_shake: { source: 'drop', amount: 1, attack: 0.04, release: 1.5, min: 0, max: 1 } } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:hextunnel', name: 'HexTunnel', star: true, // dnb · sheltron · I-FL1 3/s, billed p95 3.95 ms
    // media_scale: the noise image as broad patches (.5, the donor's default for a video, is a fine speckle).
    // control bind: radius ← build (a build narrows the hexagons' opening)
    // res .85 (was .5, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/hextunnel', values: { media_scale: 0.03 }, bind: { ...syn('syn_Presence', 'syn_BassLevel', 'syn_HighLevel'), radius: { source: 'build', amount: 1, attack: 1, release: 2, min: 0.6, max: 0.3 } } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:fire-tunnel', name: 'Fire Tunnel', star: true, // dnb · aiekick, CC BY-NC-SA 3.0 · ⚡ syn_BassHits (the kick's fire bands) · I-FL1 1/s, billed p95 6.1 ms at res .7 (7.55 and 12.37 at 1)
    // control bind: constriction ← build (a build thickens the fire)
    // res .85 (was .7, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/fire_tunnel', bind: { ...syn('syn_HighPresence', 'syn_HighHits', 'syn_BassPresence', 'syn_BassLevel', 'syn_BassHits', 'syn_MidPresence'), constriction: { source: 'build', amount: 1, attack: 1, release: 2, min: 1, max: 1.6 } } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:ray-marching-experiment-62', name: 'Ray Marching Experiment 62', star: true, // dnb · aiekick, CC BY-NC-SA 3.0 · ⚡ syn_Hits ← snare (40 ms rise): the spiral lights up · I-FL1 1/s, billed p95 6.51 ms at res .25 (7.18 and 8.08 at .3; I-FL1 read at .3)
    // the donor's own switches: flashing = the snare lights the spiral, highhits_ridges = the hats ripple its ridges.
    // control bind: fov_mod ← build (a build widens the lens)
    // res .85 (was .25, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/ray_marching_experiment_62', values: { flashing: 1, highhits_ridges: 1 }, bind: { ...syn('syn_HighHits', 'syn_Presence', 'syn_BassLevel', 'syn_BassPresence'), syn_Hits: SOFT_SNARE, fov_mod: { source: 'build', amount: 1, attack: 1, release: 2, min: 0.6, max: 0.85 } } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:mandelbrot-decoration', name: 'Mandelbrot Decoration', star: false, // dnb · Shane (the lit layer steps per beat) · I-FL1 1/s, billed p95 12.53 ms at res .5 (7.74 at .25, 11.85 at .35: bound by the view, not by the pixels): Library-only
    // control binds: zoom ← build (a build zooms in), pulser ← drop (the donor's bang: a ring sweeps through the layers)
    // res .85 (was .5, 2026-11-19, agents/guides/guide_syn_res_085.md): AA 2 → 1
    layers: [{ gen: { ref: 'syn/mandelbrot_decoration', bind: { ...syn('syn_MidHighLevel', 'syn_Level'), zoom: { source: 'build', amount: 1, attack: 1, release: 2, min: 1.4, max: 1 }, pulser: { source: 'drop', amount: 1, attack: 0.04, release: 1.5, min: 0, max: 1 } } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:circuit-bending', name: 'Circuit Bending', star: true, // dnb · mojovideotech + Meebs, CC BY-NC-SA 3.0 · ⚡ syn_HighHits ← snare (40 ms rise): the cyan circuits light up · I-FL1 2/s, billed p95 3.27 ms
    // control bind: fully_open ← drop (the drop blows the structure open; it closes over 1.5 s)
    // res .85 (was .5, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/circuit_bending', bind: { ...syn('syn_BassLevel', 'syn_Presence', 'syn_BassHits', 'syn_BassPresence', 'syn_HighLevel'), syn_HighHits: SOFT_SNARE, fully_open: { source: 'drop', amount: 1, attack: 0.04, release: 1.5, min: 0, max: 1 } } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:primitiv-logik', name: 'PRIMITIV_logik', star: true, // dnb · Meebs · rework, a shape per four beats
    // the donor's own switch: bass_twitcher = the kick twitches the shape. control bind: radius ← build (a build swells the shape)
    layers: [{ gen: { ref: 'syn/primitiv_logik', values: { bass_twitcher: 1 }, bind: { ...syn('syn_HighHits', 'syn_OnBeat', 'syn_BassLevel'), radius: { source: 'build', amount: 1, attack: 1, release: 2, min: 1.4, max: 1.9 } } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:deeper-v2', name: 'Deeper V2', star: true, // dnb · Meebs (the bass flies the corridor: a clock) · I-FL1 1/s, billed p95 6.76 ms
    // control bind: jump_forward ← drop (the donor's bang: the drop throws the camera down the corridor)
    // res .85 (was .35, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/deeper_v2', bind: { ...syn('syn_OnBeat', 'syn_MidHighLevel', 'syn_HighHits', 'syn_BassLevel', 'syn_BassPresence', 'syn_Level'), jump_forward: { source: 'drop', amount: 1, attack: 0.04, release: 1.5, min: 0, max: 1 } } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:neon-city', name: 'Neon City by Night', star: false, // dnb · mrange (path tracing) · ⚡ the four Hits: the windows · I-FL1 3/s, billed p95 15.25 ms at res .35, the governor at .6 (11.48 at .25, 15.98 at .5): Library-only
    // the donor's own switch: lighting_mode 1 (Hits) = the kick, the snare and the hats light their towers (0 = its FFT:
    // on our linear FFT only 2 % of the towers). control bind: height_mul ← build (a build lifts the lit windows)
    // res .85 (was .35, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/neon_city', values: { lighting_mode: 1 }, bind: { ...syn('syn_BassHits', 'syn_MidHighHits', 'syn_HighHits', 'syn_MidHits', 'syn_BassPresence', 'syn_MidPresence', 'syn_MidHighPresence', 'syn_HighPresence'), height_mul: { source: 'build', amount: 1, attack: 1, release: 2, min: 1.5, max: 2 } } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
  {
    v: 1, id: 'builtin:skaiwalker-og', name: 'Skaiwalker OG', star: true, // dnb · Psybernautics · ⚡ syn_Hits ← snare (40 ms rise): x2 on the walls' colour · I-FL1 3/s, billed p95 4.65 ms
    // the donor's own switch: auto_bubble = the lens bubbles with the sub's presence. control bind: perspective ← build
    // (a build bends the room toward its sphere map)
    // res .85 (was .5, 2026-11-19, agents/guides/guide_syn_res_085.md): res only
    layers: [{ gen: { ref: 'syn/SkaiWalkerOG', values: { auto_bubble: 1 }, bind: { ...syn('syn_Presence', 'syn_BassPresence', 'syn_MidHighPresence', 'syn_MidHighLevel', 'syn_HighHits', 'syn_HighPresence'), syn_Hits: SOFT_SNARE, perspective: { source: 'build', amount: 1, attack: 1, release: 2, min: 0, max: 0.6 } } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85 }],
  },
]

// Camera CP2 (plan_camera S2.3, design D5): you in a TD scene. L0 is a TD scene's layer with its D1 bindings, and the
// fallback: no camera or nobody in frame leaves it playing (decision 6) — every person layer fades with presence and the
// camera draws nothing without a picture. The bass class rides L0's `reese` binds; presence is never in an Auto-style map.
const PRESENCE: Binding = { source: 'presence', amount: 1, attack: 0.3, release: 1.5, min: 0, max: 1 }
const td = (id: string) => OWN.find((d) => d.id === id)!.layers[0]
const OUTLINE: LayerDoc = {
  gen: { ref: 'native/outline', bind: { // the def's bind (scenes/camera.ts), repeated
    width: { source: 'sub', amount: 1, attack: 0.05, release: 0.4, min: 1.5, max: 4 }, // the sub thickens the line
    glow: { source: 'kick', amount: 1, attack: 0, release: 0.2, min: 0, max: 1 }, // ⚡ a kick flares the halo
    hueStep: { source: 'snare', amount: 1, attack: 0, release: 0.15, min: 0, max: 1 }, // a snare steps the hue
  } },
  fx: [{ ref: 'own/bloom', bind: BLOOM }], blend: 'add', opacity: 1, speed: 1, res: 1, bind: { opacity: PRESENCE },
}
const GHOST_CIRCUIT: LayerDoc = {
  gen: {
    ref: 'own/ghost-circuit',
    bind: { ...KICK_HIT, bass: SYN_BIND.syn_BassLevel, hats: SYN_BIND.syn_HighHits },
  },
  fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
}
// DJ over tunnel (VeeJay Wizard, own). The native tunnel supplies moving reflections and gated kick light.
const TUNNEL_VANES = `// @image
// @channel1 input
uniform float radius;  // = 0.75
uniform float twirl;   // = -4.0
uniform float centerX; // = 0.5
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 p = (fragCoord - vec2(centerX, 0.5) * iResolution.xy) / iResolution.y;
    float r = max(length(p), 0.001);
    float a = atan(p.y, p.x + 0.00001);
    float t = iTime;
    float mouth = 0.048 + 0.13 * radius;
    float depth = log2(r / mouth);
    float bend = 0.26 + 0.044 * twirl + 0.085 * sin(t * 0.47);
    float phase = a + bend * depth - 0.14 * t;
    float sector = phase * (16.0 / 6.2831853);
    float u = fract(sector);
    float lane = floor(sector);
    // Stagger the cut ends on adjacent blades. The joints spread apart as they approach.
    float z = 1.26 / (r + 0.12) + 0.67 * t + 0.5 * mod(lane, 2.0) - 0.42 * u;
    float v = fract(z);
    float aa = min(0.12, 2.8 / (r * iResolution.y));
    float end = smoothstep(0.01, 0.09, v) * (1.0 - smoothstep(0.94, 1.0, v));
    float blade = smoothstep(0.05, 0.08 + aa, u) * (1.0 - smoothstep(0.85, 0.9 + aa, u)) * end;
    float ridge = abs(u - 0.24);
    float bevel = 1.0 - smoothstep(0.0, 0.15, ridge);
    float face = (1.0 - u) * (0.23 + 0.77 * v);
    float beam = 0.5 + 0.5 * cos(1.5707963 * lane - 0.94 * t + 0.74 * depth);
    float key = beam * beam * beam;
    float slot = (1.0 - smoothstep(0.039, 0.063 + aa, ridge)) * smoothstep(0.13, 0.20, v);
    float lip = (1.0 - smoothstep(0.01, 0.036 + aa, abs(v - 0.88))) * smoothstep(0.24, 0.42, u);

    vec3 source = texture(iChannel1, 0.5 + p * vec2(iResolution.y / iResolution.x, 1.0)).rgb;
    float gleam = max(source.r, max(source.g, source.b));
    vec3 jade = vec3(0.05, 0.84, 0.76);
    vec3 ice = vec3(0.90, 1.0, 0.97);
    vec3 metal = vec3(0.19, 0.35, 0.43) * (face + 0.62 * bevel) * (0.35 + 0.68 * gleam);
    vec3 light = mix(jade, ice, key) * (0.18 + 0.88 * key + 0.24 * gleam);
    vec3 wall = blade * (metal + light * (slot + 0.38 * lip));
    wall += jade * key * (0.13 * bevel + 0.065 * end);
    // A dark aperture against the backlight, visible even without the camera.
    vec3 col = vec3(0.006, 0.012, 0.022);
    col += smoothstep(-0.03, 0.28, depth) * (wall + jade * exp(-1.6 * depth) * (0.38 + 0.35 * gleam));
    col += ice * exp(-68.0 * abs(r - mouth)) * (0.54 + 0.32 * gleam);
    fragColor = vec4(col, 1.0);
}`
// DJ inside (VeeJay Wizard, own). Keep the TD controls, but project the arches analytically, without a feedback buffer.
const INSIDE_VAULT = `uniform float zoom;     // = 1.012
uniform float hueStep;  // = 8.0
uniform float edge;     // = 0.5
uniform float displace; // = 0.025
uniform float fade;     // = 0.95
uniform float dryWet;   // = 0.5
uniform float reset;    // = 0.0
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 p = (fragCoord - 0.5 * iResolution.xy) / iResolution.y;
    float t = iTime * 0.46;
    float floorY = p.y + 0.225;
    float water = max(-floorY, 0.0);
    p.y += 2.0 * water + 0.035;
    p.x += water * (0.043 * sin(193.0 * water - 3.0 * t) + 0.025 * sin(357.0 * water + t));
    p.x -= 0.038 * sin(t * 0.7) + displace * sin(5.0 * p.y - t);

    // The side walls meet a vaulted roof. One interval of log radius is one rib in perspective.
    vec2 arch = vec2(p.x, max(p.y, 0.0));
    float r = max(length(arch), 0.001);
    float throat = 0.107 + 0.026 * reset + 0.009 * sin(t);
    float depth = log2(r / throat);
    float u = depth * (4.2 + clamp((fade - 0.95) * 18.0, -0.8, 0.8))
            - t - 3.6 * (clamp(zoom, 0.9, 1.1) - 1.012);
    float joint = abs(fract(u) - 0.5);
    float bevel = 0.025 + 0.03 * edge + min(0.14, 0.6 * fwidth(u));
    float trim = 1.0 - smoothstep(0.0, bevel, joint);
    float flute = 1.0 - smoothstep(0.0, 0.42, abs(fract(u) - 0.56));
    float ray = dot(arch / r, vec2(-0.72, 0.69));
    float glint = sin(5.0 * ray + 5.0 * depth + t + 3.0 * p.y);
    float key = 0.36 + 0.54 * glint * glint + 0.1 * ray;
    float brass = 1.0 - smoothstep(0.08, 0.48, abs(mod(u, 4.0) - 0.5));
    vec3 metal = mix(vec3(0.43, 0.66, 0.70), vec3(0.94, 0.53 + 0.01 * hueStep, 0.27), brass);
    vec3 wall = vec3(0.016, 0.035, 0.056) + metal * key * (0.18 * flute + 0.55 * trim);
    vec3 ink = vec3(0.009, 0.016, 0.026);
    vec3 col = mix(ink, wall, smoothstep(0.0, 0.45, depth));
    float lintel = 1.0 - smoothstep(0.0, 0.0045, abs(r - throat));
    float sill = (1.0 - smoothstep(0.0, 0.004, abs(floorY))) * (1.0 - smoothstep(throat, 0.37, abs(p.x)));
    col += vec3(0.65, 0.42, 0.21) * max(lintel, sill);
    col *= 1.0 - 0.8 * smoothstep(0.0, 0.19, water);
    fragColor = vec4(mix(ink, col, dryWet), 1.0);
}`
// DJ ghost (VeeJay Wizard, own). The old feedback rings reflect in a turning silver hoop.
const GHOST_HALO = `// @image
// @channel1 input
uniform float sway; // = 0.0
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;
    vec2 p = (fragCoord - 0.5 * iResolution.xy) / iResolution.y;
    float t = iTime * 0.43;
    float tilt = 0.28 * sin(t * 0.73) - 0.24;
    p = mat2(cos(tilt), -sin(tilt), sin(tilt), cos(tilt)) * p;
    p.x *= 0.71 + 0.13 * sin(t);
    float a = atan(p.y, p.x + 0.00001);
    float r = length(p);
    float wave = sin(3.0 * a - t) + 0.5 * sin(5.0 * a + 2.0 * t);
    float d = r - 0.34 - 0.035 * sway - (0.022 + 0.009 * sway) * wave;
    float key = 0.5 + 0.5 * cos(2.0 * a + t + 0.72 * wave);
    float aa = clamp(fwidth(d), 0.0016, 0.006);
    float patina = dot(texture(iChannel1, uv).rgb, vec3(0.24, 0.56, 0.2));
    float w = 0.052 + 0.022 * sin(2.0 * a - t);
    float u = d / w;
    float body = 1.0 - smoothstep(0.89, 1.0, abs(u));
    float grooves = 0.5 + 0.5 * cos(41.0 * u + wave) * (1.0 - smoothstep(0.05, 0.1, fwidth(u)));
    float sheen = 0.5 + 0.5 * cos(4.8 * u + 3.0 * wave + t);
    float silver = body * (0.05 + (0.14 + 0.41 * key) * sheen * sheen + 0.09 * grooves);
    float lip = 1.0 - smoothstep(0.0, 2.4 * aa, abs(abs(d) - w));
    float orbit = 1.0 - smoothstep(0.0, 1.7 * aa, abs(d + 0.105 - 0.026 * wave));
    silver += (0.21 + 0.58 * key) * (lip + 0.64 * orbit);
    silver += (0.08 + 0.29 * patina) * exp(-10.0 * abs(d)) + 0.09 * patina;
    float seam = 1.0 - smoothstep(0.001, 0.003 + aa, abs(d - w - 0.014 - 0.012 * key));
    vec3 col = vec3(0.012, 0.016, 0.022) + vec3(0.78, 0.87, 0.96) * silver;
    fragColor = vec4(col + vec3(0.64, 0.022, 0.062) * seam * (1.0 - key), 1.0);
}`
// Each channel carries a different instant. Separate the exposures even on a stationary performer.
const GHOST_PRINT = `// @image
// @channel1 input
uniform float offset; // = 0.06
uniform float threshold; // = 0.35
uniform float glow; // = 0.0
uniform float level; // = 0.0
uniform float rampShift; // = 0.0
vec3 exposureAt(vec2 uv, vec2 blur) {
    vec2 border = min(uv, 1.0 - uv);
    vec3 soft = 0.5 * texture(iChannel1, uv).rgb
              + 0.25 * (texture(iChannel1, uv + blur).rgb + texture(iChannel1, uv - blur).rgb);
    return soft * smoothstep(0.0, 0.012, min(border.x, border.y));
}
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;
    vec2 axis = vec2(iResolution.y / iResolution.x, 0.1);
    vec2 dx = axis * offset;
    // Kick widens the print, with constant kernel weight. No new light on a hit.
    vec2 blur = axis * (0.003 + 0.009 * glow);
    float left = exposureAt(uv + dx, blur).r;
    float mid = exposureAt(uv - 0.65 * dx, blur).g;
    float right = exposureAt(uv - 1.6 * dx, blur).b;
    float density = 0.38 * left + 0.34 * mid + 0.23 * right;
    density += (1.0 - density) * max(0.0, density - threshold) * (0.58 + level);
    vec3 tone = vec3(0.65, 0.8, 0.96) + vec3(0.04, 0.0, -0.02) * sin(6.28318 * rampShift);
    fragColor = vec4(tone * density, 1.0);
}`
// Camera writes premultiplied RGB. Recover straight luma for the normal composite, keeping its exact cut.
const GHOST_PORTRAIT = `// @image alpha
// @channel1 input
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;
    vec4 c = texture(iChannel1, uv);
    float y = clamp(dot(c.rgb, vec3(0.27, 0.63, 0.1)) / max(c.a, 0.001), 0.0, 1.0);
    float printY = 0.018 + 0.58 * y + 0.34 * smoothstep(0.0, 0.85, y);
    vec2 dx = vec2(0.006 * iResolution.y / iResolution.x, 0.0);
    float rim = texture(iChannel1, uv - dx).a - texture(iChannel1, uv + dx).a;
    vec3 col = vec3(0.97, 0.99, 1.0) * printY;
    col = mix(col, vec3(0.84, 0.9, 0.98), max(-rim, 0.0));
    col = mix(col, vec3(0.82, 0.028, 0.091), max(rim, 0.0));
    fragColor = vec4(col, c.a);
}`
const DJ: readonly SceneDoc[] = [
  {
    v: 1, id: 'builtin:face-cuts', name: 'Face Cuts', star: true,
    layers: [{ gen: { ref: 'native/face-cuts', bind: faceCutsBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:slit-vision', name: 'SLIT VISION', star: true,
    layers: [
      GHOST_CIRCUIT,
      { gen: { ref: 'native/slit-vision', values: { passage: 1 }, bind: faceCutsBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 },
    ],
  },
  {
    v: 1, id: 'builtin:slit-vision-ii', name: 'SLIT VISION II', star: true,
    layers: [{
      gen: { ref: 'native/slit-vision-ii', bind: faceCutsBind },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  {
    v: 1, id: 'builtin:facets', name: 'ФАСЕТЫ', star: false,
    layers: [{ gen: { ref: 'native/facets', bind: facetsBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:ghost-circuit', name: 'GHOST CIRCUIT', star: true,
    layers: [GHOST_CIRCUIT],
  },
  {
    v: 1, id: 'builtin:split-voltage', name: 'SPLIT VOLTAGE', star: true,
    layers: [{
      gen: {
        ref: 'own/split-voltage',
        bind: {
          surge: { source: 'drop', amount: 2, attack: 0, release: 4.5, min: 0, max: 1 },
          ...KICK_HIT, snap: SYN_BIND.syn_Hits,
          bass: SYN_BIND.syn_BassLevel, hats: SYN_BIND.syn_HighHits,
          pressure: { source: 'build', amount: 1, attack: 0.4, release: 1.5, min: 0, max: 1 },
          phrase: { source: 'bar', shape: 'sine', rate: 0.125, amount: 1, attack: 0.45, release: 0.45, min: 0, max: 1 },
        },
      },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
    }],
  },
  {
    v: 1, id: 'builtin:acid-weave', name: 'ACID WEAVE', star: true,
    layers: [{ gen: { ref: 'native/acid-weave', bind: acidWeaveBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:vector-rush', name: 'VECTOR RUSH', star: true,
    layers: [{ gen: { ref: 'native/vector-rush', bind: acidWeaveBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:echo-skin', name: 'Echo Skin', star: true,
    layers: [{ gen: { ref: 'native/echo-skin', bind: echoSkinBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:dj-over-tunnel', name: 'DJ over tunnel', star: true, // camera · Auto: reese (twirl; wobble under Dubstep)
    layers: [
      {
        ...td('builtin:light-tunnel'),
        fx: [
          {
            ref: 'toy/tunnel-vanes', credit: 'VeeJay Wizard', code: TUNNEL_VANES,
            bind: td('builtin:light-tunnel').fx[0].bind, values: { radius: 0.3, twirl: 0 },
          },
          { ...td('builtin:light-tunnel').fx[1], values: { dryWet: 0.21 } },
        ],
      },
      { gen: { ref: 'native/camera' }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1, mask: 'person', bind: { opacity: PRESENCE } }, // cut none: the mask cuts (D4)
      {
        ...OUTLINE,
        gen: { ...OUTLINE.gen, bind: {
          ...OUTLINE.gen.bind,
          width: { source: 'sub', amount: 1, attack: 0.05, release: 0.4, min: 1.1, max: 1.8 },
        } },
        fx: [...OUTLINE.fx, { ref: 'isf/Color Monochrome', values: { color: [0.12, 0.66, 0.59, 1], intensity: 0.95 } }],
      },
    ],
  },
  {
    v: 1, id: 'builtin:dj-inside', name: 'DJ inside', star: true, // camera · Auto: reese (displace, turbulence; wobble under Dubstep)
    layers: [
      {
        gen: {
          ref: 'toy/inside-vault', credit: 'VeeJay Wizard', code: INSIDE_VAULT,
          bind: td('builtin:td-feedback').fx[0].bind, values: { dryWet: 0.89 },
        },
        fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.75,
      },
      { ...td('builtin:swarm'), mask: 'person', bind: { opacity: PRESENCE } }, // the swarm inside your silhouette
      {
        ...OUTLINE,
        gen: { ref: 'native/outline', bind: {
          ...OUTLINE.gen.bind,
          width: { source: 'sub', amount: 1, attack: 0.05, release: 0.4, min: 1.35, max: 2.25 },
          glow: { source: 'kick', amount: 1, attack: 0, release: 0.2, min: 0, max: 0.24 }, // ⚡ gated at the outline
        } },
        fx: [{
          ref: 'toy/inside-silver', credit: 'VeeJay Wizard',
          code: `// Silver leaf. A grazing key from the upper left, just a trace of the native snare colour.
// @image
// @channel1 input
// @channel2 mask
#include <camera>
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;
    vec3 line = texture(iChannel1, uv).rgb;
    float m = texture(iChannel2, camUV(iChannel2, uv)).r;
    vec2 g = vec2(dFdx(m), dFdy(m));
    float key = 0.77 + 0.23 * dot(g, vec2(0.6, -0.8)) / max(0.0001, length(g));
    float peak = max(line.r, max(line.g, line.b));
    fragColor = vec4(key * (peak * vec3(0.87, 0.91, 0.94) + 0.06 * line), 1.0);
}`,
        }],
      },
    ],
  },
  {
    v: 1, id: 'builtin:dj-ghost', name: 'DJ ghost', star: true, // camera · Auto: reese (edge, spread; wobble under Dubstep)
    layers: [
      {
        ...td('builtin:edge-rings'),
        fx: [...td('builtin:edge-rings').fx, {
          ref: 'toy/ghost-halo', credit: 'VeeJay Wizard', code: GHOST_HALO,
          bind: { sway: { source: 'sub', amount: 1, attack: 0.07, release: 0.45, min: 0, max: 1 } },
        }],
      },
      { // Keep the gated negative before the opaque delay and off the live portrait.
        gen: { ref: 'native/camera', values: { cut: 1 } },
        fx: [
          { ref: 'own/negative', bind: { amount: { source: 'snare', amount: 1, attack: 0, release: 0.15, min: 0, max: 1 } } },
          td('builtin:rgba-delay').fx[0],
          {
            ref: 'toy/ghost-print', credit: 'VeeJay Wizard', code: GHOST_PRINT,
            bind: {
              threshold: BLOOM.threshold, glow: BLOOM.glow, rampShift: BLOOM.rampShift,
              offset: { source: 'reese', amount: 1, attack: 0.06, release: 0.42, min: 0.035, max: 0.12 },
            },
          },
        ],
        blend: 'screen', opacity: 1, speed: 1, res: 0.5, bind: { opacity: PRESENCE }, // half-size camera for the blurred exposures only
      },
      {
        gen: { ref: 'native/camera', values: { cut: 1 } },
        fx: [{ ref: 'toy/ghost-portrait', credit: 'VeeJay Wizard', code: GHOST_PORTRAIT }],
        blend: 'normal', opacity: 1, speed: 1, res: 1, bind: { opacity: PRESENCE },
      },
    ],
  },
  {
    v: 1, id: 'builtin:dead-signal', name: 'Dead Signal', star: true,
    layers: [{ gen: { ref: 'native/dead-signal', bind: deadSignalBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
]

// Cosmic Portal (user order 2026-12-04, Tier S; scenes/portal.ts): the triangle hall in the green point universe, the
// camera's person in black-and-white inside a white rim. No camera or nobody in frame: the hall plays empty, so it
// needs no camera (not in library.ts CAMERA) and has no presence fade: the mask itself is the fade. The def's bind,
// repeated; ⚡ hit = its flash input (≤ 3 onsets/s): a shock wave from the apex and its light. The user's knobs: `rim`
// (px), `contrast`, `exposure`, and the group `triangle` (x, y, size, line, glow).
const COSMIC_PORTAL: SceneDoc = {
  v: 1, id: 'builtin:cosmic-portal', name: 'Cosmic Portal', star: true, // camera (optional)
  layers: [{
    gen: {
      ref: 'native/portal', values: { rim: 2 },
      bind: {
        bass: { source: 'bass', amount: 1, attack: 0.06, release: 0.35, min: 0, max: 1 }, // the shapes expand
        mid: { source: 'mid', amount: 1, attack: 0.1, release: 0.5, min: 0, max: 1 }, // deformation and spin
        treb: { source: 'hats', amount: 1, attack: 0.08, release: 0.35, min: 0, max: 1 }, // the dots twinkle (the highs: no `treb` source in a built-in)
        ...KICK_HIT, // ⚡
      },
    },
    fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
  }],
}

// GPU3D capability demos (plan_gpu3d § Planner-fixed names): unstarred, so never in the autopilot (I-LIB1); after the
// spread, so the autopilot's order stays as it was.
const DEMOS: readonly SceneDoc[] = [
  { // the sub pushes the kicks' and the drop's ink harder (plan_gpu3d LR-1: force ← sub, 0.4..1.6)
    v: 1, id: 'builtin:demo-fluid', name: 'Demo fluid', star: false,
    layers: [{ gen: { ref: 'native/fluid', bind: { force: { source: 'sub', amount: 1, attack: 0.02, release: 0.25, min: 0.4, max: 1.6 } } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  { // builtin:particles' document at N*_shipped: 49 152 points at res .5 (Bench N*, plan_gpu3d S1.5, LR-2: p95 4.66 ms)
    v: 1, id: 'builtin:demo-particles', name: 'Demo particles', star: false,
    layers: [{ gen: { ref: 'native/particles', values: { count: 49152 }, bind: PARTICLES }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.5 }],
  },
  { // native/model in chrome at 1 sample (plan_gpu3d S4.7, M-PERF2); the sub drives the clip's speed
    v: 1, id: 'builtin:demo-model', name: 'Demo model', star: false,
    layers: [{ gen: { ref: 'native/model', values: { glass: 0, samples: 1 }, bind: { speed: { source: 'sub', amount: 1, attack: 0.05, release: 0.3, min: 0.5, max: 2 } } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
]

const PRIMITIV_LOGIK_ORIGINAL: SceneDoc = {
  v: 1, id: 'builtin:primitiv-logik-original', name: 'PRIMITIV_logik · Оригинал', star: false,
  layers: [{
    gen: {
      ref: 'syn/primitiv_logik_original', values: { bass_twitcher: 1 },
      bind: {
        ...syn('syn_HighHits', 'syn_OnBeat', 'syn_BassLevel'),
        radius: { source: 'build', amount: 1, attack: 1, release: 2, min: 1.4, max: 1.9 },
      },
    },
    fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85,
  }],
}

const PRIMITIV_LOGIK_V2: SceneDoc = {
  v: 1, id: 'builtin:primitiv-logik-v2', name: 'PRIMITIV_logik V2', star: false,
  layers: [{
    gen: {
      ref: 'syn/primitiv_logik_v2', values: { bass_twitcher: 1 },
      bind: {
        ...syn('syn_HighHits', 'syn_OnBeat', 'syn_BassLevel'),
        radius: { source: 'build', amount: 1, attack: 1, release: 2, min: 1.4, max: 1.9 },
      },
    },
    fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85,
  }],
}

const PLUS_ORIGINAL: SceneDoc = {
  v: 1, id: 'builtin:plus-original', name: 'PLUS · Оригинал', star: false,
  layers: [{ gen: { ref: 'syn/PLUS_original', bind: { ...syn('syn_Level'), syn_HighHits: SYN_BIND.syn_Hits } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }], // ⚡ syn_HighHits ← snare
}

const THE_CHOIR: SceneDoc = {
  v: 1, id: 'builtin:the-choir', name: 'The Choir', star: false,
  layers: [{
    gen: { ref: 'native/the-choir', bind: choirBind },
    fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
  }],
}

const UPPOUR: SceneDoc = {
  v: 1, id: 'builtin:uppour', name: 'ОБРАТНЫЙ ДОЖДЬ', star: false,
  layers: [{ gen: { ref: 'native/uppour', bind: rootsBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
}

const MEMBRANE: SceneDoc = {
  v: 1, id: 'builtin:membrane', name: 'МЕМБРАНА', star: false,
  layers: [{
    gen: { ref: 'native/membrane', bind: membraneBind },
    fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
  }],
}

const BLACK_GRAVITY: SceneDoc = {
  v: 1, id: 'builtin:black-gravity', name: 'ЧЁРНАЯ ГРАВИТАЦИЯ', star: false,
  layers: [{
    gen: { ref: 'native/black-gravity', bind: membraneBind },
    fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
  }],
}

const WALL_OF_EYES: SceneDoc = {
  v: 1, id: 'builtin:wall-of-eyes', name: 'СТЕНА ГЛАЗ', star: false,
  layers: [{
    gen: { ref: 'native/wall-of-eyes', bind: eyesBind },
    fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
  }],
}

const STEREO_LENSES: SceneDoc = {
  v: 1, id: 'builtin:stereo-lenses', name: 'СТЕРЕО', star: false,
  layers: [{
    gen: { ref: 'native/stereo-lenses', bind: stereoBind },
    fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
  }],
}

const UNZIP: SceneDoc = {
  v: 1, id: 'builtin:unzip', name: 'МОЛНИЯ', star: false,
  layers: [{
    gen: { ref: 'native/unzip', bind: unzipBind },
    fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
  }],
}

const PRESSURE: SceneDoc = {
  v: 1, id: 'builtin:pressure', name: 'Pressure', star: false,
  layers: [{
    gen: { ref: 'native/pressure', bind: pressureBind },
    fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
  }],
}

const SUB_MOTH: SceneDoc = {
  v: 1, id: 'builtin:sub-moth', name: 'Sub Moth', star: false,
  layers: [{
    gen: { ref: 'native/sub-moth', bind: subMothBind },
    fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
  }],
}

const FALSE_FLAT: SceneDoc = {
  v: 1, id: 'builtin:false-flat', name: 'PRIMITIV · False Flat', star: false,
  layers: [{
    gen: { ref: 'native/false-flat', bind: alterEgoBind },
    fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
  }],
}

const WIREFORM_ORIGINAL: SceneDoc = {
  v: 1, id: 'builtin:wireform-original', name: 'Wireform · Оригинал', star: false,
  layers: [{
    gen: { ref: 'native/wireform-original', values: { pitch: 0.06, hold: 8 }, bind: WIREFORM },
    fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
  }],
}

const PRIMITIV_CHROMA: SceneDoc = {
  v: 1, id: 'builtin:primitiv-chroma', name: 'PRIMITIV CHROMA', star: false,
  layers: [{
    gen: {
      ref: 'own/primitiv-chroma',
      bind: {
        twitch: SYN_BIND.syn_OnBeat, grain: SYN_BIND.syn_HighHits, bass: SYN_BIND.syn_BassLevel,
        radius: { source: 'build', amount: 1, attack: 1, release: 2, min: 1.24, max: 1.62 },
      },
    },
    fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.85,
  }],
}

// The text layer (backlog 6, scenes/text.ts) over a dark generator: unstarred, after the spread like the demos. The
// kick pulses the scale (motion); its light only through ⚡ hit (KICK_HIT), the snare glitches (motion).
const TEXT: readonly SceneDoc[] = [
  {
    v: 1, id: 'builtin:primitiv-type', name: 'PRIMITIV TYPE', star: false,
    layers: [{ gen: { ref: 'native/primitiv-type', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:text-title', name: 'Text title', star: false, // the playing file's title over the plexus web
    layers: [
      {
        gen: {
          ref: 'native/plexus', // builtin:plexus' binds
          bind: {
            drift: { source: 'lfo', shape: 'sine', rate: 0.05, amount: 1, attack: 0, release: 0, min: 0, max: 1 },
            dist: { source: 'sub', amount: 1, attack: 0.05, release: 0.3, min: 0.18, max: 0.45 },
            size: { source: 'kick', amount: 1, attack: 0, release: 0.1, min: 2, max: 5 },
            hue: { source: 'snare', amount: 1, attack: 0, release: 0.3, min: 0.35, max: 0.65 },
          },
        },
        fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
      },
      {
        gen: {
          ref: 'native/text', values: { source: 1, font: 0, size: 0.1, accent: [0.4, 0.85, 1, 1], glow: 0.6 }, // white Helvetica, a soft cyan glow (the web's hues)
          bind: { pulse: { source: 'kick', amount: 1, attack: 0, release: 0.15, min: 0, max: 0.04 } },
        },
        fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
      },
    ],
  },
  {
    v: 1, id: 'builtin:text-dj', name: 'Text DJ', star: false, // the DJ name, big, in neon over the stars
    layers: [
      {
        gen: {
          ref: 'own/stars', // builtin:stars' binds
          bind: {
            prob: { source: 'hats', amount: 1, attack: 0, release: 0.1, min: 0.06, max: 0.35 },
            radius: { source: 'kick', amount: 1, attack: 0, release: 0.1, min: 0.06, max: 0.3 },
            scroll: { source: 'reese', amount: 1, attack: 0, release: 0.3, min: 0, max: 0.3 },
            mode: { source: 'drop', amount: 1, attack: 0, release: 1.5, min: 0, max: 1 },
          },
        },
        fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
      },
      {
        gen: {
          ref: 'native/text', values: { source: 2, font: 2, size: 0.3, outline: 0.03, glow: 1, accent: [1, 0.15, 0.55, 1] }, // Impact, a magenta line and glow
          bind: {
            ...KICK_HIT, // ⚡ the glow flares
            pulse: { source: 'kick', amount: 1, attack: 0, release: 0.15, min: 0, max: 0.12 },
            glitch: { source: 'snare', amount: 1, attack: 0, release: 0.15, min: 0, max: 0.5 },
          },
        },
        fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
      },
    ],
  },
]

// The show composition (user 2026-11-20): bottom → top, a scene that reacts to everything, a neon frame
// (scenes/frame.ts), a layer clipped inside it, the DJ name. show-frame-cam's inside is you (the camera cut-out, the
// Camera group's rules: L0 the fallback, the person fades with presence, no camera → it adds nothing); show-frame's is
// a second scene, for a show without a webcam. Effects go behind the frame (below it), inside it (clip inside) or over
// it (above, clip none): the layer order and the clip are L's. The kick pulses the frame and the name (motion); their
// light only through ⚡ hit (KICK_HIT). Unstarred, after the spread like the demos.
const SHOW_FRAME: LayerDoc = {
  gen: {
    ref: 'native/frame', values: { shape: 1, size: 0.7, aspect: 1.45, round: 0.25, y: 0.55, width: 0.006, color: [1, 0.2, 0.65, 1], glow: 0.9, fill: [0, 0, 0, 0.55] }, // a magenta rounded window, dimmed inside
    bind: { ...KICK_HIT, pulse: { source: 'kick', amount: 1, attack: 0, release: 0.15, min: 0, max: 0.02 } },
  },
  fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
}
const SHOW_TEXT: LayerDoc = {
  gen: {
    ref: 'native/text', values: { source: 2, font: 2, size: 0.09, y: 0.1, outline: 0.03, glow: 0.8, accent: [1, 0.2, 0.65, 1] }, // the DJ name under the frame, the frame's magenta
    bind: { ...KICK_HIT, pulse: { source: 'kick', amount: 1, attack: 0, release: 0.15, min: 0, max: 0.06 } },
  },
  fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
}
// Live spends flash slots in binding order. A simultaneous snare must leave the last slot for the drop.
const TESLA_BIND = Object.assign({ drop: irisCoreBind.drop }, irisCoreBind)
const SHOW: readonly SceneDoc[] = [
  {
    v: 1, id: 'builtin:shadow', name: 'Shadow', star: false,
    layers: [{ gen: { ref: 'native/shadow', bind: irisCoreBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:short-circuit', name: 'Short Circuit', star: false,
    layers: [{ gen: { ref: 'native/short-circuit', bind: irisCoreBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:short-circuit-22', name: 'Short Circuit 2.2', star: false,
    layers: [{ gen: { ref: 'native/short-circuit', values: { corona: true, portrait: .94 }, bind: irisCoreBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:short-circuit-23', name: 'Short Circuit 2.3', star: false,
    layers: [{ gen: { ref: 'native/short-circuit', values: { corona: true, portrait: .94, overhead: .94, ringSize: .7 }, bind: irisCoreBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:short-circuit-24', name: 'Short Circuit 2.4', star: false,
    layers: [{ gen: { ref: 'native/short-circuit', values: { corona: true, portrait: .94, overhead: .94, ringSize: .7, braid: true }, bind: irisCoreBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:toll', name: 'НАБАТ', star: false,
    layers: [{ gen: { ref: 'native/toll', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:encounter', name: 'ВСТРЕЧНЫЕ', star: false,
    layers: [{ gen: { ref: 'native/encounter', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:coils', name: 'КОЛЬЦА', star: false,
    layers: [{ gen: { ref: 'native/coils', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:underbridge', name: 'ПОД МОСТОМ', star: false,
    layers: [{ gen: { ref: 'native/underbridge', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:paradox', name: 'ПАРАДОКС', star: false,
    layers: [{ gen: { ref: 'native/paradox', bind: densityBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:exchange', name: 'РОКИРОВКА', star: false,
    layers: [{ gen: { ref: 'native/exchange', bind: exchangeBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:pistons', name: 'ПОРШНИ', star: false,
    layers: [{ gen: { ref: 'native/pistons', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:fold', name: 'СГИБ', star: false,
    layers: [{ gen: { ref: 'native/fold', bind: densityBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:phase-shift', name: 'СДВИГ ФАЗ', star: false,
    layers: [{ gen: { ref: 'native/phase-shift', bind: phaseShiftBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:copier', name: 'КОПИР', star: false,
    layers: [{ gen: { ref: 'native/copier', bind: densityBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:ratchet', name: 'ХРАПОВИК', star: false,
    layers: [{ gen: { ref: 'native/ratchet', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:shear-fault', name: 'РАЗЛОМ', star: false,
    layers: [{ gen: { ref: 'native/shear-fault', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:marsh', name: 'ТОПЬ', star: false,
    layers: [{ gen: { ref: 'native/marsh', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:mobius', name: 'ПЕТЛЯ', star: false,
    layers: [{ gen: { ref: 'native/mobius', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:suture', name: 'ШОВ', star: false,
    layers: [{ gen: { ref: 'native/suture', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:slick', name: 'СЛИК', star: false,
    layers: [{ gen: { ref: 'native/slick', bind: rootsBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:needle', name: 'ИГЛА', star: false,
    layers: [{ gen: { ref: 'native/needle', bind: rootsBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:reverse-orbit', name: 'ОБРАТНАЯ ОРБИТА', star: false,
    layers: [{ gen: { ref: 'native/reverse-orbit', bind: irisCoreBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:shift-city', name: 'СДВИГ', star: false,
    layers: [{ gen: { ref: 'native/shift-city', bind: irisCoreBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:alter-ego', name: 'Alter Ego', star: false,
    layers: [{ gen: { ref: 'native/alter-ego', bind: alterEgoBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:iris-core', name: 'Iris Core', star: false,
    layers: [{ gen: { ref: 'native/iris-core', bind: irisCoreBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:negative-type', name: 'Negative Type', star: false,
    layers: [{ gen: { ref: 'native/negative-type', bind: alterEgoBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:prism-fold', name: 'ПРЕЛОМЛЕНИЕ', star: false,
    layers: [{ gen: { ref: 'native/prism-fold', bind: phaseShiftBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:undertow', name: 'ПРИЛИВ', star: false,
    layers: [{ gen: { ref: 'native/undertow', bind: rootsBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:moire', name: 'МУАР', star: false,
    layers: [{ gen: { ref: 'native/moire', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:shroud', name: 'САВАН', star: false,
    layers: [{ gen: { ref: 'native/shroud', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:forest-profile', name: 'ЛЕС СМОТРИТ', star: false,
    layers: [{ gen: { ref: 'native/forest-profile', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:far-side', name: 'С ДРУГОЙ СТОРОНЫ', star: false,
    layers: [{ gen: { ref: 'native/far-side', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:negative-noir', name: 'Negative Type · Noir', star: false,
    layers: [{ gen: { ref: 'native/negative-type', values: { portrait: 1 }, bind: alterEgoBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:negative-redline', name: 'Negative Type · Redline', star: false,
    layers: [{ gen: { ref: 'native/negative-type', values: { redline: true }, bind: alterEgoBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:tension', name: 'НАТЯГ', star: false,
    layers: [{ gen: { ref: 'native/tension', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:brace', name: 'РАСПОР', star: false,
    layers: [{ gen: { ref: 'native/brace', bind: densityBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:raven', name: 'ВОРОН', star: false,
    layers: [{ gen: { ref: 'native/raven', bind: rootsBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:pendulums', name: 'МАЯТНИКИ', star: false,
    layers: [{ gen: { ref: 'native/pendulums', bind: densityBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:roots', name: 'КОРНИ', star: false,
    layers: [{ gen: { ref: 'native/roots', bind: rootsBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:keywave', name: 'ХОД', star: false,
    layers: [{ gen: { ref: 'native/keywave', bind: densityBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:hypnosis', name: 'ГИПНОЗ', star: false,
    layers: [{ gen: { ref: 'native/hypnosis', bind: densityBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:gold-nodes', name: 'УЗЛЫ', star: false,
    layers: [{ gen: { ref: 'native/gold-nodes', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:counterflow', name: 'ПРОТИВОТОК', star: false,
    layers: [{ gen: { ref: 'native/counterflow', bind: densityBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:escape', name: 'ПОБЕГ', star: false,
    layers: [{ gen: { ref: 'native/escape', bind: densityBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:escape-cam', name: 'ПОБЕГ · КАМЕРА', star: false,
    layers: [{ gen: { ref: 'native/escape-cam', bind: densityBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:torsion', name: 'ТОРСИОН', star: false,
    layers: [{ gen: { ref: 'native/torsion', bind: torsionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:discharge', name: 'ПРОБОЙ', star: false,
    layers: [{ gen: { ref: 'native/discharge', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:dryice', name: 'СУХОЙ ЛЁД', star: false,
    layers: [{ gen: { ref: 'native/dryice', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:overdrive', name: 'ПЕРЕГРУЗ', star: false,
    layers: [{ gen: { ref: 'native/overdrive', bind: { ...tensionBind, mid: densityBind.mid } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:impact-press', name: 'ПРЕСС', star: false,
    layers: [{ gen: { ref: 'native/impact-press', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:bass-gills', name: 'ЖАБРЫ', star: false,
    layers: [{ gen: { ref: 'native/bass-gills', bind: rootsBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:pelagia', name: 'ПЕЛАГИЯ', star: false,
    layers: [{ gen: { ref: 'native/pelagia', bind: rootsBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:pelagia-three', name: 'ПЕЛАГИЯ · Three.js', star: false,
    layers: [{ gen: { ref: 'native/pelagia-three', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:punch', name: 'ПЕРФОЛЕНТА', star: false,
    layers: [{ gen: { ref: 'native/punch', bind: densityBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:thinfilm', name: 'ПЛЁНКА', star: false,
    layers: [{ gen: { ref: 'native/thinfilm', bind: densityBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:loom', name: 'СТАНОК', star: false,
    layers: [{ gen: { ref: 'native/loom', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:chladni', name: 'РЕЗОНАНС', star: false,
    layers: [{ gen: { ref: 'native/chladni', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:thicket', name: 'ЧАЩА', star: false,
    layers: [{ gen: { ref: 'native/thicket', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:gravitywell', name: 'ГРАВИТАЦИЯ', star: false,
    layers: [{ gen: { ref: 'native/gravitywell', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:ridgeline', name: 'ЗА КРОМКОЙ', star: false,
    layers: [{ gen: { ref: 'native/ridgeline', bind: ridgeBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:bend', name: 'ИЗЛОМ', star: false,
    layers: [{ gen: { ref: 'native/bend', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:afterimage', name: 'ДВОЙНАЯ ВЫДЕРЖКА', star: false,
    layers: [{ gen: { ref: 'native/afterimage', bind: densityBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:emberspin', name: 'СТАЯ ЧАСТИЦ', star: false,
    layers: [{ gen: { ref: 'native/emberspin', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:bison', name: 'ХРЕБЕТ', star: false,
    layers: [{ gen: { ref: 'native/bison', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:palm', name: 'НА ЛАДОНИ', star: false,
    layers: [{ gen: { ref: 'native/palm', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:canopy', name: 'ВЫШЕ КРОН', star: false,
    layers: [{ gen: { ref: 'native/canopy', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:canopy-cam', name: 'ВЫШЕ КРОН · КАМЕРА', star: false,
    layers: [{ gen: { ref: 'native/canopy-cam', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:domino', name: 'ДОМИНО', star: false,
    layers: [{ gen: { ref: 'native/domino', bind: densityBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:filings', name: 'ОПИЛКИ', star: false,
    layers: [{ gen: { ref: 'native/filings', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:porcupine', name: 'ДИКОБРАЗ', star: false,
    layers: [{ gen: { ref: 'native/porcupine', bind: densityBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:river', name: 'РУСЛО', star: false,
    layers: [{ gen: { ref: 'native/river', bind: densityBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:jaws', name: 'ТИСКИ', star: false,
    layers: [{ gen: { ref: 'native/jaws', bind: jawsBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:pink-membrane', name: 'МЕМБРАНА · РОЗОВАЯ', star: false,
    layers: [{ gen: { ref: 'native/pink-membrane', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:mercury', name: 'РТУТЬ', star: false,
    layers: [{ gen: { ref: 'native/mercury', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:mitosis', name: 'МИТОЗ', star: false,
    layers: [{ gen: { ref: 'native/mitosis', bind: densityBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:eclipse', name: 'ЗАТМЕНИЕ', star: false,
    layers: [{ gen: { ref: 'native/eclipse', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:ink-plume', name: 'ТУШЬ', star: false,
    layers: [{ gen: { ref: 'native/ink-plume', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:junction', name: 'РАЗВЯЗКА', star: false,
    layers: [{ gen: { ref: 'native/junction', bind: densityBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:plunge', name: 'ПРОЛЁТ', star: false,
    layers: [{ gen: { ref: 'native/plunge', bind: plungeBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:section', name: 'СРЕЗ', star: false,
    layers: [{ gen: { ref: 'native/section', bind: sectionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:inversion', name: 'ИЗНАНКА', star: false,
    layers: [{ gen: { ref: 'native/inversion', bind: tensionBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:rustle', name: 'ШОРОХ', star: false,
    layers: [{ gen: { ref: 'native/rustle', bind: { ...tensionBind, build: firstLightBind.fold } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:twice', name: 'ДВА ВРЕМЕНИ', star: false,
    layers: [{ gen: { ref: 'native/twice', bind: { ...tensionBind, build: firstLightBind.fold } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:doubleline', name: 'ДВОЙНАЯ СПЛОШНАЯ', star: false,
    layers: [{ gen: { ref: 'native/doubleline', bind: { ...tensionBind, build: firstLightBind.fold } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:underskin', name: 'ПОД КОЖЕЙ', star: false,
    layers: [{ gen: { ref: 'native/underskin', bind: { ...tensionBind, build: firstLightBind.fold } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:ash', name: 'ПЕПЕЛ', star: false,
    layers: [{ gen: { ref: 'native/ash', bind: { ...tensionBind, build: firstLightBind.fold } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:rind', name: 'КОРА', star: false,
    layers: [{ gen: { ref: 'native/rind', bind: { ...tensionBind, build: firstLightBind.fold } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:hair', name: 'ВОЛОСЫ', star: false,
    layers: [{ gen: { ref: 'native/hair', bind: { ...tensionBind, build: firstLightBind.fold } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:arcflash', name: 'РАЗРЯД', star: false,
    layers: [{ gen: { ref: 'native/arcflash', bind: { ...tensionBind, build: firstLightBind.fold } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:quicksilver', name: 'ЖИДКИЙ КУБ', star: false,
    layers: [{ gen: { ref: 'native/quicksilver', bind: { ...tensionBind, build: firstLightBind.fold } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:cinder', name: 'ЧЕЛОВЕК ИЗ ПЕПЛА', star: false,
    layers: [{ gen: { ref: 'native/cinder', bind: { ...tensionBind, build: firstLightBind.fold } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:floe', name: 'ПОДО ЛЬДОМ', star: false,
    layers: [{ gen: { ref: 'native/floe', bind: { ...tensionBind, build: firstLightBind.fold } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:strain', name: 'НАТЯЖЕНИЕ', star: false,
    layers: [{ gen: { ref: 'native/strain', bind: { ...tensionBind, build: firstLightBind.fold } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:opticglass', name: 'СТЕКЛО', star: false,
    layers: [{ gen: { ref: 'native/opticglass', bind: { ...tensionBind, build: firstLightBind.fold } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:latemirrors', name: 'ОПОЗДАВШИЕ ЗЕРКАЛА', star: false,
    layers: [{ gen: { ref: 'native/latemirrors', bind: { ...tensionBind, build: firstLightBind.fold } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:wrongshade', name: 'ЧУЖАЯ ТЕНЬ', star: false,
    layers: [{ gen: { ref: 'native/wrongshade', bind: { ...tensionBind, build: firstLightBind.fold } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:pillars', name: 'СТОЛБЫ', star: false,
    layers: [{ gen: { ref: 'native/pillars', bind: { ...tensionBind, build: firstLightBind.fold } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:merkaba', name: 'МЕРКАБА', star: false,
    layers: [{ gen: { ref: 'native/merkaba', bind: { ...tensionBind, build: firstLightBind.fold } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:nineblades', name: 'ДЕВЯТЬ ЛЕЗВИЙ', star: false,
    layers: [{ gen: { ref: 'native/nineblades', bind: { ...tensionBind, build: firstLightBind.fold } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:fibonacci', name: 'ФИБОНАЧЧИ', star: false,
    layers: [{ gen: { ref: 'native/fibonacci', bind: { ...tensionBind, build: firstLightBind.fold } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:endlessknot', name: 'БЕСКОНЕЧНЫЙ УЗЕЛ', star: false,
    layers: [{ gen: { ref: 'native/endlessknot', bind: { ...tensionBind, build: firstLightBind.fold } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:openingvault', name: 'СВОД', star: false,
    layers: [{ gen: { ref: 'native/openingvault', bind: { ...tensionBind, build: firstLightBind.fold } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:torusfield', name: 'ТОР', star: false,
    layers: [{ gen: { ref: 'native/torusfield', bind: { ...tensionBind, build: firstLightBind.fold } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:manyhands', name: 'МНОГОРУКОСТЬ', star: false,
    layers: [{ gen: { ref: 'native/manyhands', bind: { ...tensionBind, build: firstLightBind.fold } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:umbra', name: 'ТЕНИ', star: false,
    layers: [{ gen: { ref: 'native/umbra', bind: { ...tensionBind, build: firstLightBind.fold } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:techno-cube', name: 'Технокуб', star: false,
    layers: [{ gen: { ref: 'native/techno-cube', bind: irisCoreBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:black-box-red-shift-three', name: 'Black Box · Red Shift 3D', star: false,
    layers: [{ gen: { ref: 'native/black-box-red-shift-three', bind: alterEgoBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:black-box-red-shift', name: 'Black Box · Red Shift', star: false,
    layers: [{ gen: { ref: 'native/black-box-tesseract', values: { split: true }, bind: alterEgoBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:black-box-mono', name: 'Black Box · Mono', star: false,
    layers: [{ gen: { ref: 'native/black-box-tesseract', values: { mono: true }, bind: alterEgoBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:black-box-tesseract', name: 'Black Box · Tesseract', star: false,
    layers: [{ gen: { ref: 'native/black-box-tesseract', bind: alterEgoBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:black-box-live', name: 'Black Box · Live', star: false,
    layers: [{ gen: { ref: 'native/black-box-live', bind: liveBoxBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:black-box', name: 'Black Box', star: false,
    layers: [{ gen: { ref: 'native/black-box', bind: alterEgoBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:negative-strings', name: 'Negative Type · Strings', star: false,
    layers: [{ gen: { ref: 'native/negative-type', values: { style: 1 }, bind: alterEgoBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:negative-shutters', name: 'Negative Type · Shutters', star: false,
    layers: [{ gen: { ref: 'native/negative-type', values: { style: 2 }, bind: alterEgoBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:parental-advisory', name: 'PARENTAL ADVISORY', star: false,
    layers: [{ gen: { ref: 'native/negative-type', values: { style: 3, text: 'PARENTAL ADVISORY' }, bind: alterEgoBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:atletika-advisory', name: 'АТЛЕТИКА ЗВУКА · Advisory', star: false,
    layers: [{ gen: { ref: 'native/negative-type', values: { style: 3, text: 'АТЛЕТИКА ЗВУКА' }, bind: alterEgoBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:atletika-180', name: 'АТЛЕТИКА ЗВУКА · 180°', star: false,
    layers: [{ gen: { ref: 'native/negative-type', values: { style: 4, text: 'АТЛЕТИКА ЗВУКА', hold: 12 }, bind: { drop: alterEgoBind.drop } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:atletika-rose', name: 'АТЛЕТИКА ЗВУКА · Rose', star: false,
    layers: [{ gen: { ref: 'native/negative-type', values: { style: 5, text: 'АТЛЕТИКА ЗВУКА' }, bind: { bass: alterEgoBind.bass, drop: alterEgoBind.drop } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:atletika-sign', name: 'АТЛЕТИКА ЗВУКА · Табличка', star: false,
    layers: [{ gen: { ref: 'native/negative-type', values: { style: 6, text: 'АТЛЕТИКА ЗВУКА' }, bind: alterEgoBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:atletika-red', name: 'АТЛЕТИКА ЗВУКА · Красная', star: false,
    layers: [{ gen: { ref: 'native/negative-type', values: { style: 7, text: 'АТЛЕТИКА ЗВУКА' }, bind: { bass: alterEgoBind.bass, hats: alterEgoBind.hats, drop: alterEgoBind.drop } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:atletika-band', name: 'АТЛЕТИКА ЗВУКА · Взгляд', star: false,
    layers: [{ gen: { ref: 'native/negative-type', values: { style: 8, text: 'АТЛЕТИКА ЗВУКА' }, bind: { bass: alterEgoBind.bass, hats: alterEgoBind.hats, drop: alterEgoBind.drop } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:atletika-pulse', name: 'АТЛЕТИКА ЗВУКА · Пульс', star: false,
    layers: [{ gen: { ref: 'native/negative-type', values: { style: 9, text: 'АТЛЕТИКА ЗВУКА' }, bind: { bass: alterEgoBind.bass, hats: alterEgoBind.hats, drop: alterEgoBind.drop } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:atletika-sway', name: 'АТЛЕТИКА ЗВУКА · Кач', star: false,
    layers: [{ gen: { ref: 'native/negative-type', values: { style: 10, text: 'АТЛЕТИКА ЗВУКА' }, bind: { bass: alterEgoBind.bass, hats: scarletHats, drop: alterEgoBind.drop } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:atletika-dj', name: 'АТЛЕТИКА ЗВУКА · DJ', star: false,
    layers: [{ gen: { ref: 'native/atletika-dj', values: { plasma: false }, bind: irisCoreBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:atletika-plasma', name: 'АТЛЕТИКА ЗВУКА · Плазма', star: false,
    layers: [{ gen: { ref: 'native/atletika-dj', values: { plasma: true }, bind: irisCoreBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:atletika-dj-tesla', name: 'АТЛЕТИКА ЗВУКА · DJ Тесла', star: false,
    layers: [{ gen: { ref: 'native/atletika-dj', values: { plasma: false, tesla: true }, bind: TESLA_BIND }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:atletika-dj-tesla-2', name: 'АТЛЕТИКА ЗВУКА · DJ Тесла 2', star: false,
    layers: [{ gen: { ref: 'native/atletika-dj', values: { plasma: false, tesla: true, volt: true }, bind: { drop: irisCoreBind.drop, kick: irisCoreBind.kick, bass: irisCoreBind.bass, hats: irisCoreBind.hats, build: firstLightBind.fold } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:atletika-plasma-tesla', name: 'АТЛЕТИКА ЗВУКА · Плазма Тесла', star: false,
    layers: [{ gen: { ref: 'native/atletika-dj', values: { plasma: true, tesla: true }, bind: TESLA_BIND }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:atletika-mantle-tesla', name: 'АТЛЕТИКА ЗВУКА · Мантия', star: false,
    layers: [{ gen: { ref: 'native/atletika-dj', values: { plasma: false, tesla: true, mantle: true }, bind: TESLA_BIND }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:atletika-mantle-three', name: 'АТЛЕТИКА ЗВУКА · Мантия 3D', star: false,
    layers: [{ gen: { ref: 'native/atletika-dj', values: { plasma: false, tesla: true, mantle: true, storm3d: true }, bind: TESLA_BIND }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:atletika-volt', name: 'АТЛЕТИКА ЗВУКА · DJ Разряд', star: false,
    layers: [{ gen: { ref: 'native/atletika-volt', bind: { ...tensionBind, build: firstLightBind.fold } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:atletika-volt-blue', name: 'АТЛЕТИКА ЗВУКА · DJ Разряд · Синяя', star: false,
    layers: [{ gen: { ref: 'native/atletika-volt', values: { blue: true }, bind: { ...tensionBind, build: firstLightBind.fold } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:split-flap', name: 'АТЛЕТИКА ЗВУКА · Табло', star: false,
    layers: [{ gen: { ref: 'native/split-flap', bind: splitFlapBind }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:show-frame-cam', name: 'Show frame + camera', star: false,
    layers: [
      td('builtin:light-tunnel'),
      SHOW_FRAME,
      { gen: { ref: 'native/camera' }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1, mask: 'person', clip: 'inside', bind: { opacity: PRESENCE } }, // cut none: the mask cuts (D4), the frame clips
      SHOW_TEXT,
    ],
  },
  {
    v: 1, id: 'builtin:show-frame', name: 'Show frame', star: false,
    layers: [td('builtin:light-tunnel'), SHOW_FRAME, { ...td('builtin:edge-rings'), clip: 'inside' }, SHOW_TEXT], // the rings' tunnel through the window
  },
]

// The friends' scenes through the vs3 host (vs3/host.ts, agents/guides/guide_vs3_port.md): starred, so All's ←/→ and
// the autopilot play them (user 2026-11-21: «vs3 пресеты не добавлены в прокрутку по стрелкам»; a user's star still
// wins, library.ts). ⚡ hit = the donor kick (KICK_HIT). No layer fx (plan_vs3_engine S3.2): the donor post chain runs
// in the host (vs3/chain.ts: the mirror, the feedback, the scene's own `bloom` field, then the finish) at the scene's
// look, its original main.js FX_DEFAULTS row in vs3/look.json (a scene without one: the donor's BASE_POST). A user
// copy saved with the old fx keeps them, with the chain's fold and feedback off (library.ts chainOffForLegacy).
// res .5: billed p95 with the own/flash tail, headless 1728x1117 @2, Kanine at 52 s, 15 s (scratchpad/vs3/cost.mjs):
// res .5 ink 6.7 ms, relic 7.1, morphogen 5.2 (Traced Tunnel 3.3 at .5 in the same run); res .85 ink 25.4, relic 26.2,
// morphogen 14.5. Raise res when the frame time allows (the donor caps relic at 4 MP, ink at 5 MP).
// res 1 on every vs3 scene (2026-11-20, user: 100 %), over the costs above; frame times at 1 unmeasured.
const KICK_SNARE: Record<string, Binding> = { ...KICK_HIT, mid: { source: 'snare', amount: 1, attack: 0, release: 0.2, min: 0, max: 1 } } // ⚡ mid: the donor onMid / onHigh (synapse)
const VS3: readonly SceneDoc[] = [
  {
    v: 1, id: 'builtin:vs3-ink', name: 'vs3 Ink', star: true,
    layers: [{ gen: { ref: 'native/vs3-ink', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:vs3-relic', name: 'vs3 Relic', star: true,
    layers: [{ gen: { ref: 'native/vs3-relic', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:vs3-morphogen', name: 'vs3 Morphogen', star: true,
    layers: [{ gen: { ref: 'native/vs3-morphogen', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // Batch 1 (2026-11-19, rows 169+). mandala: its row's 9-fold kaleido and trails.
  // Billed p95 as above, with another lane's browser on the GPU (ink 16.4 and relic 15.1 in the same run, 6.7 and 7.1
  // alone): mandala 6.4-6.5 at res .5 (8.4 at .75, 13.4 at 1).
  // tendril (row 268; the file's defaults: ring mode, the thumbnail is a cross-mode preset on a
  // grey-blue palette): 19.0-21.1 at res .5 with relic at 14.7-19.9 in the same runs (16.4 at .4), so about relic's cost.
  // citadel (row 179): 25.5 at res .5 with relic at 11.3 in the same run (22.1 at .4): 2-3 x relic.
  // The donor caps it at 1.3 MP (pixelBudget; res .41 of this 3456x2234 frame), so res .4 is the lever if it stutters.
  // descent (row 228; lib/descent-motion.js; its ray footprint reads resize()'s height, our RT px): 24.6 at res .5 with
  // relic at 13.9 in the same run, 1.8 x relic (the donor's cap: 1.2 MP).
  // oracle (row 191: mirror 1, the left half kept as in the donor): 23.5 at
  // res .5 with relic at 22.4 in the same run, about relic's cost.
  // idol (row 187): 25.3 at res .5 with relic at 18.7 in the same run, 1.35 x relic (cap 1.3 MP).
  {
    v: 1, id: 'builtin:vs3-mandala', name: 'vs3 Mandala', star: true,
    layers: [{ gen: { ref: 'native/vs3-mandala', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:vs3-tendril', name: 'vs3 Tendril', star: true,
    layers: [{ gen: { ref: 'native/vs3-tendril', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:vs3-citadel', name: 'vs3 Citadel', star: true,
    layers: [{ gen: { ref: 'native/vs3-citadel', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:vs3-descent', name: 'vs3 Descent', star: true,
    layers: [{ gen: { ref: 'native/vs3-descent', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:vs3-oracle', name: 'vs3 Oracle', star: true,
    layers: [{ gen: { ref: 'native/vs3-oracle', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:vs3-idol', name: 'vs3 Idol', star: true,
    layers: [{ gen: { ref: 'native/vs3-idol', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // Batch 2 (2026-11-19; res .5, no cost run: the lead measures every vs3-* alone). spacetime (row 208).
  {
    v: 1, id: 'builtin:vs3-spacetime', name: 'vs3 Spacetime', star: true,
    layers: [{ gen: { ref: 'native/vs3-spacetime', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // ingot (row 200) and gate (row 204).
  {
    v: 1, id: 'builtin:vs3-ingot', name: 'vs3 Ingot', star: true,
    layers: [{ gen: { ref: 'native/vs3-ingot', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:vs3-gate', name: 'vs3 Gate', star: true,
    layers: [{ gen: { ref: 'native/vs3-gate', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // synapse (row 171). Its onMid / onHigh nodes: ⚡ mid, the snare (two of its three node kinds; the price: the kick
  // shares the flash budget with it).
  {
    v: 1, id: 'builtin:vs3-synapse', name: 'vs3 Synapse', star: true,
    layers: [{ gen: { ref: 'native/vs3-synapse', bind: KICK_SNARE }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // anemone (row 194). Its onHigh sparkle is off (no ⚡ mid: on synapse the snare's onsets took 7 of 35 kicks in 30 s of Kanine from
  // the shared 3/s flash budget; a sparkle is not worth that). The pointer steering is off (lib/common.js: a static pointer).
  {
    v: 1, id: 'builtin:vs3-anemone', name: 'vs3 Anemone', star: true,
    layers: [{ gen: { ref: 'native/vs3-anemone', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // Batch 3 (2026-11-19, user: add them all, no track checks, fix later): no stills, no frame time, res .5.
  // aurora, blob (no row: BASE_POST; three's PointsMaterial; s.air = syn_HighLevel).
  {
    v: 1, id: 'builtin:vs3-aurora', name: 'vs3 Aurora', star: true,
    layers: [{ gen: { ref: 'native/vs3-aurora', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:vs3-blob', name: 'vs3 Blob', star: true,
    layers: [{ gen: { ref: 'native/vs3-blob', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // echo (no row: BASE_POST; MeshBasicMaterial rings; its note and hat ripples: ⚡ mid, the snare).
  {
    v: 1, id: 'builtin:vs3-echo', name: 'vs3 Echo', star: true,
    layers: [{ gen: { ref: 'native/vs3-echo', bind: KICK_SNARE }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // flow (no row: BASE_POST; kick bursts and its own trickle; the note and hat comets are off: no ⚡ mid).
  {
    v: 1, id: 'builtin:vs3-flow', name: 'vs3 Flow', star: true,
    layers: [{ gen: { ref: 'native/vs3-flow', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // fract (dormant in the donor's roster, no row: BASE_POST; its uResY reads resize()'s height, our RT px).
  {
    v: 1, id: 'builtin:vs3-fract', name: 'vs3 Fract', star: true,
    layers: [{ gen: { ref: 'native/vs3-fract', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // signal (row 175): its analyzer mode on s.specHi = our 32 bands stretched to 192 bins (host specHi()); s.wave
  // is not fed (the scope, vector and lissajous modes need it; no mode is reachable yet). Its DataTextures are never freed.
  {
    v: 1, id: 'builtin:vs3-signal', name: 'vs3 Signal', star: true,
    layers: [{ gen: { ref: 'native/vs3-signal', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // sand (row 183): its partials from s.specHi = our 32 bands stretched (the donor floor .30 and AGC are
  // missing, so its PEAK_FLOOR .36 may pick few figures); its onMid accents are off (no ⚡ mid).
  {
    v: 1, id: 'builtin:vs3-sand', name: 'vs3 Sand', star: true,
    layers: [{ gen: { ref: 'native/vs3-sand', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // Batch 4, the asset scenes (2026-11-19, user: add them all, no track checks, fix later; their files in public/vs3/):
  // no stills, no frame time, res .5; edgeAA has no equivalent. chorus (row 235): its head loads on
  // the first frame, the bare background until it lands.
  {
    v: 1, id: 'builtin:vs3-chorus', name: 'vs3 Chorus', star: true,
    layers: [{ gen: { ref: 'native/vs3-chorus', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // chorus hall (user 2026-11-20: one more scene, vs3 Chorus untouched): formation (`shape`) 1 = the hall, two walls of
  // heads flowing past the camera (chorus.js ARR[3], held from .93); the stage pointer on (look.pointer): the heads
  // watch a moving cursor and drift back to their own glances 4 s after it stops (a drag turns nothing in the hall,
  // the donor's own rule).
  {
    v: 1, id: 'builtin:vs3-chorus-hall', name: 'vs3 Chorus Hall', star: true,
    layers: [{ gen: { ref: 'native/vs3-chorus-hall', values: { shape: 1 }, bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // visage (row 232): the same, its close-up head; its eyes follow a moving cursor (look.pointer,
  // its eyeFollow checkbox on: user 2026-11-21).
  {
    v: 1, id: 'builtin:vs3-visage', name: 'vs3 Visage', star: true,
    layers: [{ gen: { ref: 'native/vs3-visage', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // limitless 3d (row 240): its default, the math knot in form mode (the model select and its
  // factory presets pick the other shapes and the three scans, public/vs3/models/).
  {
    v: 1, id: 'builtin:vs3-limitless3d', name: 'vs3 Limitless 3D', star: true,
    layers: [{ gen: { ref: 'native/vs3-limitless3d', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // main stage (row 259; palette vapor; its fxHint steady holds the trails still; msaa 4 has no equivalent): its LED
  // wall is off, its default, and draws no other scene here.
  {
    v: 1, id: 'builtin:vs3-lasers', name: 'vs3 Main Stage', star: true,
    layers: [{ gen: { ref: 'native/vs3-lasers', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // Batch 2a (2026-11-19; user: add them all, no track checks yet, so no frame times here). crystal, pearl, spiral
  // (rows 254, 255, 270: persist 0, no fx): lib/recursive-flight.js, split float passes sized by the layer RT.
  {
    v: 1, id: 'builtin:vs3-crystal', name: 'vs3 Crystal', star: true,
    layers: [{ gen: { ref: 'native/vs3-crystal', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:vs3-pearl', name: 'vs3 Pearl', star: true,
    layers: [{ gen: { ref: 'native/vs3-pearl', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  {
    v: 1, id: 'builtin:vs3-spiral', name: 'vs3 Spiral', star: true,
    layers: [{ gen: { ref: 'native/vs3-spiral', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // fluid (row 172): a Navier-Stokes dye sim + a 262 k point cloud; its hat splat waits for onHigh.
  {
    v: 1, id: 'builtin:vs3-fluid', name: 'vs3 Fluid', star: true,
    layers: [{ gen: { ref: 'native/vs3-fluid', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // forge (row 196): 65 k instanced shards on a boids ping-pong sim; s.air = syn_HighLevel.
  {
    v: 1, id: 'builtin:vs3-forge', name: 'vs3 Forge', star: true,
    layers: [{ gen: { ref: 'native/vs3-forge', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // pelt (row 217): ~110 k instanced fur ribbons; the mouse brush is dead (scenePointer stub), the hat sparkle waits for onHigh.
  {
    v: 1, id: 'builtin:vs3-pelt', name: 'vs3 Pelt', star: true,
    layers: [{ gen: { ref: 'native/vs3-pelt', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // wisp (row 222: persist .5 with zoom 1, a 3-4 frame ghost): a 1 M particle wanderer (1024^2 state); the cursor lock is dead (scenePointer stub), the hat sparkle waits for onHigh.
  {
    v: 1, id: 'builtin:vs3-wisp', name: 'vs3 Wisp', star: true,
    layers: [{ gen: { ref: 'native/vs3-wisp', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // morphogen 2.0 (row 265; SCENE_PALETTE glacial): a reaction-diffusion relief; its console rows and logo input are stripped, the mouse paint is dead (scenePointer stub).
  {
    v: 1, id: 'builtin:vs3-morphogen2', name: 'vs3 Morphogen 2.0', star: true,
    layers: [{ gen: { ref: 'native/vs3-morphogen2', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // locus (row 251): a GPU particle swarm (MRT state) holding 34 formations; it stays on formation 0 (its params are no inputs yet), the drag is dead (scenePointer stub).
  {
    v: 1, id: 'builtin:vs3-locus', name: 'vs3 Locus', star: true,
    layers: [{ gen: { ref: 'native/vs3-locus', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // vesica (row 247; lib/vesica-geometry.js): compass strokes drawn kick by kick, mode flower of 7 (its params are no inputs yet); it fades after 3 s of silence; the hat node flashes and the snare swing wait for onHigh/onMid.
  {
    v: 1, id: 'builtin:vs3-vesica', name: 'vs3 Vesica', star: true,
    layers: [{ gen: { ref: 'native/vs3-vesica', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // grove (row 226): an instanced fractal forest walk (float + RGBA8 data textures, anisotropy 8);
  // the mouse look is dead (scenePointer stub), the hat sparkle waits for onHigh.
  {
    v: 1, id: 'builtin:vs3-grove', name: 'vs3 Grove', star: true,
    layers: [{ gen: { ref: 'native/vs3-grove', bind: KICK_HIT }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
  // limitless (row 170): a filter, here over the tunnel (the filters' demo source); melt, its default mode: the picture
  // flows away and every kick stamps it back; its row's trails run in its chain, scaled by its fxWet (tilt, 1).
  // kickAttack (80 ms) has no equivalent: our kick rises over heatStep's 40 ms. Its one fx is the filter itself.
  {
    v: 1, id: 'builtin:vs3-limitless', name: 'vs3 Limitless', star: true,
    layers: [{ gen: { ref: 'native/tunnel', bind: KICK_HIT }, fx: [{ ref: 'native/vs3-limitless', bind: KICK_HIT }], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  },
]

// The clip layer (backlog 8, scenes/video.ts): empty until a clip is dropped or picked (its hint, «drop a clip»), so
// unstarred. The def's bind, repeated: the kick surges the clip (the playbackRate: motion), ⚡ each phrase cuts it to a
// random point (an event, flash-gated; the toy limiter caps the cut's luma step).
const VIDEO_CLIP: SceneDoc = {
  v: 1, id: 'builtin:video-clip', name: 'Video clip', star: false,
  layers: [
    {
      gen: {
        ref: 'native/video',
        bind: {
          speed: { source: 'kick', amount: 1, attack: 0.02, release: 0.3, min: 0.7, max: 1.6 },
          jump: { source: 'bar', shape: 'square', rate: 0.25, amount: 1, attack: 0, release: 0, min: 0, max: 1 },
        },
      },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
    },
  ],
}

// The calibration view (user 2026-11-17): what the analyser hears, a tile per source (scenes/calib.ts). No bindings: it
// reads `src` itself, never Auto-style's remap (bind.ts sourcesFor). Starred by the user's order, and last, so the
// autopilot's order before it stays as it was.
const CALIBRATION: SceneDoc = {
  v: 1, id: 'builtin:calibration', name: 'Calibration', star: true,
  layers: [{ gen: { ref: 'native/calib' }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
}

// Infernal Echo (user order 2026-12-05, Tier S; scenes/echo.ts): the camera's person, dark in a plasma edge, their past
// poses rising behind the head. No camera or nobody in frame: the space plays alone, so it needs no camera (not in
// library.ts CAMERA) and has no presence fade. The def's bind, repeated; ⚡ hit = its flash input (≤ 3 onsets/s): the
// recursion jumps a copy ahead, and its light. The order's twelve knobs are the def's first twelve inputs.
const INFERNAL_ECHO: SceneDoc = {
  v: 1, id: 'builtin:infernal-echo', name: 'Infernal Echo', star: true, // camera (optional)
  layers: [{
    gen: {
      ref: 'native/echo',
      bind: {
        bass: { source: 'bass', amount: 1, attack: 0.06, release: 0.35, min: 0, max: 1 }, // the rings and the floor circles swell
        mid: { source: 'mid', amount: 1, attack: 0.1, release: 0.5, min: 0, max: 1 }, // the trail sways, the space bends
        high: { source: 'hats', amount: 1, attack: 0.08, release: 0.35, min: 0, max: 1 }, // contours and dust (the highs: no `treb` source in a built-in)
        ...KICK_HIT, // ⚡
      },
    },
    fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
  }],
}

// Cosmic Portal HDR (GPU engine 2.7; design L721, the twin rule): Cosmic Portal's layers + the scene's finish (half-float
// composite, bloom v2, PBR Neutral: gl/finish.ts), so L shows the two side by side. Unstarred until H2, M1 and the user's
// before / after ok; only then it may take the original's place. builtin:cosmic-portal stays as it is (T-TW1).
const COSMIC_PORTAL_HDR: SceneDoc = {
  v: 1, id: 'builtin:cosmic-portal-hdr', name: 'Cosmic Portal HDR', star: false, // camera (optional)
  layers: COSMIC_PORTAL.layers,
  post: { ref: 'native/finish', values: { exposure: 1.2, bloom: 0.3, radius: 1.5 } }, // by eye vs scratchpad/cosmic-portal/ref.jpg (2.7)
}

// Emerald Drift (GPU engine 3.5; design_gpu_engine L585, D8): the shipped scene of the `// @points` draw: one inline toy
// on #include <points> (fx/lib/points.glsl) + the scene's finish, which blooms it. Unstarred: the user has not picked the
// point count yet (the count report: scratchpad/gpu-engine/counts.json). A toy has no ⚡ input, so no light follows a
// hit (I-FL1): the sub, the bass class and the snare move the shape, the kicks rush the layer's clock (edit.ts
// MUSIC_TIME's values), and the light is the shape's own.
const EMERALD_DRIFT: SceneDoc = {
  v: 1, id: 'builtin:emerald-drift', name: 'Emerald Drift', star: false,
  layers: [{
    gen: {
      ref: 'toy/emerald-drift', credit: 'VeeJay Wizard',
      code: `// Emerald Drift (VeeJay Wizard, own, 2026). Credit: VeeJay Wizard, own work. 262 144 green points hold a shape, then
// pour into the next: a ring, a seed pod, a whirlpool, a sea, and round again. They gather on strands that wind over
// every shape and stream along it; a few drift around it as gold dust. The sound moves them, never their light: the
// spectrum swells each shape along its length, \`swell\` breathes it, \`twist\` wrings it, \`scatter\` puffs the dust out,
// and the layer's clock (iTime) runs on the kicks. The light is the shape's: where the strands cross and the surface
// folds, seen edge on, the points pile up, and the scene's finish blooms there. \`morph\` moves the loop on by hand
// (0..1 = once round); \`still\` stops the loop there. The inputs yaw and pitch turn the camera.
// @common
uniform float morph;   // = 0.0
uniform bool still;    // = false
uniform float dotSize; // = 1.3
uniform vec3 tint;     // = vec3(0.1, 1.0, 0.42)
uniform vec3 accent;   // = vec3(1.0, 0.7, 0.2)
uniform float swell;   // = 0.0
uniform float twist;   // = 0.0
uniform float scatter; // = 0.0
#include <points>
#include <rot>
const float PERIOD = 10.0; // s of the layer's clock a shape takes: it holds, then pours into the next
const float HOLD = 0.4;    // the held share of it
const float RIBS = 24.0, WIND = 9.0; // the strands around a shape, and their turns across it
// The spectrum as buffer A keeps it: x 0..1 runs from ≈ 47 Hz to 12 kHz in octaves; 0..1, smoothed.
float band(float x) { return texture(iChannel1, vec2(x, 0.5)).r; }
float loud(float x) { return smoothstep(0.35, 0.95, band(x)); } // the quiet floor cut off
// The four shapes of one cell q (u around or along x, v across), scene units, centred on the origin.
vec3 ring(vec2 q) { // a torus, seen from above: lows swell its far side, highs its near side
    vec3 p = torusPoint(vec2(q.x - 0.25, q.y), 0.72, 0.15 + 0.1 * loud(0.9 * abs(2.0 * q.x - 1.0)));
    p.yz = rot2(-1.05) * p.yz;
    return p;
}
vec3 pod(vec2 q) { // a five-lobed shell: the lows deepen its lobes, the spectrum swells it from the equator to the poles
    vec3 p = shellPoint(q, 0.56 * (1.0 + 0.25 * loud(0.9 * abs(2.0 * q.y - 1.0))), 5.0, 0.1 + 0.2 * loud(0.08));
    p.yz = rot2(-0.7) * p.yz;
    return p;
}
vec3 vortex(vec2 q) { // a whirlpool, seen from above its rim: v runs down its spiral into the throat; the spectrum ripples it
    float v = q.y * sqrt(q.y), rho = (0.035 + 0.82 * pow(1.0 - v, 1.4)) * (1.0 + 0.25 * loud(0.9 * v)), a = 6.2831853 * (q.x + 0.9 * v * v);
    vec3 p = vec3(rho * cos(a), 0.2 - 0.95 * pow(v, 2.5), rho * sin(a));
    p.yz = rot2(0.95) * p.yz;
    return p;
}
vec3 sea(vec2 q) { // a sheet under the eye line, v toward the eye: the bass swells its waves, the spectrum raises a ridge
    vec2 s = (q - 0.5) * vec2(4.2, 3.4);
    float h = (0.06 + 0.2 * loud(0.05)) * sin(3.6 * s.x - 1.2 * iTime) * cos(2.8 * s.y + 0.8 * iTime)
            + 0.4 * loud(min(abs(s.x) / 2.2, 1.0)) * exp(-2.5 * (s.y + 0.3) * (s.y + 0.3));
    return vec3(s.x, h - 0.4, s.y - 0.4);
}
vec3 shape(int k, vec2 q) {
    if (k == 0) return ring(q);
    if (k == 1) return pod(q);
    if (k == 2) return vortex(q);
    return sea(q);
}
// The scene's frame: \`swell\` breathes it, \`twist\` wrings it about its upright axis, and it sways slowly.
vec3 world(vec3 p) {
    p *= 1.0 + 0.12 * swell;
    p.xz = rot2(0.9 * twist * p.y + 0.5 * sin(0.11 * iTime)) * p.xz;
    p.yz = rot2(0.14 + 0.1 * sin(0.07 * iTime + 1.0)) * p.yz;
    return p;
}

// @buffer A 64x1
// @channel1 A
// The spectrum in 64 bands, an octave every 8 (bin 2^(8x)), each the mean of 4 taps; up fast, down slow.
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    float x = fragCoord.x / 64.0, now = 0.0;
    for (int i = 0; i < 4; i++) now += 0.25 * texture(iChannel0, vec2(exp2(8.0 * x + 0.03 * float(i)) / 512.0, 0.25)).r;
    float last = texture(iChannel1, vec2(x, 0.5)).r;
    fragColor = vec4(vec3(mix(last, now, now > last ? 0.5 : 0.08)), 1.0);
}

// @points 262144
// @channel1 A
void mainPoint(in int id, in int count, out vec3 pos, out float size, out vec4 color) {
    // four values of its own, the same every frame; fract(64 h) and fract(4096 h) are more from each one's low bits
    float h0 = idHash(4 * id), h1 = idHash(4 * id + 1), h2 = idHash(4 * id + 2), h3 = idHash(4 * id + 3);
    float cols = floor(sqrt(2.0 * float(count)) + 0.5);
    vec2 cell = latticeUV(id, count) + (vec2(h0, h1) - 0.5) * vec2(1.0, 2.0) / cols; // anywhere in its cell: no lattice lines
    vec2 q = fract(cell + iTime * vec2(0.006, 0.02)); // the points stream over the shape: slowly around, faster across
    // the strands: the points gather on RIBS lines that wind over every shape and drift across it, each point more or less
    float c = fract(RIBS * q.x + WIND * q.y - 0.04 * iTime) - 0.5;
    q.x += c * (pow(abs(2.0 * c) + 1e-4, 4.0 * fract(4096.0 * h1)) - 1.0) / RIBS;
    // its place in the loop: shape k held, then poured into shape k + 1
    float ph = (still ? 0.0 : iTime / PERIOD) + 4.0 * morph;
    int k = int(ph) & 3;
    float m = clamp((fract(ph) - HOLD) / (1.0 - HOLD), 0.0, 1.0);
    float t = 0.5 * (0.95 * ((k & 1) == 0 ? cell.y : abs(2.0 * cell.x - 1.0)) + 0.05 * fract(64.0 * h3)); // the change sweeps across, or around
    float x = clamp((m - t) / (1.0 - t), 0.0, 1.0); // morphPoints' own run
    vec3 p = shape(k, q);
    if (x > 0.0) {
        p = morphPoints(p, shape((k + 1) & 3, q), m, t);
        p.xz = rot2(0.8 * sin(3.14159265 * x)) * p.xz; // in flight it arcs about the upright axis
    }
    // the dust: most points sit on the surface, a few far out; \`scatter\` puffs them out
    float w = pow(h2, 16.0);
    p += (vec3(fract(64.0 * h0), fract(64.0 * h1), fract(64.0 * h2)) - 0.5) * (0.012 + (0.5 + 1.2 * scatter) * w);
    pos = world(p);
    // its light, the same every frame: deep and cool far off, lime near the eye; the far dust gold; a few white sparks
    float near = smoothstep(-1.2, 1.2, pos.z), fog = smoothstep(3.0, 1.6, length(pos.xz));
    vec3 col = mix(0.3 * tint + vec3(0.0, 0.04, 0.1), tint + vec3(0.22, 0.0, -0.12), near) * (0.45 + 1.1 * h3);
    col = mix(col, 2.0 * accent, smoothstep(0.3, 0.8, w));
    col = mix(col, vec3(2.5), pow(h3, 24.0));
    // out of focus (far from the z = 0 plane, or dust): bigger and thinner
    float blur = 1.0 + 1.0 * smoothstep(0.6, 2.0, abs(pos.z)) + 2.0 * smoothstep(0.05, 0.5, w);
    size = dotSize * (0.6 + 0.8 * h3) * blur;
    color = vec4(col, 0.15 * fog / blur);
}`,
      bind: {
        swell: { source: 'sub', amount: 1, attack: 0.05, release: 0.35, min: 0, max: 1 }, // the sub breathes the shape
        twist: { source: 'reese', amount: 1, attack: 0.08, release: 0.5, min: 0, max: 1 }, // the bass class wrings it
        scatter: { source: 'snare', amount: 1, attack: 0.02, release: 0.4, min: 0, max: 1 }, // the snare puffs the dust out
      },
    },
    fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
    bind: { speed: { source: 'kick', amount: 1, attack: 0.02, release: 0.3, min: 0.6, max: 2 } }, // the kicks rush its clock
  }],
  post: { ref: 'native/finish', values: { exposure: 2.2, bloom: 0.45, radius: 3 } }, // by eye on tracks/ (3.5)
}

// Emerald Gate (GPU engine 9.3; spec_gpu_engine L64-67 the done criterion, design §2.9, D8): the engine's whole path in
// one scene. Bottom first: the field (262 144 green points, clipped outside the frame), the hall (a projected
// passage of morphing gates, clipped inside), the white triangle (native/frame, 3 sides: the line and the clip), the
// camera's person, their white outline, and the floor (a toy that reads `below`: the mirror floor and the light
// shafts); the finish blooms and tone-maps it. No camera or nobody in frame: the gate plays empty. One ⚡ (check.ts
// POST_FLASH_MAX): the finish's `hit` on the kick; everything else the sound moves is a shape or a clock.
// ponytail: the hall and the field repeat the frame's place (size 1, y 0.45) in their code: the hall draws only that
// triangle (`cut`), the field sits around it. A frame moved or resized in E: turn `cut` off. Upgrade: hand a clipped
// toy the frame's uniforms.
const GATE_FIELD = `// Emerald Gate, the field (VeeJay Wizard, own, 2026). Credit: VeeJay Wizard, own work. 262 144 green points on the
// surfaces around the gate: a halo ring about its tip, a funnel that drains behind it, a three-lobed shell, a valley
// of waves; each holds, then pours into the next (index-stable: #include <points>). They sit in lines that run along
// every shape, and stream down them. The sound moves them, never their light: the spectrum swells each shape along
// its length, swell breathes the field, twist turns it about the gate, scatter puffs its dust out, and the layer's
// clock (iTime) runs on the kicks. morph moves the loop on by hand (0..1 = once round); still stops it.
// @common
uniform float morph;   // = 0.0
uniform bool still;    // = false
uniform float dotSize; // = 1.8
uniform vec3 tint;     // = vec3(0.1, 1.0, 0.42)
uniform float swell;   // = 0.0
uniform float twist;   // = 0.0
uniform float scatter; // = 0.0
#include <points>
#include <rot>
const float PERIOD = 12.0; // s of the layer's clock a shape takes: it holds, then pours into the next
const float HOLD = 0.45;   // the held share of it
const int LINES = 128;     // 2048 samples per strand
const vec3 GATE = vec3(0.0, -0.1, 0.0); // the gate's centre in scene units (native/frame at y 0.45)
// The spectrum as buffer A keeps it: x 0..1 runs from ≈ 47 Hz to 12 kHz in octaves; 0..1, smoothed.
float band(float x) { return texture(iChannel1, vec2(x, 0.5)).r; }
float loud(float x) { return smoothstep(0.35, 0.95, band(x)); } // the quiet floor cut off
// The four shapes of one cell q (u around, v across or along), scene units; the gate hides their middle.
vec3 halo(vec2 q) { // a ring about the gate's tip, seen from under its rim: the spectrum swells its tube around the ring
    // Wind lengthwise around the torus, with a half turn of the bundle on either side of the gate.
    vec3 p = torusPoint(vec2(q.y - 0.25, q.x + q.y), 1.3, 0.14 + 0.16 * loud(0.9 * abs(2.0 * q.y - 1.0)));
    p.yz = rot2(-1.2) * p.yz;
    return p + vec3(0.0, 0.55, -0.3);
}
vec3 funnel(vec2 q) { // 64 spiral arms, two interleaved strands each
    float k = 64.0 * q.x, v = fract(q.y + fract(k) * float(LINES) / 262144.0);
    q.x = (floor(k) + 0.5) / 64.0;
    float rho = (0.75 + 1.3 * pow(1.0 - v, 1.2)) * (1.0 + 0.22 * loud(0.9 * v)), a = 6.2831853 * (q.x + 1.1 * v * v);
    return GATE + vec3(rho * cos(a), rho * sin(a), 0.3 - 1.9 * pow(v, 1.3));
}
vec3 shell(vec2 q) { // a three-lobed shell behind the gate, a lobe out of each of its sides: the lows deepen the lobes
    vec3 p = shellPoint(q, 1.2 * (1.0 + 0.2 * loud(0.9 * abs(2.0 * q.y - 1.0))), 3.0, 0.35 + 0.3 * loud(0.08));
    p.xy = rot2(0.5236) * p.xy;
    return GATE + p + vec3(0.0, 0.0, -0.7);
}
vec3 valley(vec2 q) { // a valley of waves that run to the eye, the gate in its bed: the bass swells them, the spectrum raises a ridge
    vec2 s = (q - 0.5) * vec2(5.6, 4.6);
    float h = (0.05 + 0.18 * loud(0.05)) * sin(3.2 * s.x - 1.1 * iTime) * cos(2.6 * s.y + 0.9 * iTime)
            + 0.35 * loud(min(abs(s.x) / 2.8, 1.0)) * exp(-1.2 * (s.y + 0.8) * (s.y + 0.8));
    return vec3(s.x, h - 0.82 + 0.36 * s.x * s.x, s.y - 1.7);
}
vec3 shape(int k, vec2 q) {
    if (k == 0) return halo(q);
    if (k == 1) return funnel(q);
    if (k == 2) return shell(q);
    return valley(q);
}
// The field's frame: swell breathes it from the gate, twist turns it about the gate, and it sways slowly.
vec3 world(vec3 p) {
    p = GATE + (p - GATE) * (1.0 + 0.1 * swell);
    p.xy = GATE.xy + rot2(0.3 * twist + 0.1 * sin(0.11 * iTime)) * (p.xy - GATE.xy);
    return p;
}

// @buffer A 64x1
// @channel1 A
// The spectrum in 64 bands, an octave every 8 (bin 2^(8x)), each the mean of 4 taps; up fast, down slow.
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    float x = fragCoord.x / 64.0, now = 0.0;
    for (int i = 0; i < 4; i++) now += 0.25 * texture(iChannel0, vec2(exp2(8.0 * x + 0.03 * float(i)) / 512.0, 0.25)).r;
    float last = texture(iChannel1, vec2(x, 0.5)).r;
    fragColor = vec4(vec3(mix(last, now, now > last ? 0.5 : 0.08)), 1.0);
}

// @points 262144
// @channel1 A
void mainPoint(in int id, in int count, out vec3 pos, out float size, out vec4 color) {
    // four values of its own, the same every frame; fract(64 h) is one more from its low bits
    float h0 = idHash(4 * id), h1 = idHash(4 * id + 1), h2 = idHash(4 * id + 2), h3 = idHash(4 * id + 3);
    vec2 cell = latticeUV(id, count, LINES); // its line (u) and its place on it (v)
    vec2 q = vec2(cell.x, fract(cell.y + 0.012 * iTime)); // the points stream down their lines
    // its place in the loop: shape k held, then poured into shape k + 1
    float ph = (still ? 0.0 : iTime / PERIOD) + 4.0 * morph;
    int k = int(ph) & 3;
    float m = clamp((fract(ph) - HOLD) / (1.0 - HOLD), 0.0, 1.0);
    float t = 0.5 * (0.95 * ((k & 1) == 0 ? cell.y : abs(2.0 * cell.x - 1.0)) + 0.05 * fract(64.0 * h3)); // the change sweeps along, or around
    float x = clamp((m - t) / (1.0 - t), 0.0, 1.0); // morphPoints' own run
    vec3 p = shape(k, q);
    if (x > 0.0) {
        p = morphPoints(p, shape((k + 1) & 3, q), m, t);
        p.xy = GATE.xy + rot2(0.7 * sin(3.14159265 * x)) * (p.xy - GATE.xy); // in flight it arcs about the gate
    }
    // the dust: most points sit on the surface, a few far out; scatter puffs them out
    float w = pow(h2, 24.0);
    p += (vec3(h0, h1, fract(64.0 * h2)) - 0.5) * (0.001 + (0.24 + 0.9 * scatter) * w);
    pos = world(p);
    // Dark gaps in the warp, with short glints carried along the strands by the points themselves.
    float strand = 0.5 + 0.5 * cos(100.531 * cell.x);
    float glint = smoothstep(0.68, 1.0, cos(6.2831853 * (cell.x + 4.0 * cell.y)));
    float front = smoothstep(-2.4, 0.6, pos.z);
    float silk = 0.045 + strand * strand * strand * (0.4 + 1.25 * glint);
    vec3 col = tint * vec3(0.36, 0.84, 1.22) * silk * (0.24 + 0.76 * front);
    float spark = smoothstep(0.8, 1.0, w) * smoothstep(0.4, 1.0, h3);
    size = dotSize * (0.74 + 0.17 * h3 + 0.95 * spark);
    color = vec4(col + spark * vec3(1.9, 1.16, 0.46), 0.43);
}`
const GATE_HALL = `// Emerald Gate, the hall (VeeJay Wizard, own, 2026). Credit: VeeJay Wizard, own work; the distances are #include <sdf>
// (hg_sdf, Mercury, MIT). Intersect successive portal planes directly. Each projects a carved jamb and a deep
// reveal, with a moving glint cut into the brass. The kick clock flies through the hall. Bass opens the arch,
// beat winds it and morph advances its section from a triangle through rounded and squared vaults and back.
// cut limits the entrance to native/frame (size 1, y 0.45). Turn it off if moving the frame.
uniform float morph; // = 0.0
uniform float open;  // = 0.0
uniform float beat;  // = 0.0
uniform bool cut;    // = true
#include <sdf>
#include <rot>
float triangle(vec2 p) {
    return max(-p.y, dot(vec2(abs(p.x), p.y), vec2(0.8660254, 0.5)));
}
float section(vec2 p, float k) {
    float t = triangle(p), c = 0.78 * length(p), b = 0.85 * (2.0 + fBox2(p, vec2(2.0)));
    k = mod(k, 3.0);
    float f = smoothstep(0.25, 1.0, fract(k));
    float vault = k < 1.0 ? mix(t, c, f) : k < 2.0 ? mix(c, b, f) : mix(b, t, f);
    return mix(t, vault, 0.46);
}
float ridge(float x) { return 1.0 / (1.0 + x * x); }
// x runs out across the moulding from its inner lip. u runs along each face between the mitres.
vec3 jamb(vec2 p, float x, float depth, float px) {
    bool base = -p.y >= triangle(p);
    float u = base ? p.x : (p.x < 0.0 ? -1.0 : 1.0) * (0.8660254 * p.y - 0.5 * abs(p.x));
    u *= 0.57735 / max(triangle(p), 0.001);
    float key = base ? 0.52 : p.x < 0.0 ? 1.0 : 0.28;
    float sun = ridge(4.0 * (u - 0.91 * sin(0.58 * iTime - 0.88 * depth)));
    float facet = key + 1.5 * sun + 0.45 * ridge(14.0 * (abs(u) - 0.94));
    float fine = 1.0 - smoothstep(0.014, 0.09, px);
    float lip = ridge(x / (0.014 + px)) * 0.026 / (0.014 + px);
    float bevel = ridge((x - 0.067) / 0.021);
    float wire = ridge((x - 0.194) / (0.006 + px)) * 0.012 / (0.006 + px);
    float flute = abs(fract(u * 12.0 + 0.5) - 0.5);
    float grooves = fine * (1.0 - smoothstep(0.0, 0.13, flute));
    vec3 jade = vec3(0.014, 0.28, 0.20);
    vec3 gold = vec3(1.0, 0.51, 0.16);
    vec3 face = jade * (0.10 + 0.63 * ridge((x - 0.11) / 0.026)) * (1.0 - 0.9 * grooves);
    face += gold * (bevel * 0.76 + wire * 0.86);
    face += vec3(0.61, 1.0, 0.82) * lip * (1.0 + 1.5 * sun);
    vec3 wall = jade * (0.08 + 0.68 * grooves + 0.84 * ridge((x - 0.51) / 0.10));
    wall += gold * 0.6 * ridge((abs(u) - 0.83) / 0.017);
    return facet * mix(face, wall, smoothstep(0.22 - px, 0.22 + px, x));
}
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = (fragCoord - vec2(0.5, 0.45) * iResolution.xy) / iResolution.y;
    float frame = 4.0 * triangle(uv);
    float pixel = 3.0 / iResolution.y;
    if (cut && frame > 0.78) {
        vec3 stone = frame > 1.16 ? vec3(0.0) : jamb(uv, frame - 0.78, 0.0, pixel);
        fragColor = vec4(stone, 1.0);
        return;
    }
    vec2 ray = uv - vec2(0.037 * sin(0.39 * iTime), -0.044 + 0.02 * sin(0.28 * iTime));
    // Advancing by one bay scales a ray's intersection by 1.6 and turns it one more step.
    float depth = -fract(0.53 * iTime);
    float turn = 0.054 * sin(0.26 * iTime) + 0.04 * beat;
    float scale = 1.47 * pow(1.6, depth) / (1.0 + 0.18 * open);
    mat2 advance = 1.6 * rot2(turn);
    vec2 p = rot2(depth * turn) * ray * scale;
    float x = 0.0;
    for (int i = 0; i < 11; i++) {
        x = section(p, 3.0 * morph + 0.097 * iTime + 0.092 * depth) - 1.0;
        if (x >= 0.0) break;
        depth += 1.0;
        scale *= 1.6;
        p = advance * p;
    }
    float d = length(ray);
    vec3 sky = vec3(0.06, 0.57, 0.46) * ridge(15.0 * d) + vec3(1.75, 1.32, 0.66) * ridge(68.0 * d);
    vec3 col = jamb(p, max(0.0, x), depth, min(0.11, 0.25 * pixel * scale));
    fragColor = vec4(mix(col, sky, smoothstep(4.3, 9.0, depth)), 1.0);
}`
const GATE_FLOOR = `// Emerald Gate, the floor and the air (VeeJay Wizard, own, 2026). Credit: VeeJay Wizard, own work; the shafts after
// Kenny Mitchell, "Volumetric Light Scattering as a Post-Process" (GPU Gems 3, ch. 13, 2007), rewritten. The top
// layer: it reads everything drawn under it (below). Under the horizon the stage is a glass floor: the picture above
// it mirrored about the horizon, rippled, blurred with depth, under a grid that runs to the eye. Over all of it the
// picture's bright parts throw shafts of light away from the gate. The sound moves the floor, never the light:
// ripple is its swell, and the layer's clock (iTime) runs the grid and the ripples on the kicks.
// @image
// @channel1 below
// @channel2 noise
uniform float horizon; // = 0.2
uniform float gloss;   // = 0.7
uniform float ripple;  // = 0.0
uniform float shafts;  // = 0.25
uniform float grid;    // = 0.3
const vec2 GATE = vec2(0.5, 0.45); // the gate's centre on the stage (native/frame's x, y): the shafts' source
vec3 scene(vec2 uv) { return texture(iChannel1, uv).rgb; }
// Short, dithered shafts keep the air closest to the lit edge.
vec3 shaft(vec2 uv, float dither) {
    vec2 d = 0.049 * (GATE - uv);
    uv += d * dither;
    return 0.44 * max(scene(uv) - 0.9, 0.0)
         + 0.25 * max(scene(uv + d) - 0.9, 0.0)
         + 0.15 * max(scene(uv + 2.0 * d) - 0.9, 0.0);
}
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;
    float d = horizon - uv.y, n = texture(iChannel2, fragCoord / 256.0).r; // the depth under the horizon; a dither
    vec3 col;
    if (d <= 0.0) col = scene(uv);
    else {
        float z = 0.25 / max(d, 0.002); // the floor's distance
        vec2 f = vec2((uv.x - 0.5) * iResolution.x / iResolution.y * z, z); // floor coordinates
        vec2 g = vec2(0.6, 1.0) * cos(dot(f, vec2(0.6, 1.0)) * 4.0 - 2.1 * iTime)
               + vec2(-0.8, 0.5) * cos(dot(f, vec2(-0.8, 0.5)) * 6.5 - 2.7 * iTime + 1.3); // the ripples' slope
        uv = vec2(uv.x, horizon + d) + g * (0.16 + ripple) * 0.009 * (0.1 + 4.0 * d);
        vec2 blur = vec2(0.0, (0.008 + 0.016 * n) * d);
        vec3 m = 0.5 * (scene(uv - blur) + scene(uv + blur));
        col = m * gloss * mix(1.0, 0.21, smoothstep(0.0, max(horizon, 0.001), d));
        vec2 px = 0.5 * z / iResolution.y * vec2(1.0, 4.0 * z); // a pixel's size in grid cells: across, along the depth
        vec2 cell = abs(fract(vec2(0.5 * f.x, 0.5 * f.y + 0.2 * iTime)) - 0.5) / px; // px to the grid lines
        col += grid * vec3(0.51, 0.37, 0.18) * (1.0 - smoothstep(0.3, 1.35, min(cell.x, cell.y))) * exp(-0.35 * z);
        col += vec3(0.24, 0.63, 0.5) * 0.42 * exp(-900.0 * d);
    }
    fragColor = vec4(col + shafts * shaft(uv, n), 1.0);
}`
// native/outline draws a cyan-white line (its hue starts at cyan); this effect turns it into white light.
const GATE_WHITE = `// Emerald Gate, the white line (VeeJay Wizard, own, 2026). Credit: VeeJay Wizard, own work. The effect before
// (the person's outline, in its own hue) as white light: its brightest channel on all three.
// @image
// @channel1 input
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec3 c = texture(iChannel1, fragCoord / iResolution.xy).rgb;
    fragColor = vec4(vec3(1.5 * max(c.r, max(c.g, c.b))), 1.0);
}`
const KICK_CLOCK: Binding = { source: 'kick', amount: 1, attack: 0.02, release: 0.3, min: 0.6, max: 2 } // the kicks rush a layer's clock (edit.ts MUSIC_TIME's values)
const EMERALD_GATE: SceneDoc = {
  v: 1, id: 'builtin:emerald-gate', name: 'Emerald Gate', star: false, // camera (optional)
  layers: [
    { // the field: 262 144 points (D8), outside the triangle
      gen: {
        ref: 'toy/gate-field', credit: 'VeeJay Wizard', code: GATE_FIELD,
        bind: {
          swell: { source: 'bass', amount: 1, attack: 0.05, release: 0.35, min: 0, max: 1 }, // the bass breathes the field
          twist: { source: 'reese', amount: 1, attack: 0.08, release: 0.5, min: 0, max: 1 }, // the bass class turns it about the gate
          scatter: { source: 'snare', amount: 1, attack: 0.02, release: 0.4, min: 0, max: 1 }, // the snare puffs the dust out
        },
      },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1, clip: 'outside', bind: { speed: KICK_CLOCK },
    },
    { // the hall, inside it
      gen: {
        ref: 'toy/gate-hall', credit: 'VeeJay Wizard (distances: hg_sdf, Mercury, MIT)', code: GATE_HALL,
        bind: {
          open: { source: 'bass', amount: 1, attack: 0.05, release: 0.3, min: 0, max: 1 }, // the bass widens the passage
          beat: { source: 'beat', shape: 'saw', amount: 1, attack: 0.05, release: 0, min: 0, max: 1 }, // each beat twists the gates a notch
        },
      },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.75, clip: 'inside', bind: { speed: KICK_CLOCK },
    },
    { // the white triangle: its line, and the clip of the two layers under it; the kick pulses it (motion)
      gen: {
        ref: 'native/frame', values: { shape: 4, sides: 3, size: 1, y: 0.45, width: 0.006, color: [1, 1, 1, 1], glow: 0.35 },
        bind: { pulse: { source: 'kick', amount: 1, attack: 0, release: 0.15, min: 0, max: 0.02 } },
      },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1,
    },
    { gen: { ref: 'native/camera', values: { cut: 1 } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1, bind: { opacity: PRESENCE } }, // the person, no background
    { // their white outline; the sub thickens it (no ⚡ glow here: the scene's one ⚡ is the finish's)
      gen: { ref: 'native/outline', bind: { width: { source: 'sub', amount: 1, attack: 0.05, release: 0.4, min: 2, max: 5 } } },
      fx: [{ ref: 'toy/gate-white', credit: 'VeeJay Wizard', code: GATE_WHITE }], blend: 'add', opacity: 1, speed: 1, res: 1, bind: { opacity: PRESENCE },
    },
    { // the floor and the air over everything below
      gen: {
        ref: 'toy/gate-floor', credit: 'VeeJay Wizard (shafts after K. Mitchell, GPU Gems 3)', code: GATE_FLOOR,
        bind: { ripple: { source: 'bass', amount: 1, attack: 0.05, release: 0.35, min: 0, max: 1 } }, // the bass swells the floor's ripples
      },
      fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1, bind: { speed: KICK_CLOCK },
    },
  ],
  post: {
    ref: 'native/finish', values: { exposure: 1.15, bloom: 0.3, radius: 2, vignette: 0.25 },
    bind: { hit: { source: 'kick', amount: 1, attack: 0, release: 0.2, min: 0, max: 0.6 } }, // ⚡ the one light on a kick
  },
}

// Design Q4: Tunnel stays first (library.test.ts), both orders kept.
export const BUILTIN: readonly SceneDoc[] = [...spread([...OWN, ...DJ], MILK_SCENES), ...DEMOS, PRIMITIV_CHROMA, ...TEXT, ...SHOW, VIDEO_CLIP, COSMIC_PORTAL, INFERNAL_ECHO, COSMIC_PORTAL_HDR, EMERALD_DRIFT, EMERALD_GATE, ...VS3, PRIMITIV_LOGIK_ORIGINAL, PRIMITIV_LOGIK_V2, PLUS_ORIGINAL, WIREFORM_ORIGINAL, THE_CHOIR, UPPOUR, MEMBRANE, BLACK_GRAVITY, WALL_OF_EYES, STEREO_LENSES, UNZIP, PRESSURE, FALSE_FLAT, SUB_MOTH, CALIBRATION]
