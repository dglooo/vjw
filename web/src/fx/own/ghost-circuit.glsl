// GHOST CIRCUIT · VeeJay Wizard. Original generator after IMG_8690.MOV, 0–13 s.
/*{
  "TITLE": "GHOST CIRCUIT",
  "CREDIT": "VeeJay Wizard",
  "TAGS": ["2d", "geometric", "retro"],
  "CONTROLS": [
    {"NAME": "Phosphor", "TYPE": "color", "DEFAULT": [0.025, 1, 0.44]},
    {"NAME": "glyphSize", "TYPE": "slider", "DEFAULT": 1, "MIN": 0.6, "MAX": 1.8},
    {"NAME": "velocity", "TYPE": "slider", "DEFAULT": 1, "MIN": 0.1, "MAX": 3},
    {"NAME": "grille", "TYPE": "slider", "DEFAULT": 1, "MIN": 0, "MAX": 1},
    {"NAME": "bass", "TYPE": "slider", "DEFAULT": 0, "MIN": 0, "MAX": 1},
    {"NAME": "hats", "TYPE": "slider", "DEFAULT": 0, "MIN": 0, "MAX": 1},
    {"NAME": "hit", "TYPE": "slider", "DEFAULT": 0, "MIN": 0, "MAX": 1}
  ],
  "VJW_FLASH": ["hit"],
  "VJW_CLOCK": {"travel": [[0.55,"velocity"], [0.85,"velocity","bass"], [2.4,"velocity","hats"]]}
}*/

uniform vec4 vjShape; // grille clock, bass and height, independent of trace travel

float noise1d(float x) {
    x = fract(.1031 * x);
    x *= x + 33.33;
    return fract(x * (x + x));
}

// Distances in fractions of the glyph pitch. Horizontal runs lay the digits on their sides.
float cipher(vec2 p, float code) {
    const int masks[10] = int[10](63, 6, 91, 79, 102, 109, 125, 7, 127, 111);
    int bits = masks[int(code * 10.)];
    int h = abs(p.y) < .158 ? 64 : (p.y < 0. ? 1 : 8);
    int v = p.x < 0. ? (p.y < 0. ? 32 : 16) : (p.y < 0. ? 2 : 4);
    vec2 d = abs(p);
    float bar = max(d.x - .137, min(d.y, abs(d.y - .316)));
    float leg = max(abs(d.x - .179), abs(d.y - .158) - .114);
    return min((bits & h) != 0 ? bar : .5, (bits & v) != 0 ? leg : .5);
}

float px;
float epoch;

float packet(float along, float side, float pitch, float id) {
    float salt = id * 17.4 + epoch;
    float s = along / pitch;
    float cell = floor(s);
    float group = noise1d(floor(cell * .22) + salt);
    float r = noise1d(cell + salt);
    float u = side / pitch;
    float v = fract(s) - .5;
    float aa = px / pitch;
    float d;
    if (group < .57 || pitch > 3.4) {
        float tick = floor(.76 * travel + 3. * r);
        d = cipher(vec2(u, v), noise1d(tick + 73. * r)) - .045;
    } else {
        d = max(abs(u) - .072, abs(v) - (.065 + .36 * r));
    }
    float core = 1. - smoothstep(-.48 * aa, .86 * aa, d);
    float afterglow = .38 * exp(-10. * max(0., d)) + .15 * exp(-3.6 * abs(u));
    float run = travel * (20. + 21. * noise1d(id)) + 53. * id;
    float tail = fract((run - along) / 68.);
    float head = smoothstep(.0, .042, tail) * exp(-5.2 * tail);
    float gaps = smoothstep(.06, .28, r + head) * smoothstep(.01, .14, group + head);
    return gaps * (.27 + .48 * group + 1.55 * head) * (core + afterglow);
}

