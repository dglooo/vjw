precision highp float;
uniform sampler2D uPlate, uNoise;
uniform mat4 viewMatrix;
uniform float uFog, uClock, uFlow, uRain, uFlutter;
in vec3 vPoint;
in vec2 vFilm, vEdge;
out vec4 frag;

void main() {
    vec2 p = vFilm;
    vec2 film = vec2(1672.,941.);
    vec2 sampleAt = film-abs(abs(p)-film);
    if (p.x>1665.) sampleAt.x = abs(439.-.129*p.y-.83*(p.x-1665.));
    vec3 c = texture(uPlate,sampleAt/film).rgb;
    if (p.x<9.) {
        vec2 bank = vec2(abs(439.-.129*p.y+.83*p.x),sampleAt.y);
        c = mix(texture(uPlate,bank/film).rgb,c,smoothstep(-23.,9.,p.x));
    }
    // The red of the sky cuts the gaps between sprays, including the
    // clearing framed by the upper limbs. The cutoff stays fixed.
    float sky = .69-.16*smoothstep(451.,784.,p.y);
    if (vPoint.y<0. || c.r>mix(1.,sky,vEdge.y)) discard;
    // Wet rim light peaks along the backlit ray. A new viewing angle
    // sees the shadow side instead of red pinholes over the next tree.
    float incidence = viewMatrix[3].x/vPoint.z;
    float sprayKey = smoothstep(.68,1.,vEdge.y)*(1.-smoothstep(1.,1.08,vEdge.y));
    float shadow = 1.-exp2(-155.*incidence*incidence);
    c.r *= 1.-.83*shadow*sprayKey*smoothstep(.068,.29,c.r);
    vec2 needles = vec2(p.x-.31*p.y,p.y+.62*p.x);
    vec2 spray = texture(uNoise,needles*vec2(.00194,.00026)).rg;
    float frond = texture(uNoise,needles*vec2(.00043,.00013)).r;
    float tip = 8.9*frond+9.7*(spray.r-.6)+4.*(spray.g-.5);
    if (vEdge.x < max(0.,tip)) discard;

    float wind = .4*sin(.7*uFlow+.003*p.y)+.6;
    vec2 runoff = vec2((p.x+.108*p.y)*.0048,p.y*.00021-.058*uClock);
    vec2 drops = texture(uNoise,runoff).rg;
    float bead = smoothstep(.81,.997,drops.x)*drops.y;
    float edge = (1.-smoothstep(0.,30.,vEdge.x))*.21;
    float rim = min(1.,c.r*1.87+edge+.057);
    c.r += uRain*(.27+.29*wind+.44*uFlutter)*bead*rim;
    c.r += uFog*.023*smoothstep(3320.,5100.,-vPoint.z)*(.18+wind);
    c *= 1.-.61*smoothstep(873.,954.,p.y);
    c *= 1.-.55*smoothstep(1720.,2070.,p.x);
    frag = vec4(c,1.);
}
