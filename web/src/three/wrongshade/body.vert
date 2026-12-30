in vec3 position;
in vec4 aAt, aTurn; // where the pivot stands and the size of the body; the turn
in vec3 aPivot, aLow, aHigh; // the box of this part of the body
in vec2 aPart; // which body, which piece of it (−1: all of it)
flat out vec3 vEye, vLow, vHigh, vPivot;
flat out vec4 vAt, vTurn;
flat out vec2 vPart;
out vec3 vRay;
vec3 turn(vec4 q, vec3 v) { return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main() {
    vec4 back = vec4(-aTurn.xyz,aTurn.w);
    vec3 world = aAt.xyz+turn(aTurn,mix(aLow,aHigh,position*.5+.5)-aPivot)*aAt.w;
    vEye = turn(back,(uEyeAt-aAt.xyz)/aAt.w)+aPivot;
    vRay = turn(back,(world-uEyeAt)/aAt.w);
    vLow = aLow; vHigh = aHigh; vPivot = aPivot; vAt = aAt; vTurn = aTurn; vPart = aPart;
    gl_Position = aAt.w > 0. ? clip(world) : vec4(0.,0.,2.,1.);
}
