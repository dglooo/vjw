// #include <line> (VeeJay Wizard, own, 2026). Credit: VeeJay Wizard. A line with a 1 px smooth edge, as native/frame
// and native/outline draw theirs: crisp at any width, never aliased.
// lineD(p, a, b): the distance from p to the segment a-b, in the units of p.
float lineD(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a, ba = b - a;
    return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-12), 0.0, 1.0)); // a == b: the distance to a
}
// lineAA(fragCoord, a, b, width): the coverage 0..1 of a line from a to b, width px wide; a and b in px. The edge
// fades over 1 px. Mix by it: col = mix(col, lineColor, lineAA(fragCoord, a, b, 2.0));
float lineAA(vec2 fc, vec2 a, vec2 b, float width) {
    return clamp(0.5 * width + 0.5 - lineD(fc, a, b), 0.0, 1.0);
}
