// What the bolt sheds: eight straight lamps. And the heat colours of metal.
uniform vec4 uLamp[16]; // from, to; w = share of the light
uniform float uBolt; // how bright the channel is now
uniform vec4 uKey; // the cold strip of light: where it comes from, how strong
vec3 nearest(vec3 p, int i) {
    vec3 a = uLamp[2*i].xyz, d = uLamp[2*i+1].xyz-a;
    return a+d*clamp(dot(p-a,d)/max(dot(d,d),1e-5),0.,1.);
}
const vec3 VIOLET = vec3(.8,.56,1.); // before the print, which deepens it
vec3 ember(float h) { h = max(h,0.); return h*h*vec3(2.6,.95*h,.42*h*h*h)*(1.+h); } // dark red, orange, yellow, white
