precision highp float;
uniform float uOpen, uDrift, uDust, uSpark;
uniform sampler2D uNoise;
in vec2 vPoint;
#ifndef CHAMBER
in vec4 vSpeck;
#endif
out vec4 outColor;
float fall(float x){ return 1./(1.+x*x); }
void main(){
#ifdef CHAMBER
    vec2 p = vPoint;
    float ray = p.y-p.x*.525+.032;
    vec2 mist = textureLod(uNoise,(23.*vec2(p.x,ray)-.18*uDrift)/256.,0.).rg;
    float haze = .016*fall((ray+.064*(mist.x-.5))*9.)*(.54+.78*mist.y)+.003;
    float line = p.y-.068+.156*abs(p.x);
    float flare = (.12*fall(line*197.)+.055*fall(line*25.))*fall((abs(p.x)-.37)*6.);
    float spill = .071*fall((length(p)-.46)*6.)+.096*fall((p.y+.06)*5.);
    vec3 c = vec3(haze)+vec3(1.,.023,.041)*mix(flare,spill*(.48+.64*mist.y),uOpen);
    outColor = vec4(c,1.);
#else
    vec2 p = (gl_PointCoord-.5)*vPoint.y;
    p.x += p.y*(.19+.55*vPoint.x);
    p.y *= .67+.36*vPoint.x;
    float r = dot(p,p);
    float edge = (1.-smoothstep(.15,1.4,r))+.104/(1.+r);
    outColor = vec4(vSpeck.rgb,clamp(vSpeck.a*edge*uDust*(.79+.19*uSpark),0.,1.));
#endif
}
