// How thick the ash lies: every seated flake adds its own layer to a coarse picture of the body. x: crumbs, y: sheets.
precision highp float;
uniform sampler2D uA, uC;
uniform vec2 uCells;
uniform float uFirst;
out vec2 vLayers;
void main() {
    int w = textureSize(uA,0).x;
    ivec2 at = ivec2(gl_VertexID%w,gl_VertexID/w);
    vec4 a = texelFetch(uA,at,0), c = texelFetch(uC,at,0);
    float sheet = 1.-step(uFirst,float(gl_VertexID)), size = leaf(textureLod(uRelief,c.xy,0.).a)*c.z*mix(1.3,2.,sheet);
    vLayers = .7*size*size*uCells.x*uCells.y/abs(uPlace.x*uPlace.y)*vec2(1.-sheet,sheet);
    gl_PointSize = 1.;
    gl_Position = a.w > 0. ? vec4(c.xy*2.-1.,0.,1.) : vec4(2.,2.,2.,1.);
}
