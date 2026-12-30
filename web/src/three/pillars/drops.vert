// Oil and grit that leap off the tops: a few with every hat, a spray of them when the front passes. Each lands where it came from.
in vec3 position;
uniform vec4 uLeap[2]; // the hat, the blow: where, seconds since, how hard
uniform vec2 uCount;
flat out float vGrit;
out vec2 vPut;
out vec3 vP;
vec4 lots(vec2 c) { vec4 q = fract(vec4(c.xyxy)*vec4(.1031,.1030,.0973,.1099)); q += dot(q,q.wzxy+33.33); return fract((q.xxyz+q.yzzw)*q.zywx); }
void main() {
    int blow = int(gl_InstanceID >= HATS);
    vec4 l = uLeap[blow], a = lots(vec2(gl_InstanceID,uCount[blow])+.5), b = lots(vec2(gl_InstanceID,uCount[blow])+91.5);
    vec2 to = l.xy+(a.xy-.5)*(blow > 0 ? 9. : 6.);
    ivec2 c = beside(to.x,int(round(to.y)));
    vec3 top = vec3(float(c.x)+off(c.y)+(a.z-.5)*.8,cell(c).x,float(c.y)+(a.w-.5)*.8);
    float t = l.z-(blow > 0 ? distance(l.xy,to)/34. : .03*b.w), grit = step(.6,b.z);
    vec3 v = vec3((b.x-.5)*1.1,(1.3+2.6*b.y*b.y)*l.w,(b.w-.5)*1.1), g = vec3(0.,mix(-13.,-6.,grit),0.);
    vec3 p = top+v*t+.5*g*t*t, way = v+g*t, V = normalize(uEyeAt-p), along = normalize(way), across = normalize(cross(along,V));
    float size = mix(.005+.03*b.z*b.z,.0035,grit);
    vPut = position.xy;
    vGrit = grit;
    vP = p+along*position.y*(size+.007*length(way))+across*position.x*size;
    gl_Position = t > 0. && p.y > top.y-.01 && dot(p-uEyeAt,uLook[2]) > 1.3 ? clip(vP) : vec4(0.,0.,2.,1.);
}
