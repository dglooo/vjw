// Feedback trails (VeeJay Wizard, own, 2026). Credit: VeeJay Wizard, own work. Two passes: buffer A keeps its last
// frame in half floats, drifts it along a curl-noise flow and fades it; six comets draw on top. The kicks rush the comets
// (iTime runs on the music) and the bass stirs the flow. The light stays: a comet lays down the same light every frame
// however fast it flies, and a curl flow never gathers it. The image rolls the bright overlaps off with <tone>.
// Grammar: // @common (text every pass gets), // @buffer A (a pass that draws into buffer A), // @channel1 A (that pass
// reads A's last frame on iChannel1; iChannel0 stays the sound), // @image (the picture), #include <name> (fx/lib).
// @common
uniform float fade;  // = 0.025
uniform float swirl; // = 1.0
uniform vec3 tint;   // = vec3(0.3, 0.8, 1.0)

// @buffer A
// @channel1 A
#include <noise>
#include <line>
// Comet k's place at time t, px: a Lissajous loop of its own pace and phase.
vec2 comet(float k, float t) {
    float a = t * (0.3 + 0.05 * k) + 2.4 * k;
    return 0.5 * iResolution.xy + iResolution.y * vec2(0.62 * sin(a), 0.36 * sin(1.6 * a + 1.7 * k));
}
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    float bass = texture(iChannel0, vec2(0.004, 0.25)).r; // ≈ 50–100 Hz, 0..1
    vec3 g;
    snoise(vec3(2.5 * fragCoord / iResolution.y, 0.1 * iTime), g);
    vec2 flow = vec2(g.y, -g.x) * swirl * (0.5 + 1.5 * bass); // px a frame
    vec3 col = texture(iChannel1, (fragCoord - flow) / iResolution.xy).rgb * (1.0 - max(fade, 0.002));
    float w = 0.009 * iResolution.y; // a comet's width, px
    for (int i = 0; i < 6; i++) {
        float k = float(i);
        vec2 a = comet(k, iTime - iTimeDelta), b = comet(k, iTime);
        vec3 hue = mix(tint, tint.bgr, k / 5.0); // the tint, then its mirror (cyan to amber)
        col += 3.0 * hue * lineAA(fragCoord, a, b, w) * w / max(length(b - a), w); // the same light a frame
    }
    fragColor = vec4(col, 1.0);
}

// @image
// @channel0 A
#include <tone>
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec3 col = texture(iChannel0, fragCoord / iResolution.xy).rgb;
    fragColor = vec4(PBRNeutralToneMapping(max(col, 0.0)), 1.0);
}
