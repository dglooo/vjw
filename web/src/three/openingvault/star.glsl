// СВОД · what stone, air and dust all know: the lens hangs at z = 0, the light is far down -z, tier i stands at uStart - uSign*i*PITCH.
const float PITCH = 1.35, PI = 3.14159265, SHUT = .13, DEEP = 1.9;
uniform vec4 uTier[TIERS]; // tip radius when open, turn, how far its eight shutters stand apart, how far it is telescoped shut
uniform float uFirst, uSign, uStart, uTime, uLight, uTravel;
uniform vec3 uEyeAt, uRake; // rake: where the thin rays stand, how strong they are; how far everything closes to one blade
uniform mat3 uLook;
uniform vec2 uTan;
float hash1(float n) { return fract(sin(n*127.1+311.7)*43758.5453); }
/** The tip radius of the star outline that runs through p. */
float starR(vec2 p, float turn) {
    float a = abs(mod(atan(p.y,p.x)-turn+PI/8.,PI/4.)-PI/8.);
    return length(p)*(cos(a)+sin(a));
}
/** Hard thin rays: a bundle on every tip, a few strays that the snare rakes round. */
float rays(float a, float id) {
    float x = a*4./PI, c = fract(x+.5)-.5, s = (x+uRake.x)*5.5, cell = floor(s), h = hash1(mod(cell,44.)+17.*mod(id,5.));
    float comb = .2+.8*smoothstep(.3,.62,abs(fract(c*47.+.3*id)-.5)*2.)*(.45+.55*hash1(floor(c*47.+.3*id)+id))*(.5+.8*hash1(floor(x+.5)*3.1+mod(id,7.))), w = mix(.045,.02,uRake.z);
    float tip = smoothstep(w,w*.55,abs(c))*comb, blade = mod(floor(x+.5),4.) < .5 ? 1. : 0.;
    return tip*mix(1.,2.6*blade,uRake.z)+uRake.y*step(.8,h)*smoothstep(.34,.24,abs(fract(s)-.5))*(1.-uRake.z);
}
/** How much light comes through the star behind a point: x all of it, y only the hard rays. */
vec2 through(vec3 p, float soft) {
    float f = uSign*(uStart-p.z)/PITCH, i = uSign > 0. ? floor(f+1.1) : ceil(f-1.1);
    vec4 T = uTier[clamp(int(i),0,TIERS-1)];
    float k = (p.z-uStart+uSign*i*PITCH)/DEEP, R = mix(T.x,SHUT,T.w), id = uFirst+uSign*i;
    vec2 q = p.xy*(1.-k);
    float open = smoothstep(soft,-soft,starR(q,T.y)-R);
    // the seams between shutters that stand apart let light through as well
    float a = mod(atan(q.y,q.x)-T.y,PI/4.)-PI/8.;
    open = max(open,smoothstep(.0,.03,T.z*.38-abs(a)*length(q))*smoothstep(R+1.6,R,length(q)));
    return vec2(open,open*rays(atan(p.y,p.x)-T.y,id))*uLight;
}
