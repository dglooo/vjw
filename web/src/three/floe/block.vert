// ПОДО ЛЬДОМ · a slab or a piece of rubble: a broken plate somewhere in the air, on its edge or half sunk.
uniform float uMirrored;
in vec3 position;
in float aRim;
in vec4 aPlace, aTurn; // where, how large · how it is turned
in vec2 aKind; // own number, thickness
out vec3 vP, vWorld;
out float vRim;
flat out vec3 vEye;
flat out vec4 vTurn;
flat out vec4 vOwn; // number, thickness, scale, light at its foot
vec3 turn(vec4 q, vec3 v) { return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main() {
    vP = position*aPlace.w;
    vWorld = turn(aTurn,vP)+aPlace.xyz;
    vRim = aRim;
    vTurn = aTurn;
    vOwn = vec4(aKind.x,aKind.y*aPlace.w,aPlace.w,fires(aPlace.xz)*.85+.22*uFire[0].w);
    vec3 eye = uEyeAt, p = vWorld;
    if (uMirrored > .5) { eye.y = -eye.y; p.y = -p.y; }
    vEye = turn(vec4(-aTurn.xyz,aTurn.w),eye-aPlace.xyz);
    gl_Position = onto(seen(p));
}
