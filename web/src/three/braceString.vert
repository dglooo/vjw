precision highp float;
uniform mat4 projectionMatrix;
uniform float uHeight;
uniform vec2 uPlucks[5];
uniform vec3 uRipple;
in vec3 position;
in vec4 startPin, endPin;
out vec2 vCoord;
flat out float vWidth, vPin, vGold;

void main() {
    if (endPin.w == 0.) {
        gl_Position = vec4(2.,2.,2.,1.);
        return;
    }
    float focal = .5 * uHeight * projectionMatrix[1][1];
    vec2 a = -startPin.xy * (focal / startPin.z);
    vec2 b = -endPin.xy * (focal / endPin.z);
    float span = max(length(b-a),.01);
    vec2 axis = (b-a) / span;
    vec2 across = vec2(axis.y,-axis.x);
    float t = position.y;
    float z = 1. / mix(1. / startPin.z, 1. / endPin.z, t);
    vec2 p = mix(a,b,t);
    float id = float(gl_InstanceID);
    float scale = max(.58, focal / 1510.);
    vGold = fract(id * .381966);
    vPin = abs(position.z);
    vWidth = endPin.w * scale;

    if (vPin > .5) {
        vWidth *= 3.27;
        vCoord = position.xz * (vWidth + 1.4);
        p += vCoord;
        z += 2.;
    } else {
        float u = fract(startPin.w);
        vec2 strike = uPlucks[int(startPin.w)];
        float d = t - (.17 + 1.41 * strike.x + .091 * sin(5.3*u));
        float pluck = strike.y * sin(16. * d) * exp2(-32.*d*d - 2.6*strike.x);
        float k = t - (1. - uRipple.x*3.6 - .045*vGold);
        float hit = floor(startPin.w) == uRipple.z && mod(id,3.) != 0. ? uRipple.y : 0.;
        float flutter = hit * sin(27.*k) * exp2(-51.*k*k);
        // Both transverse displacements are exactly zero at the ferrules.
        float bend = 4.*t*(1.-t) * min(span, 620.*scale) * (.087*pluck + .024*flutter);
        vWidth *= .84 + .32 * vGold;
        vCoord = vec2(position.x * (vWidth + 2.1), 0.);
        p += across * (vCoord.x + bend);
    }
    gl_Position = projectionMatrix * vec4(p * (-z / focal), z, 1.);
}
