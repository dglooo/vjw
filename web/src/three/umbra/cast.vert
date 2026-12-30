// The people as their lamp sees them. A blow runs down through the body as a bulge.
precision highp float;
precision highp int;
uniform highp sampler2D uBones;
uniform vec3 uLamp[LAMPS];
uniform vec4 uStand[LAMPS], uPane[LAMPS], uWho[WHO], uHow[WHO], uWear[WHO]; // feet and size; turn, group, where the blow is (m), how strong; coat, hair, only an arm, a short coat
in vec3 position, aBones;
in float aKind;
flat out vec4 vInto;
vec3 on(float b, vec3 p) {
    int x = 3*int(b+.5);
    vec4 q = vec4(p,1.);
    return vec3(dot(texelFetch(uBones,ivec2(x,gl_InstanceID),0),q),dot(texelFetch(uBones,ivec2(x+1,gl_InstanceID),0),q),dot(texelFetch(uBones,ivec2(x+2,gl_InstanceID),0),q));
}
void main() {
    vec4 who = uWho[gl_InstanceID], how = uHow[gl_InstanceID];
    int i = int(how.y+.5), kind = int(aKind+.5);
    vec3 q = position;
    if (kind == 1 && uWear[gl_InstanceID].w > .5) q.y = max(q.y,.84); // a jacket
    vec3 p = mix(on(aBones.x,q),on(aBones.y,q),aBones.z);
    float b = (p.y-how.z)/.2, c = cos(how.x), s = sin(how.x);
    p.xz *= 1.+how.w*exp(-b*b);
    p = who.xyz+who.w*vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);
    vec3 d = p-uLamp[i];
    vec2 n = uStand[i].xy, u = vec2(-n.y,n.x);
    float w = dot(d.xz,n)*uStand[i].w;
    vInto = vec4(i==0,i==1,i==2,i==3);
    gl_Position = vec4((vec2(dot(uLamp[i].xz,u)-uPane[i].x,uLamp[i].y-uPane[i].y)*w+vec2(dot(d.xz,u),d.y))*uPane[i].zw,0.,w);
    if (kind > 0 && uWear[gl_InstanceID][kind-1] < .5 || uWear[gl_InstanceID].z > .5 && (aBones.x < 22.5 || aBones.x > 40.5)) gl_Position = vec4(2.,2.,2.,1.);
}
