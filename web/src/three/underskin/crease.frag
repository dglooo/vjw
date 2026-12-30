// Fine folds. Noise smeared along the threads that carry the load, so every crease runs from a knot to the pressure.
precision highp float;
uniform sampler2D uNoise, uStrain;
uniform vec2 uSize;
out vec4 frag;

float grain(vec2 m) {
    vec2 p = m*8.5, f = fract(p);
    vec4 a = textureLod(uNoise,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.);
    p = m*8.5*2.3+17.;
    f = fract(p);
    vec4 b = textureLod(uNoise,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.);
    return .68*a.r+.32*b.g-.5;
}
vec2 thread(vec2 uv, vec2 last) {
    vec2 d = textureLod(uStrain,uv,0.).xy;
    float a = .5*atan(d.y,d.x+1e-5);
    vec2 w = vec2(cos(a),sin(a));
    return dot(w,last)<0. ? -w : w;
}
void main() {
    vec2 uv = gl_FragCoord.xy/uSize, first = thread(uv,vec2(1.,0.));
    float sum = grain(uv*SHEET), n = 1.;
    for (int s=-1; s<2; s+=2) {
        vec2 at = uv, d = first*float(s);
        for (int i=0; i<11; i++) {
            at += d*.075/SHEET;
            d = thread(at,d);
            float w = 1.-float(i)/12.;
            sum += w*grain(at*SHEET);
            n += w;
        }
    }
    float h = sum/n*4.2;
    frag = vec4(h,1.-abs(h),0.,1.);
}
