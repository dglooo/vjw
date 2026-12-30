// The current is the lamp: four straight lamps for each bundle, in its colour. The letters throw hard shadows.
uniform highp sampler2D uPrint; // distance to the outline in units of the print
uniform vec4 uLamp[16]; // from, to; w = how strong
uniform vec3 uHue[8];
#ifdef BLUE // the colours of DJ Тесла
uniform vec2 uGlow; // the red sign, the blue edges
#endif
uniform vec4 uKey; // the one cold light of the house: where it comes from, how strong
vec3 nearest(vec3 p, int i) {
    vec3 a = uLamp[2*i].xyz, d = uLamp[2*i+1].xyz-a;
    return a+d*clamp(dot(p-a,d)/max(dot(d,d),1e-5),0.,1.);
}
/** Metres to the edge of the nearest letter of this row; p in metres from the middle of its foot; inside < 0. */
float outline(int row, vec2 p) {
    vec2 q = (p/UNIT+vec2(512.,42.))/vec2(1024.,314.);
    vec2 over = max(abs(q-.5)-.497,0.)*vec2(1024.,314.);
    q = clamp(q,.003,.997);
    float d = (textureLod(uPrint,vec2(q.x,.5*(q.y+(row > 1 ? 1. : 0.))),0.).r+length(over))*UNIT;
    return row == 0 ? max(d,p.x) : row == 1 ? max(d,-p.x) : d;
}
vec3 unplaced(vec3 p, vec4 row) { return spun(p-row.xyz,-row.w); }
/** 1 in the light of q, 0 behind a letter. */
float lit(vec3 p, vec3 q, float soft) {
    float free = 1.;
    for (int r=0; r<3; r++) {
        vec3 a = unplaced(p,uRow[r]), d = unplaced(q,uRow[r])-a;
        float h = .5*DEEP, dz = abs(d.z) < 1e-4 ? 1e-4 : d.z, s = (-h-a.z)/dz, t = (h-a.z)/dz, from = max(min(s,t),0.), to = min(max(s,t),1.);
        if (to <= from) continue;
        for (int i=0; i<3; i++) {
            float k = mix(from,to,(float(i)+.5)/3.);
            free = min(free,smoothstep(-soft,soft,outline(r,(a+d*k).xy)));
        }
    }
    return free;
}
#ifdef BLUE
vec3 ember(float h) { h = max(h,0.); return h*h*mix(vec3(2.6,.05,.03),vec3(2.3,2.5,2.9),smoothstep(.9,1.3,h))*(1.+h); } // white, then red
#else
vec3 ember(float h) { h = max(h,0.); return h*h*vec3(2.6,.95*h,.42*h*h*h)*(1.+h); } // dark red, orange, yellow, white
#endif
