// The air at half size: light in dust along the ray, and how much of the open air a point of the stone sees.
precision highp float;
precision highp int;
precision highp sampler3D;
uniform sampler3D uNoise;
uniform sampler2D uWorld;
uniform vec2 uRes;
uniform float uFrame, uMist;
out vec4 frag;
void main() {
    vec2 uv = gl_FragCoord.xy/uRes;
    vec3 d = normalize(uLook*vec3((uv*2.-1.)*uTan,1.));
    float deep = textureLod(uWorld,uv,0.).w, side = max(dot(d.xy,d.xy),1e-5), in_ = dot(uEyeAt.xy,d.xy);
    float end = min(min(deep <= 0. ? 30. : deep,16.),(sqrt(max(in_*in_-side*(dot(uEyeAt.xy,uEyeAt.xy)-11.6),0.))-in_)/side); // beyond the stones there is nothing to light
    float jig = fract(52.9829189*fract(dot(floor(gl_FragCoord.xy)+5.588238*mod(uFrame,8.),vec2(.06711056,.00583715))));
    vec2 sum = vec2(0.);
    float last = 0.;
    for (int i=0; i<STEPS; i++) { // steps grow with the distance
        float u = (float(i)+jig)/float(STEPS), t = end*u*(.35+.65*u), dt = end*(.35+1.3*u)/float(STEPS);
        vec3 p = uEyeAt+d*t;
        vec2 l = through(p,.03);
        float r2 = dot(p.xy,p.xy), dust = .45+1.1*texture(uNoise,vec3(p.xy*.055,(p.z-uTravel)*.03)+vec3(.013,.007,-.004)*uTime).r;
        float near = smoothstep(.1,.9,t);
        sum += vec2(l.x*.0026/(.03+r2),l.y*.23*smoothstep(.06,.95,r2)/(.28+r2*r2))*dust*dt*near;
    }
    float open = 1.;
    if (deep > 0.) for (int i=0; i<10; i++) {
        float a = 2.4*float(i)+6.2832*jig, q = sqrt((float(i)+.5)/10.);
        vec2 o = vec2(cos(a),sin(a))*q*min(.2/deep,.16)/uTan;
        float z = textureLod(uWorld,uv+o*.5,0.).w, gap = deep-z;
        open -= z > 0. ? .115*smoothstep(.012,.09,gap)*smoothstep(.75,.25,gap) : 0.;
    }
    frag = vec4(sum*uMist,open,deep);
}
