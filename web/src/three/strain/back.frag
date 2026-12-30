// НАТЯЖЕНИЕ · the dark behind it all: a little dust in the light from the side.
precision highp float;
uniform sampler2D uGrain;
layout(location=0) out vec4 outColor;
void main() {
    vec2 p = gl_FragCoord.xy/uRes*2.-1.;
    vec3 d = normalize(uLook*vec3(p*uTan,1.));
    float dust = texture(uGrain,d.xy*.16+.3).r*texture(uGrain,d.xy*.41+d.z).r, side = pow(max(dot(d,normalize(vec3(.62,.3,-.72))),0.),3.);
    outColor = vec4(vec3(.0042,.0045,.0052)+vec3(.03,.031,.034)*side*smoothstep(.12,.55,dust),900.);
}
