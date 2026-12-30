// The people as their lamp sees them. A blow runs down through the body as a bulge.
precision highp float;
precision highp int;
uniform highp sampler2D uBones;
uniform vec3 uLamp[LAMPS];
uniform vec4 uStand[LAMPS], uPane[LAMPS], uWho[WHO], uHow[WHO]; // feet and size; turn, group, where the blow is (m), how strong
uniform vec4 uWear[WHO]; // coat, hair, only an arm; a robe: 1, and up to 1 more: how far it stands open
uniform float uSway;
in vec3 position, aBones;
in vec4 aCloth; // which piece, how dark one layer is; how far down (0…1), where round the body
flat out vec4 vInto;
out float vThick;
out vec4 vRay;
vec3 on(float b, vec3 p) {
    int x = 3*int(b+.5);
    vec4 q = vec4(p,1.);
    return vec3(dot(texelFetch(uBones,ivec2(x,gl_InstanceID),0),q),dot(texelFetch(uBones,ivec2(x+1,gl_InstanceID),0),q),dot(texelFetch(uBones,ivec2(x+2,gl_InstanceID),0),q));
}
void main() {
    vec4 who = uWho[gl_InstanceID], how = uHow[gl_InstanceID], wear = uWear[gl_InstanceID];
    int i = int(how.y+.5), kind = int(aCloth.x+.5);
    vec3 q = position;
    if (wear.w > .5 && kind == 0 && abs(mod(aBones.x,18.)-5.5) < 1.) q.yz = vec2(1.42,-.022)+(q.yz-vec2(1.42,-.022))*(1.5+.35*smoothstep(.3,.68,abs(q.x))+.12*sin(40.*q.x)); // wide sleeves
    vec3 p = mix(on(aBones.x,q),on(aBones.y,q),aBones.z);
    float down = aCloth.z, round_ = aCloth.w, open = wear.w-1.;
    vThick = aCloth.y*(wear.w > .5 && kind == 0 && aBones.x > 22.5 && aBones.x < 40.5 ? 0. : 1.); // one arm stays under the robe
    if (kind == 4) {
        // It falls straight in front, slants behind, and runs out over the ground in a train. The folds get deeper on the way.
        vec2 d = vec2(cos(round_),sin(round_));
        float back = .5-.5*d.y, slow = uSway*.7+float(gl_InstanceID)*2., torn = .5*sin(3.*round_+slow*.6)+.3*sin(7.*round_-slow)+.2*sin(17.*round_);
        float fold = 1.+down*(.08*sin(6.*round_+2.*down+slow)+.05*sin(11.*round_-3.*down-.6*slow)+.03*sin(23.*round_));
        vec2 hem = d*vec2(.86,.74)*(1.+.16*torn)-vec2(0.,.62*back*back);
        float arch = open*(1.-smoothstep(.04,.62,abs(d.x)))*(.6+.05*torn); // lifted in the middle: one can look in under it
        p.xz = mix(p.xz*vec2(1.+.1*sin(3.14*down)),hem,pow(down,mix(1.8,.72,back)))*fold; // the back is a dome
        p.y = mix(p.y,arch,down);
        vThick *= open > 0. ? (1.+.6*open)*(1.-.85*smoothstep(.8,1.,down+.08*torn)) : 1.-.6*smoothstep(.5,1.05,down+.12*torn);
    } else if (kind == 5) {
        p.y -= down*(.12+.6*round_*round_)*(1.+.1*sin(5.*round_+uSway));
        vThick *= 1.-down*down;
    } else if (kind == 0 && wear.x+wear.w > .5 && aBones.x > 6.5 && aBones.x < 40.5 && abs(aBones.x-23.5) > 1.) { // long hands
        float left = step(23.,aBones.x);
        vec3 wrist = on(7.+18.*left,vec3(1.43*left-.715,1.42,-.02));
        p = wrist+1.28*(p-wrist);
    } else if (wear.w > .5 && kind == 0 && aBones.x < 1.5) vThick = smoothstep(1.12,1.4,position.y); // under the robe the body has no end
    float b = (p.y-how.z)/.2, c = cos(how.x), s = sin(how.x);
    p.xz *= 1.+how.w*exp(-b*b);
    p = who.xyz+who.w*vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);
    vec3 d = p-uLamp[i];
    vRay = vec4(d,kind == 4);
    vec2 n = uStand[i].xy, u = vec2(-n.y,n.x);
    float w = dot(d.xz,n)*uStand[i].w;
    vInto = vec4(i==0,i==1,i==2,i==3);
    gl_Position = vec4((vec2(dot(uLamp[i].xz,u)-uPane[i].x,uLamp[i].y-uPane[i].y)*w+vec2(dot(d.xz,u),d.y))*uPane[i].zw,0.,w);
    bool off = kind == 1 ? wear.x < .5 : kind == 2 ? wear.y < .5 : kind == 3 ? wear.w > .5 : kind > 3 && (wear.w < .5 || kind == 5 && open > 0.); // nobody sees legs under a robe
    if (off || wear.z > .5 && (aBones.x < 22.5 || aBones.x > 40.5)) gl_Position = vec4(2.,2.,2.,1.);
}
