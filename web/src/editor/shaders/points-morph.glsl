// Points morph (VeeJay Wizard, own, 2026). Credit: VeeJay Wizard, own work. 131 072 round points on a ring torus unroll
// into a wave sheet as `morph` runs 0 → 1 (drag it, or bind it in E), and 64 thin beams fan down from one point onto
// the shape. The sound moves the shape: the spectrum swells the tube around the ring and raises a ridge across the
// sheet, the bass swells the sheet's waves, the kicks rush it all on (iTime runs on the music). Every point keeps its
// light, so the bright lines are where the surface folds, seen edge on: the light comes from the shape, not the sound.
// Grammar: // @points N (mainPoint places point id 0..N-1), // @lines N (mainLine places the ends 2k and 2k + 1 of
// line k), #include <points> (the lattice, layouts, morph and id hash); the inputs yaw and pitch turn the camera.
// @common
uniform float morph;   // = 0.0
uniform float dotSize; // = 2.0
uniform vec3 tint;     // = vec3(0.25, 1.0, 0.4)
#include <points>
#include <rot>
// The spectrum as buffer A keeps it: x 0..1 runs from ≈ 47 Hz to 12 kHz in octaves; 0..1, smoothed.
float band(float x) { return texture(iChannel1, vec2(x, 0.5)).r; }
float loud(float x) { return smoothstep(0.35, 0.95, band(x)); } // the quiet floor cut off
// The shape's frame: tilted toward the eye (seen from about 25° above), swaying slowly.
vec3 world(vec3 p) {
    p.yz = rot2(-1.13 + 0.06 * sin(0.17 * iTime)) * p.yz;
    p.xz = rot2(0.3 * sin(0.05 * iTime)) * p.xz;
    return p + vec3(0.0, 0.1, -0.4);
}
// Cell q's place this frame, scene units: on the ring torus (morph 0) or the wave sheet (morph 1).
vec3 place(vec2 q) {
    float t = iTime, f = abs(2.0 * q.x - 1.0); // f: 0 on the ring's far side, 1 at the cut on its near side
    vec3 a = torusPoint(vec2(q.x - 0.25, q.y), 0.85, 0.1 + 0.14 * loud(0.9 * f)); // lows swell the far side, highs the near
    vec3 b = sheetPoint(q, vec2(3.6, 2.6));
    b.z = (0.05 + 0.2 * loud(0.05)) * sin(4.0 * b.x - 1.3 * t) * cos(3.0 * b.y + 0.9 * t) // the bass swells the waves
        + 0.3 * loud(min(abs(b.x) / 1.8, 1.0)) * exp(-6.0 * b.y * b.y);                  // the spectrum's ridge
    return world(morphPoints(a, b, morph, 0.5 * (1.0 - f))); // the ring opens at its cut first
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

// @points 131072
// @channel1 A
void mainPoint(in int id, in int count, out vec3 pos, out float size, out vec4 color) {
    vec2 uv = latticeUV(id, count);
    pos = place(vec2(uv.x, fract(uv.y + 0.03 * iTime))); // the points stream around the tube (across the sheet)
    float h = idHash(id);
    size = dotSize * (0.6 + 0.8 * h);
    color = vec4(mix(tint * (0.5 + h), vec3(1.0), 0.8 * pow(h, 12.0)), 0.3); // dim dust, a few white sparks
}

// @lines 128
// @channel1 A
void mainLine(in int id, in int count, out vec3 pos, out float width, out vec4 color) {
    bool top = id % 2 == 0;
    float u = (float(id / 2) + 0.5) / float(count / 2);
    pos = top ? world(vec3(0.0, 0.0, 0.9)) : place(vec2(u, 0.25)); // from above the ring's centre to the tube's top
    width = 1.0;
    color = vec4(mix(tint, vec3(1.0), 0.5), top ? 0.6 : 0.3);
}
