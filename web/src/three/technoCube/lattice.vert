uniform mat4 projectionMatrix, viewMatrix;
uniform vec3 uHub;
uniform float uRadius;
uniform float uLens, uHats, uBass, uKick, uHaze;
uniform int uRole;
out vec3 vLight;
out float vGlint;

// Fibres and ferrules both sample the same pinned, deflected cable.
vec3 cable(int id,float y) {
    vec2 site = vec2(id%17,id/17)*.103-.824;
    float radius = max(.01,length(site));
    float wave = 4.1*site.x-2.9*site.y-.94*uFlow;
    float inside = (1.-y*y)*(1.-smoothstep(.55,.85,max(abs(site.x),abs(site.y))));
    float bow = .021+.037*uBass+.046*uKick;
    vec2 d = vec2(sin(wave+4.*y),cos(.83*wave-3.*y));
    site += inside*(d*bow+site/radius*(.08*uOpen+.065*uKick));
    return vec3(site.x,y*.866,site.y);
}

void main() {
    int id = gl_VertexID;
    float seed = hash(vec2(float(id),413.1));
    vec3 p;
    float width, energy;
    float pearl = 0.;
    vGlint = 0.;
    if (uRole<2) {
        bool line = uRole==0;
        int strand = line ? id/24 : id/13;
        float row = float(line ? (id%24+1)/2 : id%13)/6.-1.;
        float seed0 = hash(vec2(float(strand),18.3));
        p = cable(strand,row);
        float r = length(p.xz);
        float ph = 3.4*p.x-2.2*p.z-6.7*p.y+uFlow;
        float hit = bell(7.*(ph-6.283*floor(.5+ph/6.283)));
        float gap = smoothstep(.19,.40+uOpen*.21,r);
        float tooth = sin(7.4*uClock+seed*94.+row*7.);
        energy = line ? .073+.089*hit : (.17+.45*seed0+1.06*hit)*(1.+.86*uHats*tooth);
        energy *= gap;
        width = .0064+.0028*seed0+.003*hit;
        if (!line) {
            pearl = hit*.32;
            vGlint = hit*seed;
        }
    } else if (uRole==2) {
        // Three filaments per wave crest, folded and twisted through a sleeve.
        float spoke = float(id/54)/92.;
        float ring = float((id/3)%18)/17.;
        float side = float(id%3)-1.;
        float a = 6.2831853*spoke+.26*uClock;
        float twist = 2.*a+.64*uFlow+.98*ring;
        float shock = uKick*bell((ring-.96*(1.-uKick))*5.7);
        float crease = sin(a+uClock);
        float h = .198+.176*uBass+.126*uOpen;
        float r = mix(.274+.225*uOpen,.805,ring)+.038*shock-.018*side*crease;
        float fold = (.95+uBass)*sin(twist-.48);
        float y = h*sin(twist)+(.49-ring)*.54*cos(a+uFlow*.41);
        y += .154*shock+.034*side+.052*sin(6.*a+2.*ring+.54*uFlow);
        a += .37*fold*(1.-ring)+.24*y;
        p = vec3(r*sin(a),y,r*cos(a));
        float wave = 4.*a+5.*ring-2.6*uFlow;
        float glint = sin(wave+2.8*seed);
        vGlint = pow(max(0.,glint),6.)*uHats;
        pearl = .055+.54*vGlint;
        width = .009+.002*seed-.0031*abs(side);
        energy = (1.32-.67*abs(side))*(.74+.32*seed+.78*vGlint+.23*glint);
    } else {
        // Loose particles hang on both sides of the installation.
        vec3 seed3 = vec3(seed,hash(vec2(float(id),.32)),hash(vec2(float(id),.62)));
        p = 7.*(seed3-.5);
        p.y = mod(p.y+.029*uClock+3.5,7.)-3.5;
        p.xz += .134*vec2(sin(seed*41.+.23*uClock),cos(seed*59.+.29*uClock));
        width = .0023+.0026*seed;
        energy = uHaze*(.16+.23*seed);
    }
    vec4 view = viewMatrix*vec4(p,1.);
    gl_Position = projectionMatrix*view;
    float px = width*uLens/max(1.,-view.z);
    gl_PointSize = max(2.4,px*4.25);
    float depth = 1.-.79*smoothstep(3.76,6.48,-view.z);
    if (uRole==2) {
        // Let the rotor show through the dense crests at both ends of its orbit.
        vec3 hub = (viewMatrix*vec4(uHub,1.)).xyz;
        float span = length(view.xy-hub.xy*(view.z/hub.z))/uRadius;
        float clear = smoothstep(.72,1.62,span);
        depth *= mix(.28+.28*uOpen,.79+.21*uOpen,clear);
    }
    if (uRole==3) depth = .76*smoothstep(.8,3.,-view.z);
    float response = cut(p.y);
    vec3 hue = mix(ice,ruby,red(p)*(1.-pearl));
    vLight = depth*energy*(hue+response*vec3(2.4,.32,.18));
    if (uRole!=0) vLight *= min(1.,px*2.)*(1.+uSpark*vGlint);
}
