// ПОДО ЛЬДОМ · torn vapour, white where the cold light finds it, red above the holes. Fades where it would cut into the ice.
precision highp float;
uniform sampler2D uSharp;
uniform float uAir;
in vec2 vLocal;
in vec3 vAt;
flat in vec4 vKind;
layout(location=0) out vec4 outColor;
void main() {
    float low = vKind.w, behind = texture(uSharp,gl_FragCoord.xy/uRes).a, mine = seen(vAt).z, soft = clamp((behind-mine)*2.2,0.,1.)*smoothstep(mix(2.,.3,low),mix(6.5,1.4,low),mine)*smoothstep(-.02,.14,vAt.y);
    vec2 p = vLocal*.17+vKind.xy;
    float a = texture(uIce,p+uAir*vec2(.004,-.02)).r, b = texture(uIce,p*2.3-uAir*vec2(.006,.04)).r, c = texture(uIce,p*5.1+uAir*vec2(.0,.03)).r, r = dot(vLocal,vLocal);
    float d = smoothstep(.12,.6,(a*.5+b*.32+c*.18)-.42+.34*(1.-r))*smoothstep(1.,.3,r), k = d*soft*vKind.z*mix(.2,.6,low);
    outColor = vec4((RED*(climb(vAt)*mix(.9,.5,low)+(1.-low)*.05)+COLD*(low*.34+.004)*(.02+6.*b*b*c*c)),1.)*k;
}
