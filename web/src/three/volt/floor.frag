// АТЛЕТИКА ЗВУКА · DJ Разряд · black wet concrete. It shows the room upside down where the water stands.
precision highp float;
precision highp int;
uniform sampler2D uStuff, uSlope, uNoise, uMirror;
in vec3 vAt;
out vec4 frag;
vec4 vn(vec2 p) { vec2 f = fract(p); return textureLod(uNoise,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.); }
void main() {
    vec3 v = uEyeAt-vAt;
    float dist = length(v), foot = dist*2.*uTan.y/uRes.y/max(.12,v.y/dist), lod = max(0.,log2(foot*1024.*.4));
    v /= dist;
    vec2 q = vAt.xz;
    vec4 m = textureLod(uStuff,q*.4,lod), g = textureLod(uSlope,q*.4,lod), b = vn(q*1.7+3.), s = vn(q*7.1);
    float pool = smoothstep(.4,.62,.62*b.r+.24*s.g+.5*(.5-m.x)+.1);
    vec2 lean = g.xy*mix(.16,.012,pool)+.006*(vn(q*23.).rg-.5);
    vec2 uv = gl_FragCoord.xy/uRes+lean*vec2(.35,.9)/(.4+.25*dist);
    float cs = clamp(v.y,0.,1.), F = .035+.9*pow(1.-cs,4.);
    vec3 c = textureLod(uMirror,uv,mix(3.6,.6,pool)).rgb*F*mix(.4,1.,pool);
    vec3 tone = vec3(.03,.032,.036)*(.5+m.x)*mix(1.,.45,pool);
    for (int i=0; i<8; i++) {
        float power = uLamp[2*i].w;
        if (power < .002) continue;
        vec3 N = nearest(vAt,i)-vAt;
        float n2 = dot(N,N)+.03;
        c += uHue[i]*power*tone*1.6*max(0.,normalize(N+vec3(-lean.x,0.,-lean.y)*2.).y)/(n2+.1)*lit(vAt+vec3(0.,.01,0.),vAt+N,.02);
    }
    c += uKey.w*tone*vec3(.6,.75,1.)*.35;
#ifdef BLUE
    {
        vec3 a = vAt-uRow[2].xyz; // the light of the sign lies on the ground in front of it
        c += uGlow.x*vec3(1.,.012,.012)*tone*3.4*smoothstep(-.12,.25,a.z)/(.16+pow(max(0.,abs(a.x)-1.4),2.)+a.z*a.z*.7);
    }
#endif
    frag = vec4(c*exp(-.05*dist*dist*.35),dist);
}
