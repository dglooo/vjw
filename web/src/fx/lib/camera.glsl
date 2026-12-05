// #include <camera> (VeeJay Wizard, own, 2026). Credit: VeeJay Wizard; the cover fit after camera/xf.ts coverFit, the
// person's feather and the outline distance after scenes/camera.ts (native/camera, native/outline), the edge Sobel and
// Feldman's 3 x 3 operator (1968).
// For a pass of any kind (a // @points or // @lines pass too: nothing here needs a fragment stage) that reads
// `// @channelN camera` (the live picture) and `// @channelN mask` (the person, 0..1 in .r). Both arrive in the camera
// frame's space: row 0 is the frame's top, not mirrored, not cropped. So a stage place goes through camUV first, and the
// other functions take that frame uv `c`. With the camera off both channels read black (1 x 1); with the main UI's Video
// switch off only the picture does.
// camUV(cam, uv[, mirror]): the frame uv `c` under a stage uv (0..1, y up: fragCoord / iResolution.xy, or a point's place
// on the stage): the frame covers the target (the overflow cut equally from both sides, as the app's camera layer),
// upright, mirrored left to right as a webcam preview (mirror false: a clip as filmed). The frame's aspect is cam's size:
// pass the camera channel (the mask's own size, 256 x 144, fits a 16:9 camera only).
// ponytail: no uniform carries the app's cam.xf (gl/live.ts), so a clip shows mirrored unless the code passes false, and
// with the Video switch off (cam black, 1 x 1) the fit takes a square frame; a `uniform vec4` with cam.xf fixes both.
vec2 camUV(sampler2D cam, vec2 uv, bool mirror) {
    vec2 s = vec2(textureSize(cam, 0)), r = iResolution.xy;
    vec2 c = 0.5 + (vec2(uv.x, 1.0 - uv.y) - 0.5) * r / s / max(r.x / s.x, r.y / s.y); // × the share of the frame seen
    return mirror ? vec2(1.0 - c.x, c.y) : c;
}
vec2 camUV(sampler2D cam, vec2 uv) {
    return camUV(cam, uv, true);
}
// camPerson(mask, c): the person at c, 0..1: the mask's .5 edge feathered as the app's camera layer (smoothstep
// .35-.65). The cut-out: texture(cam, c).rgb * camPerson(mask, c); the room: × (1.0 - camPerson(mask, c)).
float camPerson(sampler2D mask, vec2 c) {
    return smoothstep(0.35, 0.65, texture(mask, c).r);
}
// camSobel(cam, c): the picture's edge at c: the length of the 3 x 3 Sobel gradient of its Rec. 709 luma, taps one texel
// apart. About 0 on a flat area, 4 across a black-to-white step; a camera picture's clear edges read about 0.3-1.
float camSobel(sampler2D cam, vec2 c) {
    vec2 t = 1.0 / vec2(textureSize(cam, 0)), g = vec2(0.0);
    for (int i = 0; i < 9; i++) {
        vec2 o = vec2(i % 3 - 1, i / 3 - 1); // the tap, -1..1 texels on each axis
        g += dot(texture(cam, c + o * t).rgb, vec3(0.2126, 0.7152, 0.0722)) * o * (2.0 - abs(o.yx)); // 1 2 1 across
    }
    return length(g);
}
// camOutline(mask, c): the distance in px of this pass's target from c to the person's outline (the mask's .5 line), as
// native/outline's: 0 on the line, rising both ways; 1e6 where the mask is flat (no person, or the camera off). A line w
// px wide: clamp(0.5 * w + 0.5 - d, 0.0, 1.0); a halo: exp(-d / k).
// ponytail: the px scale takes the mask's aspect for the frame's (exact for a 16:9 camera: the selfie mask is 256 x 144);
// a 4:3 camera stretches d by up to 1.33 on one axis. The cam.xf uniform above would make it exact.
float camOutline(sampler2D mask, vec2 c) {
    vec2 s = vec2(textureSize(mask, 0)), r = iResolution.xy, t = 1.0 / s;
    vec2 g = vec2(texture(mask, c + vec2(t.x, 0.0)).r - texture(mask, c - vec2(t.x, 0.0)).r,
                  texture(mask, c + vec2(0.0, t.y)).r - texture(mask, c - vec2(0.0, t.y)).r);
    float n = length(g) / (2.0 * max(r.x / s.x, r.y / s.y)); // the gradient per px: the cover's px per mask texel
    return n > 1e-6 ? abs(texture(mask, c).r - 0.5) / n : 1e6;
}
