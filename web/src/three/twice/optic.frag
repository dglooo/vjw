precision highp float;
uniform sampler2D uWorld, uBlurred;
uniform vec2 uRes;
out vec4 frag;
float printed(float x) { float r = 1.-exp(-x); return r*r*(1.7-.7*r)+.12*r*(1.-r); } // the curve of film.frag
void main() {
    vec2 uv = gl_FragCoord.xy/uRes;
    vec3 soft = texture(uBlurred,uv).rgb;
    vec2 c = mix(textureLod(uWorld,uv,0.).xy,soft.xy,soft.z);
    c = vec2(c.x > 0. ? min(c.x,4.) : 0.,c.y > 0. ? min(c.y,4.) : 0.); // one hot pixel would grow to a blot in the halation
    float l = c.x+.8*c.y;
    frag = vec4(c.x,printed(3.*l),c.y,printed(.6*l)); // green and alpha meter the light for the print at two exposures
}
