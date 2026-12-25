precision highp float;
uniform sampler2D uNoise;
vec4 frost(vec2 q){
    vec2 s = fract(q);
    return textureLod(uNoise,(floor(q)+s*s*(3.-2.*s)+.5)/256.,0.);
}
float cloud(vec2 q) {
    mat2 m = mat2(1.67,1.24,-1.24,1.67);
    float f = .44*frost(q).r;
    q = m*q;
    f += .26*frost(q).g;
    q = m*q;
    f += .15*frost(q).b;
    q = m*q;
    f += .09*frost(q).a;
    return f + .06*frost(m*q).r;
}
