// Keys are stable for saved standings. Families select a simulation, not just a title.
import {flightModes} from './expansion.mjs'
export const catalog = {
 pulse: {
  arsenal:['Arsenal','1–9 select. Hold fire to charge Black Hole. Hammer pushes rivals. Railgun pierces a line of players.'],
  departments:['Department Wars','Network, Support and Security. Three players per crew. Hold the beacon uncontested for 45 seconds total. It moves every 20 seconds.'],
  infected:['Infected','Red carriers spread the infection by tagging survivors. Stay clear until time runs out.'],
  escort:['Protect the CEO','Cyan escorts the gold CEO to the beacon. Amber must tag the CEO before extraction.'],
  ladder:['Gun Game','Earn a tag with each of the nine weapons in order. First through the arsenal wins.'],
  hide:['Hide & Seek','One seeker. Hide during the opening 15 seconds. A tag sends a hider out for the round.'],
  props:['Prop Hunt','Hide as office equipment. Press E to change disguise. One hunter has 90 seconds after setup.'],
  roof:['King of the Roof','Control the gold rooftop zone uncontested. Gravity weapons knock rivals away.'],
  last:['Last Employee','One life. Stay inside the shrinking perimeter. The last employee standing wins.'],
  snipers:['Snipers Only','Railguns only. Hold Q to aim. Take the high ground.'],
  juggernaut:['Juggernaut','Defeat the gold heavy to take its armor. Score a point every five seconds in power.'],
  attack:['Attack & Defend','Cyan captures both stations in order. Amber must delay them until time expires.'],
  range:['Shooting Range','Aim for the illuminated moving plates. Score as many hits as you can in 60 seconds.'],
  lunar:['Low Gravity','Long aerial arcs, air dashes, double jumps and one-shot lasers. First to 20.'],
  bounty:['Bounty Hunt','Tag the gold player for 3 points and take the bounty. Stay marked for 8 seconds to earn a point. First to 20.'],
  revenge:['Revenge','Tag the last rival who took you out for 3 points. Other tags earn 1. First to 20.']
 },
 apex: {
  sprint:['Street GP','Steer freely. Pass the numbered gates in order for two laps. Space drifts. Shift boosts.'],
  chase:['Police Chase','Police tag getaway cars on contact. Outrun the patrol and use ramps to escape.'],
  derby:['Demolition','Ram other cars at speed. Damage depends on closing speed and impact angle. Last car wins.'],
  drift:['Drift King','Turn and hold Space at speed. Chain slides without crashing to increase your multiplier.'],
  knockout:['Elimination','Follow the gates. The last driver drops out every 20 seconds. Stay ahead.'],
  case:['Briefcase','Collect the gold case and deliver it to the green gate. Ram the carrier to steal it.'],
  rally:['Battle Racing','Two laps. Collect crates along the route. Press E to deploy a shockwave, shield or surge.'],
  royale:['Battle Royale','Race inside a shrinking demolition ring. Last vehicle running wins.'],
  stunt:['Stunt Competition','Hit the ramps and land jumps with speed. Drift on landing for a combo.'],
  pursuit:['Police Pursuit','Reach the gate before patrol cars, a helicopter and roadblocks stop you.']
 },
 orbit: {
  squad:['Team Dogfight','Cyan against amber. Knock out 12 enemy aircraft to win. Q deploys missile flares.'],
  control:['Air Superiority','Hold the beacon without a rival nearby to earn control time for your squadron.'],
  cargo:['Cargo Escort','Escort the convoy to the far beacon. Amber fighters try to shoot it down.'],
  rings:['Air Race','Thread the rings in order. Complete two circuits. Weapons off.'],
  siege:['Mothership','Destroy the opposing command ship while defending your own. Charge for extra damage.'],
  ...flightModes,
  boss:['Raid','All pilots against the Sentinel. Break its hull together and dodge automatic turret fire.'],
  rescue:['Rescue Flight','Launch from the carrier. Pick up the survivors and touch down slowly on the gold deck.'],
  campaign:['Sky Campaign','Work together. Rescue survivors, destroy the shield nodes and disable the command ship.']
 }
}
export const roadMode = mode=>Object.hasOwn(catalog.apex,mode)
export const airMode = mode=>mode==='wings'||Object.hasOwn(catalog.orbit,mode)
export const districts={
 pacific:['Pacific Highway','coast','High above the ocean, between breakwaters and wind turbines.'],
 alpine:['Alpine Pass','ridge','Snow banks and frozen roads reduce tire grip.'],
 downtown:['Downtown','city','Turn under elevated rail and between glass office towers.'],
 docks:['Industrial Port','harbor','Freight stacks and gantries line the waterfront.'],
 park:['Office Park','city','Race between campus buildings and tree-lined avenues.']
}
export const skies={
 cloud:['Cloud City','city','Climb between skyscrapers above the clouds.'],
 canyon:['Red Canyon','ridge','Bank through the sandstone corridor.'],
 storm:['Stormfront','midnight','Lightning sweeps the perimeter of the storm.'],
 station:['Orbital Station','orbital','A refueling station with armored pylons.'],
 volcano:['Volcanic Island','harbor','A chain of volcanic spires above the lava.'],
 frost:['Frozen Planet','ridge','Climb over a glacial ridge or fly the low route.']
}
export const weapons=['Photon X1','Thunderbolt','Prism','Black Hole','Pulse Scatter','Gravity Hammer','Solar Cannon','Railgun','Dual Lasers']
export const cars=['GT','Hyper','Muscle','Utility','Pickup','Kart','Service van']
export const roles=['Sysadmin','Developer','Network','Reception','Director','Intern','Technician','Security','Remote']
export const series=[
 ['pulse','solo','gap','bridge'],['apex','rally','neon','downtown'],
 ['pulse','props','hq','after'],['orbit','squad','cloud','station'],
 ['pulse','infected','warehouse','data'],['apex','derby','docks','park'],
 ['pulse','ctf','bridge','gap'],['pulse','last','plaza','cyber']
]
export function expand(arenas,modes){
 for(const [game,group] of Object.entries(catalog))for(const [id,[name,hint]] of Object.entries(group))
   modes[game][id]={name,hint,family:game==='orbit'?'air':game==='apex'?'road':'arena'}
 modes.orbit.wings.family='air'
 modes.pulse.solo.name='Laser Madness'
 modes.pulse.relay.name='Server Down'
 arenas.gap.name='Twin Towers'
 const make=(name,sky,hint,blocks,pads)=>({name,sky,hint,blocks,pads,spawns:[
   [0,-38],[0,38],[-36,-32],[36,32],[36,-32],[-36,32],[38,0],[-38,0],[0,0]]})
 const racks=[], works=[],city=[],freight=[]
 for(const s of [-1,1]){
   for(const z of [-1,1]){
     for(const n of [0,1,2])racks.push([s*(8+8*n),z*(15+(n%2)*5),3.6,18,3.4,0,'rack'])
     racks.push([31*s,z*7,6,3,2.3,0,'case'])
     works.push([s*21,z*21,10,10,5.4,0,'base'],[s*9,z*9,3,3,9,0,'pillar'])
     city.push([s*22,z*22,16,19,13+(s===z?7:0),0,'suite'],[s*8,z*7,4,4,2.4,0,'case'])
     freight.push([s*17,z*11,16,4,3,0,'freight'],[s*24,z*21,4,13,6,0,'freight'],[s*6,z*26,9,5,3,0,'freight'])
   }
   works.push([s*21,0,5,33,5.4,4.8,'bridge'],[0,s*21,33,5,5.4,4.8,'bridge'])
   city.push([s*22,0,5,26,6,5.3,'bridge'])
   racks.push([0,s*30,8,2,1.3,0,'desk'])
   freight.push([s*32,0,4,42,6.1,5.5,'bridge'])
 }
 const pads=[[-11,0],[11,0],[0,-16],[0,16]]
 arenas.data=make('Data Center','city','Cross the cold aisle or flank the central server hall.',racks,pads)
 arenas.works=make('Construction','harbor','Use the jump pads to reach the elevated scaffold loop.',works,pads)
 arenas.cyber=make('Cyber District','midnight','Neon streets meet below two skywalks.',city,pads)
 arenas.warehouse=make('Warehouse','harbor','Flank through freight lanes below two raised catwalks.',freight,pads)
 arenas.after={...arenas.hq,name:'After Hours',sky:'midnight',hint:'Emergency lights, glass partitions and a dark upper gallery.',
   blocks:[...arenas.hq.blocks,[-6,-19,5,2,1.3,0,'desk'],[6,19,5,2,1.3,0,'desk']]}
}
