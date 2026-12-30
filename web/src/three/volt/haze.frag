// АТЛЕТИКА ЗВУКА · DJ Разряд · half size: the air. Every strike lights it from inside, and the letters cut shafts into it.
precision highp float;
precision highp int;
uniform sampler2D uNoise, uDeep;
uniform float uSmoke, uAir, uBass, uDither, uSheet, uBreath, uVeil;
uniform vec3 uTint[2];
out vec4 frag;
#ifdef BLUE
const vec3 STRIP = vec3(.07,.25,1.1);
const float GREY = .1;
#else
const vec3 STRIP = vec3(.52,.68,1.);
const float GREY = .36;
#endif
float vn(vec3 p) {
    float z = floor(p.z);
    vec3 f = fract(p);
    f = f*f*(3.-2.*f);
    vec2 uv = floor(p.xy)+f.xy+.5;
    return mix(texture(uNoise,(uv+37.*z)/256.).r,texture(uNoise,(uv+37.*z+37.)/256.).r,f.z);
}
/** Thin curled veils with a soft body around them. */
float veil(vec3 p) {
    p = p*1.25+.55*vec3(vn(p*1.7+uAir*.3),vn(p*1.7+9.),vn(p*1.7-uAir*.2+21.));
    float body = .62*vn(p*1.7+vec3(0.,-uAir*.25,0.))+.38*vn(p*4.6-uAir*.2), a = 1.-abs(2.*vn(p*3.1+uAir*.1)-1.);
    return smoothstep(.3,.82,body)*(.4+1.3*a*a*a);
}
vec3 dull(vec3 c, float k) { return mix(c,vec3(dot(c,vec3(.33))),k); } // smoke is grey: it never takes the whole colour
void main() {
    vec2 st = gl_FragCoord.xy/uRes;
    vec3 rd = uLook*vec3((st*2.-1.)*uTan,1.);
    float len = length(rd), far = textureLod(uDeep,st,0.).a, end = min(far,10.);
    rd /= len;
    vec3 c = vec3(0.), k = normalize(uKey.xyz);
    float jitter = fract(52.9829*fract(dot(gl_FragCoord.xy+5.588*uDither,vec2(.06711056,.00583715))));
    const int N = 14;
    float from = .5, step_ = (min(end,8.)-from)/float(N);
    if (step_ > 0.) for (int i=0; i<N; i++) {
        vec3 p = uEyeAt+rd*(from+step_*(float(i)+jitter));
        if (p.y < 0.) break;
        float d = uSmoke*(.035+veil(p))*exp(-.35*max(0.,p.y-1.))*step_;
        vec3 l = vec3(0.);
        for (int j=0; j<8; j+=2) {
            if (uLamp[2*j].w+uLamp[2*j+2].w < .004) continue;
            // Two lamps, one shadow: that of the stronger one.
            vec3 q = nearest(p,j), r = nearest(p,j+1);
            float a = dot(q-p,q-p), b = dot(r-p,r-p);
            a = uLamp[2*j].w/(a+.12)*exp(-.9*sqrt(a));
            b = uLamp[2*j+2].w/(b+.12)*exp(-.9*sqrt(b));
            l += .085*(dull(uHue[j],GREY)*a+dull(uHue[j+1],GREY)*b)*lit(p,a > b ? q : r,.03);
        }
        // The cold strip behind the word: slow shafts between the letters.
        l += uVeil*STRIP*.15*lit(p,p+k*3.,.05)*exp(-.5*max(0.,-p.z-1.5))*mix(1.,.4,smoothstep(.2,1.2,p.z))*(.35+.65*smoothstep(-.2,.9,dot(rd,k)));
        l += uSheet*dull(mix(uTint[0],uTint[1],smoothstep(-.9,.9,p.x+.4*sin(p.y*3.))),.22)*1.45*lit(p,p+vec3(0.,.05,-1.)*3.,.04)*smoothstep(.6,-1.4,p.z);
        c += l*d;
    }
    // In the narrow air between two letters the charge glows; the bass breathes in it.
    for (int r=0; r<3; r++) {
        vec3 a = unplaced(uEyeAt,uRow[r]), b = spun(rd,-uRow[r].w);
        float t = -a.z/b.z;
        if (t < .1 || t > end+.12) continue;
        vec2 q = (a+b*t).xy;
        float d = outline(r,q);
        // Both words glow into the air: red round the sign, blue round the steel.
#ifdef BLUE
        c += (r == 2 ? uGlow.x*vec3(.6,.006,.008) : uGlow.y*vec3(.02,.12,.8)*(.5+vn(vec3(q*6.,uAir*3.))))*.5*(d > 0. ? exp(-d*(r == 2 ? 15. : 22.)) : exp(d*110.));
#endif
        if (d < -.01 || d > .13) continue;
        // Between two edges the distance has a ridge; along one edge alone nothing glows.
        vec2 g = vec2(outline(r,q+vec2(.008,0.))-outline(r,q-vec2(.008,0.)),outline(r,q+vec2(0.,.008))-outline(r,q-vec2(0.,.008)))/.016;
        float grain = vn(vec3(q*9.,uAir*2.+float(r)*7.)), pulse = vn(vec3(q*2.1+uAir*.7,uAir*1.3)), narrow = smoothstep(.85,.3,length(g))*exp(-max(d,0.)*30.);
        c += mix(vec3(.55,.65,1.),mix(uTint[0],uTint[1],r == 0 ? .1 : r == 1 ? .9 : .5),.55)*uBreath*narrow*(.25+1.2*grain*grain)*smoothstep(.35,.8,pulse+.3*uBass);
    }
    frag = vec4(c/(1.+.35*max(c.r,max(c.g,c.b))),far);
}
