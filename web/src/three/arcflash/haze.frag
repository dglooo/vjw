// РАЗРЯД · half size: burnt air. The channel lights it from inside, in shreds.
precision highp float;
precision highp int;
uniform sampler2D uNoise;
uniform vec2 uRes;
uniform float uSmoke, uAir, uThread, uGlare;
uniform vec3 uHitA, uHitB;
out vec4 frag;
float vn(vec3 p) {
    float z = floor(p.z);
    vec3 f = fract(p);
    f = f*f*(3.-2.*f);
    vec2 uv = floor(p.xy)+f.xy+.5;
    return mix(texture(uNoise,(uv+37.*z)/256.).r,texture(uNoise,(uv+37.*z+37.)/256.).r,f.z);
}
/** Smoke: thin curled veils with a soft body around them. */
float shreds(vec3 p) {
    p = p*1.5+.7*vec3(vn(p*1.9+uAir*.3),vn(p*1.9+9.),vn(p*1.9-uAir*.2+21.))+.26*vec3(vn(p*6.1+5.),vn(p*6.1-uAir*.4+31.),vn(p*6.1+17.));
    float body = .6*vn(p*1.9+vec3(0.,-uAir*.2,0.))+.4*vn(p*4.7-uAir*.17), a = 1.-abs(2.*vn(p*3.1+uAir*.1)-1.), b = 1.-abs(2.*vn(p*7.3-uAir*.13)-1.);
    return smoothstep(.4,.78,body)*(.3+a*a*a*a*.8+.45*b*b*b);
}
float stops(vec3 rd, vec4 S) {
    vec3 o = uEyeAt-S.xyz;
    float b = dot(o,rd), h = b*b-dot(o,o)+S.w*S.w;
    return h < 0. || b > 0. ? 12. : -b-sqrt(h);
}
void main() {
    vec3 rd = normalize(uLook*vec3((gl_FragCoord.xy/uRes*2.-1.)*uTan,1.));
    float end = min(stops(rd,uA),stops(rd,uB)), sum = 0., aura = 0., all = 1e-4;
    vec3 where_ = (uEyeAt+rd*2.)*1e-4;
    for (int i=0; i<8; i++) {
        vec3 a = uLamp[2*i].xyz, d = uLamp[2*i+1].xyz-a, w = a-uEyeAt;
        float dd = max(dot(d,d),1e-5), dr = dot(d,rd), s = clamp((dot(w,rd)*dr-dot(w,d))/max(dd-dr*dr,1e-5),0.,1.);
        vec3 on = a+d*s, p = uEyeAt+rd*clamp(dot(on-uEyeAt,rd),.02,end);
        float r = length(p-on);
        sum += uLamp[2*i].w*(.03/(r*r+.02)+.5*exp(-r*1.9));
        aura = max(aura,exp(-r*8.)*min(1.,uLamp[2*i].w*9.)*smoothstep(.1,1.2,dot(p-uEyeAt,rd)));
        r = 1./(r*r+.02);
        where_ += r*r*p;
        all += r*r;
    }
    where_ /= all;
    sum /= 1.+.8*sum;
    float cloud = shreds(where_)+.7*shreds(where_+rd*min(.45,end)+3.)+.5*shreds(where_-rd*.3-5.);
    vec3 c = VIOLET*uBolt*uSmoke*sum*(.13+4.4*cloud)+vec3(.46,.2,1.)*uBolt*uSmoke*aura*(.45+cloud);
    // Where the channel stands on the metal it is too bright to look at.
    for (int i=0; i<2; i++) {
        vec3 h = i == 0 ? uHitA : uHitB, d = h-uEyeAt;
        float z = dot(d,rd), far = length(d-rd*z);
        c += (i == 0 ? vec3(1.,.74,.5) : VIOLET*.7)*uBolt*uGlare*step(0.,z)*step(z,end+.12)*min(z,1.6)*(.0014/(far*far+.0006)+.17*exp(-far*7.))*(.7+.6*cloud);
    }
    c += vec3(.6,.62,.8)*uKey.w*uSmoke*(.012+.11*cloud)*(.4+.6*smoothstep(-.3,.8,dot(rd,uKey.xyz)));
    float axis = length((uEyeAt+rd*clamp(-dot(uEyeAt,vec3(0.,rd.yz))/max(dot(rd.yz,rd.yz),1e-4),0.,end)).yz);
    c += VIOLET*uThread*.05*exp(-axis*5.)*(.4+cloud);
    if (end < 11.) c *= .55; // the metal stays black
    frag = vec4(c/(1.+.7*dot(c,vec3(.4,.4,.2))),end); // even inside the channel the air stays air
}
