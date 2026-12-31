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
    float g = c*34.+.3*id, comb = (.12+smoothstep(.2,.42,abs(fract(g)-.5)*2.)*(.15+.95*hash1(floor(g)+id)))*(.45+.8*hash1(floor(x+.5)*3.1+mod(id,7.))), w = mix(.075,.03,uRake.z);
    float tip = smoothstep(w,w*.8,abs(c)), blade = mod(floor(x+.5),4.) < .5 ? 1. : 0.;
    return tip*mix(comb,3.*blade,uRake.z)+uRake.y*step(.8,h)*smoothstep(.2,.16,abs(fract(s)-.5))*(.55+.75*step(.5,fract(s*9.+h*7.)))*(1.-uRake.z);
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
    // shut, the light comes out as one thin blade across everything
    return vec2(open,max(open,uRake.z*smoothstep(2.6,.3,length(p.xy)))*rays(atan(p.y,p.x)-T.y*(1.-uRake.z),id))*uLight;
}
