export const office={name:'Office Mayhem',genre:'Office party',color:'#7bffc2',description:'Short party rounds around the service desk.',duration:120,goal:50}
export const party=Object.fromEntries(Object.entries({
 printer:['Printer Panic','Hold E at a flashing printer to repair it. Tap E at a rival’s printer to jam it.'],
 cable:['Cable Chaos','Pick up the lead at the cyan station with E. Connect it to the gold socket with E.'],
 lava:['The Floor Is Lava','Climb onto furniture before the floor heats up. A new safe desk lights up every ten seconds.'],
 chairs:['Chair Racing','Slide around the office through ten numbered checkpoints. Shift gives your chair a kick.'],
 meltdown:['Server Meltdown','Work together. Hold E to cool the red racks before the room overheats.'],
 impostor:['Find the Impostor','One secret saboteur. Crew repairs with E. Aim at a suspect nearby and click to vote them out.'],
 potato:['Hot Potato','Run into someone to pass the laptop before it overheats. Last employee standing wins.'],
 monday:['Monday Morning','Pick up three different coffees with E, then deliver them to reception.']
}).map(([id,[name,hint]])=>[id,{name,hint,family:'office'}]))
export const flightModes={
 carrier:['Carrier Assault','Destroy the enemy carrier systems, then sink its hull. Protect your own deck.'],
 ravine:['Canyon Run','Thread the gorge in order. Fly low through every arch. Two laps.'],
 survival:['Survival','Clear five drone waves. Your squad shares a limited supply of spare aircraft.'],
 soccer:['Air Soccer','Ram the ball through the opposite goal. Cyan scores at the amber end. First to five.'],
 meteor:['Meteor Escape','Stay airborne and dodge incoming meteors. The last pilot survives.'],
 invasion:['Alien Invasion','Destroy the invasion fleet before it reaches the city. Target the shield nodes first.'],
 bombing:['Bombing Run','Fly above the five gold relays in order. Hold E to release guided payloads. Fly alongside a teammate for faster reloads.']
}
export const tours={
 touge:['Tokyo Ridge','midnight',[-2,3, -3,1, -2,-2, 1,-3, 3,-2, 2,0, 3,2, 1,3, 0,1],16],
 rainway:['Rain Express','midnight',[-3,3,-3,-2,-1,-3,0,-1,2,-3,3,-1,3,3,1,2,-1,3],5],
 riviera:['Riviera','coast',[-3,0,-2,-3,0,-2,3,-3,2,0,3,2,0,3,-2,2],9],
 glacier:['Alpine Descent','ridge',[-3,3,-3,-3,0,-3,-1,0,1,0,1,-3,3,-3,3,2,0,3],25],
 mesa:['Desert Canyon','harbor',[-3,2,-2,-1,-3,-3,2,-3,1,-1,3,1,1,3,-1,2],12],
 runway:['Runway 09','city',[-3,3,-3,-3,0,-3,0,1,2,1,2,-3,3,-3,3,3],1],
 garage:['Parking Spiral','city',[-2,2,-2,-2,2,-2,2,2,0,2,0,0,-1,0,-1,2],11],
 island:['Palm Circuit','coast',[-3,0,-1,-2,1,-3,3,-1,1,1,2,3,-1,2,-3,3],6],
 skyway:['Skyline 2090','midnight',[-3,2,-1,-1,-2,-3,1,-2,3,-3,2,0,3,3,0,2],19]
}
export function tourData(id){
 const [name,sky,a,height]=tours[id]
 const count=a.length/2
 const path=[]
 for(let i=0;i<count*12;i++){
  const n=Math.floor(i/12),u=(i%12)/12
  const axis=k=>{
   const v=d=>a[2*((n+count+d)%count)+k]
   const [b,c,d,e]=[-1,0,1,2].map(v)
   return 23*(2*c+(d-b)*u+(2*b-5*c+4*d-e)*u*u+(3*c-b-3*d+e)*u*u*u)
  }
  const angle=i/(12*count)*2*Math.PI
  path.push([axis(0),height*(1+.72*Math.sin(angle)+.28*Math.cos(3*angle)),axis(1)].map(v=>+v.toFixed(2)))
 }
 for(let i=0;i<path.length;i++){
  const a=path[(i+path.length-2)%path.length],b=path[i],c=path[(i+2)%path.length]
  const turn=Math.atan2(c[0]-b[0],c[2]-b[2])-Math.atan2(b[0]-a[0],b[2]-a[2])
  b.push(+(-.16*Math.sin(turn)).toFixed(3))
 }
 const corner={touge:96,rainway:36,riviera:36,glacier:12,mesa:36,runway:84,garage:12,island:60,skyway:72}[id]
 const start=path[corner-5],end=path[corner+5],b=path[corner]
 const side=-Math.sign((b[0]-start[0])*(end[2]-start[2])-(b[2]-start[2])*(end[0]-start[0]))
 return {name,sky,path,cut:{corner,side},tour:true,roadOnly:true,hint:'Free steering • Take the green shortcut across the bend. Watch for traffic in Battle Racing.'}
}
export const toursById=Object.fromEntries(Object.keys(tours).map(k=>[k,tourData(k)]))
export function addLevels(arenas){
 const plan=(name,sky,hint,blocks,pads=[[-33,-12],[33,12],[0,22],[0,-22]])=>({name,sky,hint,blocks,pads,
 spawns:[[0,-38],[0,38],[-36,36],[36,36],[-36,-36],[36,-36],[-39,0],[39,0],[0,0]]})
 const city=[],terminal=[],metro=[],suite=[],officeBlocks=[],build=[]
 for(const s of [-1,1]){
  for(const t of [-1,1]){
   city.push([s*23,t*23,17,16,s===t?17:9,0,'suite'],[s*8,t*10,6,4,2.2,0,'case'])
   terminal.push([s*23,t*20,2,24,10,0,'pillar'],[s*14,t*8,14,2,1.12,0,'desk'],[s*32,t*14,4,13,5,4.5,'bridge'])
   metro.push([s*8,t*17,2.1,2.1,12,0,'pillar'],[s*29,t*15,5,15,1.25,0,'desk'],[s*9,t*27,10,3,4,3.3,'bridge'])
   suite.push([s*18,t*18,14,3,2,0,'desk'],[s*26,t*20,2,24,6,0,'pillar'],[s*13,t*23,21,16,6,5.6,'bridge'])
   officeBlocks.push([s*15,t*15,12,3,1.07,0,'desk'],[s*25,t*15,3,14,1.07,0,'desk'],[s*15,t*28,12,3,1.07,0,'desk'],[s*28,t*29,4,4,3,0,'rack'])
   build.push([s*24,t*23,12,12,8,7.45,'bridge'],[s*26,t*26,2,2,13,0,'pillar'],[s*9,t*10,6,4,3,0,'freight'])
  }
  city.push([s*22,0,5,38,9,8.4,'bridge'])
  terminal.push([s*13,0,9,2,3,0,'rack'])
  metro.push([s*21,0,9,82,1.18,0,'base'])
  officeBlocks.push([s*35,8,2.3,2.3,1.26,0,'case'],[s*15,0,12,3,1.07,0,'desk'],[0,s*14,3,10,1.07,0,'desk'])
  build.push([s*24,0,4,37,8,7.44,'bridge'],[0,s*23,38,4,8,7.44,'bridge'])
  for(let n=0;n<14;n++)suite.push([s*5,s*(8+n),4,1.03,(n+1)*.4,0,'step'])
 }
 arenas.manhattan=plan('Downtown Manhattan','city','Leap to the raised promenade or duel in the cross streets.',city)
 arenas.terminal=plan('Sky Terminal','city','Jump between boarding gates and baggage lanes.',terminal)
 arenas.subway=plan('The Underground','midnight','Fight across raised platforms and under the overhead signs.',metro)
 arenas.penthouse=plan('Penthouse','coast','Climb the twin stairs and defend the panoramic terraces.',suite)
 arenas.scaffold=plan('Construction Zone','harbor','Climb suspended walkways above the shipping yard.',build)
 arenas.floor=plan('Service Desk','city','Two meeting wings, ten workstations and a central reception.',officeBlocks,[])
 for(const s of [-1,1]){
  for(const [id,x,z,w,y] of [['terminal',14,8,8,1.12],['subway',21,14,7,1.18],['penthouse',18,18,9,2],['manhattan',8,10,5,2.2]]){
   const panes=arenas[id].glass??=[]
   for(const side of [-1,1])panes.push([s*x,side*z,w,.08,y+2.64,y])
  }
 }
 arenas.data.name='Mega Data Center'
 arenas.gap.name='Twin Towers 2.0'
 arenas.hq.name='Neteam Headquarters'
}
