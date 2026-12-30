// Half size: the red mist, from the lens through the picture and, where there is water, on into the mirrored wood.
// The shadows stand in it: a body darkens what is behind it, and its lamp is missing in all of the mist in front of it.
precision highp float;
uniform highp sampler2D uWorld;
uniform vec4 uPlanAt; // the piece of ground that uPlan shows
uniform vec4 uPush; // a ring of mist that a blow pushes outwards: where, how far, how much
uniform vec2 uRes;
uniform float uFlow, uInk, uRays;
out vec4 frag;
void main() {
    vec2 uv = gl_FragCoord.xy/uRes;
    vec3 look = uLook*vec3((uv*2.-1.)*uTan,1.);
    float len = length(look), near = textureLod(uWorld,uv,0.).w, far = min(170.,1./max(near,.001)), T = 1., bright = glow(look/len)*uRed;
    float water = look.y < 0. ? uEyeAt.y/-look.y : 1e4;
    ivec2 b = ivec2(gl_FragCoord.xy)&3, q = b^ivec2(b.y,0); // sixteen places between two steps, one to each texel of a tile
    float j = (float((q.x&1)*8+(b.y&1)*4+(q.x&2)+(b.y>>1))+.5)/16., was = .4;
    float body[LAMPS], hides[LAMPS]; // where the ray meets the panes, and what of the bodies is there
    for (int i=0; i<LAMPS; i++) {
        body[i] = (uStand[i].z-dot(uEyeAt.xz,uStand[i].xy))/dot(look.xz,uStand[i].xy);
        vec3 x = uEyeAt+look*body[i];
        x.y = abs(x.y);
        vec2 at = pane(i,x,0.);
        at += vec2(.0055*sin(31.*at.y+.9*uFlow+2.*sin(17.*at.x)),.003*sin(23.*at.x-.7*uFlow)); // thrown on mist, an outline is never still nor straight
        hides[i] = body[i] > 0. ? uAir.w*uDark[i].x*cover(i,at,.0011*body[i]+.005/uPane[i].w) : 0.;
    }
    vec2 light = vec2(0.);
    for (int i=0; i<STEPS; i++) {
        float t = .4+(far-.4)*pow((float(i)+j)/float(STEPS),1.6), dt = t-was;
        vec3 p = uEyeAt+look*t;
        p.y = abs(p.y);
        for (int k=0; k<LAMPS; k++) if (body[k] > was && body[k] <= t) T *= 1.-hides[k];
        was = t;
        float r = (distance(p.xz,uPush.xy)-uPush.z)/(2.+.12*uPush.z);
        float thick = uAir.x*(1.+uAir.y*exp(-p.y/uAir.z))*(1.+uPush.w*exp(-r*r)*exp(-p.y*.12)+.22*sin(p.x*.11+uFlow*.3+1.7*sin(p.z*.07))*sin(p.y*.13-uFlow*.17+p.z*.05));
        float open = 1.-.75*texture(uPlan,(p.xz-uPlanAt.xy)*uPlanAt.zw+.5).r;
        // A shadow is more than missing light here: it is black mist, and hides what is behind it.
        float seen = lit(p,uRays), deep = smoothstep(.4,1.15,t*len/uFocus.x), take = 1.-exp(-thick*dt*len), got = T*take*(.06+.94*seen*open)*bright*deep; // near the lens nothing lights it
        if (t < water) light.x += got; else light.y += got;
        T *= (1.-take)*exp(-(1.-seen)*uInk*deep*dt*len);
    }
    for (int k=0; k<LAMPS; k++) if (body[k] > was) T *= 1.-hides[k]*step(body[k],far);
    // Behind everything the mist goes on.
    if (near <= 0.) { float rest = T*bright*.9; if (look.y < 0.) light.y += rest; else light.x += rest; }
    frag = vec4(light,T,near);
}
