// СТЕКЛО · the solids: a ball, a drum or a lens cut by planes, and the relief of old cast glass on their faces.
#define MOST 36
#define CUTS 10
uniform int uCount;
uniform vec4 uBall[MOST];     // the pivot in the room, radius around it
uniform vec4 uTurn[MOST];     // quaternion, body -> room
uniform vec4 uForm[MOST];     // 0 planes, 1 ball, 2 drum along y, 3 lens along z; radius; radius of the bent faces; half its thickness
uniform vec4 uHeart[MOST];    // the pivot in the body, how many planes
uniform vec4 uMark[MOST];     // the worked place on the body, how wide
uniform vec4 uWork[MOST];     // depth of the cone there, of the rings there, height of the slow waves, how many planes are its own + 32 for every body before it
uniform float uSeam[MOST];    // the cracks are open as far as this from the worked place
uniform vec4 uCut[MOST*CUTS]; // normal and distance of a plane
const float DENSE = 1.52;     // how much it bends the light

bool native_(int i, int face) { return face >= 20 || face < int(mod(uWork[i].w,32.)); }
/** A crack that has not come this far, or has closed again: nothing is there. Below zero it is a hairline: seen on the faces, no wall inside. */
bool shut(int i, int face, vec3 p) { return !native_(i,face) && distance(p,uMark[i].xyz) > uSeam[i]; }
vec3 spin(vec4 q, vec3 v) { return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
vec3 unspin(vec4 q, vec3 v) { return v+2.*cross(q.xyz,cross(q.xyz,v)-q.w*v); }
void bound(float a, float b, float c, int id, inout vec2 t, inout ivec2 face) {
    float h = b*b-a*c;
    if (h <= 0. || a < 1e-7) { if (c > 0.) t = vec2(1.,-1.); return; }
    h = sqrt(h);
    if ((-b-h)/a > t.x) { t.x = (-b-h)/a; face.x = id; }
    if ((-b+h)/a < t.y) { t.y = (-b+h)/a; face.y = id; }
}
/** Where a line goes into a piece and out of it, in the frame of the body; faces: planes 0…, 20 the round one, 21 and 22 the bent ones. */
int most = 99; // how many planes of a piece count
bool crosses(int i, vec3 o, vec3 d, out vec2 t, out ivec2 face) {
    vec4 f = uForm[i];
    t = vec2(-1e4,1e4);
    face = ivec2(-1);
    if (f.x == 1.) bound(1.,dot(o,d),dot(o,o)-f.y*f.y,20,t,face);
    else if (f.x == 2.) bound(dot(d.xz,d.xz),dot(o.xz,d.xz),dot(o.xz,o.xz)-f.y*f.y,20,t,face);
    else if (f.x == 3.) {
        bound(dot(d.xy,d.xy),dot(o.xy,d.xy),dot(o.xy,o.xy)-f.y*f.y,20,t,face);
        vec3 a = o+vec3(0.,0.,f.z-f.w), b = o-vec3(0.,0.,f.z-f.w);
        bound(1.,dot(a,d),dot(a,a)-f.z*f.z,21,t,face);
        bound(1.,dot(b,d),dot(b,b)-f.z*f.z,22,t,face);
    }
    int n = min(most,int(uHeart[i].w));
    for (int j = 0; j < n && t.x < t.y; j++) {
        vec4 c = uCut[i*CUTS+j];
        float k = dot(c.xyz,d), q = c.w-dot(c.xyz,o);
        if (abs(k) < 1e-6) { if (q < 0.) return false; }
        else if (k > 0.) { if (q/k < t.y) { t.y = q/k; face.y = j; } }
        else if (q/k > t.x) { t.x = q/k; face.x = j; }
    }
    return t.x < t.y;
}
vec3 flank(int i, int face, vec3 p) {
    vec4 f = uForm[i];
    if (face < 20) return uCut[i*CUTS+face].xyz;
    if (face == 21) return normalize(p+vec3(0.,0.,f.z-f.w));
    if (face == 22) return normalize(p-vec3(0.,0.,f.z-f.w));
    return normalize(f.x == 1. ? p : f.x == 2. ? vec3(p.x,0.,p.z) : vec3(p.xy,0.));
}
/** The next face along the edge: how far, and where it looks. */
float brink(int i, int face, vec3 p, out vec3 m) {
    vec4 f = uForm[i];
    float gap = 9.;
    m = vec3(0.);
    int n = int(uHeart[i].w);
    for (int j = 0; j < n; j++) if (j != face && (native_(i,j) || distance(p,uMark[i].xyz) <= abs(uSeam[i]))) { // a closed crack has no edge
        vec4 c = uCut[i*CUTS+j];
        float g = c.w-dot(c.xyz,p);
        if (g < gap) { gap = g; m = c.xyz; }
    }
    if (f.x > 0. && face != 20) {
        float g = f.y-length(f.x == 1. ? p : f.x == 2. ? vec3(p.x,0.,p.z) : vec3(p.xy,0.));
        if (g < gap) { gap = g; m = flank(i,20,p); }
    }
    if (f.x == 3.) for (int s = 21; s < 23; s++) if (s != face) {
        float g = f.z-length(p+vec3(0.,0.,(s == 21 ? 1. : -1.)*(f.z-f.w)));
        if (g < gap) { gap = g; m = flank(i,s,p); }
    }
    return gap;
}
/** How the face leans away from the ideal one: slow waves of the casting, and one worked place, a cone (lines run into it) or rings. */
vec3 relief(int i, vec3 p, vec3 n, bool own) {
    vec4 w = uWork[i], m = uMark[i];
    float own_ = floor(w.w/32.);
    vec3 q = 1.7*p+own_*1.7, g = w.z*vec3(sin(1.3*q.y+1.6*sin(.9*q.z)),sin(1.1*q.z+1.4*sin(1.2*q.x)),sin(1.4*q.x+1.5*sin(.8*q.y)));
    if (!own) g += .042*vec3(sin(9.*p.y+3.*sin(7.*p.x)),sin(11.*p.z+2.*sin(8.*p.y)),sin(10.*p.x+3.*sin(6.*p.z)));
    vec3 v = p-m.xyz;
    v -= n*dot(v,n);
    float r = length(v)+1e-4, x = r/m.w;
    if (x < 1. && dot(p-m.xyz,p-m.xyz) < 2.*r*r+.2) {
        g += w.x*v/r*(1.-x)*(1.-x);
        g += w.y*log(max(x,.004))*vec3(1.,0.,0.);
    }
    return normalize(n+g-n*dot(n,g));
}
