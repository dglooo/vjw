// The band: a rounded flat section swept along the line, or the strands it falls apart into. All of them stay one closed line.
in vec4 position; // section x, y; share of the way round it; sample on the line
in vec4 aStrand; // place in the band across and deep, number
uniform highp sampler2D uLine;
uniform vec3 uEyeAt;
uniform mat3 uLook;
uniform vec2 uTan, uGirth;
uniform vec4 uPulse[8]; // place on the line 0..1, strength, width, tail
uniform float uOpen, uSpan, uTime, uSwell, uWhip;
uniform vec4 uBox; // for the height map: half width, half height, depth, on
out vec3 vAt, vN, vT, vB;
out vec4 vArc; // way along, way across, across -1..1, number
const float N = 2048.;
vec4 line(float i, int row) { return texelFetch(uLine,ivec2(int(mod(i+N,N)),row),0); }
void main() {
    float i = position.w, u = i/N, k = aStrand.z, split = aStrand.w;
    vec4 here = line(i,0);
    vec3 T = normalize(line(i+1.,0).xyz-line(i-1.,0).xyz), up = line(i,1).xyz, B = normalize(cross(up,T)), F = cross(T,B);
    float fat = 1.;
    for (int j=0; j<8; j++) {
        float d = (fract(u-uPulse[j].x+.5)-.5)*uSpan;
        fat += uSwell*uPulse[j].y*uPulse[j].z*uPulse[j].z*exp(-pow((d+.55)/.5,2.));
    }
    vec2 half_ = uGirth*vec2(fat,mix(fat,1.,.5)), q = position.xy, own = half_;
    vec3 at = here.xyz;
    if (split > .5) {
        float turn = uOpen*6.2832*(floor(9.+3.*fract(k*.37))*u+.1*uTime), wide = 1.+uOpen*(2.1+1.8*sin(6.2832*(4.*u+fract(k*.618))+.7*uTime));
        vec2 c = aStrand.xy*half_*vec2(wide,1.+uOpen*(1.5+3.*fract(k*.27)));
        c += uOpen*.46*vec2(sin(6.2832*(5.*u+fract(k*.754))),cos(6.2832*(7.*u+fract(k*.569))));
        c = mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*c;
        float crack = uWhip*uOpen*.42*sin(6.2832*(13.*u+.13*k)-15.*uTime); // the beat goes through every strand like through a whip
        at += B*(c.x+crack*cos(k*2.4))+F*(c.y+crack*sin(k*2.4));
        own = mix(half_*vec2(1./12.,.5),vec2(.047+.03*fract(k*.43)),smoothstep(0.,.5,uOpen));
    }
    if (split > .5) { // the strands part round the lens, none goes through it
        vec3 off = at-uEyeAt;
        at = uEyeAt+off*sqrt(1.+1.1*uOpen/max(dot(off,off),1e-4));
    }
    at += B*q.x*own.x+F*q.y*own.y;
    vec2 n = sign(q)*pow(abs(q),vec2(1.7))/own;
    vN = B*n.x+F*n.y;
    vAt = at;
    vT = T;
    vB = B;
    vArc = vec4(u,split > .5 ? k*1.37+position.z*own.x*6. : position.z*1.36,split > .5 ? aStrand.x : q.x,k);
    if (uBox.w > .5) { gl_Position = vec4(at.xy/uBox.xy,-at.z/uBox.z,1.); return; }
    vec3 v = transpose(uLook)*(at-uEyeAt);
    gl_Position = vec4(v.xy/uTan,1.0007*v.z-.04,v.z);
}
