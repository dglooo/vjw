// #include <raymarch> (VeeJay Wizard, own, 2026). Credit: VeeJay Wizard; sphere tracing after John C. Hart (1996), the
// tetrahedron normal after Inigo Quilez (https://iquilezles.org/articles/normalsSDF/, MIT), rewritten.
// Write float map(vec3 p), the scene's signed distance (an <sdf> bound, for one), anywhere in your code: this file
// declares it. MARCH_STEPS (100: the guide's budget) and MARCH_FAR (50.0) change when #defined above the #include.
float map(vec3 p);
#ifndef MARCH_STEPS
#define MARCH_STEPS 100
#endif
#ifndef MARCH_FAR
#define MARCH_FAR 50.0
#endif
// raymarch(ro, rd): the distance from ro along the unit direction rd to the surface map() = 0, or -1.0 for a miss.
float raymarch(vec3 ro, vec3 rd) {
    float t = 0.0;
    for (int i = 0; i < MARCH_STEPS; i++) {
        float d = map(ro + rd * t);
        if (d < 0.001 * (1.0 + t)) return t;
        t += d;
        if (t > MARCH_FAR) break;
    }
    return -1.0;
}
// raymarchNormal(p): the unit surface normal at p, from 4 map() calls.
vec3 raymarchNormal(vec3 p) {
    const vec2 k = vec2(1.0, -1.0);
    const float h = 0.001;
    return normalize(k.xyy * map(p + k.xyy * h) + k.yyx * map(p + k.yyx * h) + k.yxy * map(p + k.yxy * h) + k.xxx * map(p + k.xxx * h));
}
