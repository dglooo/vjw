uniform float uHaze;
in vec2 vCut;
out vec4 outColor;
float smoke(vec2 p) {
    vec2 i = floor(p), f = smoothstep(0.,1.,fract(p));
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
float line(float d, float px) {
    return .82*bell(d/(.0038+.39*px)) + .26*bell(38.*d) + .097*bell(12.*d);
}
void main() {
    vec2 p = vCut;
    float border = max(abs(p.x),abs(p.y));
    float across = .7071*(p.x+p.y);
    float along = .7071*(p.x-p.y);
    vec2 q = 2.*p+vec2(.14,.062)*uClock;
    float veil = .53*smoke(q)+.29*smoke(2.53*q)+.18*smoke(5.81*q);
    float fade = 1.-smoothstep(1.19,4.55,abs(along));
    // The plane grazes the four carriage tracks. Its diagonal continues
    // through opposite ports, fading into the suspended haze.
    float edge = line(border-.908,fwidth(border));
    float pencil = line(across,fwidth(across))*fade;
    float cloud = .53*bell(2.5*across)*fade+.44*bell(5.*(border-.918));
    float ribs = .4+.6*pow(abs(cos(26.*atan(p.y,p.x)+.24*uClock)),6.);
    float scatter = cloud*veil*uHaze*ribs;
    vec3 c = ruby*(edge+.92*pencil+scatter);
    c += vec3(1.,.215,.089)*pow(max(edge,pencil),3.)*.69;
    outColor = vec4(c*uOpen*uLaser,1.);
}
