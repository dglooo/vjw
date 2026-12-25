// ВСТРЕЧНЫЕ · encounter
precision highp float;
uniform sampler2D uForest, uNoise;
uniform mat4 projectionMatrix;
uniform vec2 uRes;
uniform float uEncounter, uFlow, uClock, uWake, uPressure, uOpen, uWave;
out vec4 frag;

vec4 noiseAt(vec2 p) {
    vec2 f = fract(p);
    return textureLod(uNoise,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.);
}

// Fast near-field lens. A ray that misses the trunk can still receive
// its blurred contour from the other side of the aperture.
vec2 focus(vec2 uv) {
    vec3 sample0 = textureLod(uForest,uv,0.).rgb;
    vec2 pixel = 1./uRes;
    vec2 size = pixel*max(1.,uRes.y*.0061);
    vec2 sum = sample0.rg;
    vec2 across = vec2(.75*pixel.x,0.), up = vec2(0.,.75*pixel.y);
    sum = .49*sum + .1275*(textureLod(uForest,uv+across,0.).rg +
        textureLod(uForest,uv-across,0.).rg + textureLod(uForest,uv+up,0.).rg +
        textureLod(uForest,uv-up,0.).rg);
    if (abs(uv.x-.5) < .236 && sample0.z > 2.2) return sum;
    float blur = step(.01,sample0.z)*(1.-smoothstep(1.48,2.35,sample0.z));
    float weight = 1.;
    vec2 dir = vec2(1.,0.);
    for (int j=0; j<12; ++j) {
        vec2 q = dir*size*sqrt((float(j)+.5)/12.);
        vec3 s = textureLod(uForest,uv+q,0.).rgb;
        float k = max(blur,step(.01,s.z)*(1.-smoothstep(1.48,2.35,s.z)));
        weight += k;
        sum += k*s.rg;
        dir = mat2(-.737,.676,-.676,-.737)*dir;
    }
    return sum/weight;
}

void main() {
    vec2 uv = gl_FragCoord.xy/uRes;
    vec2 scale = vec2(.8*projectionMatrix[0][0],-.45*projectionMatrix[1][1]);
    vec2 p = .5+(uv-.5)/scale;
    vec2 wood = focus(uv);
    vec2 source = vec2(uEncounter,.324+.532*(uEncounter-.22)-.05*uWake);
    vec2 screen = .5+(source-.5)*scale;
    vec2 offset = p-source;
    float grain = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    float rays = 0.;
    for (int i=0; i<12; i++) {
        float t = (float(i)+grain)*.073;
        rays += 1.-textureLod(uForest,mix(uv,screen,t),0.).g;
    }
    rays *= 1./12.;
    // Strata drift along the hillside. The bass widens the lower shelf.
    vec2 at = vec2(p.x,p.y-.48*p.x);
    vec4 cloud = noiseAt(at*vec2(5.,8.)+vec2(-.087*uFlow,.021*uClock));
    vec4 veil = noiseAt(at*vec2(13.,22.)+cloud.gb*1.9+vec2(.079*uClock,0.));
    vec4 fine = noiseAt(at*vec2(39.,58.)+veil.gr*1.31);
    float haze = .76 + .26*cloud.g + .16*veil.b + .07*fine.a;
    float y = offset.y - .532*offset.x + .032*(cloud.r-.5) + .014*(veil.g-.5);
    float sweep = exp2(-33.*offset.x*offset.x);
    float width = .167 + .027*(1.-p.x) + .026*uPressure + .021*uWake;
    float mist = exp2(-y*y/(width*width));
    float band = exp2(-y*y*190.);
    vec2 core = vec2(offset.x,offset.y-.32*offset.x)*vec2(92.,69.);
    float hot = exp2(-dot(core,core));
    float spill = exp2(-length(offset*vec2(14.,8.)));
    float red = .039 + mist*(.359+.223*(1.-p.x)+.127*sweep);
    float shaft = (.094+.189*sweep)*band + .35*spill;
    float billow = .037*uOpen*sin(23.*at.y + 4.*cloud.r - 1.65*uWave);
    float volume = (red+billow*mist)*(.83+.25*rays) + shaft*(.49+.83*rays);
    float air = (1.-wood.g)*(volume*haze + .749*hot);
    float light = wood.r + air + .06*spill;
    float vignette = 1.-.66*smoothstep(.29,.81,length((uv-.5)*vec2(1.24,.88)));
    float r = light*vignette;
    vec3 color = vec3(r,.031*r,.063*r);
    color += vec3(.0,.037,.039)*r*r + vec3(.0,.218,.231)*hot*(1.-wood.g);
    color += vec3(.003,.006,.006)*vignette + .008*(grain-.5);
    frag = vec4(max(color,vec3(0.)),1.);
}
