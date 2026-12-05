// Reaction diffusion (VeeJay Wizard, own, 2026). Credit: VeeJay Wizard, own work; the Gray-Scott model (Pearson 1993)
// with Karl Sims' rates, as own/reaction-diffusion.fs runs it. Four buffers on a 640 x 360 grid take one Gray-Scott step
// each, so the field steps four times a frame: A reads D's last frame, B reads A's new one, C reads B, D reads C. Three
// brushes wipe the field and the pattern regrows behind them; the kicks rush them (iTime runs on the music), the bass
// swings them wider and widens them. The image colours the second chemical along a cosine
// ramp, lit by its own relief: no level drives the light. The grid covers the stage, cropped, never stretched.
// @common
uniform float feed; // = 0.0545
uniform float kill; // = 0.0625
// One Gray-Scott step of the field in s (r: the first chemical, g: the second) at fragCoord, on the 3 x 3 Laplacian
// (.05 corners, .2 sides, -1 the centre); the rates 1 and .5 with a time step of 1 stay stable on it.
vec4 grayScott(sampler2D s, vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy, e = vec2(1.0 / iResolution.x, 0.0), f = vec2(0.0, 1.0 / iResolution.y);
    vec2 c = texture(s, uv).rg;
    vec2 lap = 0.2 * (texture(s, uv + e).rg + texture(s, uv - e).rg + texture(s, uv + f).rg + texture(s, uv - f).rg)
             + 0.05 * (texture(s, uv + e + f).rg + texture(s, uv + e - f).rg + texture(s, uv - e + f).rg + texture(s, uv - e - f).rg) - c;
    float abb = c.x * c.y * c.y;
    c += vec2(lap.x - abb + feed * (1.0 - c.x), 0.5 * lap.y + abb - (kill + feed) * c.y);
    return vec4(clamp(c, 0.0, 1.0), 0.0, 1.0);
}

// @buffer A 640x360
// @channel1 D
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    // frame 0: a fresh field with blobs of the second chemical where the noise (iChannel2) peaks
    vec4 s = iFrame == 0 ? vec4(1.0, 0.5 * step(0.75, texture(iChannel2, fragCoord / 1024.0).r), 0.0, 1.0) : grayScott(iChannel1, fragCoord);
    float bass = texture(iChannel0, vec2(0.004, 0.25)).r, r = 6.0 + 8.0 * bass; // ≈ 50–100 Hz, 0..1; a brush's radius
    for (int i = 0; i < 3; i++) { // the brushes wipe the field back to fresh; the pattern regrows behind them
        float k = float(i), a = 0.4 * iTime + 2.1 * k;
        vec2 at = 0.5 * iResolution.xy + iResolution.y * (0.22 + 0.12 * bass) * vec2(1.5 * sin(a + k), sin(1.3 * a));
        s = mix(s, vec4(1.0, 0.0, 0.0, 1.0), smoothstep(r, r - 2.0, length(fragCoord - at)));
    }
    fragColor = s;
}
// @buffer B 640x360
// @channel1 A
void mainImage(out vec4 fragColor, in vec2 fragCoord) { fragColor = grayScott(iChannel1, fragCoord); }
// @buffer C 640x360
// @channel1 B
void mainImage(out vec4 fragColor, in vec2 fragCoord) { fragColor = grayScott(iChannel1, fragCoord); }
// @buffer D 640x360
// @channel1 C
void mainImage(out vec4 fragColor, in vec2 fragCoord) { fragColor = grayScott(iChannel1, fragCoord); }

// @image
// @channel1 D
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy, t = 1.0 / vec2(textureSize(iChannel1, 0));
    float a = iResolution.x / iResolution.y * 9.0 / 16.0; // the stage's aspect against the grid's
    uv = 0.5 + (uv - 0.5) * (a < 1.0 ? vec2(a, 1.0) : vec2(1.0, 1.0 / a));
    float b = texture(iChannel1, uv).g;
    vec2 g = vec2(texture(iChannel1, uv + vec2(t.x, 0.0)).g - texture(iChannel1, uv - vec2(t.x, 0.0)).g,
                  texture(iChannel1, uv + vec2(0.0, t.y)).g - texture(iChannel1, uv - vec2(0.0, t.y)).g);
    float lit = 0.6 + 0.4 * dot(normalize(vec3(-6.0 * g, 1.0)), normalize(vec3(-0.5, 0.6, 1.0)));
    vec3 ramp = 0.5 + 0.5 * cos(6.2832 * (2.5 * b + vec3(0.0, 0.33, 0.67)));
    fragColor = vec4(ramp * lit * smoothstep(0.02, 0.2, b), 1.0);
}
