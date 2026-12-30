// The mist goes in front of what it hides; at an edge only the samples of the same depth count. Behind everything: the black hall.
precision highp float;
uniform highp sampler2D uWorld;
uniform highp sampler2D uAir;
uniform vec2 uRes;
uniform float uAcid;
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
    if (c.w <= 0.) { // beyond the last pillar: a black hall, and the light itself straight down
        vec3 d = uLook*vec3((uv*2.-1.)*uTan,1.);
        c = seen(0.,2.*smoothstep(-.35,-.7,d.y/length(d.xz)),90.);
    }
    frag = vec4(c.x*a.z+a.x,c.y*a.z+a.y*uAcid,c.zw);
}