// Each connection goes down or up, across the bus, then out to its second terminal.
// Shared coordinates form junctions. A single distance carries packets around both elbows.
float traces(vec2 p, float phase) {
    const vec4 terminals[17] = vec4[17](
        vec4(  8,-10, 24, 47), vec4( 17,  7, 39, 78), vec4( 24, 10, 46, 57),
        vec4( 39, 16, 69,  8), vec4( 31, 15, 55, 33), vec4( 39, 49, 62, 97),
        vec4( 46, 45, 59, 26), vec4( 55, 37, 72, 20), vec4( 59, 63, 79, 29),
        vec4( 69,  8, 92, 19), vec4( 79, 46, 87,  8), vec4( 87, 17,102, 44),
        vec4( 13, 22,  8, 99), vec4(131, 42,111, 58), vec4(111, 58,121, 70),
        vec4(121, 67, 97,100), vec4( 39, -4, 42, 96)
    );
    const vec2 bus[17] = vec2[17](
        vec2(10,1.4), vec2(22,2.3), vec2(45,1.1), vec2(57,1.65), vec2(33,1.25),
        vec2(78,2.1), vec2(39,1.2), vec2(26,1.85), vec2(63,1.3), vec2( 8,1.55),
        vec2(29,1.), vec2(17,2.9), vec2(52,2.65), vec2(42,4.3), vec2(61,1.85),
        vec2(70,2.8), vec2(74,4.1)
    );
    float ink = 0.;
    for (int i = 0; i < 17; ++i) {
        float id = float(i) + 1.;
        vec4 e = terminals[i];
        float bend = bus[i].x;
        float pitch = bus[i].y * glyphSize;
        vec3 len = vec3(bend - e.y, e.z - e.x, e.w - bend);
        // Empty terminal legs must still project onto a single point.
        vec3 dir = step(vec3(0.), len) * 2. - 1.;
        len = abs(len);
        vec3 pos = (vec3(p.y, p.x, p.y) - vec3(e.y, e.x, bend)) * dir;
        vec3 side = vec3(p.x, p.y, p.x) - vec3(e.x, bend, e.z);
        vec3 dist = max(abs(side), abs(pos - .5 * len) - .5 * len);
        float d = min(dist.x, min(dist.y, dist.z));
        if (d > 1.18 * pitch) continue;

        int k = d == dist.x ? 0 : (d == dist.y ? 1 : 2);
        float s = pos[k] + (k == 0 ? 0. : len.x) + (k == 2 ? len.y : 0.);
        float edge = abs(pos[k] - .5 * len[k]) - .5 * len[k];
        float cap = 1. - smoothstep(0., .24 * pitch, edge);
        float fade = .55 + .45 * sin(phase + 13.7 * id - .046 * s);
        ink += packet(s, side[k], pitch, id) * cap * (.18 + .91 * fade);
    }
    return ink;
}

// Stagger the returns and leave part of the bank open at the crown.
float pipes(vec2 p, float rise) {
    float span = p.x + 5.1 * sin(.077 * p.x) + 1.45 * cos(.193 * p.x) + 4.;
    float column = floor(span / 14.);
    float dx = mod(span, 14.) - 7.;
    float x = abs(dx);
    float key = noise1d(column * 7.4 + 23.);
    float valley = 32. * exp(-.18 * (column - 7.) * (column - 7.));
    float roof = valley + 36. * key + 4. * sin(2. * vjShape.x + column) - 19. - 8. * vjShape.y;
    float height = mix(109., roof, smoothstep(.0, .70 + .30 * key, rise));
    float y = height - p.y;
    float outer = abs(max(x - 5.46 - .8 * key, y));
    float inner = abs(max(x - 1.1 - key, y + 7. + 21. * key));
    if (column == 1. || column == 8.) inner = max(inner, 30. + y);
    if (column == 4. || column == 10.) outer = max(outer, min(dx + .8, 19. + y));
    float d = min(outer, inner);
    float line = 1. - smoothstep(.052, .115 + px, d);
    float glow = .39 * exp(-2.6 * d) + .095 * exp(-.42 * d);
    float f = smoothstep(-2., 32., p.y - height);
    float wires = (line + glow) * (.87 + .27 * key - .42 * f);
    if (column == 2. || column == 6.) wires *= 1. - smoothstep(57., 88., p.y);
    float stream = 91. - p.y + min(0., 4. - x);
    float code = packet(stream, x - 3.73, 1.96 * glyphSize, column + 34.);
    return wires + code * f * (.22 + .41 * key);
}

vec4 renderMain() {
    float t = mod(vjShape.x, 12.);
    float rise = smoothstep(5.2, 7.8, t) * (1. - smoothstep(8.8, 11.15, t));
    rise *= vjShape.z;
    // Rewire in the shadow of the grille. A new bank of ciphers arrives every two bars.
    float bank = floor((vjShape.x + 3.85) / 12.);
    epoch = floor(syn_BeatTime / 8.) * 37. + bank * 8.;
    vec2 p = vec2(_uv.x, 1. - _uv.y) * vec2(160., 90.);
    px = 90. / RENDERSIZE.y;
    vec2 q = p - vec2(80., 45.);
    if (mod(bank, 2.) > .5) q.x = -q.x;
    q *= .97 - .055 * bass + .045 * sin(.88 * TIME);
    q += vec2(80. - 12. * sin(TIME * .66), 45. + 4. * sin(TIME));
    q.x += 4. * sin(q.x * .059 + TIME * .87);
    q.y += 3. * sin(q.y * .094 - TIME * .59);
    float ink = traces(q, travel * 1.6) * (1. - smoothstep(.18, 1., rise));
    if (rise > 0.) ink += pipes(p, rise);
    float scan = .945 + .055 * sin(_xy.y * 2.85);
    float power = ink * scan * (1.14 + .47 * hit);
    vec3 tint = mix(Phosphor, vec3(1.), .55 * smoothstep(1., 2.45, power));
    return vec4(tint * min(1., power), 1.);
}
