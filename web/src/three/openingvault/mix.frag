// Stone, air, and the blinding thing at the far end. The half-size air only counts where it has the same depth.
precision highp float;
precision highp int;
uniform sampler2D uWorld, uAir;
uniform vec2 uRes;
uniform float uCore;
out vec4 frag;
void main() {
    vec2 uv = gl_FragCoord.xy/uRes, size = vec2(textureSize(uAir,0)), p = uv*size, i = floor(p)+.5, f = p-i;
    vec4 c = textureLod(uWorld,uv,0.), a = vec4(0.);
    float sum = 0.;
    for (int k=0; k<25; k++) {
        vec2 o = vec2(k%5,k/5)-2., w = clamp(2.5-abs(o-f),0.,1.);
        vec4 s = textureLod(uAir,(i+o)/size,0.);
        float r = (s.w-c.w)/(c.w+.02), q = w.x*w.y/(.004+r*r);
        a += s*q;
        sum += q;
    }
    a /= sum;
    vec3 d = normalize(uLook*vec3((uv*2.-1.)*uTan,1.));
    float off = length(d.xy)/max(-d.z,.02), sun = d.z < 0. ? uCore*(.0011/(.0006+off*off)+.012/(.05+off)*smoothstep(.5,0.,off)) : 0.;
    float hid = c.w <= 0. ? 1. : smoothstep(2.,15.,c.w);
    vec3 col = c.rgb*mix(.12,1.,a.z*a.z)*exp(-.045*c.w);
    col += vec3(.2,1.,.62)*a.x+vec3(.34,1.,.7)*a.y+vec3(.42,1.,.74)*sun*(.16+.84*hid);
    frag = vec4(col,c.w);
}
