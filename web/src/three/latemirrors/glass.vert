// ОПОЗДАВШИЕ ЗЕРКАЛА · a mirror, whole, cracked, or in the air. Every piece knows its place in the frame and its way round him.
precision highp float;
precision highp int;
uniform vec4 uFoot[MOST], uSlab[MOST], uMood[MOST]; // x, y, z, turn · width, height, thickness, lean · crack, away, roll, red
uniform mat3 uLook;
uniform vec3 uEyeAt, uHeart; // him
uniform vec2 uTan;
uniform float uFlip, uSwirl;
in vec3 position, aOut;
in vec4 aCell, aId;
out vec3 vAt, vWorld, vNormal, vX, vY;
out vec2 vSpan;
out float vRim;
flat out vec4 vCell; // three random numbers, the size of the piece in metres
flat out ivec3 vId;  // mirror, face, on the frame
float h(float n) { return fract(sin(n*127.1+aCell.w*311.7+aId.x*17.3)*43758.5453); }
mat3 about(vec3 a, float t) {
    float c = cos(t), s = sin(t), k = 1.-c;
    return mat3(c+k*a.x*a.x,k*a.x*a.y+s*a.z,k*a.x*a.z-s*a.y,k*a.x*a.y-s*a.z,c+k*a.y*a.y,k*a.y*a.z+s*a.x,k*a.x*a.z+s*a.y,k*a.y*a.z-s*a.x,c+k*a.z*a.z);
}
void main() {
    int i = int(aId.x);
    vec4 foot = uFoot[i], slab = uSlab[i], mood = uMood[i];
    vec3 size = slab.xyz, c = vec3((aCell.x-.5)*size.x,aCell.y*size.y,0.), q = vec3((position.xy-aCell.xy)*size.xy,position.z*size.z*mix(1.,.4,mood.y)), n = normalize(aOut/max(size,1e-3));
    vAt = c+q;
    // A cracked mirror keeps its pieces, but no two of them stand in one plane.
    float k = mood.x;
    vec3 axis = normalize(vec3(h(1.)-.5,h(2.)-.5,.5*(h(3.)-.5)));
    mat3 r = about(axis,k*(h(4.)-.5)*.75);
    q = r*q;
    n = r*n;
    c += k*vec3(normalize(aCell.xy-vec2(.52,.6))*(.015+.06*h(5.)),(h(6.)-.2)*.42);
    mat3 stand = about(vec3(0.,1.,0.),foot.w)*about(vec3(1.,0.,0.),-slab.w)*about(vec3(0.,0.,1.),-mood.z);
    vec3 at = foot.xyz+stand*c;
    q = stand*q;
    n = stand*n;
    float e = mood.y, own = size.x > 0. ? aCell.z*sqrt(size.x*size.y) : 0.;
    if (e > 0.) {
        // The storm goes round him. In front of him the pieces pass above and below, never across his face.
        vec3 from = at-uHeart;
        float mass = smoothstep(.2,.8,own), swirl = uSwirl*mix(.35,1.,mass); // the large ones carry the blow, the crumbs hang in the air
        float wide = max(pow(h(8.),.8),.85*mood.w), a = atan(from.x,from.z)+(h(7.)-.5)*4.4+swirl*(.55+.9*(1.-wide))*(.8+.4*h(12.));
        a += .62*sin(a); // they hurry past the lens and linger behind him
        a = mix(a,3.14+1.2*sin(a),mood.w); // the red ones never leave his back
        float front = cos(a);
        float far = mix(1.35,3.1,wide)*mix(1.,1.9,smoothstep(.2,-.6,front)), lane = h(9.);
        float high = mix(mix(-.05,3.5,lane),lane < .5 ? mix(.1,.75,lane*2.) : mix(1.95,2.7,lane*2.-1.),smoothstep(.5,.9,front));
        vec3 to = uHeart+vec3(sin(a)*far,high+.12*sin(uSwirl*1.7+6.3*h(13.)),front*far);
        at = mix(at,to,e)+vec3(0.,.5*e*(1.-e),0.);
        r = about(axis,e*(.5+2.2*h(10.))+(h(11.)-.5)*2.4*swirl*e);
        q = r*q*mix(1.,1.25,e);
        n = r*n;
        stand = r*stand;
    }
    vWorld = at+q;
    vNormal = n;
    vX = stand[0];
    vY = stand[1];
    vCell = vec4(h(21.),h(22.),h(23.),own);
    vRim = aId.w;
    vId = ivec3(i,int(aId.y),int(aId.z));
    vSpan = vec2(dot(q,uLook[0]),dot(q,uLook[1]))/max(own,.01);
    vec3 d = vec3(vWorld.x,vWorld.y*uFlip,vWorld.z)-uEyeAt, p = vec3(dot(d,uLook[0]),dot(d,uLook[1]),dot(d,uLook[2]));
    const float NEAR = .12, FAR = 60.;
    gl_Position = vec4(p.xy/uTan,(p.z*(FAR+NEAR)-2.*FAR*NEAR)/(FAR-NEAR),p.z);
    if (size.x <= 0.) gl_Position = vec4(0.,0.,-9.,1.);
}
