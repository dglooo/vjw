// МНОГОРУКОСТЬ · he himself, now: black, in front of the sun, a fine rim of its light on every edge.
precision highp float;
uniform sampler2D uFigure, uCloth;
uniform vec4 uPlace; // on the picture: head x, crown; world per height of the picture (minus: mirrored); how present he is
uniform vec4 uStand; // in the world: where his head is, how high the crown, how dark he is inside, how bright the rim
uniform float uWide;
layout(location=0) out vec4 frag;
void main() {
    vec2 p = plane(gl_FragCoord.xy,1.), s = vec2((p.x-uStand.x)/uPlace.z+uPlace.x,(uStand.y-p.y)/abs(uPlace.z)+uPlace.y), uv = s/vec2(uWide,1.);
    if (uPlace.w < .003 || uv.x < 0. || uv.x > 1. || uv.y < 0.) discard;
    uv.y = min(uv.y,.994);
    vec4 g = texture(uFigure,uv), near = textureLod(uFigure,uv,1.2), wide = textureLod(uFigure,uv,3.4);
    float m = smoothstep(.32,.68,mix(g.r,near.r,.6));
    vec2 e = vec2(1.5,1.5*uWide)/vec2(960.);
    vec2 slope = vec2(textureLod(uFigure,uv+vec2(e.x,0.),2.).r-textureLod(uFigure,uv-vec2(e.x,0.),2.).r,textureLod(uFigure,uv+vec2(0.,e.y),2.).r-textureLod(uFigure,uv-vec2(0.,e.y),2.).r);
    vec2 out_ = -slope*vec2(sign(uPlace.z),-1.);
    // How bright the sun is behind this edge: it wraps round him.
    vec2 q = p-uSun.xy*1.;
    float behind = mix(.32,1.,smoothstep(uSun.z*1.25,uSun.z*.5,length(q))), up = .62+.38*clamp(out_.y*6.,-1.,1.);
    float line = smoothstep(.93,.5,textureLod(uFigure,uv,1.9).r)*m, glow = smoothstep(.98,.5,wide.r)*m;
    vec3 cloth = vec3(.0075,.0022,.0018)+vec3(.055,.0125,.0062)*pow(clamp(g.a*1.1,0.,1.),1.6)*(.35+.65*smoothstep(.75,.25,g.g-.1))*uStand.z;
    cloth += vec3(.16,.018,.006)*glow*glow*behind;
    vec3 c = cloth+(vec3(2.2,.62,.12)*line*1.5+vec3(.9,.1,.02)*glow*glow*.5)*behind*up*uStand.w;
    frag = vec4(c,1.)*m*uPlace.w;
}
