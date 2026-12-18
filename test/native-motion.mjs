// Generate deterministic cross-language fixtures. Run from the project root.
import { createMatch } from '../server/match.mjs'
import { predictPlayer } from '../shared/view.mjs'
import { empty, walk } from '../shared/world.mjs'
import { maps } from '../shared/maps.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
mkdirSync('reports', { recursive: true })
const cases=[]
for (const [map,level] of Object.entries(maps.pulse)) {
  const p=createMatch('pulse',[{id:'one',name:'QA',avatar:1}],map).players[0]
  for(let j=0;j<450;j++){
    if(j===60 && level.pads.length)Object.assign(p,{x:level.pads[0][0],z:level.pads[0][1],y:0,vy:0,hook:null})
    if(j===220)Object.assign(p,{hook:[6,5,14],hookTime:1.3})
    if(j===380&&map==='gap')Object.assign(p,{x:0,z:0,y:-9.63,vy:-10,hook:null})
    const input={...empty(),yaw:j*.021,x:j%100<50?1:-1,z:j%87<67?1:0,jump:j%117===0,dash:j===177,steps:(j%21)*.25}
    const snap=JSON.parse(JSON.stringify(p))
    const target=predictPlayer(snap,input,input.steps)
    cases.push({map,snap,input,target:[target.x,target.y,target.z]})
    walk(p,input)
  }
}
writeFileSync('reports/motion.json',JSON.stringify(cases))
