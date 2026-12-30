precision highp float;
uniform vec2 uRes;
uniform vec4 uField;
uniform vec4 uGlow; // colour of the light under the glass
uniform vec4 uGobo, uWall;
in vec2 vFrom, vAt;
in vec3 vTint;
in float vHit, vWay;
layout(location=0) out vec4 outColor;
/** Where the net is drawn together the floor is bright: the area it had against the area it has (after Evan Wallace). */
void main() {
    if (vHit < .995 || fwidth(vWay) > .001) discard;
    vec2 a = dFdx(vFrom), b = dFdy(vFrom), texel = 2.*uField.zw/uRes;
    float k = abs(a.x*b.y-a.y*b.x)/(texel.x*texel.y);
    k = min(k,30.);
    if (uGobo.x > 0.) { // the light came through the stripes
        float x = vAt.x/uGobo.y+uWall.x, w = fwidth(x);
        k = k/(1.+.06*k)*1.6*mix(smoothstep(.5-.05-w,.5+.05+w,2.*abs(fract(x)-.5)),.5,smoothstep(.12,.3,w));
    }
    outColor = vec4(uGlow.rgb*uGlow.a*vTint*k*k/(k+2.5),1.);
}
