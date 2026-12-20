// VeeJay Wizard, 2026
/*{
    "CREDIT": "VeeJay Wizard",
    "DESCRIPTION": "A flight between suspended towers and skybridges. Glow sends light down the facades and widens the lens. Layer speed drives the flight.",
    "ISFVSN": "2",
    "CATEGORIES": ["Geometry"],
    "INPUTS": [
        { "NAME": "glow", "LABEL": "Glow", "TYPE": "float", "DEFAULT": 0.6, "MIN": 0, "MAX": 3 },
        { "NAME": "sway", "LABEL": "Sway", "TYPE": "float", "DEFAULT": 0.5, "MIN": 0, "MAX": 1 },
        { "NAME": "hue", "LABEL": "Hue", "TYPE": "float", "DEFAULT": 0.55, "MIN": 0, "MAX": 1 }
    ],
    "VJW_BIND": {
        "glow": { "source": "bass", "amount": 1, "attack": 0.02, "release": 0.25, "min": 0.3, "max": 2 }
    }
}*/

vec3 palette(float t) { return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67))); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

vec3 variation(float id) {
    vec3 p = fract(id * vec3(0.1873, 0.2317, 0.1499));
    return fract((p + 1.0) * (11.71 * p.zxy + 4.31 * p.yzx));
}

struct Hit {
    float depth;
    vec3 local;
    vec3 size;
};

// Exact slabs, with z measured from the start of this city block.
void blockHit(vec3 eye, vec3 ray, vec3 inv, vec3 center, vec3 size, inout Hit hit) {
    vec3 t = (center - eye) * inv;
    vec3 width = size * abs(inv);
    vec3 a = t - width, b = t + width;
    float entry = max(max(a.x, a.y), a.z);
    if (entry > 0.0 && entry < hit.depth && entry < min(min(b.x, b.y), b.z)) {
        hit = Hit(entry, eye + entry * ray - center, size);
    }
}

Hit traceCity(vec3 eye, vec3 ray) {
    // Each ray can only reach the bank it's heading towards. Bridges span both.
    float bank = ray.x < 0.0 ? -1.0 : 1.0;
    eye.x *= bank;
    ray.x = max(abs(ray.x), 0.00001);
    if (abs(ray.y) < 0.00001) ray.y = 0.00001;
    vec3 inv = 1.0 / ray;
    Hit hit = Hit(176.0, vec3(0.0), vec3(0.0));
    float start = floor(eye.z / 16.0);
    eye.z = mod(eye.z, 16.0);
    for (int i = 0; i < 12; ++i) {
        float id = start + float(i);
        vec3 r = variation(id + bank * 41.0);
        vec3 s = variation(id - bank * 23.0);
        float x = 7.5 + 6.0 * r.x;
        float y = s.y < 0.5 ? -1.0 : 1.0;
        float z = 6.0 + 4.0 * r.z;

        // Distant skyline, tower spine and the inhabited cantilever at its tip.
        blockHit(eye, ray, inv, vec3(25.0 + 9.0*s.x, 0.0, 8.0),
                 vec3(6.0, 14.0 + 21.0*s.z, 6.6), hit);
        blockHit(eye, ray, inv, vec3(x + 4.0, y * 10.0, z),
                 vec3(4.0, 8.0 + 11.0*r.y, 3.1 + 2.6*s.x), hit);
        blockHit(eye, ray, inv, vec3(x, y * (4.6 - 10.0*r.y), z),
                 vec3(1.4 + 2.5*s.z, 1.2 + 2.9*s.x, 2.3 + 3.4*r.z), hit);
        blockHit(eye, ray, inv, vec3(x - 0.4, y * 9.0, z - 1.8),
                 vec3(0.48, 8.0 + 9.0*r.y, 0.58), hit);
        if (mod(id, 3.0) < 1.0) {
            float h = mod(id, 6.0) < 1.0 ? -6.5 : 5.3;
            blockHit(eye, ray, inv, vec3(0.0, h, 8.0), vec3(24.0, 0.68, 1.75), hit);
        }
        eye.z -= 16.0;
        if (hit.depth <= -eye.z * inv.z) break;
    }
    return hit;
}

