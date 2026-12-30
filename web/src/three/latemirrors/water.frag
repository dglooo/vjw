// ОПОЗДАВШИЕ ЗЕРКАЛА · shallow black water: everything stands in it a second time, broken.
precision highp float;
precision highp int;
precision highp sampler2DArray;
uniform sampler2D uUnder;
uniform vec2 uRes, uTan;
uniform vec3 uEyeAt;
uniform mat3 uLook;
uniform vec4 uRing[RINGS], uWell; // x, z, age, force · he, lying in the water: x, z, size, there
uniform float uLong, uMirror, uCalm, uFilm; // the last: a shallow film, 0 where the water itself is the picture
in vec3 vWorld;
layout(location=0) out vec4 frag;
void main() {
    vec2 p = vWorld.xz, uv = gl_FragCoord.xy/uRes;
    vec3 to = uEyeAt-vWorld;
    float far = length(to), t = uDrift;
    vec3 e = to/far;
    // Two sets of small waves against each other, and one long breath below them.
    vec2 q = p*vec2(.12,.2)+vec2(.012,.02)*t, r = p*vec2(.33,.62)-vec2(.03,.011)*t, z = p*vec2(.8,2.1)+vec2(.02,-.05)*t;
    const float D = .004;
    vec2 s = vec2(texture(uWave,q+vec2(D,0.)).r-texture(uWave,q-vec2(D,0.)).r,texture(uWave,q+vec2(0.,D)).r-texture(uWave,q-vec2(0.,D)).r)*3.2;
    s += vec2(texture(uWave,r+vec2(D,0.)).r-texture(uWave,r-vec2(D,0.)).r,texture(uWave,r+vec2(0.,D)).r-texture(uWave,r-vec2(0.,D)).r)*2.4;
    s += (texture(uWave,z).bg-.5)*.9*smoothstep(12.,2.,far);
    s *= uCalm*.8;
    float crest = 0.;
    for (int i=0; i<RINGS; i++) {
        vec2 d = p-uRing[i].xy;
        float l = length(d), a = uRing[i].z, x = l-.16-1.5*a, k = uRing[i].w*exp(-1.1*a)*exp(-pow(x/(.16+.3*a),2.))*smoothstep(0.,.05,a);
        s += d/max(l,.05)*k*sin(x*24.)*min(1.5,3.*uCalm);
        crest += k*max(0.,cos(x*24.));
    }
    float look = clamp(e.y,.02,1.), fresnel = mix(uMirror,1.,pow(1.-look,3.));
    // On the way to the eye a slope moves what it shows, far more along the line of sight than across it.
    vec2 ahead = normalize(-to.xz), off = vec2(dot(s,vec2(-ahead.y,ahead.x))*mix(.05,.02,uFilm),dot(s,ahead)*.11)/(.35+.4*far*look)*vec2(uTan.y/uTan.x,1.);
    vec3 c = vec3(0.);
    float sum = 0.;
    // A film of water: what stands in it is drawn long towards the eye.
    for (int i=0; i<9; i++) {
        float x = (float(i)-2.5)/4., w = exp(-1.1*abs(x));
        c += w*textureLod(uUnder,clamp(uv+off*(1.+.5*x)+vec2(0.,-x*mix(.055,.1,uFilm)*uLong*(1.-.5*look)),vec2(.002),vec2(.998)),(1.+1.4*abs(x))*min(1.,uLong)).rgb;
        sum += w;
    }
    float facet = clamp(s.x*.6+s.y*1.4,-1.,1.6);
    c *= fresnel/sum*mix(.4,2.6,smoothstep(-.45,1.1,facet))*(1.+.3*uFilm);
    // Glints: the light of what stands above, caught by the smallest waves.
    float glint = smoothstep(.5,.8,texture(uWave,p*vec2(1.1,3.3)+vec2(.02,-.05)*t).r)*smoothstep(.42,.68,texture(uWave,p*vec2(.45,.9)-vec2(.02,.01)*t).g);
    float bright = dot(c,vec3(.33));
    c = c/(1.+.3*uFilm*bright)+uFilm*glint*smoothstep(14.,3.,far)*(5.*c+.4*bright)/(1.+2.5*bright);
    if (uWell.w > 0.) { // he looks up out of the water
        vec2 m = (p-uWell.xy)/uWell.z+s*.028;
        vec4 h = him(vec2(m.x,.98-m.y),0.);
        c = mix(c,COLD*(1.9*h.r+1.3*h.a+.9*h.b)*(1.+.5*s.x),h.g*uWell.w);
    }
    c += COLD*crest*(.035+.12*c.g);
    c += COLD*vec3(.0022,.0028,.003)*smoothstep(26.,4.,far);
    frag = vec4(c,far);
}
