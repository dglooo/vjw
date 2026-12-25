// Branch the channels once. Mip levels give the white wire and several
// radii of scattered light from the same paths, with no upload on a strike.
export function ridgeForks(tile: boolean) {
  const n = tile ? 128 : 512
  const canvas = new OffscreenCanvas(n*4,n*2)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#000'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.scale(n/512,n/512)
  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.strokeStyle = '#fff'
  let seed = 177109
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647

  function path(x: number, y: number, dx: number, dy: number, width: number, steps: number) {
    const xs = [x], ys = [y]
    xs[steps] = x+dx
    ys[steps] = y+dy
    let rough = .13 * Math.hypot(dx,dy)
    for (let k = steps/2; k >= 1; k /= 2) {
      for (let j = k; j < steps; j += 2*k) {
        xs[j] = (xs[j-k]+xs[j+k])*.5 + rough*(2*rand()-1)
        ys[j] = (ys[j-k]+ys[j+k])*.5 + rough*(rand()-.5)
      }
      rough *= .577
    }
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(x,y)
    for (let i = 1; i <= steps; i++) ctx.lineTo(xs[i],ys[i])
    ctx.stroke()
    if (steps < 32) return
    const count = steps === 128 ? 11 : 4
    for (let i = 0; i < count; i++) {
      const j = Math.floor((i+rand())*steps*.89/count)
      const a = (i%2 ? 1 : -1) * (.34+1.04*rand())
      const length = .082 + .388*rand()**1.2
      path(xs[j],ys[j],length*(Math.cos(a)*dx-Math.sin(a)*dy),
        length*(Math.sin(a)*dx+Math.cos(a)*dy), width*(.28+.35*rand()), steps/4)
    }
  }
  for (let i = 0; i < 8; i++) {
    ctx.save()
    ctx.translate((i%4)*512,Math.floor(i/4)*512)
    ctx.beginPath()
    ctx.rect(0,0,512,512)
    ctx.clip()
    path(256+124*(rand()-.5),-12,90*(rand()-.5),536,2.03,128)
    ctx.restore()
  }
  return canvas
}
