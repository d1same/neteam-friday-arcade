import test from 'node:test'
import assert from 'node:assert/strict'
import {createMatch} from '../server/match.mjs'
import {arenas} from '../shared/maps.mjs'
import {empty,walk} from '../shared/world.mjs'
import {predictPlayer} from '../shared/view.mjs'

const runner = () => ({...createMatch('pulse',[{id:'one'}],'gap').players[0],x:0,y:0,z:-25})
const input = (changes={}) => ({...empty(),...changes})
function run(p,i,n){
  const expected=predictPlayer(p,i,n)
  for(let j=0;j<n;j++)walk(p,i)
  for(const k of ['x','y','z','vx','vy','vz','wallRun','trick'])assert.equal(p[k],expected[k])
}
test('Grapple steering preserves lateral momentum on a jump release and respects cooldown',()=>{
  for(const side of [-1,1]){
    const p=runner()
    walk(p,input({hook:true}))
    run(p,input({x:side}),10)
    assert(p.hook&&p.vx*side< -10)
    run(p,input({jump:true}),1)
    assert.equal(p.trick,'SLINGSHOT')
    assert(!p.hook&&p.hookCool>1)
    assert(p.vy>8&&p.vz>30&&p.vx*side< -10)
    assert(Math.hypot(p.vx,p.vz)<=46.0001)
    walk(p,input({hook:true}))
    assert.equal(p.hook,null)
    run(p,input(),26)
    assert(!p.trickTime&&!p.trick)
  }
})
test('Holding back reduces the reel speed while the cable remains taut',()=>{
  const normal=runner(),braked=runner()
  for(const p of [normal,braked])walk(p,input({hook:true}))
  run(normal,input(),12)
  run(braked,input({z:-1}),12)
  assert(braked.hook&&normal.hook)
  assert(normal.z-braked.z>6)
})
test('A second jump allows one lateral dodge per airborne period',()=>{
  const p=runner()
  walk(p,input({jump:true}))
  walk(p,input())
  run(p,input({jump:true,x:1}),1)
  assert.equal(p.trick,'AIR DODGE')
  assert(p.rollDir===1&&p.vx< -9&&!p.airJump)
  const t=p.trickTime
  walk(p,input())
  walk(p,input({jump:true,x:-1}))
  assert(p.trickTime<t&&p.rollDir===1&&p.vx< -9)
  run(p,input(),75)
  assert(p.airJump&&!p.rollDir)
})
// A single tall wall isolates the two collision axes from pad and roof geometry.
function wall(t,extra=[]){
  arenas.trainingWall={blocks:[[0,0,2,30,4,0,'rack'],...extra],pads:[]}
  t.after(()=>delete arenas.trainingWall)
  return {...runner(),x:-1.4,y:2,z:-8,vx:6,vy:-2,vz:8,mapId:'trainingWall'}
}
test('A wall run carries speed along the face and a jump kicks outward',t=>{
  const p=wall(t),i=input({yaw:Math.PI/4,z:1})
  run(p,i,18)
  assert(p.wallRun&&p.vz>12&&p.y>1.6&&p.x<=-1.38)
  run(p,{...i,jump:true},1)
  assert.equal(p.trick,'WALL KICK')
  assert(p.vx< -10&&p.vy>10&&!p.wallRun)
})
test('A wall run expires and cannot suspend a player indefinitely',t=>{
  const p=wall(t)
  run(p,input({yaw:Math.PI/4,z:1}),66)
  assert(!p.wallRun&&p.wallTime>=.85&&p.vy< -6)
})
test('Ledge climb lifts the feet before the player crosses the face',t=>{
  const p={...wall(t),y:2.55,jumpHeld:true},i=input({yaw:Math.PI/2,z:1,jump:true})
  run(p,i,5)
  assert.equal(p.trick,'LEDGE GRAB')
  assert(p.x<=-1.38&&p.y<4&&p.y>2.9)
  run(p,i,13)
  assert(p.x> -1.38&&p.y>=4&&p.y<4.2)
})
test('A low overhang blocks the ledge grab',t=>{
  const p={...wall(t,[[0,0,2,30,8,5.7,'rack']]),y:2.55,jumpHeld:true}
  run(p,input({yaw:Math.PI/2,z:1,jump:true}),18)
  assert(!p.trickTime&&p.x<=-1.38&&p.y<2.55)
})
