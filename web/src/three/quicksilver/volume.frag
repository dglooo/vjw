precision highp float;
precision highp int;
out vec4 outColor;
void main() {
    vec2 g = floor(gl_FragCoord.xy), t = floor(g/TILE);
    vec3 cell = uSpan/vec3(TILE,CELLS_Z), p = uLow+cell*(vec3(g-t*TILE,t.y*TILES_X+t.x)+.5);
    float d = torn(p), k, near = 1.7*NEAR+.5*length(cell);
    int who = 0;
    for (int j = 0; j < ROPES; j++) {
        // A rope is only looked at where it could matter, the sheet with it.
        if (uBall[j].w <= 0.) continue;
        if (distance(p,uBall[j].xyz)-uBall[j].w < min(d,.6)+.14) {
            float r = rope(j,p,false,k);
            if (r < near+k) who |= 1<<j;
            d = smin(d,r,k);
        }
        if (uWeb[j].x > 0. && max(distance(p,uBall[j].xyz)-uBall[j].w,distance(p,uBall[j-1].xyz)-uBall[j-1].w) < min(d,.6)+.14) {
            float r = sheet(p,j,false);
            if (r < near+.03) who |= 1<<(j+12);
            d = smin(d,r,.028);
        }
    }
    if (d > near) who = 0;
    outColor = vec4(d,who&255,who>>8&255,who>>16&255);
}
