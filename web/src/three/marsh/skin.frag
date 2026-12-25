precision highp float;
uniform sampler2D uPlate, uNoise;
uniform float uClock, uFlow, uRunoff, uRain, uFlutter, uWide;
in vec3 vPoint;
in vec2 vFilm;
out vec4 frag;

float bell(float x) { return exp2(-x*x); }

// Local optical normal, thickness, and the narrow caustic at the foot of a
// sliding bead. Gravity pulls a thinner film behind it, pinned to the skin.
vec4 bead(vec2 p, float rate) {
    float col = floor(p.x/28.);
    vec3 state = textureLod(uNoise,vec2(col+.5,2.5)/256.,0.).rgb;
    float clock = (uClock*.72+.28*uFlow)*rate;
    float head = p.y-clock*(.45+.92*state.r)-state.g*170.;
    vec3 cell = textureLod(uNoise,(vec2(col,floor(head/176.))+.5)/256.,0.).rgb;
    float dy = mod(head,176.)-142.;
    float base = (1.33+2.4*cell.r)*(.79+.38*uRunoff);
    float bend = 1.83*sin(p.y*.034+state.g*33.)+.74*sin(.082*p.y+state.b*58.);
    float x = (mod(p.x,28.)-7.-14.*cell.g+bend)/base;
    float y = dy/(base*(1.3+.62*cell.b));
    float tail = smoothstep(-135.,-10.,dy)*(1.-smoothstep(-3.,1.,dy));
    vec2 norm = vec2(x,y);
    float r = length(norm);
    float body = 1.-smoothstep(.74,1.2,r);
    float stem = tail*bell(x*(4.7-2.45*tail));
    float shine = body*(1.36*bell(4.*(x+.54))*bell(2.*(y+.32))
        +.59*bell(6.*(r-.81))*smoothstep(.1,.8,y));
    shine += tail*bell(4.8*(x+.28))*(.21+.34*uRunoff);
    float wet = smoothstep(.08,.76,cell.b+.55*uRunoff);
    return vec4(vec2(body*x+stem*x,body*y),max(body,stem),shine)*wet;
}

void main() {
    if (vPoint.y < -1.8) discard;
    vec2 p = vFilm;
    float back = max(0.,p.x-1671.);
    // On wide screens carry the strands over the crown along their tangent.
    float slope = .176+.00052*back+1.16*smoothstep(85.,440.,p.y);
    vec2 src = vec2(p.x-(2.-uWide)*back,min(p.y-mix(.43,slope,uWide)*back,539.));
    vec3 c = texture(uPlate,src/vec2(1672.,941.)).rgb;
    float fade = 1.-smoothstep(1460.,1780.,p.x);
    float wet = min(1.,.66*uRain+.81*uRunoff);
    vec4 a = bead(p,86.)+.72*bead(p*1.61+63.,65.);
    a *= wet*fade;
    float face = smoothstep(84.,217.,p.y);
    float light = min(1.,.21+1.8*c.r+.36*face+.24*uRunoff);
    vec3 refraction = textureLod(uPlate,(src+3.2*a.xy)/vec2(1672.,941.),0.).rgb;
    c = mix(c,refraction*.49,min(1.,a.z));
    c.r += a.w*light*(.91+.38*uFlutter);
    float meniscus = bell((vPoint.y-1.05)/1.15);
    c.r += meniscus*(.21+.72*bell((p.x-903.)/186.))*(.78+.22*sin(p.x*.12+uFlow));
    c *= 1.-.88*smoothstep(1660.,1840.,p.x);
    frag = vec4(c,1.);
}
