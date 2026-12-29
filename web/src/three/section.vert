precision highp float;
precision highp int;

uniform mat4 viewMatrix, projectionMatrix;
uniform vec4 uPlace[24], uForm[24], uLean[24];
uniform mat4 uViewWas;   // camera and slabs one frame ago, for the shutter
uniform vec4 uPlaceWas[24], uLeanWas[24];
uniform vec4 uSolid;     // half thickness, chamfer, world units per pixel at depth 1, side slope
in vec3 position;        // corner 0…11, ring: 0 near centre, 1–2 near chamfer, 3–4 far chamfer, 5 far centre
in vec3 normal;          // direction in twelfths of a turn, tilt out of the cut −1…1, part
centroid out vec3 vLocal, vWorld; // an edge-on slab must not be shaded outside its own outline
centroid out vec3 vWas;            // where this point was on the screen one frame ago, before the divide
out vec3 cLocal, cWorld, cWas;     // the same three at the centre of the pixel
centroid out vec2 vLip;           // 0 at the cut, 1 at the side; how much of a widened chamfer is real
flat out vec3 vNormal;
flat out ivec3 vPart;    // slab, part: 0 near cut, 1 near chamfer, 2 side, 3 far chamfer, 4 far cut; side direction
flat out vec2 vHull;     // the alternating inradii of this slab

const float S6 = 1.0471975512;
vec2 dir(float a) { return vec2(cos(a),sin(a)); }

// Turns v by the lean of a slab about an axis in its own cut; back undoes it.
vec3 tip(vec3 v, vec2 lean, float back) {
    float a = length(lean);
    if (a < .0001) return v;
    vec3 k = vec3(lean.y,-lean.x,0.)/a;
    float c = cos(a), s = back*sin(a);
    return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c);
}

// Dürer's solid cut across its axis: three sides close in while the other three open out.
vec2 hull(float s) { return 1.56*vec2(1.-.30*s,1.+.30*s); }

vec2 corner(int i, vec2 h, float bevel) {
    int k = i/2;
    bool even = (k & 1) == 0;
    float here = even ? h.x : h.y, next = even ? h.y : h.x;
    vec2 n = dir(S6*float(k)), t = vec2(-n.y,n.x);
    vec2 p = n*here + t*(2.*next-here)*.5773502692;
    vec2 m = dir(S6*float(k+1));
    return (i & 1) == 0 ? p-t*bevel : p+vec2(-m.y,m.x)*bevel;
}

void main() {
    int id = gl_InstanceID, ring = int(position.y+.5);
    vec4 place = uPlace[id], form = uForm[id], lean = uLean[id];
    float half_ = uSolid.x, z = place.z;

    // Keep the lit chamfer at least a pixel and a half wide; the shader takes the excess light back.
    float depth = max(.3,-(viewMatrix*vec4(place.xyz,1.)).z);
    float lip = max(uSolid.y,1.6*depth*uSolid.z);
    float side = 1.-2.*step(2.5,position.y);
    float inset = ring == 1 || ring == 4 ? lip : 0.;
    float level = side*(ring == 2 || ring == 3 ? half_-uSolid.y : half_);
    vec2 h = hull(form.y+uSolid.w*level)-inset;
    vec3 p = vec3(ring == 0 || ring == 5 ? vec2(0.) : corner(int(position.x+.5),h,1.7*lip),level);

    float a = normal.x*.5*S6;
    vec3 n = normalize(vec3(dir(a)*(1.-abs(normal.y)),normal.y));
    int facing = int(normal.x+.5);
    if (abs(normal.y) < .4 && (facing & 1) == 0) n = normalize(vec3(dir(a),((facing & 2) == 0 ? .468 : -.468)*uSolid.w));

    vLocal = p;
    vHull = hull(form.y+uSolid.w*side*half_);
    vLip = vec2(ring == 2 || ring == 3 ? 1. : 0.,uSolid.y/lip);
    vPart = ivec3(id,int(normal.z+.5),facing);

    float co = cos(place.w), si = sin(place.w);
    mat2 turn = mat2(co,si,-si,co);
    p.xy = turn*p.xy;
    n.xy = turn*n.xy;
    p = tip(p,lean.xy,1.);
    n = tip(n,lean.xy,1.);
    vWorld = p+vec3(place.xy,z);
    vNormal = n;
    gl_Position = projectionMatrix*viewMatrix*vec4(vWorld,1.);

    vec4 was = uPlaceWas[id];
    co = cos(was.w); si = sin(was.w);
    p = tip(vec3(mat2(co,si,-si,co)*vLocal.xy,vLocal.z),uLeanWas[id].xy,1.)+was.xyz;
    vWas = (uViewWas*vec4(p,1.)).xyw;
    cLocal = vLocal; cWorld = vWorld; cWas = vWas;
}
