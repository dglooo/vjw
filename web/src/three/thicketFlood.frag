precision highp float;
uniform mat4 viewMatrix, projectionMatrix;
uniform vec3 cameraPosition;
uniform vec2 uRes;
uniform float uClock, uFlow, uStroke;
uniform vec4 uStrokes;
uniform sampler2D uNoise, uForest;
out vec4 frag;

vec4 noiseAt(vec2 p) {
    vec2 f = fract(p);
    return textureLod(uNoise,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.);
}
vec2 project(vec3 v) {
    vec3 p = mat3(viewMatrix)*v;
    return .5-.5*vec2(projectionMatrix[0][0],projectionMatrix[1][1])*p.xy/p.z;
}

float air(vec2 uv, vec4 tree, vec2 horizon, vec2 source, float seed) {
    vec2 p = (uv-horizon)*vec2(uRes.x/uRes.y,1.)/(.56*projectionMatrix[1][1]);
    float height = max(0.,p.y), x = abs(p.x-.023*height);
    float centre = exp2(-x/(.148+.46*height));
    float gap = exp2(-x/(.013+.095*height));

    // Wind pushes the storm strata past each other and through the tree tops.
    vec2 q = p*vec2(7.7,9.6);
    vec4 storm = noiseAt(q + vec2(.073*uClock, .019*uClock));
    q += 1.52*(storm.rg-.5);
    vec4 a = noiseAt(q*2.41 + vec2(-.076*uClock,0.));
    vec4 b = noiseAt(q*5.26 + 2.73*a.gb);
    vec4 c = noiseAt(q*12.3 + 2.49*b.ba);
    float cloud = dot(vec4(storm.b,a.r,b.g,c.a)-.5,vec4(.65,.49,.37,.27));
    float weather = 1. + cloud*(.52+.70*smoothstep(.29,.78,height));

    // Screen-space single scattering. Sample towards the opening in the
    // actual canopy, so shafts break and re-form when the roots swing past.
    float rays = 0.;
    for (int i=0; i<15; ++i) {
        float f = (float(i)+seed)*(.65/15.);
        rays += 1.-textureLod(uForest,mix(uv,source,f),0.).g;
    }
    rays /= 15.;
    float mist = .148 + .328*sqrt(height) + .702*centre + .265*gap;
    float shaft = smoothstep(.07,.79,rays);
    mist *= weather*(.78+.53*shaft);
    float haze = 1.-tree.g;
    // The canopy closes over the sides, leaving the central break in the sky.
    float wing = smoothstep(.096,.74,x) * (.4+.18*smoothstep(.07,.67,height));
    float canopy = smoothstep(.18,.62,x+.10*cloud)*smoothstep(.46,.83,height+.17*cloud);
    float opening = 1. - wing - .205*canopy;
    return tree.r + opening*(mist*haze + .18*sqrt(haze)*shaft);
}

// The reflected camera lies twice the eye height below the real one.
// Correct the distant-sky projection for each trunk's measured distance.
float pool(vec3 ray, vec3 hit, vec2 horizon, vec2 source, float seed) {
    vec2 w = hit.xz;
    vec4 slow = noiseAt(w*vec2(4.1,6.4)+vec2(.0,.27*uClock));
    vec4 riffle = noiseAt(w*vec2(17.,41.) + .45*uClock + 2.4*slow.xy);
    vec4 chop = noiseAt(w*vec2(33.,121.) - .76*uClock + 2.*riffle.zw);
    vec2 slope = .005*(slow.gr-.5) + .0032*(riffle.rb-.5) + .0019*(chop.ba-.5);

    vec2 cell = floor(w*.87);
    vec4 drop = noiseAt(cell);
    vec2 delta = fract(w*.87) - .27 - .46*drop.xy;
    float age = fract(.57*uClock + drop.z);
    float r = length(delta)-.29*age;
    float rain = cos(187.*r)*exp(-512.*r*r)*(1.-age);
    slope += .028*rain*delta/max(.025,length(delta));
    vec2 contact = w - vec2(.087,-2.72);
    float age0 = fract(.64*uClock+.29);
    float ring = length(contact)-.58*age0;
    float drips = cos(136.*ring)*exp(-68.*ring*ring)*(1.-age0);
    slope += .057*drips*contact/max(.021,length(contact));
    for (int i=0; i<4; i++) {
        vec2 v = w - vec2(.09+.32*sin(float(i)*3.73),-3.4+.43*cos(float(i)*1.62));
        float t = uStrokes[i], front = length(v)-1.27*t;
        float wave = cos(97.*front)*exp(-78.*front*front-2.85*t);
        slope += .068*uStroke*wave*v/max(.025,length(v));
    }
    vec3 reflected = reflect(ray,normalize(vec3(slope.x,1.,slope.y)));
    vec2 sky = project(reflected);
    float range = textureLod(uForest,sky,0.).b;
    vec2 uv = project(reflected - vec3(0.,2.*cameraPosition.y/max(length(hit-cameraPosition),range),0.));
    if (range < .01) uv = sky;
    vec4 sampleTree = textureLod(uForest,uv,0.);
    float reflection = air(uv,sampleTree,horizon,source,seed);
    float strip = abs(sky.x-horizon.x)*uRes.x/uRes.y;
    float sheen = exp2(-strip/.022)*(.32+.85*riffle.y);
    float glint = smoothstep(.36,.99,abs(slope.y)*35.+.39*chop.x);
    float wet = (.39 + .23*slow.b + .28*smoothstep(2.,14.,-w.y))*reflection;
    float silt = smoothstep(.75,.84,.49*slow.r+.29*riffle.g+.22*chop.a+.069*smoothstep(.79,1.68,abs(w.x)));
    float surface = .012 + wet + (sheen + .65*glint)*(.37+.63*chop.a);
    return mix(surface,.026+.059*chop.g,silt);
}

void main() {
    vec2 uv = gl_FragCoord.xy/uRes;
    vec4 tree = textureLod(uForest,uv,0.);
    // Filter the sub-pixel tips into the mist while retaining the
    // unfiltered depth under the banks for the reflection test.
    vec2 o = vec2(.86)/uRes;
    vec2 soft = textureLod(uForest,uv+o,0.).rg + textureLod(uForest,uv-o,0.).rg
              + textureLod(uForest,uv+vec2(o.x,-o.y),0.).rg
              + textureLod(uForest,uv+vec2(-o.x,o.y),0.).rg;
    tree.rg = mix(tree.rg,.25*soft,.46);
    vec2 horizon = project(vec3(0.,0.,-1.));
    vec2 source = project(vec3(.026,1.49,-1.));
    vec2 xy = (2.*uv-1.) / vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
    vec3 ray = normalize(transpose(mat3(viewMatrix))*vec3(xy,-1.));
    float grain = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    float t = cameraPosition.y / max(.0001,-ray.y);
    float value;
    // Fold the far water into the fog before the horizon. At grazing
    // angles one pixel of road can span hundreds of metres.
    if (ray.y < 0. && t < 28. && (tree.b < .01 || tree.b > t)) {
        value = pool(ray,cameraPosition+t*ray,horizon,source,grain);
        if (t > 12.) {
            value = mix(value,air(uv,tree,horizon,source,grain),smoothstep(12.,28.,t));
        }
    } else {
        value = air(uv,tree,horizon,source,grain);
    }

    float edge = dot(uv-.5,uv-.5);
    float l = max(0.,value * (1.-.56*edge) + .014*(grain-.5));
    vec3 cold = mix(vec3(.5,.735,.885),vec3(.775,.93,1.04),smoothstep(.06,1.07,l));
    frag = vec4(cold*l,1.);
}
