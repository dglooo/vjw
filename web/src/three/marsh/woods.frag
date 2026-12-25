precision highp float;
uniform sampler2D uPlate, uNoise;
uniform float uFog, uClock, uFlow, uPressure, uSnare, uWide;
in vec3 vPoint;
in vec2 vFilm;
out vec4 frag;
const vec2 film = vec2(1672.,941.);

void main() {
    vec2 p = vFilm;
    float x = abs(p.x), y = abs(p.y);
    // Behind the head the forest continues with two stands from the middle
    // distance. Take the bare trunks above the three visitors' silhouettes.
    float stand = smoothstep(822.,902.,x);
    vec2 far = vec2(912.-abs(x-917.)*.69, y*.745);
    far.x = 150.+abs(far.x-150.);
    far.y += 31.*sin(.009*x);
    vec3 behind = texture(uPlate,abs(far)/film).rgb;
    vec3 front = texture(uPlate,vec2(x,y)/film).rgb;
    vec3 c = mix(front,behind,stand);
    // Extend the grove with a leaning stand, clear of the foreground reeds.
    if (uWide>0. && p.x<19.) {
        vec2 grove = vec2(796.+.90*p.x+.08*y,28.+.79*y);
        vec3 trunks = textureLod(uPlate,grove/film,0.).rgb;
        c = mix(c,.82*trunks,uWide*(1.-smoothstep(0.,19.,p.x)));
    }
    float depth = smoothstep(3760.,5710.,-vPoint.z);
    vec2 q = p*vec2(.000033,.000077)+vec2(-.0016*uFlow,.00071*uClock);
    vec2 cloud = texture(uNoise,q).rg;
    float streak = texture(uNoise,q*3.7+.013*cloud).r;
    float haze = .51*cloud.x+.34*cloud.y+.15*streak;
    float ground = smoothstep(380.,507.,p.y);
    float drift = pow(ground,3.)*(.5+streak)+.42*depth;
    float rim = smoothstep(.12,.77,c.r);
    c.r += uFog*(drift*(.033+.067*haze)*(.23+.77*rim)
        + rim*(.11*(haze-.55)+.045*uPressure*cloud.y));
    c.r += ground*depth*.045*uSnare*streak;
    float spill = 1.-.44*smoothstep(999.,1790.,x);
    float shade = 1.-.75*smoothstep(0.,490.,-p.y);
    frag = vec4(c*spill*shade,1.);
}
