// Run after generating native/content.json. Fixtures are for the headless
// client only. Never load a real profile or connect to the office server.
import assert from 'node:assert/strict'
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {createMatch, step, joinLive, standings} from '../server/match.mjs'
import {mapFor} from '../server/cup.mjs'
import {empty} from '../shared/world.mjs'

const data = JSON.parse(readFileSync('native/content.json'))
const cases = [], checked = new Set(), modes = new Set()
let seed = 41, runs = 0
Math.random = () => (seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296

function exercise(game, mode, mapId, size, capture) {
  const roster = Array.from({length:size}, (_,avatar) => ({
    id:String(avatar), avatar, name:'Test'+avatar, bot:avatar!==0,
    car:avatar%7, plane:avatar%3, style:avatar%5, hair:avatar%6, kit:avatar%5,
  }))
  const m = createMatch(game, roster, mapId, mode)
  const p = m.players[0]
  const info = {type:'start', game, room:game, mapId:m.mapId, mode:m.mode, air:m.air,
    seats:size, yaw:p.yaw, pitch:p.pitch||0, spectating:false, saboteur:false, cup:0}
  const inputs = new Map(), frames = []
  m.tick = 0
  for (let j=0; j<(capture ? 60 : 18); j++) {
    if (j===6) {
      assert.ok(joinLive(m, {id:'late', avatar:7, name:'Late'}))
      assert.ok(m.players.length<=9)
      inputs.set('late', {...empty(), fire:true, use:true, x:1})
    }
    inputs.set(p.id, {...empty(), x:.3, z:1, fire:true, yaw:p.yaw, jump:j===3, dash:j===10, use:true})
    if (step(m,inputs)) break
    if (m.tick%(game==='apex'?3:2)) continue
    const {tick,end,players,events,cores,bolts,shattered,traffic,team,flux,respawns,event} = m
    for (const q of players) {
      for (const [k,v] of Object.entries(q)) {
        if (typeof v==='number') assert.ok(Number.isFinite(v),q.id+' '+k)
      }
    }
    if (capture) frames.push(structuredClone({
      type:'frame',tick,end,players,events,cores,bolts,shattered,traffic,team,flux,respawns,event,
    }))
    m.events = []
  }
  standings(m)
  if (capture) {
    assert.ok(frames.length)
    cases.push({info,frames})
  }
  runs++
}

for (const game in data.games) {
  for (const [mode,{family}] of Object.entries(data.modes[game])) {
    const modeKey = game+'/'+mode
    for (const [id,map] of Object.entries(data.maps[game])) {
      if (mapFor(game,mode,id)!==id) continue
      if (map.tour && !['sprint','rally','drift','knockout','pursuit','stunt'].includes(mode)) continue
      if (map.airOnly && family!=='air' || map.roadOnly && family!=='road') continue
      if (game==='apex' && family==='road' && id==='coast') continue
      const mapKey = game+'/'+id
      const capture = !checked.has(mapKey) || !modes.has(modeKey)
      for (const n of [1,4,9]) {
        try {
          exercise(game,mode,id,n,capture && n===9)
        } catch (error) {
          throw new Error(`${mapKey} ${mode}, ${n} seats`, {cause:error})
        }
      }
      checked.add(mapKey)
      modes.add(modeKey)
    }
    assert.ok(modes.has(modeKey),modeKey)
  }
  for (const id in data.maps[game]) {
    if (game==='pulse' && ['highrise','treasury'].includes(id)) continue
    assert.ok(checked.has(game+'/'+id),game+'/'+id)
  }
}
mkdirSync('reports',{recursive:true})
writeFileSync('reports/map-audit.json',JSON.stringify(cases))
console.log({runs, maps:checked.size, modes:modes.size, scenes:cases.length})
