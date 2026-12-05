// Reflection (VeeJay Wizard, own, 2026). Credit: VeeJay Wizard, own work. A glossy water floor under a horizon: below
// it the stage shows what the layers under this one drew, mirrored about the horizon and rippled; above it they pass
// through. Put it on the top layer of a scene (E: add a layer, this shader as its generator, blend normal). Alone on
// the bottom layer, as here, nothing is below it (black), so its own low sun and horizon haze stand in; they hide behind
// whatever the layers below draw (sun 0 turns them off). The bass swells the ripples and the kicks rush them on (iTime
// runs on the music): the sound moves the water, never the light.
// Grammar: // @image (the picture), // @channel1 below (iChannel1 reads everything drawn under this layer).
// @image
// @channel1 below
uniform float horizon; // = 0.36
uniform float gloss;   // = 0.75
uniform float ripple;  // = 1.0
uniform float sun;     // = 1.0
uniform float grid;    // = 0.4
uniform vec3 tint;     // = vec3(0.35, 0.55, 1.0)

// p: stage point in height units, x from the centre, y up from the horizon.
vec2 uvOf(vec2 p) { return vec2(p.x * iResolution.y / iResolution.x + 0.5, p.y + horizon); }
// The stand-in sky's light: a low sun with slits drifting down, its halo, the haze and line along the horizon.
vec3 skyLight(vec2 p) {
    vec2 c = vec2(0.0, 0.16);
    float R = 0.26, r = length(p - c), k = clamp((c.y - p.y) / R, 0.0, 1.0);
    float slit = step(0.85 * k, fract(26.0 * p.y + 0.35 * iTime)); // gaps widen toward its foot
    vec3 disk = mix(vec3(1.0, 0.2, 0.55), vec3(1.0, 0.78, 0.3), smoothstep(c.y - R, c.y + R, p.y)) * (1.0 - smoothstep(R - 0.003, R, r)) * slit;
    vec3 halo = vec3(1.0, 0.3, 0.5) * 0.22 * exp(-4.0 * max(r - R, 0.0));
    vec3 haze = vec3(0.85, 0.3, 0.75) * (0.3 * exp(-12.0 * abs(p.y)) + 0.5 * exp(-600.0 * abs(p.y)));
    return (disk + halo + haze) * step(0.0, p.y);
}
// What the floor mirrors at p: the layers below, and the stand-in sky behind them (it shows where they are dark).
vec3 picture(vec2 p) {
    vec3 b = texture(iChannel1, uvOf(p)).rgb;
    return b + sun * skyLight(p) * (1.0 - smoothstep(0.02, 0.3, dot(b, vec3(0.2126, 0.7152, 0.0722))));
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 p = (fragCoord - vec2(0.5 * iResolution.x, horizon * iResolution.y)) / iResolution.y;
    float d = max(-p.y, 0.003), z = 0.3 / d; // depth under the horizon; the floor's distance
    vec2 f = vec2(p.x * z, z), fw = fwidth(0.5 * f); // floor coordinates; their px step (before any branch)
    if (p.y >= 0.0) {
        fragColor = vec4(picture(p), 1.0);
        return;
    }
    float bass = texture(iChannel0, vec2(0.004, 0.25)).r; // ≈ 50–100 Hz, 0..1
    vec2 g = vec2(0.6, 1.0) * cos(dot(f, vec2(0.6, 1.0)) * 4.0 - 2.1 * iTime)
           + vec2(-0.8, 0.5) * cos(dot(f, vec2(-0.8, 0.5)) * 6.5 - 2.7 * iTime + 1.3)
           + vec2(0.15, 1.0) * 0.6 * cos(dot(f, vec2(0.15, 1.0)) * 11.0 - 3.4 * iTime + 4.0); // the ripples' slope
    vec2 q = vec2(p.x, d) + g * ripple * (0.3 + 0.7 * bass) * 0.018 * (0.15 + d); // the mirrored point, rippled
    float fresnel = mix(1.0, 0.45, smoothstep(0.0, 0.35, d)); // grazing near the horizon: a mirror
    vec3 water = picture(q) * mix(vec3(1.0), tint, 0.3) + tint * 0.03;
    vec3 col = mix(texture(iChannel1, uvOf(p)).rgb, water, clamp(gloss * fresnel, 0.0, 1.0));
    vec2 cell = abs(fract(vec2(0.5 * f.x, 0.5 * f.y + 0.25 * iTime)) - 0.5) / max(fw, 1e-6); // px to the grid lines
    float line = 1.0 - smoothstep(0.5, 1.5, min(cell.x, cell.y));
    col += grid * tint * line * (1.0 - smoothstep(3.0, 9.0, z)) * 0.6; // fades out before the lines crowd at the horizon
    fragColor = vec4(col, 1.0);
}
