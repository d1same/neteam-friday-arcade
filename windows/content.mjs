import {playlist} from '../shared/series8.mjs'
import {eightTitles} from '../shared/eight-games.mjs'
import {titles} from '../shared/seven.mjs'
import {office,toursById} from '../shared/expansion.mjs'
import {maps,archived,gameModes,flightField,sites} from '../shared/maps.mjs'
import {districts,skies,weapons,cars,roles,series} from '../shared/season.mjs'
import {sector3D} from '../shared/air.mjs'
import {games} from '../shared/world.mjs'
import {copyFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {build} from 'esbuild'
const dir='native/art'
mkdirSync(dir,{recursive:true})
for(const name of ['company.png','office.webp','heist.webp','desk.webp','hours.webp','packet.webp',...'facade skyline orbital galaxy harbor ridge midnight coast vanguard apex orbit cladding asphalt deck cement basalt freight visor crew'.split(' ').map(n=>n+'.webp')])copyFileSync('public/'+name,dir+'/'+name)
for(const [k,track] of Object.entries(maps.apex)){
 track.path=Array.from({length:1400},(_,i)=>{
   const {x,z,angle}=track.road(i*track.length/1400)
   return [x,z,angle].map(x=>+x.toFixed(5))
 })
}
games.office=office
Object.assign(games,titles,eightTitles)
maps.hours={floor:maps.pulse.floor}
maps.packet={data:maps.pulse.data}
maps.office={floor:maps.pulse.floor,highrise:maps.pulse.highrise}
maps.heist={treasury:maps.pulse.treasury}
maps.desk={highrise:maps.pulse.highrise}
for(const [id,[name,sky,hint]] of Object.entries(districts))maps.apex[id]={name,sky,hint,roadOnly:true}
Object.assign(maps.apex,toursById)
for(const [id,[name,sky,hint]] of Object.entries(skies))maps.orbit[id]={name,sky,hint,airOnly:true}
for(const id of Object.keys(maps.orbit))maps.orbit[id].air=sector3D(id)
for(const group of Object.values(maps))for(const id in group)copyFileSync('public/map-'+id+'.webp',dir+'/'+id+'-map.webp')
for(const id of Object.keys(maps.orbit))maps.orbit[id].sizes=Array.from({length:9},(_,i)=>{const {halfX,halfZ,rocks,pickups}=flightField(id,i+1);return {halfX,halfZ,rocks,pickups}})
for(const [folder,file] of [['@fontsource-variable/inter/files','inter-latin-wght-normal'],['@fontsource/barlow-condensed/files','barlow-condensed-latin-800-italic']])copyFileSync('node_modules/'+folder+'/'+file+'.woff2',dir+'/'+file.split('-')[0]+'.woff2')
writeFileSync('native/content.json',JSON.stringify({games,maps,archived,modes:gameModes,sites,weapons,cars,roles,series,playlist}))
await build({entryPoints:['server/index.mjs'],platform:'node',format:'cjs',bundle:true,outfile:'windows/out/practice.cjs',minify:true})
