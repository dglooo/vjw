// The same mass on a coarse grid, slices side by side in one picture. It says how far a ray may jump, and it is what the metal sees of itself.
uniform sampler2D uField;
uniform vec3 uLow, uSpan;
const float NEAR = .06; // this close to the metal the true shape is asked
const vec2 TILE = vec2(CELLS_X,CELLS_Y), SHEET = TILE*vec2(TILES_X,TILES_Y);
float cell(vec2 c, float i) {
    return texture(uField,(vec2(mod(i,TILES_X),floor(i/TILES_X))*TILE+c)/SHEET).r;
}
float coarse(vec3 p) {
    vec3 c = clamp((p-uLow)/uSpan*vec3(TILE,CELLS_Z),vec3(.5),vec3(TILE,CELLS_Z)-.5);
    float z = c.z-.5, i = min(floor(z),CELLS_Z-2.);
    return mix(cell(c.xy,i),cell(c.xy,i+1.),z-i);
}
/** Which ropes and sheets matter around p. */
int who(vec3 p) {
    vec3 c = floor(clamp((p-uLow)/uSpan*vec3(TILE,CELLS_Z),vec3(0.),vec3(TILE,CELLS_Z)-1.));
    ivec3 m = ivec3(texelFetch(uField,ivec2(vec2(mod(c.z,TILES_X),floor(c.z/TILES_X))*TILE+c.xy),0).gba+.5);
    return m.x|m.y<<8|m.z<<16;
}
/** Where a ray enters and leaves the box of the field. */
vec2 crate(vec3 o, vec3 d) {
    vec3 k = 1./(d+vec3(equal(d,vec3(0.)))*1e-6), a = (uLow-o)*k, b = (uLow+uSpan-o)*k, m = min(a,b), n = max(a,b);
    return vec2(max(max(m.x,max(m.y,m.z)),0.),min(n.x,min(n.y,n.z)));
}
