precision highp float;
uniform sampler2D uPlate, uNoise;
uniform float uFog, uClock, uFlow, uPressure;
in vec3 vPoint;
in vec2 vFilm;
out vec4 frag;

void main() {
    vec2 p = vFilm;
    // Continue the glade and the distant pines behind the tree line.
    if (vPoint.y<0.) discard;
    float span = max(0.,1093.-p.x);
    float x = p.x+1.69*span;
    float y = abs(p.y);
    // Beyond the last pine, continue the bank with its own stand.
    float outer = 1647.+min(.066*y,19.);
    if (p.x>outer) x = abs(439.-.129*y-.83*(p.x-outer));
    float west = smoothstep(0.,205.,span);
    y += .23*west*(772.-y);
    float basin = smoothstep(1131.,1243.,x)*(1.-smoothstep(1314.,1475.,x));
    y -= basin*max(0.,y-731.)*1.34;
    vec3 c = texture(uPlate,vec2(x,y)/vec2(1672.,941.)).rgb;
    c.r = mix(c.r,.28+.67*c.r,west);
    vec2 q = p*vec2(.000028,.000069)+vec2(-.0024*uFlow,.00057*uClock);
    vec2 cloud = texture(uNoise,q).rg;
    float grain = texture(uNoise,q*4.5+.016*cloud).r;
    float fog = .64*cloud.x+.24*cloud.y+.12*grain;
    float floorMist = smoothstep(501.,809.,p.y+35.*cloud.y);
    float rim = smoothstep(.09,.72,c.r);
    float reach = smoothstep(3940.,5640.,-vPoint.z);
    c.r += uFog*reach*((.132*(fog-.4)+.03*uPressure*cloud.y)*rim+
        floorMist*(.062+.082*fog)+.08*fog*(1.-rim));
    float shade = 1.-.64*smoothstep(1680.,2018.,p.x);
    shade *= 1.-.67*smoothstep(0.,527.,-p.y);
    frag = vec4(c*shade,1.);
}
