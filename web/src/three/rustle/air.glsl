uniform sampler2D uNoise;
uniform vec3 uKey;
uniform float uHaze, uGlow, uDrift, uBeam, uClear;

vec4 noiseAt(vec2 p) {
    vec2 f = fract(p);
    return textureLod(uNoise,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.);
}
vec4 hash4(float i) {
    vec4 h = fract(i*vec4(.1031,.11369,.13787,.1099));
    h += dot(h,h.wzxy+19.19);
    return fract((h.xyzw+h.zwxy)*h.ywzx);
}
// Radiance of the endless lit fog along a ray. Nothing in it has a contour: no lamp, no sun.
float fog(vec3 d) {
    float side = dot(d,uKey), wide = max(0.,.5+.5*side);
    vec2 round = vec2(atan(d.x,-d.z)*2.3,d.y*3.7), flat_ = d.xz/(.3+abs(d.y))*2.6;
    float zoom = sqrt(uBeam/7.); // a long lens needs smaller banks and a tighter gap
    vec2 q = mix(round,flat_,smoothstep(.55,.8,abs(d.y)))*zoom+vec2(37.,11.);
    vec4 bank = noiseAt(q+vec2(.05,.012)*uDrift);
    vec4 wisp = noiseAt(q*vec2(2.3,3.1)+1.5*bank.rg-vec2(.09,.02)*uDrift);
    vec4 fine = noiseAt(q*vec2(6.1,8.3)+2.*wisp.gb+vec2(.03,.05)*uDrift);
    float cloud = .5*bank.b+.32*wisp.r+.18*fine.g;
    float up = d.y-uKey.y, level = 1.-uKey.y*uKey.y;
    float crown = mix(1.,exp2(-(up > 0. ? .3 : .7)*uBeam*up*up),level);
    float core = pow(max(side,0.),uBeam);
    return uGlow*crown*(.03+.2*pow(wide,1.+.3*uBeam)+1.15*core)*(.42+1.16*cloud);
}
