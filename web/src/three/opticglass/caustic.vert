// СТЕКЛО · the light through a body: a net of rays is bent as the glass bends it and laid on the floor.
precision highp float;
precision highp int;
in vec3 position;
uniform vec3 uSun; // which way the light goes
uniform vec4 uGlass;
uniform vec4 uField;
uniform float uShiver;
uniform vec4 uGobo;
out vec2 vFrom, vAt;
out vec3 vTint;
out float vHit, vWay; // vWay: through which faces it went; a net torn between two ways is no light
void main() {
    int i = gl_InstanceID;
    vec4 b = uBall[i];
    vec3 u = normalize(cross(uSun,vec3(0.,1.,.13))), v = cross(u,uSun), d = uSun;
    vec2 g = position.xy*b.w*1.02;
    d = normalize(d+uShiver*vec3(sin(7.*position.y+3.*position.x),0.,sin(8.*position.x-2.*position.y)));
    vec3 o = b.xyz+u*g.x+v*g.y-uSun*b.w*2.;
    vec2 t;
    ivec2 f;
    vFrom = g;
    vAt = (o-uSun*(o.y/uSun.y)).xz; // where the ray would have met the floor without the glass
    vTint = vec3(0.);
    vHit = vWay = 0.;
    gl_Position = vec4(9.,9.,0.,1.);
    vec3 q = unspin(uTurn[i],o-b.xyz)+uHeart[i].xyz, l = unspin(uTurn[i],d);
    if (!crosses(i,q,l,t,f) || shut(i,f.x,q+l*t.x)) return;
    q += l*t.x;
    l = refract(l,relief(i,q,flank(i,f.x,q),true),1./DENSE);
    float way = 0.;
    vWay = float(f.x);
    for (int e = 0; e < 4; e++) {
        most = 99;
        if (!crosses(i,q,l,t,f)) return;
        if (shut(i,f.y,q+l*t.y)) { // a closed crack does not stop the light
            most = int(mod(uWork[i].w,32.));
            if (!crosses(i,q,l,t,f)) return;
        }
        q += l*t.y;
        way += t.y;
        vWay = vWay*3.+float(f.y)+1.;
        vec3 n = relief(i,q,flank(i,f.y,q),true);
        n = normalize(n+(uGobo.x > 0. ? .05 : .085)*vec3(sin(5.*q.y+3.*sin(3.*q.x+uShiver*9.)),0.,sin(6.*q.x+3.*sin(4.*q.z))));
        vec3 r = refract(l,-n,DENSE);
        if (dot(r,r) > .5) { l = r; vHit = 1.; break; }
        l = reflect(l,n);
    }
    o = spin(uTurn[i],q-uHeart[i].xyz)+b.xyz;
    d = spin(uTurn[i],l);
    if (d.y > -.05) { vHit = 0.; return; }
    vec2 p = o.xz-d.xz*o.y/d.y;
    vTint = exp(-way*uGlass.x*vec3(.05,.2,.5))*exp(-.07*length(p-o.xz));
    gl_Position = vec4((p-uField.xy)/uField.zw,0.,1.);
}
