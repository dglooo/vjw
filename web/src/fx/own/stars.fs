// VeeJay Wizard, 2026
// Look: TD Palette's noise generator (studied, rewritten). Ported from the Wombat noise library: Stars2D and
// PolkaDot2D, verbatim, with only the helpers they call (FAST32_hash_2D_Cell, Falloff_Xsq_C1/C2 — read from the
// in-repo extract before copying, per design ⚠️ L221; the 3D/4D and other hash variants are not pulled).
// Author: Brian Sharpe, Wombat (GPU noise development blog), http://briansharpe.wordpress.com,
// https://github.com/BrianSharpe — in-repo extract: donor/td-reverse/…/Samples/Palette/Generators/noise/noise/noise/
// glsl2_pixel1.txt (no licence file there).
// License: the author's permissive header — "I'm not one for copyrights. Use the code however you wish. All I ask
// is that credit be given back to the blog or myself when appropriate." (personal use)
/*{
    "CATEGORIES": ["Geometry"],
    "CREDIT": "VeeJay Wizard; Stars2D and PolkaDot2D from Brian Sharpe's Wombat (use the code however you wish, credit)",
    "DESCRIPTION": "Stars and polka dots scroll with the bass. Galaxy adds a dust lane and three depths of stars. Probability selects glints that turn with hats and Radius controls the kick's push into the field. A drop changes the foreground from diffraction spikes to discs.",
    "ISFVSN": "2",
    "INPUTS": [
        { "NAME": "mode", "LABEL": "Mode", "TYPE": "long", "DEFAULT": 0, "VALUES": [0, 1], "LABELS": ["Stars", "Polka"] },
        { "NAME": "prob", "LABEL": "Probability", "TYPE": "float", "DEFAULT": 0.18, "MIN": 0, "MAX": 1 },
        { "NAME": "radius", "LABEL": "Radius", "TYPE": "float", "DEFAULT": 0.18, "MIN": 0.02, "MAX": 0.6 },
        { "NAME": "scroll", "LABEL": "Scroll", "TYPE": "float", "DEFAULT": 0, "MIN": 0, "MAX": 1 },
        { "NAME": "galaxy", "LABEL": "Galaxy", "TYPE": "bool", "DEFAULT": false }
    ],
    "VJW_BIND": {
        "prob": { "source": "hats", "amount": 1, "attack": 0, "release": 0.1, "min": 0.06, "max": 0.35 },
        "radius": { "source": "kick", "amount": 1, "attack": 0, "release": 0.1, "min": 0.06, "max": 0.3 },
        "scroll": { "source": "reese", "amount": 1, "attack": 0, "release": 0.3, "min": 0, "max": 0.3 },
        "mode": { "source": "drop", "amount": 1, "attack": 0, "release": 1.5, "min": 0, "max": 1 }
    }
}*/

// Wombat (Brian Sharpe) — the four functions verbatim, comments trimmed to the credit above.
vec4 FAST32_hash_2D_Cell(vec2 gridcell) { // generates 4 different random numbers for the single given cell point
    const vec2 OFFSET = vec2(26.0, 161.0);
    const float DOMAIN = 71.0;
    const vec4 SOMELARGEFLOATS = vec4(951.135664, 642.949883, 803.202459, 986.973274);
    vec2 P = gridcell - floor(gridcell * (1.0 / DOMAIN)) * DOMAIN; // truncate the domain
    P += OFFSET.xy;
    P *= P;
    return fract((P.x * P.y) * (1.0 / SOMELARGEFLOATS.xyzw));
}
float Falloff_Xsq_C1(float xsq) { xsq = 1.0 - xsq; return xsq * xsq; } // (1 − x²)²
float Falloff_Xsq_C2(float xsq) { xsq = 1.0 - xsq; return xsq * xsq * xsq; } // (1 − x²)³

// Wombat Stars2D: a star per cell under `probability_threshold`, radius fixed (2/radius in), dimness varied. 0..1.
float Stars2D(vec2 P, float probability_threshold, float max_dimness, float two_over_radius) {
    vec2 Pi = floor(P);
    vec2 Pf = P - Pi;
    vec4 hash = FAST32_hash_2D_Cell(Pi);
    float VALUE = 1.0 - max_dimness * hash.z;
    Pf *= two_over_radius;
    Pf -= (two_over_radius - 1.0);
    Pf += hash.xy * (two_over_radius - 2.0);
    return (hash.w < probability_threshold) ? (Falloff_Xsq_C1(min(dot(Pf, Pf), 1.0)) * VALUE) : 0.0;
}

// Wombat PolkaDot2D: a dot per cell, radius random in [radius_low, radius_high], value proportional to the radius.
// 0..1.
float PolkaDot2D(vec2 P, float radius_low, float radius_high) {
    vec2 Pi = floor(P);
    vec2 Pf = P - Pi;
    vec4 hash = FAST32_hash_2D_Cell(Pi);
    float RADIUS = max(0.0, radius_low + hash.z * (radius_high - radius_low));
    float VALUE = RADIUS / max(radius_high, radius_low);
    RADIUS = 2.0 / RADIUS;
    Pf *= RADIUS;
    Pf -= (RADIUS - 1.0);
    Pf += hash.xy * (RADIUS - 2.0);
    return Falloff_Xsq_C2(min(dot(Pf, Pf), 1.0)) * VALUE;
}

// Knobs: the grid's cell count across the height (aspect-corrected, so cells and dots stay round); the stars'
// brightness spread; the scroll speed in cells/s per unit of `scroll`.
#define SCALE 24.0
#define DIMNESS 0.6
#define SCROLL 3.0
#define PI 3.14159265

