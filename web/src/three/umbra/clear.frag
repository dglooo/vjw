// The sixteen places of air.frag come together; only neighbours of the same depth count.
precision highp float;
uniform highp sampler2D uFog;
out vec4 frag;
void main() {
    ivec2 p = ivec2(gl_FragCoord.xy), last = textureSize(uFog,0)-1;
    float z = texelFetch(uFog,p,0).w, sum = 0.;
    vec4 a = vec4(0.);
    for (int k=0; k<25; k++) {
        ivec2 o = ivec2(k%5,k/5)-2;
        vec4 s = texelFetch(uFog,clamp(p+o,ivec2(0),last),0);
        float r = (s.w-z)/(z+.02), w = (abs(o.x)==2 ? .5 : 1.)*(abs(o.y)==2 ? .5 : 1.)/(.004+r*r);
        a += s*w;
        sum += w;
    }
    frag = vec4(a.xyz/sum,z);
}
