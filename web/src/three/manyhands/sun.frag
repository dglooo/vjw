// МНОГОРУКОСТЬ · the sun: a surface of threads and granules that boils slowly, its limb, its red air. The moon of the build comes in front of it.
precision highp float;
uniform float uFlare;
layout(location=0) out vec4 frag;
void main() {
    vec2 p = plane(gl_FragCoord.xy,.55)-uSun.xy;
    vec3 w = wave(p);
    p -= w.xy;
    float R = uSun.z, len = length(p), r = len/R, k = min(r,.999), t = uTime;
    vec2 q = p/R, s = q*asin(k)/max(k,1e-3)*.62*mix(1.,R,.45);
    vec2 a = vec2(.0042,.0017)*t, bend = texture(uStuff,s*.37+a).ra-.5;
    vec2 more = texture(uStuff,s*1.1+.2*bend-a*1.4).ra-.5;
    float cloud = texture(uStuff,s*.46+.3*bend-a).r-.5, big = texture(uStuff,s*.95+.2*bend+a*1.2).r-.5;
    float thread = texture(uStuff,s*.8+.2*bend+.07*more+a*1.6).g, fine = texture(uStuff,s*2.1+.12*bend+.05*more-a*2.).g;
    float grain = texture(uStuff,s*2.7+.09*more+a*2.6).b, dust = texture(uStuff,s*4.3-a*3.).a-.5, hairs = texture(uStuff,s*3.9+.16*more+.05*bend+a*2.2).g;
    float hot = .5+.95*cloud+.5*big;
    float heat = .2+.4*hot+(.12+.72*max(0.,cloud+.35*big+.06))*thread*1.3+.3*fine*(.25+hot)+.24*(grain-.5)+.17*dust+.24*(hairs-.22)*(.35+hot);
    heat = .5+(heat-.5)*1.16;
    // Darker towards the limb, then the bright line of the limb itself, strongest above him.
    heat *= .72+.34*sqrt(max(0.,1.-k*k));
    float over = smoothstep(-.6,.85,q.y), limb = exp(-pow((r-.965)/.034,2.))*(.25+1.5*thread+.5*fine);
    heat += limb*mix(.18,.62,over);
    heat += .42*exp(-dot(p,p)*11.)+.07*exp(-dot(p,p)*2.2)+.34*w.z*(.4+thread+.6*fine);
    vec3 c = fire(heat);
    // The red air around it.
    vec2 u = p*.24, v = texture(uStuff,u*.7+a*1.5).ra-.5;
    float air = texture(uStuff,u+.22*v+vec2(.002,-.006)*t).r, wisps = texture(uStuff,u*2.1+.3*v+vec2(-.003,-.009)*t).g, out_ = max(0.,len-R);
    float red = exp(-out_*1.25)*(.24+1.3*smoothstep(.3,.8,air))+.5*exp(-out_*6.);
    vec3 fog = fire(.62*red*(.6+.8*wisps))+vec3(.06,.0012,.0005)*exp(-out_*1.);
    float disc = smoothstep(1.014,.978,r+.03*cloud);
    c = mix(fog,c,disc);
    // An eclipse: only a ring of it is left, and long rays in the air.
    float e = uSun.w, moon = smoothstep(.958,.94,r)*e, ring = exp(-pow((r-.972)/.02,2.));
    vec2 way = p/max(len,.02);
    float rays = pow(texture(uStuff,way*.42+vec2(.004*t,0.)).r,2.)+.5*texture(uStuff,way*1.3-vec2(0.,.003*t)).g;
    c = mix(c,c*.55,e*disc)*(1.-moon);
    c += e*(fire(1.25)*ring*(.75+.6*thread)+fire(.9*rays*exp(-out_/(.2*R+.05))+.25*exp(-out_*3.))*(1.-smoothstep(1.,.95,r)));
    // The drop: fire stands up all round the limb.
    c += uFlare*(1.-disc)*fire(1.5*rays*exp(-out_/(.12+.5*uFlare))+.3*exp(-out_*4.));
    c += moon*vec3(.012,.0008,.0004)*(1.+4.*fine*thread);
    // Black at the edges of the frame.
    vec2 f = (gl_FragCoord.xy/uRes-.5)*2.;
    c *= 1.-.94*smoothstep(.66,1.16,length(f*vec2(1.,.7)));
    frag = vec4(c,1.);
}
