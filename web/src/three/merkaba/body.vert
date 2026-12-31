// МЕРКАБА · one body in two pieces: instance 0 is above the seam, instance 1 below it.
in vec3 position, normal, along;
in vec2 uv;
in vec4 rim;
out vec3 vLocal, vStar, vWorld, vN, vT;
out vec2 vUv;
out vec4 vRim;
flat out int vPiece;
void main() {
    vec3 p = position;
#ifdef ROCK
    // Split stone: whole flakes are missing, most of all at the edges.
    vec3 a = texture(uNoise,position*.075+.2).xyz-.5, b = texture(uNoise,position*.21+.7).xyz-.5;
    float inner = smoothstep(0.,.1,min(rim.x,rim.y));
    p += a*.045+floor(b*5.)/5.*.075;
    p += normal*(textureLod(uSkin,uv*.42,2.).x-.55)*.12*inner;
#endif
    vPiece = gl_InstanceID+2*BODY;
    vLocal = p;
    vStar = uBody[BODY]*p;
    vWorld = uTurn[vPiece]*vStar+uShift[vPiece];
    mat3 m = uTurn[vPiece]*uBody[BODY];
    vN = m*normal;
    vT = m*along;
    vUv = uv;
    vRim = rim;
    gl_Position = uView*vec4(vWorld,1.);
}
