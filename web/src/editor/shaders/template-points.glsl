// GPU particle scene (VeeJay Wizard, own, 2026). Credit: VeeJay Wizard, own work. A starting point for a scene of
// points: 65 536 points on a seed pod (a sphere with five lobes) that turns slowly. The bass deepens the lobes and a
// ripple climbs the pod, faster on the kicks (iTime runs on the music): the sound moves the shape, every point keeps its
// light, and the bright seams are where the shell folds, seen edge on. Grammar: // @points N (mainPoint places point id
// 0..N-1 every frame, in scene units: y -1..1 up the stage, +z toward the eye), #include <points> (latticeUV; the
// layouts spherePoint, torusPoint, shellPoint, sheetPoint; morphPoints; idHash); the sliders yaw and pitch turn the
// camera. More: // @lines N (mainLine), buffers for state (// @buffer A 256x256 f32, read with texelFetch).
// @points 65536
#include <points>
#include <rot>
uniform float dotSize; // = 2.0
uniform vec3 tint;     // = vec3(1.0, 0.55, 0.2)
void mainPoint(in int id, in int count, out vec3 pos, out float size, out vec4 color) {
    vec2 uv = latticeUV(id, count);
    float bass = texture(iChannel0, vec2(0.004, 0.25)).r;      // ≈ 50–100 Hz, 0..1
    float r = 0.62 + 0.025 * sin(18.0 * uv.y - 2.0 * iTime);   // the ripple
    pos = shellPoint(uv, r, 5.0, 0.12 + 0.25 * bass);
    pos.xy = rot2(0.15 * iTime) * pos.xy;                       // the pod turns about its axis
    pos.yz = rot2(-1.05) * pos.yz;                              // its axis tipped toward the eye
    float h = idHash(id);
    size = dotSize * (0.6 + 0.8 * h);
    color = vec4(mix(tint, vec3(1.0), 0.7 * pow(h, 10.0)), 0.3); // dim dust, a few white sparks
}
