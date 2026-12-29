// Eight fir crowns in an atlas. Build each from a spiral of drooping boughs,
// with smaller shoots on both sides. The vertex shader grows and bends each
// tree separately. Red stores directional light, blue the branch's height.
export function firAtlas() {
  const w = 512, h = 512
  const src = new Uint8Array(w*h*4)
  let seed = 8971
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for (let i=0; i<8; i++) {
    const x0 = i%4 * 128+64, y0 = (i>>2) * 256
    function dab(x: number, y: number, l: number, r: number) {
      x = Math.round(x)
      y = Math.round(y)
      if (Math.abs(x)>60 || y<3 || y>251) return
      const c = Math.min(255,l*(.47 + rand()*.74))
      for (let j=-r; j<=r; j++) for (let k=-r; k<=r; k++) {
        const a = ((y0+y+j)*w+x0+x+k)*4
        src[a] = c
        src[a+1] = Math.min(255,c*(.6+.013*x+.16*k))
        src[a+2] = 255-y
        src[a+3] = 255
      }
    }
    for (let j=228; j>4; j--) dab(0,j,115,1)
    const width = 46 + rand()*10
    for (let b=134; b>=0; b--) {
      const s = b/134
      const y = 7+s*188, a = 2.4*b + rand()*.68
      const dir = Math.cos(a), z = Math.sin(a)
      const span = width * Math.pow(s,.69) * (.61+rand()*.48)
      const light = (1.14-s*.41)*(.28 + .55*rand() + Math.max(0, -dir*.68)) * 196
      const tilt = .23+z*.35+rand()*.58
      for (let j=0; j<span; j+=1.65) {
        const bx = j*dir, by = y+tilt*j*(1.48-j/span*.63)
        dab(bx,by,light,1)
        for (const k of [-1,1]) {
          const reach = (1-j/span*.73)*(.4+.6*rand())*(2+span*.27)
          const py = tilt*.36 + rand()*1.37-1.12
          const px = .52*dir+k*.76
          for (let l=0; l<reach; l++) {
            dab(bx+px*l+rand()*2,by+l*py+rand()*2,light*(.64+l/reach*.88),l<reach*.78 ? 1 : 0)
          }
        }
      }
    }
  }
  const noise = Uint8Array.from({ length: 256 * 256 * 2 }, () => rand()*256)
  return { src, noise }
}
