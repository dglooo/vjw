// Keep the elevation at release for water and debris that are still in flight.
// Bin edges live in the visual clock. Sample 0 is the current partial bin.
export function trail() {
  const levels=new Float32Array(19)
  let last=NaN,previous=0
  return (clock:number,level:number,reset=false) => {
    const now=10*clock
    if(reset || !Number.isFinite(last) || now<last || now-last>=levels.length-1) {
      levels.fill(level)
    } else {
      for(let edge=Math.floor(last)+1;edge<=now;edge++) {
        levels.copyWithin(2,1)
        levels[1]=previous+(level-previous)*(edge-last)/(now-last)
      }
    }
    levels[0]=previous=level
    last=now
    return { uLevels:levels, uFraction:now-Math.floor(now) }
  }
}
