// Birches. Only the half that faces the lens is drawn.
precision highp float;
uniform mat4 viewMatrix, projectionMatrix;
uniform vec3 cameraPosition;
in vec3 position;
in vec4 aTree; // x, z, radius, seed
out vec3 vP, vN;
out vec4 vBark;
out float vDepth;
void main() {
    float h = pow(max(0.,position.y+.5),1.6)*17.-.05, s = aTree.w;
    vec2 lean = (vec2(fract(s*7.13),fract(s*3.71))-.5)*.09;
    vec3 c = vec3(aTree.x,h,aTree.y);
    c.xz += lean*h+.05*sin(h*vec2(.7,.9)+s*vec2(40.,23.))*(1.+.1*h);
    float r = aTree.z*(1.-.045*h)*(1.+.7*exp(-5.*max(h,0.))+.05*sin(h*3.1+s*90.));
    vec2 to = normalize(cameraPosition.xz-c.xz);
    float a = position.x*3.14159;
    vec3 n = vec3(to.x*cos(a)-to.y*sin(a),0.,to.x*sin(a)+to.y*cos(a));
    vP = c+r*n;
    vN = n;
    vBark = vec4(a*aTree.z,h,s,aTree.z);
    vec4 e = viewMatrix*vec4(vP*vec3(1.,uMirror,1.),1.);
    vDepth = -e.z;
    gl_Position = projectionMatrix*e;
}
