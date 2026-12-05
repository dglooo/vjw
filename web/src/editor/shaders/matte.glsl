// Matte (VeeJay Wizard, own, 2026). Credit: VeeJay Wizard, own work. A shader as a matte: `// @image alpha` keeps the
// alpha this code writes, and under blend mask (E: this layer's blend) that alpha multiplies everything drawn under the
// layer, so the layers below show only inside the shape: a rose of petals turning inside a dashed ring. Alone, as here,
// the layer blends normal and shows the shape in its own neon. The kicks turn it on (iTime runs on the music) and the
// bass curls the petals: the sound moves the shape, while its area, and so the light it lets through, stays.
// Grammar: // @image alpha (the picture keeps its alpha, straight: 0 where the shape is not).
// @image alpha
uniform float petals;  // = 6.0
uniform float feather; // = 1.0
uniform vec3 tint;     // = vec3(1.0, 0.25, 0.6)

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 p = (2.0 * fragCoord - iResolution.xy) / iResolution.y; // -1..1 on the short side
    float r = length(p), a = atan(p.y, p.x), t = 0.2 * iTime;
    float bass = texture(iChannel0, vec2(0.004, 0.25)).r; // ≈ 50–100 Hz, 0..1
    float n = max(1.0, floor(petals + 0.5));
    float tw = a - t + (0.4 + 1.2 * bass) * r * r;                          // the petals curl outward with the bass
    float rho = 0.16 + 0.56 * pow(abs(cos(0.5 * n * tw)), 0.8);              // the rose's edge at this angle
    float px = 2.0 / iResolution.y, aa = max(feather, 0.5) * px;             // one px; the smooth edge
    float rose = (1.0 - smoothstep(-aa, aa, r - rho)) * smoothstep(0.07 - aa, 0.07 + aa, r); // with a hole at its heart
    float dash = smoothstep(-0.2, 0.2, sin(24.0 * (a + 0.5 * t)));          // 24 dashes turning the other way
    float ring = (1.0 - smoothstep(-aa, aa, abs(r - 0.86) - 0.03)) * mix(0.25, 1.0, dash);
    float alpha = max(rose, ring);
    vec3 neon = mix(tint, tint.gbr, 0.5 + 0.5 * sin(2.0 * a + t)) * (0.45 + 0.55 * smoothstep(0.1, 0.7, r / rho));
    vec3 col = mix(neon, mix(tint, vec3(1.0), 0.6), step(rose, ring));      // the ring paler than the rose
    fragColor = vec4(col, alpha);
}
