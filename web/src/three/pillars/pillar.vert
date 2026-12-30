// Three faces of a pillar are enough: its top, and the two sides that look at the lens.
in vec3 position; // two corners, and the face: 0 top, 1 across x, 2 across z
in vec2 aCell; // from the lens outwards
uniform vec2 uHome;
flat out vec4 vLot, vTops; // four lots; the height of this pillar, of the one it faces, of those to the left and right
flat out vec3 vLit; // light in the gap in front, in the gaps at the left and right end
flat out vec3 vFace;
out vec3 vP;
out vec2 vAt; // on the top: −.5 … .5; on a side: along it, and down from its upper edge
vec4 lots(vec2 c) { vec4 q = fract(vec4(c.xyxy)*vec4(.1031,.1030,.0973,.1099)); q += dot(q,q.wzxy+33.33); return fract((q.xxyz+q.yzzw)*q.zywx); }
float own(ivec2 c, float k) { return mix(.12,1.6,pow(lots(vec2(c)+k).x,3.)); } // no two shafts are as bright
void main() {
    ivec2 c = ivec2(uHome+aCell);
    vec2 stands = vec2(c)+vec2(off(c.y),0.);
    ivec2 to = ivec2(vec2(greaterThan(uEyeAt.xz,stands))*2.-1.);
    vec4 me = cell(c);
    vLot = lots(vec2(c)+171.);
    float h = me.x, half_ = .5-uGap*(.8+.5*vLot.x);
    vec2 mid = stands+(vLot.yz-.5)*1.3*uGap;
    if (position.z < .5) {
        vFace = vec3(0.,1.,0.);
        vAt = position.xy*half_;
        vP = vec3(mid.x+vAt.x,h,mid.y+vAt.y);
        vTops = vec4(h);
        vLit = vec3(1.);
    } else {
        bool x = position.z < 1.5;
        ivec2 n = x ? ivec2(to.x,0) : ivec2(0,to.y), s = x ? ivec2(0,1) : ivec2(1,0), l = c-s, r = c+s, g = c;
        float hn;
        if (x) {
            hn = cell(c+n).x;
            g = min(c,c+n);
            l = beside(stands.x+.45*float(to.x),c.y-1);
            r = beside(stands.x+.45*float(to.x),c.y+1);
        } else hn = min(cell(beside(stands.x-.45,c.y+to.y)).x,cell(beside(stands.x+.45,c.y+to.y)).x); // it faces two
        float low = min(h,hn)-14.;
        vFace = vec3(n.x,0,n.y);
        vTops = vec4(h,hn,cell(l).x,cell(r).x);
        vLit = x ? vec3(cell(g).y*own(g,31.),cell(l).z*own(l,77.),me.z*own(c,77.)) : vec3(0.,cell(l).y*own(l,31.),me.y*own(c,31.));
        vAt = vec2(position.x*half_,position.y > 0. ? 0. : h-low);
        vP = vec3(mid.x,h-vAt.y,mid.y)+vec3(s.x,0,s.y)*vAt.x+vFace*half_;
    }
    gl_Position = clip(vP);
}
