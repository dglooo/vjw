// One clock for the whole wood. It runs forwards and back, and nothing here remembers anything:
// a place in the air is a function of that clock, so what falls off comes home along the way it left.
uniform highp sampler2D uTrees; // 0: x, z, radius, seed · 1: the part in view from, to, plates around, plates up · 2: height, broken
uniform vec4 uHit; // where the blow lands, the speed of its front
uniform vec4 uCrack; // on the first tree: angle, half width, height of its middle, half length
uniform float uTau, uStrike, uShare, uRest;

vec4 tree(int i, int row) { return texelFetch(uTrees,ivec2(i,row),0); }
vec3 spine(vec4 T, float y) {
    vec2 lean = (vec2(fract(T.w*7.13),fract(T.w*3.71))-.5)*.055*y+.05*sin(y*vec2(.41,.33)+T.w*vec2(40.,23.));
    return vec3(T.x+lean.x,y,T.y+lean.y);
}
float girth(vec4 T, float y, vec4 H) {
    float top = max(H.x,21.*H.y); // a broken tree is as thick as the tree it was
    return T.z*(1.-.72*pow(clamp(y/top,0.,1.),1.4))*(1.+.6*exp(-y/(.9*T.z+.1)))+.004;
}
// A blow takes some trees whole and only shakes the others.
float will(float seed) { return mix(uRest,1.,step(fract(seed*91.7+uStrike*.618),uShare)); }
float blown(vec3 p, float seed) { return max(0.,uTau*will(seed)-length(p-uHit.xyz)/uHit.w); }
float crackAt(float y) { return uCrack.x+.34*(noiseAt(vec2(y*1.9,3.5)).r-.5)+.16*(noiseAt(vec2(y*7.3,9.5)).g-.5); }
float gape(float y) { return uCrack.y*max(0.,1.-pow(abs(y-uCrack.z)/uCrack.w,2.)); }
float turned(float a) { return a-6.28318*floor(a/6.28318+.5); }
