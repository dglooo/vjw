// ВСТРЕЧНЫЕ · encounter
precision highp float;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
uniform float uFlow, uStroke, uPressure, uFlutter;
uniform vec4 uStrokes;
in vec3 position, normal;
in vec2 surface;
out vec3 vP, vN, vLocal;
out vec2 vSurface;

void main() {
    vec3 p = (modelMatrix * vec4(position,1.)).xyz;
    if (surface.y > .001 && (surface.x < .5 || abs(surface.x-2.) < .5)) {
        // The gust arrives at each spray of leaflets a little after its stem.
        vec4 age = uStrokes - min(.28,abs(p.x)*.029 + abs(p.z)*.019);
        vec4 t = clamp(age,0.,1.);
        vec4 hit = smoothstep(vec4(-.016),vec4(.027),age)*exp(-9.*t)*sin(22.*t);
        float wind = sin(1.04*uFlow + .78*p.x - .43*p.y);
        float twist = sin(4.*uFlow + 7.*p.x + 3.*p.y + p.z);
        float kick = uStroke * clamp(dot(hit,vec4(1.)),-.65,1.);
        float lift = .019*wind + .0041*uFlutter*twist + .036*kick - .033*uPressure;
        p += surface.y*vec3(.026*wind + .031*kick, lift, .023*wind);
    }
    vLocal = position;
    vP = p;
    vN = mat3(modelMatrix)*normal;
    vSurface = surface;
    gl_Position = projectionMatrix * viewMatrix * vec4(p,1.);
}