// Interpolate the four neighbouring FAST32 lattice values in parallel.
float dust(vec2 p) {
    vec4 g = mod(floor(p).xyxy + vec4(0.0, 0.0, 1.0, 1.0), 71.0) + vec4(26.0, 161.0, 26.0, 161.0);
    g *= g;
    vec4 n = fract((g.xzxz * g.yyww) * (1.0 / 951.135664));
    vec2 f = smoothstep(0.0, 1.0, fract(p));
    return mix(mix(n.x, n.y, f.x), mix(n.z, n.w, f.x), f.y) - 0.5;
}

vec3 milkyWay(vec2 p) {
    vec2 q = p * vec2(4.5, 8.0) + 12.5;
    float sweep = dust(q * 0.58);
    q += vec2(sweep, 1.8 * sweep);
    float clouds = 0.0;
    float weight = 0.64;
    for (int i = 0; i < 5; ++i) {
        clouds += weight * dust(q);
        q = mat2(1.64, 1.23, -1.23, 1.64) * q;
        weight *= 0.60;
    }
    float d = p.y + 0.12 * sweep + 0.062 * sin(5.0 * p.x) + 0.105 * clouds;
    float arm = exp2(-73.0 * d * d);
    float rift = d + 0.14 * clouds + 0.018;
    float veil = 1.0 - 0.89 * exp2(-1250.0 * rift * rift);
    float gas = exp2(4.4 * clouds);
    float core = exp2(-6.0 * (p.x - 0.16) * (p.x - 0.16));
    vec3 cloud = mix(vec3(0.055, 0.24, 0.40), vec3(0.65, 0.32, 0.16),
                     smoothstep(0.08, 0.98, core + 0.8 * clouds));
    vec3 glow = vec3(0.044, 0.054, 0.145) * exp2(-14.0 * d * d);
    return vec3(0.006, 0.010, 0.028) + veil * gas * (glow + arm * cloud * (0.44 + core));
}

// Keep each star and its diffraction inside its cell, including the hat-driven sway.
vec3 glints(vec2 p, float depth) {
    vec4 h = FAST32_hash_2D_Cell(floor(p));
    float threshold = 0.84 * h.w * h.w;
    float hats = smoothstep(threshold, threshold + 0.16, prob);
    vec2 v = fract(p) - 0.5 + (h.xy - 0.5) * 0.50;
    v.y += (h.x - 0.5) * 0.09 * hats;
    float r2 = dot(v, v);
    float power = h.z * h.z * h.z;
    float size = mix(0.050, 0.022, depth) * (0.58 + power);
    float light = 2.4 * exp2(-r2 / (size * size));
    light += 0.30 * exp2(-100.0 * r2);
    if (mode == 1) {
        light += 0.28 * (1.0 - smoothstep(0.002, 0.006, r2));
    } else {
        float angle = 0.22 + 0.76 * hats + 0.32 * h.y;
        vec2 axis = vec2(cos(angle), sin(angle));
        vec2 crosshair = abs(vec2(dot(v, axis), dot(v, vec2(-axis.y, axis.x))));
        float spike = min(crosshair.x, crosshair.y);
        light += 2.4 * power * exp2(-spike * spike * 16000.0 - r2 * 83.0);
    }
    vec3 tint = mix(vec3(0.40, 0.69, 1.0), vec3(1.0, 0.68, 0.32), smoothstep(0.43, 0.69, h.w));
    return tint * light * (0.06 + 1.85 * power) * (1.0 - smoothstep(0.026, 0.042, r2));
}

vec3 stellarField(vec2 p) {
    float kick = max(0.0, radius - 0.06);
    // Audio offsets stay bounded even after hours of playback.
    vec2 travel = vec2(0.026 * TIME + 0.09 * scroll, 0.037 * sin(TIME * 0.32));
    vec2 sky = p - vec2(0.046 * sin(0.16 * TIME), travel.y * 0.35);
    vec3 col = milkyWay(sky);
    float farStars = Stars2D((p - travel * 0.23) * 64.0, 0.78, DIMNESS, 7.4);
    col += vec3(0.54, 0.73, 1.0) * farStars * (0.26 + exp2(-25.0 * sky.y * sky.y));
    col += 0.56 * glints((p * (1.0 - 0.027 * kick) - travel * 0.62) * 23.0, 0.0);
    col += glints((p * (1.0 - 0.104 * kick) - travel * 1.65) * 6.4, 1.0);
    return col;
}

void main() {
    float ar = RENDERSIZE.x / RENDERSIZE.y;
    vec2 p = (vec2(isf_FragNormCoord.x * ar, isf_FragNormCoord.y) - vec2(0.0, TIME * SCROLL * scroll)) * SCALE;
    vec3 col;
    if (galaxy) {
        vec2 view = (isf_FragNormCoord - 0.5) * vec2(ar, 1.0);
        col = stellarField(mat2(0.91, -0.415, 0.415, 0.91) * view);
    } else if (mode == 1) { // polka: one hue per cell, the dots swell on the kicks
        float v = PolkaDot2D(p, 0.5 * radius, radius);
        col = (0.5 + 0.5 * cos(2.0 * PI * (FAST32_hash_2D_Cell(floor(p)).x + vec3(0.0, 0.33, 0.67)))) * v;
    } else { // stars: warm white, the hats raise their probability
        float v = Stars2D(p, prob, DIMNESS, 2.0 / max(radius, 0.02));
        col = vec3(1.0, 0.95, 0.85) * v;
    }
    gl_FragColor = vec4(1.0 - exp(-2.0 * col), 1.0);
}
