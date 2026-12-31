// ДЕВЯТЬ ЛЕЗВИЙ · iron and ash in the world. A blade leans, slides, turns about the middle and rises; the ground gives way to the shaft.
precision highp float;
uniform mat4 uClip;
uniform vec4 uPose[PARTS]; // height, turn, slide outwards, lean
uniform float uHeat[PARTS];
uniform vec4 uShape; // stretch of the figure, depth of a blade, how far the shaft is open, turn of the mechanism
in vec3 position;
out vec3 vAt, vNormal, vTangent;
out vec3 vSkin; // the place on the part itself: the relief of the iron moves with it
out vec4 vData;
out float vHeat;
#ifdef ASH
in vec2 near;
in vec3 normal;
#else
in vec3 normal;
in vec2 centre;
in vec4 data;
#endif
vec2 turned(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c*p.x-s*p.y,s*p.x+c*p.y); }
void main() {
    vec3 p = position, n = normal;
    vSkin = position;
    vHeat = 0.;
#ifdef ASH
    vData = vec4(-1.,5.,near);
    float fall = uShape.z*smoothstep(1.3,.0,near.x)*step(length(p.xz*vec2(.7,1.)),4.6);
    p.y -= .35*fall;
#else
    vData = data;
    int i = int(data.x);
    if (data.y > 1.5 && data.y < 2.5) vSkin = vec3(dot(position.xz,normalize(vec2(-normal.z,normal.x)+1e-5))+.37*data.x,position.y < -.5 ? -1.2 : position.y,0.);
#ifdef SHAFT
    float k = float(gl_InstanceID);
    p.xz *= 1.-.062*k-.012*k*k*.5;
    p.y = (p.y < -.5 ? -1.9 : p.y)-.12-1.5*k;
    p.y -= 12.*(1.-uShape.z);
    vSkin += vec3(3.7*k,1.9*k,1.9*k);
#else
    bool blade = i < CELLS+FRAMES;
    vec4 pose = uPose[i];
    vHeat = uHeat[i];
    if (blade) {
        vec2 c = centre*vec2(uShape.x,1.), r = length(c) > .1 ? normalize(c) : vec2(0.,1.);
        p.x *= uShape.x;
        n = normalize(n*vec3(1./uShape.x,1.,1.));
        if (p.y < -.5) p.y = i < CELLS ? -uShape.y : -.34;
#ifdef DEEP
        float k = float(gl_InstanceID);
        pose = vec4(-10.5-1.6*k,uShape.w*(mod(k,2.) < .5 ? 1. : -1.)*(1.+.4*k),.7-.2*k,.5*sin(uShape.w+k));
        vHeat = 2.2;
#endif
        vec3 q = p-vec3(c.x,0.,c.y);
        float co = cos(pose.w), si = sin(pose.w), a = dot(q.xz,r), b = dot(n.xz,r);
        q = vec3(q.xz+r*(a*co-q.y*si-a),q.y*co+a*si).xzy;
        n = vec3(n.xz+r*(b*co-n.y*si-b),n.y*co+b*si).xzy;
        p.xz = turned(q.xz+c+r*pose.z,pose.y);
        n.xz = turned(n.xz,pose.y);
        p.y = q.y;
    } else if (p.y < -.5) p.y = -1.-3.*max(0.,pose.x);
    p.y += pose.x;
#endif
#endif
    vAt = p;
    vNormal = n;
    vTangent = abs(n.y) > .6 ? vec3(1.,0.,0.) : normalize(vec3(-n.z,0.,n.x));
    gl_Position = uClip*vec4(p,1.);
}
