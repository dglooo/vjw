precision highp float;
in vec3 vAt;
in vec2 vPut;
flat in float vThick, vSeed;
uniform float uDust;
out vec4 frag;
void main() {
    float r = 1.-dot(vPut,vPut);
    if (r <= 0.) discard;
    float n = textureLod(uStone,vec3(vPut*.05+vSeed,vSeed*3.),0.).x*.6+textureLod(uStone,vec3(vPut*.13+vSeed,vSeed*5.),0.).y*.4;
    // It stays below the lowest stone: no puff may cut into its underside.
    float a = uDust*vThick*r*r*(vThick > .45 ? 1. : smoothstep(.25,.75,n)*smoothstep(1.45,.6,vAt.y));
    frag = vec4(a*(uSwap > .5 ? .7 : 1.)*(1.5*sunlight(vAt,-1.)+2.*uShade),0.,0.,a);
}
