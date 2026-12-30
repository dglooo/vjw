// АТЛЕТИКА ЗВУКА · DJ Разряд · a letter hangs from its head, or stands on its foot.
precision highp float;
precision highp int;
uniform vec4 uSway[13]; // pitch, turn, up, to the lens
in vec3 position, normal;
in vec3 aBody; // which letter, its middle, its hinge
out vec3 vAt, vPrint, vFlat;
flat out mat3 vTurn;
flat out int vRow;
out float vWire;
void main() {
    int k = int(aBody.x+.5);
    vec4 w = uSway[k], row = uRow[vRow = k > 7 ? 2 : k > 3 ? 1 : 0];
    float c = cos(w.x), s = sin(w.x);
    mat3 tip = mat3(1.,0.,0.,0.,c,s,0.,-s,c);
    for (int i=0; i<3; i++) vTurn[i] = spun(spun(tip[i],w.y),row.w);
    vec3 p = spun(tip*vec3(position.x-aBody.y,position.y-aBody.z,position.z),w.y)+vec3(aBody.y,aBody.z+w.z,w.w);
    vAt = row.xyz+spun(p,row.w);
    vWire = vRow < 2 ? max(0.,position.y-aBody.z) : 0.;
    vPrint = position;
    vFlat = normal;
    gl_Position = lens(vAt);
}
