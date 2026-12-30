// СТЕКЛО · the room, a closed box: a wall of stripes, a dark polished floor with the light the bodies throw on it, amber tubes at the sides and under the roof, one window behind the camera.
uniform sampler2D uFloor, uWear;
uniform vec4 uWall;  // how far the stripes have moved, width of a pair, distance, how high
uniform vec4 uLamp;  // where the wall is lit from: x, y, reach; how strong the amber tubes are
uniform vec4 uField; // the part of the floor in the light map: middle, half size
const vec3 CREAM = vec3(1.,.575,.36), AMBER = vec3(1.,.38,.055);

float tube(float x, float at, float wide) { x = (x-at)/wide; return 1./(1.+x*x*x*x); }
/** Light on the wall, without the stripes. */
float lit(vec2 p) {
    vec2 q = (p-uLamp.xy)/uLamp.z;
    return 1.42*(.14+.86/(1.+dot(q,q)*1.2));
}
/** Stripes for three colours; what is finer than two pixels becomes their mean before it can shimmer. */
vec3 bars(vec3 s, float w, float soft) {
    vec3 x = 2.*abs(fract(s)-.5);
    float e = max(soft,1.1*w);
    vec3 b = mix(smoothstep(.5-e,.5+e,x),vec3(.5),smoothstep(.1,.24,w));
    b.x = max(b.x,b.y);
    return vec3(b.x,max(b.y,.66*b.x),min(b.y,b.z)); // the fringes are amber on both sides
}
uniform vec3 uThread; // how far the threads of light on the floor have wound, how much they shake, how bright they are
uniform vec4 uGobo;  // stripes in the light on the floor: how strong, width of a pair; how much of the straight light a body leaves in its shadow
bool shaded(vec3 p);
vec3 ground(vec2 p) {
    vec3 c = vec3(.011,.0075,.005);
    if (uGobo.x > 0.) {
        float w = .012/uGobo.y;
        c += CREAM*uGobo.x*bars(vec3(p.x/uGobo.y+uWall.x),w,.05)*(shaded(vec3(p.x,0.,p.y)) ? uGobo.z : 1.)/(1.+.05*dot(p,p));
    }
    else { // threads of light that the bodies have drawn out over the floor; they wind on slowly, a hat shakes them
        vec2 q = p*.19+.05*sin(vec2(2.1,1.7)*p.yx+vec2(uThread.x,-uThread.x*.8))+.02*uThread.y*sin(9.*p.yx);
        float a = textureLod(uWear,q,2.).b, b = textureLod(uWear,q*1.7+.37,2.).b, e = exp(-.09*dot(p-vec2(0.,2.),p-vec2(0.,2.)));
        c += AMBER*uThread.z*e*(pow(1.-min(1.,9.*abs(a-.42)),5.)+.6*pow(1.-min(1.,9.*abs(b-.42)),5.));
    }
    vec2 uv = (p-uField.xy)/uField.zw*.5+.5;
    if (all(lessThan(abs(uv-.5),vec2(.5)))) { vec3 g = textureLod(uFloor,uv,0.).rgb; c += g/(1.+.45*g.r); }
    return c;
}
/** What a ray meets in the room. side: where on the stripes of the other walls, only glass sees them. The wall, or its image in the floor (above zero and below zero turned up), is left to the caller: it needs the stripes of three colours. */
vec3 room(vec3 o, vec3 d, out vec2 wall, out float side) {
    wall = vec2(1e5);
    side = 1e5;
    vec3 e = vec3(sign(d.x)*24.,d.y > 0. ? uWall.w : 0.,d.z > 0. ? 10. : uWall.z), t = (e-o)/(d+step(abs(d),vec3(1e-5))*1e-5);
    if (d.y < 0. && o.y <= 0.) t.y = 1e5;
    float k = min(t.x,min(t.y,t.z));
    vec3 p = o+d*k, dark = vec3(.012,.0085,.006);
    if (k == t.y) {
        if (d.y < 0.) { // black polished stone: the wall stands in it upside down
            float z = min(d.z,-.003);
            if (d.z < -.004) wall = vec2(o.x+d.x*(uWall.z-o.z)/z,-(o.y+d.y*(uWall.z-o.z)/z));
            return ground(p.xz);
        }
        side = p.x;
        return dark+uLamp.w*(1.7*AMBER*tube(p.z,-9.,.4)*smoothstep(9.,7.,abs(p.x-1.))+9.*CREAM*tube(p.z,-4.4,1.1)*tube(p.x,-4.,2.)+1.5*AMBER*tube(p.z,1.,.4)*smoothstep(7.,5.5,abs(p.x-3.))+1.2*AMBER*tube(p.z,6.,.4)*smoothstep(7.,5.5,abs(p.x+1.)));
    }
    if (k == t.x) side = p.z;
    if (k == t.x) return dark+uLamp.w*AMBER*(1.7*tube(p.z,-6.5,.2)+1.2*tube(p.z,-1.5,.16)+1.4*tube(p.z,3.5,.25))*smoothstep(14.,11.,p.y)*smoothstep(1.,2.,p.y);
    if (d.z > 0.) side = p.x;
    if (d.z > 0.) return dark+14.*CREAM*tube(p.x,-6.,1.5)*tube(p.y,9.,1.1)*(.5+.5*step(.07,abs(p.x+6.)))+1.3*uLamp.w*AMBER*tube(p.x,8.5,.3)*smoothstep(9.,7.,p.y);
    wall = p.xy;
    return vec3(0.);
}