vec3 facade(Hit hit, vec3 ray, vec3 tint) {
    vec3 margin = hit.size - abs(hit.local);
    bool side = margin.x < min(margin.y, margin.z);
    bool deck = margin.y < min(margin.x, margin.z);
    vec2 uv = side ? hit.local.zy : deck ? hit.local.xz : hit.local.xy;
    vec2 ends = side ? margin.zy : deck ? margin.xz : margin.xy;
    float facing = side ? abs(ray.x) : deck ? abs(ray.y) : ray.z;
    float pixel = hit.depth / (RENDERSIZE.y * max(0.05, facing));
    vec2 bay = uv / vec2(0.48, 0.61);
    vec2 pane = abs(fract(bay) - 0.5);
    float floorId = floor(bay.y) + 71.0 * hit.size.z;
    vec3 row = variation(floorId);
    vec3 room = variation(floor(bay.x) + 173.0 * row.z);
    float light = side ? 0.115 : deck && ray.y < 0.0 ? 0.19 : 0.026;
    vec3 col = (0.27 + 0.73*tint) * light * (0.68 + 0.32 * room.x);

    // Punched windows in dark concrete, kept in clusters across a floor.
    float mask = max(pane.x - 0.34, pane.y - 0.135);
    float window = 1.0 - smoothstep(-pixel, pixel, mask);
    float detail = 1.0 - smoothstep(0.12, 0.55, pixel);
    if (!deck) {
        float occupied = step(0.58, row.x) * step(0.32, room.y);
        vec3 lamp = row.y < 0.42 ? vec3(1.0, 0.49, 0.17) : 0.25 + tint;
        col += lamp * (0.28 + 0.6 * room.z) * occupied * mix(0.07, window, detail);
    }
    // A moving reflection runs along the inset edge strips.
    float trim = min(ends.x, ends.y);
    float line = 1.0 - smoothstep(0.02, 0.045 + pixel, abs(trim - 0.135));
    float chase = fract((uv.y + uv.x) * 0.13 - TIME * 0.68 - glow * 0.27);
    float glint = exp(-13.0 * abs(chase - 0.5));
    col += tint * (0.19 + glint) * line / (1.0 + pixel * 8.0);
    return col;
}

void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * RENDERSIZE) / RENDERSIZE.y;
    vec3 eye = vec3(sway * 1.5 * sin(TIME * 0.37), sway * sin(TIME * 0.29 + 1.0), TIME * 9.0);
    vec3 ray = vec3(uv, 0.99 - 0.046 * glow);
    ray.xy = rot(sway * 0.21 * sin(TIME * 0.43)) * ray.xy;
    ray.xz = rot(sway * 0.145 * sin(TIME * 0.33)) * ray.xz;
    ray.yz = rot(sway * 0.072 * cos(TIME * 0.27)) * ray.yz;
    ray /= max(0.1, ray.z);

    Hit hit = traceCity(eye, ray);
    vec3 tint = 0.13 + 0.87 * palette(hue);
    vec3 col = hit.depth < 176.0 ? facade(hit, ray, tint) : vec3(0.0);
    float sun = length(ray.xy);
    float veil = exp(-5.3 * sun);
    vec3 sky = (0.16 + 0.65 * tint) * smoothstep(-0.62, 0.45, ray.y);
    sky += vec3(1.0, 0.54, 0.28) * veil;
    float level = eye.y + ray.y * hit.depth + 6.0 + 1.7 * sin(TIME * 0.44 + ray.x * 4.0);
    float mist = exp(-0.155 * abs(level));
    sky += tint * (0.28 * mist + 0.09);
    float fog = min(1.0, hit.depth * (0.005 + 0.004 * mist) + smoothstep(120.0, 176.0, hit.depth));
    col = mix(col, sky, fog);
    col += vec3(1.0, 0.71, 0.49) * (1.0 - smoothstep(0.022, 0.026, sun)) * smoothstep(120.0, 176.0, hit.depth);
    gl_FragColor = vec4(1.0 - exp(-1.7 * col), 1.0);
}
