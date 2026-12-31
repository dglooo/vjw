in vec3 position, aBevel;
in vec4 aLine, aMitre, aCut, aMark;
uniform float uRings[8];
out vec3 vP, vQ, vI;
out vec2 vS; // the plan before anything moved
void main() {
    int i = int(aMark.x), k = int(aMark.y);
    vec4 T = uTier[i];
    float id = uFirst+uSign*float(i), b = .008;
    float d = mix(aCut.x+b*aBevel.x,aCut.y-b*aBevel.x,position.x), z = mix(aCut.z+b*aBevel.y,aCut.w-b*aBevel.y,position.y);
    bool ring = aMark.y > -.5;
    float slide = T.z*(ring ? .8+.08*float(k) : 1.+.7*aMark.w);
    if (ring && k < 6) d = mix(d-aCut.x,(d-aCut.x)*.5,1.-T.w)+aCut.x;
    if (ring) d += (k < 6 ? mix(T.x+(uRings[k]-1.)*(1.+2.3*max(T.x-1.,0.)),SHUT+.19*float(k),T.w) : uRings[k]+T.x-1.)/1.41421356;
    vec2 at = mix(aLine.xy+aMitre.xy*d,aLine.zw+aMitre.zw*d,position.z);
    vQ = vec3(at,z)+vec3(hash1(mod(id,64.)),aMark.w,aMark.w*3.7)*9.;
    vS = at;
    at += vec2(cos(aMark.z),sin(aMark.z))*(slide+(ring ? 0. : T.x-1.));
    float c = cos(T.y), s = sin(T.y);
    vP = vec3(c*at.x-s*at.y,s*at.x+c*at.y,uStart-uSign*float(i)*PITCH+z);
    vI = vec3(ring ? 2.+float(k) : 2.+aMark.y,aBevel.z,T.w); // 2 and up: ring of the star; below: light that is left in the cavity; kind of face, how far its tier is shut
    vec3 e = (vP-uEyeAt)*uLook;
    gl_Position = vec4(e.xy/uTan,(e.z*(60.+.03)-2.*60.*.03)/(60.-.03),e.z);
}
