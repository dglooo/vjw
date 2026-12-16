// #include <points> (VeeJay Wizard, own, 2026). Credit: VeeJay Wizard; the index-stable morph after scenes/creatures.ts
// (each point keeps its own cell in every layout, the change staggered as shapes.ts stagger), the id hash pcg_hash after
// Jarzynski & Olano 2020, "Hash Functions for GPU Rendering", JCGT 9(3) (https://jcgt.org/published/0009/03/02/).
// For a // @points or // @lines pass: an id → its lattice cell uv → a point on a layout, in scene units (at yaw 0, pitch 0
// the z = 0 plane spans y -1..1 and x ±aspect; +z comes toward the eye). Every layout is centred on the origin with u
// running around it (or along x) and v across, so two layouts of one uv morph cell to cell.
// latticeUV(id, count[, cols]): the id's cell, u and v 0..1. u steps across `cols` columns (by default about
// sqrt(2 × count): twice as many around as across); v rises with the id, so the rows wind as one helix and any count
// fills the lattice without a gap.
vec2 latticeUV(int id, int count, int cols) {
    return vec2((float(id % cols) + 0.5) / float(cols), (float(id) + 0.5) / float(count));
}
vec2 latticeUV(int id, int count) {
    return latticeUV(id, count, max(1, int(sqrt(2.0 * float(count)) + 0.5)));
}
// sheetPoint(uv, size): a flat sheet size.x wide and size.y tall in the z = 0 plane, u along x, v along y.
vec3 sheetPoint(vec2 uv, vec2 size) {
    return vec3((uv - 0.5) * size, 0.0);
}
// torusPoint(uv, R, r): a ring torus about the z axis: u around the ring (radius R, from +x counter-clockwise), v around
// the tube (radius r, from the ring's outer edge toward +z).
vec3 torusPoint(vec2 uv, float R, float r) {
    vec2 a = 6.2831853 * uv;
    return vec3((R + r * cos(a.y)) * vec2(cos(a.x), sin(a.x)), r * sin(a.y));
}
// spherePoint(uv, r): a sphere of radius r about the z axis: u around it (from +x), v from the pole at -z to the pole at
// +z in rows of equal area, so the points spread evenly.
vec3 spherePoint(vec2 uv, float r) {
    float z = 2.0 * uv.y - 1.0, a = 6.2831853 * uv.x;
    return r * vec3(sqrt(max(1.0 - z * z, 0.0)) * vec2(cos(a), sin(a)), z);
}
// shellPoint(uv, r, lobes, depth): that sphere with `lobes` lobes around its axis (a whole number, as 5.0), each `depth`
// deep (0..1; 0 = the sphere), fading out at the poles: a seed pod, or a flower seen down its axis.
vec3 shellPoint(vec2 uv, float r, float lobes, float depth) {
    float z = 2.0 * uv.y - 1.0;
    return spherePoint(uv, r) * (1.0 + depth * cos(6.2831853 * lobes * uv.x) * (1.0 - z * z));
}
// morphPoints(a, b, mix, t): the point between its place a (mix 0) and its place b (mix 1), two layouts of one uv. It
// moves while mix runs from t to 1, eased (smoothstep), and lands with every other point: a t of its own (0..1: its v,
// abs(2u - 1), idHash(id), scaled down so the last still get a share of the run) sweeps the change through the shape;
// t 0 for every point is one rigid morph.
vec3 morphPoints(vec3 a, vec3 b, float m, float t) {
    float x = clamp((m - t) / max(1.0 - t, 1e-4), 0.0, 1.0);
    return mix(a, b, x * x * (3.0 - 2.0 * x));
}
// idHash(id): a value 0..1 (24 bits) of its own for each id, the same every frame: a point's size, shade or phase. More
// values for one id: idHash(4 * id + k), k 0..3.
float idHash(int id) {
    uint n = uint(id) * 747796405u + 2891336453u;
    n = ((n >> ((n >> 28u) + 4u)) ^ n) * 277803737u;
    return float(((n >> 22u) ^ n) >> 8u) * (1.0 / 16777216.0);
}
// The camera's points (tracking P7 rev 2), for a pass that reads `// @channelN hands` and/or `// @channelN face`: float
// textures read texel by texel (texelFetch, no filtering). A point's texel: xy its camera frame uv (camera.glsl's `c`:
// y down, not mirrored), z the model's depth, a = its slot's `on` (0..1; 0 off or lost, so × a makes it vanish). With
// the points off the point rows read 0 and the edge rows stay valid: every fetch is in range.
// ptHand(hands, side, i): point i (0..20: 0 the wrist, 4 8 12 16 20 the tips) of hand `side` (0 left, 1 right).
vec4 ptHand(sampler2D hands, int side, int i) {
    return texelFetch(hands, ivec2(i, side), 0);
}
// ptFace(face, i): face point i (0..477).
vec4 ptFace(sampler2D face, int i) {
    return texelFetch(face, ivec2(i, 0), 0);
}
// ptEdge(tex, row, e): the two point indices of edge e. `row` = the first edge row: hands 2 (21 edges), face 1 (2556
// edges, 1024 a row: column e % 1024, row 1 + e / 1024).
ivec2 ptEdge(sampler2D tex, int row, int e) {
    return ivec2(texelFetch(tex, ivec2(e % 1024, row + e / 1024), 0).xy);
}
// ptStage(c): the stage uv (0..1, y up) of a camera frame uv c: camUV's inverse (camera.glsl, mirror included), so a
// point lands on the picture camUV draws. iCamXf reads 0 before the camera's first frame: then a finite place, never
// NaN (NaN × 0 is NaN). The guard: camera.glsl declares iCamXf too, and a pass may include both.
#ifndef VJW_CAM_XF
#define VJW_CAM_XF
uniform vec4 iCamXf;
#endif
vec2 ptStage(vec2 c) {
    vec2 s = (c - iCamXf.zw) / mix(vec2(1.0), iCamXf.xy, notEqual(iCamXf.xy, vec2(0.0)));
    return vec2(s.x, 1.0 - s.y);
}
