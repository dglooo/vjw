uniform float uClock,uRise,uBass;
in vec2 v;
out vec4 color;

void main() {
    float x=v.x,age=v.y;
    vec2 q=vec2(x,age-uClock);
    float crest=cloud(q*vec2(6.,8.));
    float spray=frost(q*vec2(18.,39.)).r;
    float streak=frost(vec2(15.*x+.7*crest,age*2.1-3.22*uClock)).g;
    float edge=abs(x)+.33*(crest-.5)+.21*(spray-.5);
    float veil=(1.-smoothstep(.21,1.,edge))*(1.-smoothstep(.27,1.09,age));
    float foam=.13+.59*crest+.34*spray+.44*streak-.39*age;
    vec3 light=mix(vec3(.094,.233,.441),vec3(.68,.87,1.),smoothstep(.28,1.17,foam));
    light*=.67+.33*exp(-age*3.);
    color=vec4(light,clamp(veil*(.67+.38*uRise+.19*uBass),0.,1.));
}
