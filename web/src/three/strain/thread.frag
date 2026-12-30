// НАТЯЖЕНИЕ · a thread: thin ones are only light, near ones are twisted and hairy.
precision highp float;
uniform sampler2D uSteel;
uniform vec2 uRes;
in vec3 vSide, vWhere;
in vec4 vLight;
in vec3 vGlow;
layout(location=0) out vec4 outColor;
void main() {
    if (vWhere.x > .001 && vWhere.x < .999) discard; // nothing between two torn ends
    float x = vSide.x, e = mix(1.7,.55,vSide.y), a = vLight.a*pow(max(1.-x*x,0.),e)*mix(1.77,1.3,vSide.y);
    vec3 col = vLight.rgb;
    float near = smoothstep(2.5,7.,vSide.z)*(1.-vSide.y);
    if (near > 0.) col *= mix(1.,.55+.75*smoothstep(-.6,.8,sin(vWhere.z*260.+x*3.2)),near);
    float metal = texture(uSteel,gl_FragCoord.xy/uRes).a;
    a = min(a,1.)*smoothstep(-.02,.03,metal-vWhere.y);
    outColor = vec4((col+vGlow)*a,a);
}
