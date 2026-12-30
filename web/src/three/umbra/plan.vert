// From above: behind every trunk, seen from the light, a strip of mist stays dark. Between the strips are the shafts.
precision highp float;
precision highp int;
uniform vec4 uPlanAt;
uniform vec2 uSun; // where the light stands
in vec3 position;
out vec3 vAt;
void main() {
    vec4 T = tree(gl_InstanceID,0);
    vec2 d = normalize(T.xy-uSun), q = position.xy;
    float len = 5.+34.*T.z*2., wide = T.z*(2.2+2.*(q.y*.5+.5));
    vAt = vec3(q.x,q.y*.5+.5,T.z);
    gl_Position = vec4((T.xy+d*len*vAt.y+vec2(-d.y,d.x)*wide*q.x-uPlanAt.xy)*uPlanAt.zw*2.,0.,1.);
}
