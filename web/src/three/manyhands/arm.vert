// МНОГОРУКОСТЬ · one arm of the fan: a soft strip from the shoulder over the elbow to the fingertips.
precision highp float;
in vec3 position; // along, across, which arm
uniform vec4 uBone[ARMS]; // shoulder, elbow
uniform vec4 uTip[ARMS];  // fingertips, scale (world per height of the picture), layer of the tape
uniform vec4 uLook[ARMS]; // how solid, how sharp, how far gone to dust, his own hand or a drawn one
out vec2 vAt; // from the fingertips back to the shoulder, across
out vec2 vHere;
flat out int vArm;
vec2 curve(vec2 a, vec2 b, vec2 c, float t) { return mix(mix(a,b,t),mix(b,c,t),t); }
void main() {
    vArm = int(position.z+.5);
    vec2 a = uBone[vArm].xy, c = uTip[vArm].xy, b = 2.*uBone[vArm].zw-.5*(a+c);
    float t = position.x*1.12, far = 0.;
    vec2 p = curve(a,b,c,min(t,1.)), way = normalize(mix(b-a,c-b,min(t,1.))), last = p;
    if (t > 1.) { far = -(t-1.)*1.4; p += way*(t-1.)*1.4; }
    for (int i=1; i<9; i++) { vec2 q = curve(a,b,c,mix(min(t,1.),1.,float(i)/8.)); far += length(q-last); last = q; }
    float wide = mix(.1,.27,smoothstep(.62,.42,far))*position.y;
    p += vec2(-way.y,way.x)*wide;
    vAt = vec2(far,wide);
    vHere = p;
    gl_Position = uLook[vArm].x > .003 ? screen(p,.86) : vec4(9.,9.,9.,1.);
}
