// Where the rows of letters stand, and the lens that sees them. The floor sees the same room upside down.
uniform vec4 uRow[3]; // the middle of the print, its turn about the vertical: left wing, right wing, lower word
uniform vec2 uRes;
uniform float uFlip; // -1: the picture in the wet floor
const float UNIT = .0031, DEEP = .2;
vec3 spun(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s); }
vec4 lens(vec3 p) { vec3 v = seen(p*vec3(1.,uFlip,1.)); return vec4(v.xy/uTan,v.z*1.0017-.1,v.z); }
vec3 eyed() { return uEyeAt*vec3(1.,uFlip,1.); }
