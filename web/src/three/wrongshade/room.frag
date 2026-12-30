precision highp float;
in vec3 vAt;
flat in float vStands;
uniform vec2 uCoat; // how bright the floor and the wall are
uniform float uWall;
out vec4 frag;
void main() {
    vec3 P = vAt;
    bool stands = vStands > .5;
    float z = dot(P-uEyeAt,uLook[2]);
    vec2 at = stands ? P.xy*vec2(.62,.42)+vec2(3.1,5.7) : P.xz+vec2(.6,1.9), near = stands ? P.xy*vec2(1.5,1.) : at;
    vec3 T = vec3(1.,0.,0.), B = stands ? vec3(0.,1.,0.) : vec3(0.,0.,1.), N = stands ? vec3(0.,0.,1.) : vec3(0.,1.,0.);
    Skin s = skin(at,near);
    vec3 l = vec3(dot(uSun,T),dot(uSun,B),dot(uSun,N))*(stands ? vec3(.5,.5,1.) : vec3(1.)), n = normalize(N-(stands ? .4 : 1.)*(s.slope.x*T+s.slope.y*B)); // the wall is calmer than the floor: the shadows are the drawing on it
    float lod = max(0.,log2(length(max(abs(dFdx(at)),abs(dFdy(at))))*2048./9.)-1.);
    float sun = sunlight(P,-1.), own = sun > .003 ? relief(at,near,s.high,l,lod) : 1.;
    // Where the floor meets the wall less light gets in.
    float corner = stands ? 1.-exp(-P.y*1.1) : 1.-exp(-(P.z+uWall)*1.1);
    float coat = stands ? uCoat.y : uCoat.x, bone = s.tone*coat*(max(dot(n,uSun),0.)*sun*own+uShade*(.4+.6*corner)*(.7+.3*n.y));
    frag = seen(bone,stands ? 0. : s.tone*warm(P,n),z);
}
