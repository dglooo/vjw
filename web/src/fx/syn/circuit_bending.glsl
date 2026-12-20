// Source: donor/visual_system_2/scenes/release/circuit_bending.synScene (main.glsl + scene.json) · CC BY-NC-SA 3.0
// Author: mojovideotech ("Equirec_MengerTunnel", after shadertoy lsjcWV); modifications by Meebs
// License: CC BY-NC-SA 3.0 (the notice is kept below; non-commercial)
// VeeJay Wizard, 2026: syn.ts port, original images and rate × bass clock. Noise range reordered.
// Rework: analytic chamfered PCB bulkheads, copper routing, telescoping gate and bass dolly.
// ⚡ Only gated syn_HighHits lights the secondary circuit layer. res .85 since 2026-11-19.
/*{
  "TITLE": "Circuit Bending",
  "CREDIT": "mojovideotech",
  "TAGS": ["3d", "raymarching", "media", "tunnel", "donor"],
  "IMAGES": [{"NAME": "circuits", "PATH": "images/circuits.jpg"}, {"NAME": "circuits2", "PATH": "images/circuits2.jpg"}],
  "VJW_FLASH": ["syn_HighHits"],
  "VJW_CLOCK": {
    "script_time": [[0.1, "rate"], ["rate", "syn_BassLevel"], ["rate", "syn_BassHits"], ["rate", "syn_BassPresence"]]
  },
  "CONTROLS": [
    {"NAME": "perspective", "TYPE": "slider smooth", "DEFAULT": 1, "MIN": 0, "MAX": 1},
    {"NAME": "lookXY", "TYPE": "xy smooth", "DEFAULT": [0, 0], "MIN": [-1, -1], "MAX": [1, 1]},
    {"NAME": "noise", "TYPE": "slider smooth", "DEFAULT": 2, "MIN": 0.2, "MAX": 2.0},
    {"NAME": "thin_structure", "TYPE": "toggle smooth", "DEFAULT": 0, "MIN": 0, "MAX": 0.68},
    {"NAME": "fully_open", "TYPE": "toggle smooth", "DEFAULT": 0.0, "MIN": 0.0, "MAX": 1.0},
    {"NAME": "rate", "TYPE": "slider", "DEFAULT": -0.35, "MIN": -1.5, "MAX": 1.5},
    {"NAME": "media_scale", "TYPE": "slider smooth", "DEFAULT": 0.0, "MIN": 0.0, "MAX": 1.0},
    {"NAME": "media_mult_or_add", "TYPE": "slider smooth", "DEFAULT": 0.0, "MIN": 0.0, "MAX": 1.0}
  ]
}*/


////////////////////////////////////////////////////////////
// Equirec_MengerTunnel  by mojovideotech
//
// based on : shadertoy/lsjcWV
//
// Creative Commons Attribution-NonCommercial-ShareAlike 3.0
////////////////////////////////////////////////////////////

//Modifications by Meebs


// Distance in cross section to a clipped square of unit apothem.
float bore(vec2 p) {
    return max(max(p.x, p.y), (p.x + p.y) * 0.625);
}

float stripe(float d, float width, float aa) {
    return 1.0 - smoothstep(width - aa, width + aa, abs(d));
}

