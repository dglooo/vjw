// The ropes: a few turns around the pine and a short pull to the knot. The trunk comes from ШОРОХ, so they sway together.
precision highp float;
precision highp int;
uniform mat4 viewMatrix, projectionMatrix;
uniform float uMirror, uFlow, uSway;
uniform vec4 uEnd[10]; // where the rope meets the cloth, or hangs down once it is torn; w = slack
in vec3 position;
in vec4 tree;
in vec2 line; // number, height of the turns
out vec3 vP, vN;
out vec2 vUv;
out float vDepth;

SPINE
vec3 turn(float q) {
    float y = line.y+(q-.5)*.42+.03*sin(q*31.+line.x), a = (tree.x>0. ? 2.2 : .94)+q*4.*6.28318*sign(tree.x);
    float r = tree.z*(1.-.8*pow(y/tree.w,1.25))*(1.+exp(-y/(tree.z*1.5))*.6);
    return spine(y,seed(0.))+vec3(cos(a),0.,sin(a))*(r+.045+.02*sin(a*2.+line.x*4.));
}
vec3 path(float t) {
    vec4 end = uEnd[int(line.x)];
    if (line.x>7.5) return mix(end.xyz,vec3(end.x*1.2,27.,-1.),t)+vec3(0.,0.,-end.w*t*(1.-t));
    if (t<.2) return mix(end.xyz,turn(0.),t*5.)-vec3(0.,end.w*t*5.*(1.-t*5.),0.);
    return turn((t-.2)/.8);
}
void main() {
    float t = position.y+.5, a = position.x*6.28318;
    vec3 p = path(t), d = normalize(path(t+.002)-path(t-.002)), s = normalize(cross(d,abs(d.y)>.8 ? vec3(0.,0.,1.) : vec3(0.,1.,0.)));
    vN = cos(a)*s+sin(a)*cross(d,s);
    p += vN*.042*(1.+1.5*exp(-t*t*2600.)); // thick where the knot is
    vUv = vec2(a,t);
    vP = p;
    vec4 e = viewMatrix*vec4(p.x,p.y*uMirror,p.z,1.);
    vDepth = -e.z;
    gl_Position = projectionMatrix*e;
}
