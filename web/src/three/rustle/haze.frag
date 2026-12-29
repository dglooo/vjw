// The fog between the trunks, its shafts and the rain. Out: light, signed blur radius in pixels, depth.
precision highp float;
uniform sampler2D uWood;
uniform mat4 viewMatrix, projectionMatrix;
uniform vec2 uRes;
uniform vec3 uFocus; // distance, aperture, largest radius
uniform float uFlow, uRain, uStreak;
out vec4 frag;

vec3 ray(vec2 uv) {
    vec2 q = (2.*uv-1.+vec2(projectionMatrix[2][0],projectionMatrix[2][1]))/vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
    return normalize(transpose(mat3(viewMatrix))*vec3(q,-1.));
}
void main() {
    vec2 uv = gl_FragCoord.xy/uRes;
    vec4 wood = textureLod(uWood,uv,0.);
    vec3 d = ray(uv);
    float sky = fog(d), veil = 1.-wood.g;
    // Light bends around the trunks from the brightest bank towards the lens.
    vec3 k = mat3(viewMatrix)*uKey;
    float shaft = 0., power = smoothstep(.1,.45,-k.z);
    if (power>0.) {
        vec2 source = .5+.5*vec2(projectionMatrix[0][0],projectionMatrix[1][1])*k.xy/max(.05,-k.z);
        source = clamp(source,vec2(-.6),vec2(1.6));
        float seed = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        for (int i=0; i<14; i++) shaft += 1.-textureLod(uWood,mix(uv,source,(float(i)+seed)*.05),0.).g;
        shaft /= 14.;
    }
    // Low mist lies on the water and drifts through the trunks at two depths.
    vec4 low = noiseAt(vec2(atan(d.x,-d.z)*5.+.13*uDrift,d.y*13.)+3.);
    float mist = exp(-7.*abs(d.y+.02))*low.r*(1.-exp(-.03/max(wood.b,.0025)));
    float light = wood.r+veil*sky*(.8+.5*shaft*power)+wood.g*uGlow*(.035*shaft*power+.075*mist);
    // A covered edge pixel averages two depths. Keep the sharper of its neighbours.
    vec2 e = 1./uRes;
    float radius = 1.-uFocus.x*wood.b, z = 1./max(wood.b,.0025);
    for (int i=0; i<4; i++) {
        float near = 1.-uFocus.x*textureLod(uWood,uv+(i<2 ? vec2(e.x,0.) : vec2(0.,e.y))*(i%2==0 ? 1. : -1.),0.).b;
        if (abs(near)<abs(radius)) radius = near;
    }
    frag = vec4(light,clamp(uFocus.y*radius,-uFocus.z,uFocus.z),z,1.);
}
