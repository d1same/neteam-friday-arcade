export const titles={
 heist:{name:'Neteam Heist',genre:'Stealth & extraction',color:'#ff5f72',description:'Crack the vault and steal the server.',duration:160,goal:1},
 desk:{name:'Last Desk Standing',genre:'Floor survival',color:'#f6d273',description:'Escape a collapsing office tower.',duration:100,goal:1}
}
const group=(entries,family)=>Object.fromEntries(Object.entries(entries).map(([k,[name,hint]])=>[k,{name,hint,family}]))
export const extraParty=group({
 helpdesk:['IT Support Simulator','Follow the flashing ticket. Hold E for a second to fix it before another tech.'],
 slacker:['Hide from the Boss','The boss patrols marked desks. Break line of sight behind the tall racks or stay clear of the red cone.'],
 dodge:['Office Dodgeball','Aim and click to throw a paper ball. Land hits, sidestep and dash.'],
 cart:['Shopping Chair Derby','Bump opponents off a shrinking platform. Shift gives your chair a powerful shove.'],
 outage:['Network Outage','Cooperate to patch six switches in sequence. Hold E by the green beacon before time runs out.'],
 coffee:['Coffee Wars','Steal the other team’s espresso with E. Bring it back to your station. Click to knock cups loose.']
},'office')
export const specialModes={
 heist:group({vault:['Vault Break','Each crew attacks once. Hold E at the keycard, vault and exit. Use E on vents, click to stun and Q to jam cameras. Hide behind racks. Furthest progress wins, then fastest escape.']},'stealth'),
 desk:group({collapse:['Going Down','Orange tiles fall away. Jump to intact desks and use Shift to bump rivals. Watch out for the rotating sweeper.']},'survival')
}
export function headquarters(arenas){
 const blocks=[]
 for(const s of [-1,1]){
  for(const t of [-1,1]){
   blocks.push([s*14,t*15,15,1.4,4,0,'rack'],[s*26,t*19,1.4,17,5,0,'rack'],[s*10,t*27,8,2,1.05,0,'desk'],[s*34,t*12,3,3,6,0,'pillar'])
  }
  blocks.push([s*16,0,3,9,1.24,0,'desk'],[s*5,0,2,2,5,0,'pillar'])
 }
 const spawns=[[0,-36],[0,36],[-32,-35],[32,35],[32,-35],[-32,35],[7,-36],[-7,36],[0,0]]
 arenas.treasury={name:'The Vault',hint:'Swipe a keycard, use the vents and evade the cameras.',sky:'midnight',pads:[],blocks,spawns}
 arenas.highrise={name:'Floor 49',hint:'Look down. The orange tiles are about to give way.',sky:'city',pads:[],blocks:[[42,42,1,1,1.2,0,'case']],spawns:spawns.map(([x,z])=>[x*.68,z*.68])}
}
export const towerModes=['cart','collapse']
export const mapDefaults={office:'floor',heist:'treasury',desk:'highrise'}
export const flightcraft=['Kestrel','Swift','Atlas']
export const tournaments={
 classic:null,
 lunch:[['office','dodge','floor','floor'],['pulse','snipers','bridge','manhattan'],['apex','stunt','touge','mesa'],['desk','collapse','highrise','highrise']],
 all:[['office','helpdesk','floor','floor'],['apex','rally','rainway','touge'],['heist','vault','treasury','treasury'],['orbit','soccer','cloud','storm'],['pulse','juggernaut','data','terminal'],['desk','collapse','highrise','highrise']]
}