vec4 renderMain() {
    float travel = -script_time * 3.7;
    float kick = syn_BassHits;
    float gate = fully_open;
    float thin = thin_structure;
    vec2 angle = (_uv - vec2(0., 0.5)) * PI * vec2(2., 1.);
    vec3 pano = vec3(sin(angle.x) * cos(angle.y), sin(angle.y), cos(angle.x) * cos(angle.y));
    float lens = 0.85 + 0.09 * kick + 0.055 * syn_BassLevel;
    vec3 ray = mix(pano, normalize(vec3(_uvc, lens)), perspective);
    ray.xy += ray.z * vec2(0.072 * sin(travel * 0.53), 0.038 * cos(travel * 0.75));
    ray.yz = _rotate(ray.yz, lookXY.y * PI);
    ray.xy = _rotate(ray.xy, lookXY.x * PI + 0.19 * sin(travel * 0.36) + 0.04 * syn_Presence);

    vec2 slope = abs(ray.xy) / max(abs(ray.z), 0.001);
    float r = max(bore(slope), 0.0001);
    vec2 section = slope / r;
    float u = min(section.x, section.y);
    float chamfer = smoothstep(0.596, 0.604, u);
    float pixel = 1.0 / (lens * RENDERSIZE.y);
    float aa = min(0.04, pixel / r);

    // First rib whose back edge lies beyond the throat intersection.
    // The ray can hit its lining, its front plate or the recessed wall before it.
    float direction = ray.z < 0.0 ? -1.0 : 1.0;
    float period = 1.48;
    float thickness = 0.43 * (1.0 - thin);
    float inner = 0.88 + 0.24 * thin + 0.30 * gate;
    float outer = 1.34 + 0.18 * gate;
    float throat = inner / r;
    float phase = mod(travel * direction + throat, period);
    float front = throat - phase + (phase < thickness ? 0.0 : period);
    float z = clamp(front, throat, outer / r);
    float along = travel + direction * z;
    float radial = (r * z - inner) / (outer - inner);
    bool face = front > throat && front < outer / r;
    float depth = face ? radial : phase;
    float edgeAA = min(0.12, pixel * z / (face ? outer - inner : r));

    vec3 ice = vec3(0.53, 0.83, 1.0);
    vec3 copper = vec3(1.0, 0.34, 0.056);
    vec3 metal = vec3(0.095, 0.136, 0.172);
    vec2 board = vec2(u * r * z, along) * 0.19;
    if (face) board = slope * z * 0.26;
    float traces = texture(circuits, board).r;
    float secondary = texture(circuits2, board * 0.6).g;
    float light = 0.67 + 0.21 * section.y + 0.24 * sign(ray.y) * section.y - 0.22 * sign(ray.x) * section.x;
    float blade = stripe(u - 0.355, 0.202, aa) + 0.52 * stripe(u, 0.077, aa);
    vec3 col;
    if (face) {
        // Stepped armor, a recessed gasket and a narrow lit bevel.
        float plate = smoothstep(0.14, 0.19, depth) - smoothstep(0.73, 0.94, depth);
        float lip = stripe(depth - 0.060, 0.048, edgeAA);
        col = metal * (0.24 + plate * (1.45 - depth)) * light;
        col += ice * stripe(depth - 0.19, 0.012, edgeAA) * light * 0.33;
        col *= 1.0 - 0.84 * stripe(u - 0.583, 0.011, aa);
        col += ice * (0.15 + blade * 1.17) * light * (lip + 0.32 * exp(-depth * 9.0));
        col += copper * (0.19 + 0.85 * chamfer) * stripe(depth - 0.77, 0.018, edgeAA);
    } else if (phase < thickness) {
        float t = phase / thickness;
        col = metal * (0.29 + 1.4 * t * t) * light;
        col += ice * blade * (0.22 * exp(-t * 6.0) + 0.62 * stripe(phase - 0.025, 0.023, edgeAA));
        col += copper * chamfer * stripe(u - 0.704, 0.047, aa) * 0.85;
    } else {
        float recess = front - z;
        float occlusion = smoothstep(0.0, 0.47, recess);
        col = metal * (0.12 + occlusion * (0.35 + 0.5 * light));
        col += ice * 0.17 * blade * stripe(recess - 0.09, 0.022, edgeAA);
    }

    // Three routed tracks with doglegs, solder pads and a travelling copper charge.
    float run = abs(fract(along / period) - 0.5);
    float lane = u - 0.16 - clamp(0.25 + 0.054 * syn_HighLevel - run, 0.0, 0.096);
    float wire = min(abs(lane), min(abs(lane - 0.036), abs(lane + 0.036)));
    float pad = length(vec2(lane, run - 0.116));
    float signal = 0.5 + 0.5 * cos(4.0 * along + travel * 2.0);
    float routing = max(stripe(wire, 0.006, aa), stripe(pad - 0.018, 0.008, aa));
    if (!face) col += copper * routing * (0.29 + 0.93 * signal * signal);
    float detail = (1.0 - smoothstep(1.2, 4.2, z)) * noise * 0.5;
    col += detail * (metal * traces * 0.46 + copper * traces * signal * stripe(u - 0.41, 0.084, aa) * 0.77);
    col += ice * detail * secondary * syn_HighHits * 0.72;

    // The distant aperture opens wider than the passing ribs on a drop.
    float radius = 0.116 + gate * 0.068;
    float d = r / radius;
    float rimAA = pixel / radius;
    vec3 portal = vec3(0.005, 0.011, 0.022);
    portal += ice * (0.35 * exp(-abs(d - 1.0) * 5.0) + 0.13 * exp(-abs(d - 0.52) * 8.0));
    portal += ice * (0.83 + 0.44 * blade) * stripe(d - 1.0, 0.052, rimAA);
    portal += copper * (0.38 + chamfer) * stripe(d - 1.20, 0.026, rimAA);
    portal += ice * blade * stripe(d - 0.52, 0.022, rimAA) * 0.75;
    portal += copper * stripe(u, 0.048, aa) * stripe(d - 0.77, 0.09, rimAA);

    col *= 1.0 - 0.64 * smoothstep(1.5, 7.2, z);
    col = mix(portal, col, smoothstep(1.26, 1.62, d));
    if (_isMediaActive()) {
        vec3 media = texture(syn_Media, board * media_scale).rgb;
        media *= media;
        col += mix(col * media * 1.5, media, media_mult_or_add);
    }
    return vec4(clamp(col, 0.0, 1.0), 1.0);
}
