// АТЛЕТИКА ЗВУКА · what of the current burns now, for both looks (bolt.vert, scenes/teslaField.ts). Its shape never moves: every stroke lays another one (tree.ts).
float die(float n) { return fract(sin(n*12.9898)*43758.5453); }
/** arc: light of the channel, where the leader is, tail, girth. run: light of the branches, of the older strokes beside the channel, how torn it is.
 *  fork: leader time, what it is, how far along its branch, a die. Gives how bright the piece burns, and how much of it is there.
 *  The tip of the leader is the brightest part of it. A channel that dies goes out in stretches. */
vec2 burns(vec4 arc, vec4 run, vec4 fork, int slot) {
    float x = fork.x, own = fork.y < .25 ? arc.x : fork.y < .75 ? run.y : run.x, k = x*17.+float(slot)*31., gap = mix(die(floor(k)),die(floor(k)+1.),smoothstep(0.,1.,fract(k)));
    return vec2(own*(1.+2.2*exp(-18.*max(0.,arc.y-x))*step(arc.y,1.))*(.8+.4*fork.w),step(.0005,own)*step(x,arc.y)*smoothstep(arc.z-.12,arc.z,x+.0001)*(1.-smoothstep(gap-.12,gap+.16,1.25*run.z-.13)));
}
