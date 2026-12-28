precision highp float;
uniform mat4 projectionMatrix;
uniform float uHeight;
in vec2 uv;
in vec3 bob, pin;
out vec2 vLocal;
flat out vec2 vAxis;
flat out float vRadius, vSeed, vWire;

void main() {
    vRadius = -.5 * uHeight * projectionMatrix[1][1] / bob.z;
    vSeed = fract(float(gl_InstanceID / 2) * .618034);
    vec2 line = pin.xy * (bob.z / pin.z) - bob.xy;
    vAxis = normalize(line);
    vWire = gl_InstanceID % 2 == 0 ? 1. : 0.;
    vec2 offset;
    if (vWire > .5) {
        // Project the pin onto the bob's plane to keep the wire straight right up to the crop.
        float side = (2. * uv.x - 1.) * (.026 * vRadius + 1.7);
        float along = mix(.96, length(line), uv.y);
        vLocal = vec2(side, along);
        offset = along * vAxis + (side / vRadius) * vec2(vAxis.y,-vAxis.x);
    } else {
        vLocal = offset = (2. * uv - 1.) * (1. + 1. / vRadius);
    }
    gl_Position = projectionMatrix * vec4(bob + vec3(offset,0.), 1.);
}
