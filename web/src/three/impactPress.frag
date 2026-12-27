precision highp float;

uniform sampler2D uNoise;
uniform vec3 cameraPosition;
uniform vec4 uPhase, uRhythm;
// An edge-on plate can cover an MSAA sample while missing the pixel centre.
centroid in vec3 vWorld;
centroid in vec2 vDisc, vSlope, vEdge;
flat in vec2 vLayer;
out vec4 colour;

float sq(float x) { return x*x; }

float streak(vec3 tangent, vec3 eye, vec3 light) {
    float h = dot(tangent,normalize(eye+light));
    return .43*exp2(-71.*h*h)+.78*exp2(-660.*h*h);
}

void main() {
    float plate = vLayer.x, centre = vLayer.y;
    float row = floor(plate*.5), side = 1.-2.*mod(plate,2.);
    vec2 disc = clamp(vDisc,-1.,1.);
    float radius = length(disc);
    vec2 spoke = disc / max(.0001,radius);
    vec2 along = vec2(spoke.y,-spoke.x);
    vec3 tangent = vec3(along.x,dot(along,vSlope),along.y);
    tangent /= max(.001,length(tangent));
    vec3 eye = normalize(cameraPosition-vWorld);
    float time = uPhase.x;
    float sweep = .19*sin(.84*uPhase.y+.19*row)+.034*uRhythm.z;
    float key = streak(tangent,eye,vec3(-.73+sweep,-.51*side,.26));
    float fill = streak(tangent,eye,vec3(.28-.57*sweep,.64*side,.05));
    float strip = streak(tangent,eye,vec3(.84,-.32*side,-.32+.127*sin(1.2*time)+.069*uRhythm.w));
    float spots = key+.91*fill+.73*strip;

    // Mip-filter radial chatter and retire each groove frequency just before Nyquist.
    float width = fwidth(radius);
    vec2 grain = texture(uNoise,vec2(radius*.91,plate*.131+.015*disc.x+.002*time)).rg;
    float cut = radius*6.283185+.0013*sin(45.*spoke.x-.84*time);
    float rings = .23*cos(41.*cut+grain.r)*(1.-smoothstep(.23,.5,41.*width))
                + .39*cos(83.*cut+.77*sin(12.*cut))*(1.-smoothstep(.23,.5,83.*width))
                + .26*cos(171.*cut+grain.g)*(1.-smoothstep(.23,.5,171.*width));
    float polish = max(.1,.54+.84*grain.r+.42*(grain.g-.5)+rings);
    float shadow = mix(exp2(-(6.6+1.19*row)*max(0.,1.-radius)),.93,centre);
    shadow *= smoothstep(.006,.18,radius);
    float light = spots*polish*shadow;
    vec3 c = vec3(.006,.002,.01)+vec3(.071,.018,.125)*polish*shadow*(1.+.71*centre);
    c += vec3(.68,.064,1.18)*light + vec3(.61,.85,.55)*smoothstep(.77,1.59,light);

    // A pair of hairline reflections on the round chrome edge.
    float bevel = exp2(-53.*sq(abs(vEdge.y)-.72));
    float sky = .36+.23*sin(6.4*spoke.x+.48*time)+.68*spots;
    vec3 edge = (.43+.57*centre+sky)*vec3(.128,.052,.21);
    edge += vec3(1.,.84,1.1)*(bevel*(.36+sky)+.57*pow(max(0.,sky),4.));
    c = mix(c,edge,clamp(vEdge.x,0.,1.));
    // 0 is sky, 1 is behind the light sheets, 2 blocks them.
    float front = smoothstep(.82,1.15,vWorld.z+1.53*vWorld.x);
    colour = vec4(c,1.+front);
}
