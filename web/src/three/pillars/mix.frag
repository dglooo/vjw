// The mist goes in front of what it hides; at an edge only the samples of the same depth count. Behind everything: the black hall.
precision highp float;
uniform highp sampler2D uWorld;
uniform highp sampler2D uAir;
uniform vec2 uRes;
uniform highp sampler3D uNoise;
uniform vec2 uBack; // lit mist beyond the horizon: how bright, how high
uniform float uAcid, uTime;
out vec4 frag;
void main() {
    vec2 uv = gl_FragCoord.xy/uRes, size = vec2(textureSize(uAir,0)), p = uv*size, i = floor(p)+.5, f = p-i;
    vec4 c = textureLod(uWorld,uv,0.), a = vec4(0.);
    float sum = 0.;
    for (int k=0; k<25; k++) { // a box four texels wide that slides without steps: it always holds all sixteen places of air.frag
        vec2 o = vec2(k%5,k/5)-2., w = clamp(2.5-abs(o-f),0.,1.);
        vec4 s = textureLod(uAir,(i+o)/size,0.);
        float r = (s.w-c.w)/(c.w+.02), q = w.x*w.y/(.01+r*r);
        a += s*q;
        sum += q;
    }
    a /= sum;
    if (c.w <= 0.) { // beyond the last pillar: black below the horizon, lit mist that stands on it
        vec3 d = uLook*vec3((uv*2.-1.)*uTan,1.);
        d /= length(d.xz);
        vec3 q = vec3(d.x*1.1,d.y*2.6-.012*uTime,d.z*1.1);
        float n = texture(uNoise,q*.31).r*.5+texture(uNoise,q*.83+.3).g*.28+texture(uNoise,q*1.9+.6).b*.22;
        c = seen(0.,0.,90.);
        c.y = 2.*smoothstep(-.35,-.7,d.y)+uBack.x*smoothstep(-.012,.02,d.y)*exp(-max(0.,d.y)/uBack.y)*(.35+1.3*smoothstep(.3,.75,n));
    }
    frag = vec4(c.x*a.z+a.x,c.y*a.z+a.y*uAcid,c.zw);
}
