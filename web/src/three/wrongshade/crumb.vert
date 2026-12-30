// Crumbs of plaster on the floor, and their own small shadows (uFlat). A hat makes some of them jump, a falling stone all that lie near.
in vec3 position;
in vec4 aLot;
uniform vec4 uBlows[4]; // where, s since, how hard
uniform vec2 uTick; // which hat, s since
uniform vec4 uField; // the patch of floor the crumbs lie on
uniform float uFlat, uDust;
out vec3 vAt;
float lot(vec3 p) { return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453); }
float hop(float s, float t, float h) { float q = s/t; return q > 0. && q < 1. ? 4.*h*q*(1.-q) : 0.; }
void main() {
    vec3 seat = vec3(uField.x+uField.z*(aLot.x-.5),0.,uField.y+uField.w*(aLot.y-.5));
    float size = (.01+.06*pow(aLot.z,7.))*uDust, r = lot(vec3(aLot.xy,uTick.x));
    float up = r > .72 ? hop(uTick.y,.1+.09*r,.05+.16*aLot.w) : 0.;
    vec2 off = vec2(0.);
    for (int i=0; i<4; i++) {
        vec4 b = uBlows[i];
        vec2 d = seat.xz-b.xy;
        float far = length(d), near = b.w*exp(-far*far*.045);
        float h = near*(.25+.9*aLot.w), t = .22+.5*sqrt(h);
        up += hop(b.z-far*.012,t,h);
        off += b.z < 4. ? d/(far+.3)*near*.5*aLot.z*smoothstep(0.,t,b.z-far*.012)*exp(-.8*b.z) : vec2(0.);
    }
    float a = 6.283*aLot.w+9.*up, c = cos(a), s = sin(a);
    vec3 p = position*vec3(1.,.7,1.3);
    p = vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x)*size;
    vAt = seat+vec3(off.x,size*.4+up,off.y)+p;
    if (uFlat > .5) { vAt -= uSun*(vAt.y/uSun.y); vAt.y = .004; }
    gl_Position = clip(vAt);
}
