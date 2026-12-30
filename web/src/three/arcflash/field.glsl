// Two charged spheres with their mirror charges, and one charge that wanders. Real field, real lines.
uniform vec4 uA, uB, uQ[5]; // centre and radius; where a charge is and how strong
vec3 field(vec3 p) {
    vec3 e = vec3(0.);
    for (int i=0; i<5; i++) {
        vec3 d = p-uQ[i].xyz;
        float r = dot(d,d)+(i == 4 ? .5 : .002); // the wanderer is a soft cloud: it bends lines and gathers none
        e += uQ[i].w*d/(r*sqrt(r));
    }
    return e;
}
