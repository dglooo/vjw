// АТЛЕТИКА ЗВУКА · DJ Разряд · a body blown up from its own outline, so the current can light it from any side (the way of ЧЕЛОВЕК ИЗ ПЕПЛА).
// r: how deep, in heights of the picture; g: inside; b: the light of the picture around here
precision highp float;
uniform sampler2D uNow; // r mask, g mask × light, b light
uniform vec2 uRes;
uniform float uUnit;
out vec4 frag;
vec4 soft(vec2 uv, float level) { // a coarse mip, read smoothly (cubic B-spline, four taps)
    vec2 size = vec2(textureSize(uNow,int(level))), p = uv*size-.5, f = fract(p);
    p -= f;
    vec2 g = 1.-f, w0 = g*g*g/6., w1 = 2./3.-.5*f*f*(2.-f), w2 = 2./3.-.5*g*g*(2.-g), w3 = f*f*f/6., s = w0+w1, t = w2+w3;
    vec4 at = vec4(p-.5+w1/s,p+1.5+w3/t)/size.xyxy;
    return mix(mix(textureLod(uNow,at.zw,level),textureLod(uNow,at.xw,level),s.x),mix(textureLod(uNow,at.zy,level),textureLod(uNow,at.xy,level),s.x),s.y);
}
void main() {
    vec2 uv = gl_FragCoord.xy/uRes;
    float swell = 0.;
    vec4 fold = vec4(0.), wide = vec4(0.);
    for (int k=1; k<7; k++) {
        vec4 s = soft(uv,float(k));
        float r = .65*exp2(float(k))/uRes.y;
        swell += r*r*max(0.,2.*s.r-1.);
        if (k == 2) fold = s;
        if (k == 4) wide = s;
    }
    float z = 1.25*sqrt(swell);
    z /= 1.+z/(.34*uUnit); // no chest is as deep as it is wide
    float light = fold.g/max(.08,fold.r), near = wide.g/max(.08,wide.r);
    z += uUnit*.05*clamp(light-near,-.2,.2)*smoothstep(.6,.95,wide.r); // folds, brows, a nose
    frag = vec4(z,textureLod(uNow,uv,0.).r,near,1.);
}
