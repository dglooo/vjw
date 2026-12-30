// ПОДО ЛЬДОМ · the lying sheet: rings around the lens, so what is near is fine. It heaves with whatever pushes from below.
uniform vec4 uBlow[4], uSwell; // blow: x, z, age, force · height and phase of the slow heave
in vec3 position;
out vec3 vAt;
out vec2 vSlope;
float heave(vec2 p) {
    float h = uSwell.x*(sin(dot(p,vec2(.31,.17))+uSwell.y)+.6*sin(dot(p,vec2(-.19,.37))+.7*uSwell.y+1.));
    for (int i = 0; i < 4; i++) {
        vec4 b = uBlow[i];
        float d = length(p-b.xy), x = d-7.*b.z;
        h += b.w*(exp(-.16*d*d)*exp(-3.4*b.z)*sin(min(11.*b.z,6.283))+.35*exp(-.7*x*x-1.6*b.z)*smoothstep(.4,2.5,d));
    }
    return h;
}
void main() {
    vec2 p = uEyeAt.xz+position.xz;
    float e = .05+.05*length(position.xz), h = heave(p);
    vSlope = vec2(heave(p+vec2(e,0.)),heave(p+vec2(0.,e)))-h;
    vSlope /= e;
    vAt = vec3(p.x,h,p.y);
    gl_Position = onto(seen(vAt));
}
