precision highp float;
in vec3 vAt, vSkin;
uniform float uCoal, uOwn; // how much light the black plaster gives back; its own plate does not shade it
out vec4 frag;
void main() {
    vec3 a = dFdx(vAt), b = dFdy(vAt), N = normalize(cross(a,b)), s = abs(normalize(cross(dFdx(vSkin),dFdy(vSkin))));
    if (dot(N,uEyeAt-vAt) < 0.) N = -N;
    bool cap = s.z > max(s.x,s.y);
    vec2 at = cap ? vSkin.xy : vec2(s.x > s.y ? vSkin.y : vSkin.x,vSkin.z);
    vec3 T = normalize(cross(abs(N.y) > .9 ? vec3(0.,0.,1.) : vec3(0.,1.,0.),N)), B = cross(N,T);
    Skin k = skin(at*1.3+5.,at*1.3+5.);
    vec3 n = normalize(N-1.4*k.slope.x*T-1.4*k.slope.y*B);
    float z = dot(vAt-uEyeAt,uLook[2]), sun = sunlight(vAt+.03*N,uOwn), v = 1.-abs(dot(N,normalize(uEyeAt-vAt)));
    frag = seen(uCoal*k.tone*(max(dot(n,uSun),0.)*sun+.16*v*v*(1.-uSwap)+.05),.05*k.tone*warm(vAt,n),z);
}
