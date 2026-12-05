// Multipass (VeeJay Wizard, own, 2026). Credit: VeeJay Wizard, own work. A starting point for a shader of several
// passes. Buffer A keeps its last frame: it reads it back on iChannel1 a little zoomed and turned, fades it, and draws a
// ring on top, so the old rings stream out as a tunnel. The spectrum bends the ring (the bass at the right, the highs at
// the left) and the kicks speed it all up (iTime runs on the music); the ring's light stays the same, so the sound moves
// the shape, not the brightness. The image shows A with <tone>. Grammar: // @common (text every pass gets), // @buffer
// A-D (a pass that draws into that buffer, which keeps its last frame), // @channelN <source> (what that pass's iChannelN
// reads: the pickers above the field write it), // @image (the picture), #include <name> (fx/lib).
// @common
uniform float fade; // = 0.04
uniform float zoom; // = 1.0
uniform vec3 tint;  // = vec3(0.25, 0.75, 1.0)

// @buffer A
// @channel1 A
#include <rot>
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 c = 0.5 * iResolution.xy, p = fragCoord - c;
    vec2 last = rot2(0.002 + 0.002 * sin(0.3 * iTime)) * p / (1.0 + 0.008 * zoom) + c; // where this light was a frame ago
    vec3 col = texture(iChannel1, last / iResolution.xy).rgb * (1.0 - fade);
    float x = abs(atan(p.y, p.x)) / 3.1415927;                         // 0 at the right, 1 at the left
    float spec = texture(iChannel0, vec2(exp2(8.0 * x) / 512.0, 0.25)).r; // ≈ 47 Hz to 12 kHz in octaves, 0..1
    float k = 1.0 + 0.35 * spec, r = 0.22 * iResolution.y * k;           // the ring's radius, px
    float ring = 0.5 / k * smoothstep(0.006 * iResolution.y, 0.0, abs(length(p) - r)); // a wider ring, as much light
    col += mix(tint, tint.bgr, 0.5 + 0.5 * sin(0.5 * iTime)) * ring;  // the tint, then its mirror
    fragColor = vec4(col, 1.0);
}

// @image
// @channel0 A
#include <tone>
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec3 col = texture(iChannel0, fragCoord / iResolution.xy).rgb;
    fragColor = vec4(PBRNeutralToneMapping(max(col, 0.0)), 1.0);
}
