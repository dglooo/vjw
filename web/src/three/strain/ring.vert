// НАТЯЖЕНИЕ · a forged band bent into a ring, and the heads of its rivets.
precision highp float;
precision highp int;
uniform int uPick, uShown; // one ring alone, or all that are marked
in vec3 position, normal; // of the band: angle, along the axis, outwards; of a rivet: a dome
out vec3 vP, vN, vAt;
out float vZ;
void main() {
    int id = gl_InstanceID;
#ifdef RIVETS
    int k = uPick >= 0 ? uPick : id/(2*RIVETS), j = id%(2*RIVETS);
    float side = j < RIVETS ? 1. : -1., angle = 6.283185*(float(j%RIVETS)+.5)/float(RIVETS), r = uRing[k].w, big = clamp(r/2.2,.42,1.4), size = .043*big;
    vec3 away = vec3(cos(angle),sin(angle),0.), along = vec3(-away.y,away.x,0.);
    vec3 l = away*(r+position.x*size)+along*position.y*size+vec3(0.,0.,side*(.165*big+position.z*size));
    vec3 n = away*normal.x+along*normal.y+vec3(0.,0.,side*normal.z);
    vAt = vec3(angle*r+position.y*size,position.x*size,3.);
#else
    int k = uPick >= 0 ? uPick : id;
    float r = uRing[k].w, big = clamp(r/2.2,.42,1.4);
    vec3 away = vec3(cos(position.x),sin(position.x),0.);
    vec3 l = away*(r+position.z*big)+vec3(0.,0.,position.y*big), n = away*normal.y+vec3(0.,0.,normal.x);
    vAt = vec3(position.x*r,position.y+position.z*1.3+normal.x*.4,normal.x);
#endif
    vP = uRing[k].xyz+turn(uTurn[k],l);
    vN = turn(uTurn[k],n);
    vAt.y += float(k)*1.7;
    vec3 s = seen(vP);
    vZ = s.z;
    gl_Position = uPick < 0 && (uShown>>k&1) == 0 ? vec4(2.,2.,2.,1.) : onto(s);
}
