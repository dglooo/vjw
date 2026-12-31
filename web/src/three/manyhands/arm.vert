// МНОГОРУКОСТЬ · one arm of the fan: a soft strip from the shoulder over the elbow to the fingertips.
precision highp float;
precision highp sampler2DArray;
in vec3 position; // along, across, which arm
uniform vec4 uBone[ARMS]; // shoulder, elbow
uniform vec4 uTip[ARMS];  // fingertips, scale (world per height of the picture), layer of the tape
uniform vec4 uFrom[ARMS];
uniform vec4 uHead[ARMS];
uniform sampler2DArray uTape;
uniform float uWide;
uniform vec4 uLook[ARMS]; // how solid, how sharp, how far gone to dust, his own hand or a drawn one
out vec2 vAt; // from the fingertips back to the shoulder, across
out vec2 vHere;
flat out int vArm;
flat out float vOwn; // 1: there is a real hand on the tape, not a piece of wall under a late mask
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
    // Skin has light and shade; a wall is flat. A hand has fingers with air between them; a fist from behind is only a lump.
    vec4 from = uFrom[vArm];
    vec3 sum = vec3(0.);
    for (int i=0; i<36; i++) {
        vec2 q = vec2(.01+.04*float(i%6),-.1+.04*float(i/6))/uTip[vArm].z, s = from.xy-from.zw*q.x+vec2(from.w,-from.z)*uHead[vArm].w*q.y;
        vec4 g = textureLod(uTape,vec3(s/vec2(uWide,1.),uTip[vArm].w),0.);
        sum += step(.5,g.r)*vec3(1.,g.g,g.g*g.g);
    }
    vOwn = uLook[vArm].w*step(4.,sum.x)*step(sum.x,22.5)*step(.075,sqrt(max(0.,sum.z/max(sum.x,1.)-pow(sum.y/max(sum.x,1.),2.))));
    vAt = vec2(far,wide);
    vHere = p;
    gl_Position = uLook[vArm].x > .003 ? screen(p,.86) : vec4(9.,9.,9.,1.);
}
