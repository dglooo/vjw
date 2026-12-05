// Camera points (VeeJay Wizard, own, 2026). Credit: VeeJay Wizard, own work. A body of points: 129 600 points on a grid
// over the stage, each in the camera picture's colour where it sits; the person's points are full, the room's faint dust,
// and a rim of larger, paler points runs along the person's outline. The picture's light sets each of the person's
// points' depth (bright toward the eye, dark away) along the eye's ray, so at yaw 0, pitch 0 the body sits on the
// picture and a slow sideways drift of the relief shows its depth; yaw and pitch turn it all. The sound moves the
// points, never their light: the spectrum sends a wave up the body (the lows at the feet, the highs at the head), and
// the kicks rush it on (iTime runs on the music).
// Grammar: // @points N (mainPoint places point id 0..N-1) reading // @channelN camera and mask (black with the camera
// off); #include <camera> (camUV: a stage place to the frame's uv; camPerson, camOutline). iChannel2 is the sound.
// @common
uniform float depth;   // = 0.3
uniform float ripple;  // = 0.05
uniform float dotSize; // = 3.0

// @points 129600
// @channel0 camera
// @channel1 mask
// @channel2 audio
#include <camera>
void mainPoint(in int id, in int count, out vec3 pos, out float size, out vec4 color) {
    float aspect = iResolution.x / iResolution.y;
    int cols = int(sqrt(float(count) * aspect)), rows = count / cols; // square cells; the ids past the last full row: dark
    vec2 uv = (vec2(id % cols, id / cols) + 0.5) / vec2(cols, rows);  // the point's place on the stage, 0..1
    vec2 c = camUV(iChannel0, uv);
    vec3 rgb = texture(iChannel0, c).rgb;
    float person = camPerson(iChannel1, c);
    float band = texture(iChannel2, vec2(exp2(8.0 * uv.y) / 512.0, 0.25)).r; // the spectrum at this row's height
    vec2 p = (2.0 * uv - 1.0) * vec2(aspect, 1.0);
    p.x += person * ripple * band * sin(12.0 * uv.y - 3.0 * iTime);
    float f = person * depth * (dot(rgb, vec3(0.2126, 0.7152, 0.0722)) - 0.5); // the relief, a share of the way to the eye
    pos = mix(vec3(p, 0.0), vec3(0.0, 0.0, 2.414), f) + vec3(0.6 * f * sin(0.2 * iTime), 0.0, 0.0); // 2.414: the eye at yaw 0
    float rim = exp(-camOutline(iChannel1, c) / 8.0);
    size = dotSize * mix(0.5, 1.0 + rim, person);
    color = vec4(mix(rgb, vec3(1.0), 0.6 * rim), mix(0.12, 0.9, person)) * float(id < cols * rows);
}
