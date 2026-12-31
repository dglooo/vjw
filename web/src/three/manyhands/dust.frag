// МНОГОРУКОСТЬ · one grain of dust
precision highp float;
in vec4 vMote;
layout(location=0) out vec4 frag;
void main() {
    float d = length(gl_PointCoord-.5), a = smoothstep(.5,.12,d)*min(1.,vMote.x);
    vec3 c = vMote.z > .62 && vMote.w < 2. ? vec3(.01,.001,.001) : mix(vec3(1.5,.17,.05),vec3(2.6,.95,.25),step(.8,vMote.y));
    frag = vec4(c*a,a*.8);
}
