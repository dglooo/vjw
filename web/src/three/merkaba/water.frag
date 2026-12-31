// МЕРКАБА · almost still ink. A true mirror image, broken by slow swell, the ring of the tip and the rings of the blows.
in vec3 vWorld;
uniform vec4 uRing[3]; // x, z, age in seconds, force
uniform vec2 uRes;
uniform sampler2D uMirror;
out vec4 frag;
void main() {
    vec3 way = vWorld-uEye;
    float far = length(way), calm = 1./(1.+far*far*.004);
    vec2 p = vWorld.xz, g = vec2(0.);
    vec4 a = texture(uNoise,vec3(p*.055,uTime*.021)), b = texture(uNoise,vec3(p*.021+.4,uTime*.014)), c = texture(uNoise,vec3(p.yx*.16,uTime*.05));
    g += (a.xy-.5)*.06+(b.zw-.5)*.07+(c.xy-.5)*.02;
    float r = length(p), rings = 0.;
    g += p/(r+.05)*cos(r*9.-uTime*2.4)*.03*exp(-r*.5);
    for (int i=0; i<3; i++) {
        vec2 q = p-uRing[i].xy;
        float l = length(q), x = l-uRing[i].z*5.4-.2, w = uRing[i].w*exp(-x*x*3.4)/(1.+.2*l);
        g += q/(l+.05)*cos(x*7.)*w*.29;
        rings += w*smoothstep(.0,1.,cos(x*7.+1.2))*calm;
    }
    vec3 N = normalize(vec3(-g.x*calm,1.,-g.y*calm)), d = way/far, R = reflect(d,N);
    R.y = abs(R.y);
    vec2 uv = gl_FragCoord.xy/uRes+vec2(g.x*1.7,g.y*.7)*calm*min(1.,3./far+.25);
    float f = .06+.94*pow(1.-max(dot(-d,N),0.),4.);
    vec4 m = texture(uMirror,clamp(uv,.002,.998));
    vec3 col = (mix(sky(R)*.75,m.rgb,min(m.a,1.))*1.5)*(.34+.66*f)+COBALT*.006;
    col += (COBALT*.6+ICE*.1)*rings*(.1+.6*f);
    frag = vec4(col,1.);
}
