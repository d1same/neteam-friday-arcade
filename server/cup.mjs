import {playlist} from '../shared/series8.mjs'
import {eightMaps} from '../shared/eight-games.mjs'
import {tournaments,mapDefaults} from '../shared/seven.mjs'
import {tours} from '../shared/expansion.mjs'
import {series,districts,skies,airMode,roadMode} from '../shared/season.mjs'
import {maps,gameModes} from '../shared/maps.mjs'

export function mapFor(game,mode,id){
  if(game==='breach')return Object.hasOwn(maps.breach,id)?id:'port'
  if(Object.hasOwn(eightMaps,game))return eightMaps[game]
  if(game==='office'&&mode==='cart')return 'highrise'
  if(mapDefaults[game])return mapDefaults[game]
  if(mode==='range')return 'terminal'
  if(mode==='attack')return 'manhattan'
  if(mode==='stunt'||mode==='pursuit')return Object.hasOwn(tours,id)?id:'touge'
  if(mode==='royale')return 'park'
  if(mode==='rescue'||mode==='campaign'||mode==='bombing')return 'cloud'
  if(id==='highrise'||id==='treasury')return 'gap'
  if(game==='apex'){
    if(Object.hasOwn(tours,id)&&['sprint','knockout','rally','drift'].includes(mode))return id
    if(mode==='roam')return 'neon'
    if(roadMode(mode))return Object.hasOwn(districts,id)?id:'neon'
    return Object.hasOwn(maps.apex,id)?id:'neon'
  }
  if(mode==='ravine')return 'canyon'
  if(game==='orbit')return (airMode(mode)&&Object.hasOwn(skies,id))||Object.hasOwn(maps.orbit,id)?id:'belt'
  if(mode==='roof')return 'bridge'
  if(mode==='escort')return 'hq'
  if(['last','departments','hide','props'].includes(mode)&&id==='gap')return 'hq'
  return Object.hasOwn(maps.pulse,id)?id:'gap'
}
export function makeCup(preset,picks){
 let schedule=typeof preset==='string'&&Object.hasOwn(tournaments,preset)&&tournaments[preset]||series
 if(preset==='custom'&&Array.isArray(picks)&&picks.length>=2&&picks.length<=12&&picks.every(j=>Number.isInteger(j)&&playlist[j]))schedule=picks.map(n=>playlist[n])
 return {schedule,round:0,votes:{},board:{},next:0}
}
export function fixture(c){
  const [game,mode,a,b]=(c.schedule||series)[c.round]
  const votes=Object.values(c.votes)
  const mapId=votes.filter(v=>v===b).length>votes.length/2?b:a
  return {game,mode,mapId}
}
export function finishRound(c,rows){
  for(const row of rows){
    if(row.bot)continue
    const p=c.board[row.id]??={id:row.id,name:row.name,points:0,wins:0,hits:0,shots:0,streak:0}
    p.points+=Math.max(1,10-row.place)+(row.win?3:0)
    p.wins+=+row.win
    p.shots+=row.shots;p.hits+=row.hits
    p.streak=Math.max(p.streak,row.top)
  }
  const board=Object.values(c.board).sort((a,b)=>b.points-a.points||b.wins-a.wins||b.streak-a.streak)
  c.round++
  const next=(c.schedule||series)[c.round]
  c.votes={}
  const awards=[]
  const best=[...board].filter(p=>p.shots>=5).sort((a,b)=>b.hits/b.shots-a.hits/a.shots)[0]
  const streak=[...board].sort((a,b)=>b.streak-a.streak)[0]
  if(best)awards.push('Accuracy   '+best.name+'   '+Math.round(100*best.hits/best.shots)+'%')
  if(streak?.streak)awards.push('Streak   '+streak.name+'   ×'+streak.streak)
  return {board,total:(c.schedule||series).length,round:c.round,final:!next,awards,vote:next?next.slice(2):[],
    next:next?gameModes[next[0]][next[1]].name:'',game:next?.[0]}
}
