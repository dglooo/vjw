uniform sampler2D uStuff;
uniform vec2 uRes;
uniform vec4 uView;   // where the lens looks, how close, how it is rolled
uniform float uFit, uTime;
uniform vec4 uSun;    // middle, radius, how far the moon has come
uniform vec4 uRing[4]; // how far a blow has run, how strong it is
/** The place on a plane behind a pixel. Depth 1 is where he stands; the sun is far behind him. */
vec2 plane(vec2 at, float depth) {
    vec2 p = (at-.5*uRes)/(.5*uRes.y*uFit);
    float c = cos(uView.w), s = sin(uView.w);
    return mat2(c,s,-s,c)*p/mix(1.,uView.z,depth)+uView.xy*depth;
}
vec4 screen(vec2 p, float depth) {
    p = (p-uView.xy*depth)*mix(1.,uView.z,depth);
    float c = cos(uView.w), s = sin(uView.w);
    return vec4(mat2(c,-s,s,c)*p*uFit/vec2(uRes.x/uRes.y,1.),0.,1.);
}
float pixel(float depth) { return 2./(uRes.y*uFit*mix(1.,uView.z,depth)); }
/** A blow runs outwards through everything that is fixed to the sun. xy: the shift, z: the light on its crest. */
vec3 wave(vec2 p) {
    float r = length(p);
    vec3 a = vec3(0.);
    for (int i=0; i<4; i++) {
        float x = (r-uRing[i].x)/uRing[i].z, w = uRing[i].y*exp(-x*x);
        a += vec3(p/max(r,.02)*w*x*.05,w);
    }
    return a;
}
/** Embers: h 0 black, .4 dark red, .7 vermilion, 1 orange, more: gold. */
vec3 fire(float h) { h = max(h,0.); return vec3(1.45*h,.27*h*h*h,.016*h*h*h*h*h); }
