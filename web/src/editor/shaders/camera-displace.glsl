// Camera displace (VeeJay Wizard, own, 2026). Credit: VeeJay Wizard, own work. The camera's person, cut out of the room,
// over liquid trails of their own last frames: buffer A keeps the picture; each frame it pulls the last one along a slow
// curl-noise flow, fades it and cools it toward blue, then lays the person on top, wobbled by the same flow, with the
// picture's edges (Sobel) lit in `edge`. A still person stays sharp; every move leaves a smear that curls away. The sound
// moves the picture, never its light: the bass widens the flow, the kicks rush it (iTime runs on the music).
// Grammar: // @channelN camera (the live picture) and mask (the person), black with the camera off; #include <camera>
// (camUV: a stage place to the frame's uv; camPerson, camSobel); <noise> for the flow. iChannel3 is the sound here.
// @common
uniform float flow; // = 1.0
uniform float fade; // = 0.03
uniform vec3 edge;  // = vec3(0.2, 0.9, 1.0)

// @buffer A
// @channel0 camera
// @channel1 mask
// @channel2 A
// @channel3 audio
#include <camera>
#include <noise>
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    float bass = texture(iChannel3, vec2(0.004, 0.25)).r; // ≈ 50–100 Hz, 0..1
    vec3 g;
    snoise(vec3(2.0 * fragCoord / iResolution.y, 0.15 * iTime), g);
    vec2 v = vec2(g.y, -g.x) * flow * (1.0 + 2.0 * bass); // px a frame; a curl flow swirls the trails, never piles them up
    vec3 last = texture(iChannel2, (fragCoord - v) / iResolution.xy).rgb * (1.0 - max(fade, 0.002)) * vec3(0.97, 0.99, 1.0);
    vec2 c = camUV(iChannel0, (fragCoord + 4.0 * v) / iResolution.xy); // the picture wobbles with the flow
    vec3 now = texture(iChannel0, c).rgb + edge * smoothstep(0.25, 1.0, camSobel(iChannel0, c));
    fragColor = vec4(mix(last, now, camPerson(iChannel1, c)), 1.0);
}

// @image
// @channel0 A
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    fragColor = vec4(texture(iChannel0, fragCoord / iResolution.xy).rgb, 1.0);
}
