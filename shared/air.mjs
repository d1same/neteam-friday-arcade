// Collision spheres double as the renderer's placement list.
export function sector3D(id) {
  const rocks = [], eye = id === 'eye'
  if (eye) rocks.push([0,0,0,19])
  const count = eye ? 14 : 18
  for (let j=0;j<count;j++) {
    const a = j * Math.PI * 2 / count
    const r = eye ? 74 : 38 + j % 4 * 27
    rocks.push([Math.sin(a)*r, (j%3-1)*20, Math.cos(a)*r*.77, 6 + j%5*1.3])
  }
  const style=['cloud','canyon','storm','station','volcano','frost'].indexOf(id)
  if(style>=0){
    rocks.length=0
    for(const side of [-1,1])for(let j=0;j<5;j++){
      const x=(j-2)*47,z=side*(54+((j*19+style*11)%42))
      const h=style===0?30:style===3?12:-10
      for(let y=-54;y<h+Math.sin(j*5+style)*21;y+=16)rocks.push([x,y,z,style===0?10:style===3?12:15])
    }
  }
  return { rocks, bounds: [176,64,148], supplies: [
    {x:-36,y:14,z:0,kind:'repair'}, {x:36,y:-14,z:0,kind:'guard'},
    {x:0,y:22,z:39,kind:'overdrive'} ] }
}
