// One texel per pillar for the haze: how high the gaps end here, and how much light comes out of them.
precision highp float;
precision highp int;
out vec4 frag;
void main() {
    ivec2 c = ivec2(gl_FragCoord.xy);
    float low = 1e3, sum = 0., n = 0., light = 0.;
    vec4 me = cell(c);
    for (int j=-1; j<2; j++) for (int i=-1; i<2; i++) {
        vec4 o = cell(c+ivec2(i,j));
        low = min(low,o.x);
        sum += o.x;
    }
    vec4 l = cell(c-ivec2(1,0)), d = cell(c-ivec2(0,1)), r = cell(c+ivec2(1,0)), u = cell(c+ivec2(0,1));
    vec4 step_ = abs(vec4(r.x,l.x,u.x,d.x)-me.x);
    light = dot(vec4(me.y,l.y,me.z,d.z),smoothstep(vec4(.25),vec4(1.7),step_)+.015)*.25;
    frag = vec4(mix(sum/9.,low,.55),light*(1.+.25*min(4.,sum/9.-low)),low,1.);
}
