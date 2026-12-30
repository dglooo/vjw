// The body in the wood. A seat is a place in the picture of the camera; here it gets its point and its slope in metres.
uniform highp sampler2D uRelief, uFlow;
uniform vec4 uPlace; // metres for one picture (aside, up), and where its corner is
uniform vec3 uTorn; // the side that is torn away (-1, 1), how much, how far it reaches over
uniform vec4 uStand; // where the body stands (aside, deep) and how large
uniform float uUnit, uDeep, uFoot; // one metre in heights of the picture, how deep the relief is, and whether the body ends in smoke below
uniform vec3 uLamp; // towards the light
uniform vec2 uHeart;
uniform vec4 uHead; // the crown of the person
uniform float uWide;

vec3 own(vec3 p) { return (p-vec3(uStand.x,0.,uStand.y))/uStand.z; } // in the measure of the body, however large it stands there

vec3 point(vec2 uv, float z) { return vec3(uStand.x,0.,uStand.y)+uStand.z*vec3(uv*uPlace.xy+uPlace.zw,z/uUnit*uDeep); }
vec3 slope(vec2 uv) {
    vec2 e = 1.6/vec2(textureSize(uRelief,0));
    float x = textureLod(uRelief,uv+vec2(e.x,0.),0.).r-textureLod(uRelief,uv-vec2(e.x,0.),0.).r, y = textureLod(uRelief,uv+vec2(0.,e.y),0.).r-textureLod(uRelief,uv-vec2(0.,e.y),0.).r;
    // An arm that reaches out bends to the lens (relief.frag), but it keeps the light of an arm.
    float aside = (uv.x-uHeart.x)*uWide/uUnit, t = clamp((abs(aside)-.2)/.44,0.,1.);
    x -= 2.*e.x*.52*6.*t*(1.-t)/.44*sign(aside)*uWide;
    return unit(vec3(-vec2(x,y)/uUnit*uDeep/(2.*e*uPlace.xy),1.));
}
// 0 where the ash holds, 1 where the wind takes it. Fingers of the storm reach into the whole side.
float torn(vec3 p) {
    p = own(p);
    float ragged = noiseAt(vec2(p.x*2.1+7.,p.y*5.3-.13*uAge)).r-.5;
    float side = uTorn.y*smoothstep(-.04,.36,uTorn.x*p.x-uTorn.z+.3*ragged+.08*(p.y-uPlace.w-.5*uPlace.y));
    // Nobody may look cut out: where the camera's picture ends, nothing at all can stay. The lower end counts only when the lens sees it.
    vec2 uv = (p.xy-uPlace.zw)/uPlace.xy, wide = abs(uPlace.xy);
    float cut = min(min(uv.x,1.-uv.x)*wide.x,4.*uv.y*wide.y);
    return max(side,1.6*max(smoothstep(.1,.01,cut+.12*ragged),uFoot*smoothstep(.36,.05,(1.-uv.y)*wide.y*exp2(2.4*ragged)-.2*uTorn.x*p.x)));
}
// What lies deeper than its neighbours is in the shade: a neck, the chest behind an arm.
float nook(vec2 uv, float z) {
    vec4 w = textureLod(uRelief,uv,4.5);
    return smoothstep(.0,.075,(w.r/max(w.b,.2)-z)/uUnit*uDeep)*smoothstep(.45,.75,w.b);
}
// How long a flake is on a part of the body that is so thick, m: crumbs on a finger, sheets on the chest.
float leaf(float thick) { float r = thick/uUnit; return .004+1.1*r/(1.+r/.085); }
// The head holds together: little fire shows in a face.
float calm(vec3 p) { return smoothstep(.32,.18,length((p.xy-uHead.xy)*vec2(.65,1.)/uStand.z)); }
// Where the body still burns inside: a few deep places, and the bass breathes in them.
float fire(vec3 p) {
    p = own(p);
    vec4 a = noiseAt(p.xy*3.1+vec2(3.,.02*uAge)), b = noiseAt(p.xy*9.7+a.rg*1.7+vec2(.03,-.05)*uAge);
    return uHeat*smoothstep(.54,.75,.52*a.r+.48*b.g);
}
mat3 spin(vec3 u, float a) {
    float c = cos(a), s = sin(a), d = 1.-c;
    return mat3(c+u.x*u.x*d,u.y*u.x*d+u.z*s,u.z*u.x*d-u.y*s,u.x*u.y*d-u.z*s,c+u.y*u.y*d,u.z*u.y*d+u.x*s,u.x*u.z*d+u.y*s,u.y*u.z*d-u.x*s,c+u.z*u.z*d);
}
// Where the person has just moved, the ash is not there yet, and what is under it glows.
float hurry(vec2 uv) { return smoothstep(.006,.035,textureLod(uFlow,uv,0.).z/uUnit); }
