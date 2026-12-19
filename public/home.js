import { createIcons, Gamepad2, Trophy, Users, Play, Keyboard, ChevronLeft, ChevronRight,
  Download, Maximize, Minimize, CircleHelp, X } from 'lucide'

const iconSet={Gamepad2,Trophy,Users,Play,Keyboard,ChevronLeft,ChevronRight,Download,Maximize,Minimize,CircleHelp,X}
const icons=()=>createIcons({icons:iconSet})
icons()
const get=id=>document.getElementById(id)
const cards=[...document.querySelectorAll('#cards button')]
const posters=document.querySelectorAll('.posters img')
const games=[
  {accent:'#ffb33d',intro:get('intro').textContent,keys:[
    ['Accelerate / brake','W / S'],['Steer','A / D'],['Drift','Space'],['Nitro','Shift'],['Use gadget','E / Click'],['Camera','C']]},
  {accent:'#52e7ff',intro:'Grapple between rooftops, ride jump pads and land one-shot laser tags in the Neteam arena.',keys:[
    ['Move','W A S D'],['Aim','Mouse'],['Fire laser','Left click'],['Grapple','Right click'],['Jump','Space'],['Dash','Shift'],['Sight','Q'],['Upload','E']]},
  {accent:'#c89dff',intro:'Weave through asteroid fields, lock missiles onto rivals and reflect incoming fire in Sky Duel.',keys:[
    ['Thrust / reverse','W / S'],['Strafe','A / D'],['Aim','Mouse'],['Fire','Left click'],['Charge shot','Hold Space'],['Lock-on missile','Right click'],['Reflect','E'],['Boost','Shift'],['Camera','C'],['Flares','Q']]},
  {accent:'#79efbf',intro:'Save the servers, race office chairs or pass a smoldering laptop. Fourteen short party games for the whole team.',keys:[['Move','W A S D'],['Jump','Space'],['Interact','E'],['Dash','Shift'],['Vote','Click']]},
  {accent:'#ff6777',intro:'Steal the access card, jam the cameras and run the vault drive past the security team.',keys:[['Move','W A S D'],['Interact / use vent','E'],['Stun','Click'],['Jam cameras','Q']]},
  {accent:'#ffda6b',intro:'Jump the rotating sweeper and bump your colleagues off a collapsing floor above the skyline.',keys:[['Move','W A S D'],['Jump','Space'],['Bump','Shift']]},
  {accent:'#62f6c0',intro:'The power is out at Neteam. Restore the network with your crew while security drones hunt you in the dark.',keys:[['Move','W A S D'],['Reboot','Hold E'],['Disable drones','Q'],['Dash','Shift']]},
  {accent:'#e397ff',intro:'Infiltrate two rival networks, jam their servers and bring packets home. Gold packets score double.',keys:[['Move','W A S D'],['Take packet','Hold E'],['Jam / repair','Q'],['Stun','Click']]}
]
let index=0, rooms=[], clients=null, firstVisit=true
const badges=cards.map(card=>{
  const tag=document.createElement('b')
  tag.className='activity'
  tag.hidden=true
  card.append(tag)
  return tag
})
function showActivity(){
  let best=-1,bestSeats=0
  cards.forEach((card,i)=>{
    const room=rooms.find(r=>r.game===card.dataset.game)
    const tag=badges[i]
    tag.hidden=!room?.seats
    if(tag.hidden)return
    tag.textContent=(room.playing?'Live':'Waiting')+' · '+room.seats+'/9'
    tag.classList.toggle('live',room.playing)
    if(room.seats<9 && room.seats>bestSeats){best=i;bestSeats=room.seats}
  })
  // Suggest an occupied room on first visit. Never change the player's
  // selection under the pointer or while they're using the keyboard.
  if(firstVisit && best>=0)select(best)
  firstVisit=false
}
for(const event of ['pointerdown','keydown','focusin']){
  document.addEventListener(event,()=>{firstVisit=false},{once:true,capture:true})
}
const modal=document.querySelector('dialog')
const panel=get('panel'),note=get('status'),pair=get('pair')
const gameName=i=>cards[i].querySelector('strong').textContent
const web=get('web')

function updateAction(){
  const game=cards[index].dataset.game
  const room=rooms.find(r=>r.game===game)
  const full=room?.seats>=9
  const waiting=room?.seats>0&&!room.playing
  web.href='/play/#'+(waiting||room?.playing?'':'quick-')+game
  get('room').href='/play/#'+game
  get('room').hidden=!!room?.seats||clients?.browser===false
  web.lastChild.textContent=' '+(full?(room.playing?'Watch live':'Join queue'):room?.playing?'Join live':waiting?'Join room':'Play now')
  get('genre').textContent=cards[index].querySelector('small').textContent
  document.querySelector('.seats').lastChild.textContent=room?.seats ? (room.playing?'Live':'Waiting')+' · '+room.seats+' / 9 players' : '1–9 players'
}
function select(i){
  index=(i+cards.length)%cards.length
  cards.forEach((button,n)=>{
    button.setAttribute('aria-pressed',String(n===index))
    posters[n].classList.toggle('active',n===index)
  })
  document.documentElement.style.setProperty('--accent',games[index].accent)
  const [first,...second]=gameName(index).split(' ')
  const accent=document.createElement('em')
  accent.textContent=second.join(' ')
  get('title').classList.toggle('long',index===5)
  get('title').replaceChildren(first+' ',accent)
  get('intro').textContent=games[index].intro
  get('page').textContent='0'+(index+1)
  updateAction()
}
cards.forEach((card,i)=>card.onclick=()=>select(i))
get('next').onclick=()=>select(index+1)
get('prev').onclick=()=>select(index-1)
document.addEventListener('keydown',e=>{
  if(modal.open||e.altKey||e.ctrlKey||e.metaKey)return
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault()
    select(index+(e.key==='ArrowRight'?1:-1))
    if(cards.includes(document.activeElement))cards[index].focus()
  }
})
let lastGame
try{lastGame=localStorage.getItem('arcadeLastGame')}catch{}
select(Math.max(0,cards.findIndex(c=>c.dataset.game===lastGame)))
for(const link of [web,get('room')]){
  link.addEventListener('click',()=>{
    try{localStorage.setItem('arcadeLastGame',cards[index].dataset.game)}catch{}
  })
}

function dialog(title,body){
  get('heading').textContent=title
  panel.innerHTML=body
  note.textContent=''
  modal.showModal()
}
get('close').onclick=()=>modal.close()
modal.addEventListener('click',e=>{
  const b=modal.getBoundingClientRect()
  if(e.target===modal && (e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))modal.close()
})
get('controls').onclick=()=>{
  const keys=games[index].keys.map(([name,key])=>'<div><dt>'+name+'</dt><dd>'+key+'</dd></div>').join('')
  dialog(gameName(index)+' controls','<dl>'+keys+'</dl><p>F for fullscreen · Tab for scores · Esc for menu</p>')
}
get('help').onclick=()=>dialog('How to play',
  '<p>Choose Play now to start with casual bots. Friends can join mid-match. Choose Game room to wait for friends or customize the match first.</p>'+
  '<p>Use a desktop keyboard and mouse. Turn on browser hardware acceleration. The first visit downloads the game. Use Fast graphics for smoother play.</p>'+
  '<p>Click inside the game to aim. Press Esc for options. To spectate or wait for the next round, open the lobby.</p><a href="/play/">Open lobby</a>')
get('windows').onclick=()=>dialog('Windows app',
  '<p>Play on this server or practice offline. Requires Windows 10 or 11 with OpenGL 3.3.</p>'+
  '<a class="primary" href="/NeteamArcadeSetup.exe">Install for Windows</a><a href="/NeteamArcade.msi">Download offline MSI</a>')
const full=get('fullscreen')
full.hidden=!document.fullscreenEnabled
full.onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{get('error').textContent='Use the fullscreen command in your browser menu.'}
}
document.onfullscreenchange=()=>{
  const active=!!document.fullscreenElement
  full.title=active?'Exit fullscreen':'Fullscreen'
  full.setAttribute('aria-label',full.title)
  full.innerHTML=active?'<i data-lucide="minimize"></i>':'<i data-lucide="maximize"></i>'
  icons()
}

async function json(path){
  const response=await fetch(path,{cache:'no-store'})
  if(!response.ok)throw Error('Unavailable')
  return response.json()
}
let request=0
async function loadBoard(){
  const n=++request
  const host=get('table')
  host.textContent='Loading standings…'
  try{
    const {board}=await json('/arcade.json?game='+get('filter').value+'&period='+get('period').value)
    if(request!==n)return
    if(!board.length){
      host.textContent='No ranked matches yet. Finish a match with at least two human players to appear here.'
      return
    }
    host.innerHTML='<table><thead><tr><th>#</th><th>Player</th><th>Games</th><th>Wins</th><th>XP</th></tr></thead><tbody></tbody></table>'
    const tbody=host.querySelector('tbody')
    board.forEach((p,i)=>{
      const row=tbody.insertRow()
      for(const value of [i+1,p.name,p.played,p.wins,p.xp])row.insertCell().textContent=value
    })
  }catch{if(request===n)host.textContent='Could not load the leaderboard. Check your network connection.'}
}
get('leader').onclick=()=>{
  dialog('Leaderboard','<select aria-label="Game" id="filter"><option value="all">All games</option><option value="apex">Apex Rush</option><option value="pulse">Pulse Arena</option><option value="orbit">Void Shift</option><option value="office">Office Mayhem</option><option value="heist">Neteam Heist</option><option value="desk">Last Desk Standing</option><option value="hours">After Hours</option><option value="packet">Packet Panic</option></select><select aria-label="Period" id="period"><option value="all">All time</option><option value="week">Last 7 days</option><option value="month">This month</option></select><div id="table"></div>')
  get('filter').onchange=get('period').onchange=loadBoard
  loadBoard()
}
async function refresh(){
  if(document.hidden)return
  const network=get('network')
  try{
    const state=await json('/arcade.json')
    rooms=state.rooms
    showActivity()
    network.textContent=state.online?state.online+' online':'Server online'
    network.classList.add('online')
    updateAction()
    if(!clients){
      clients=await json('/clients.json')
      web.hidden=!clients.browser
      updateAction()
      get('download').hidden=!clients.windows
      if(!clients.browser)get('error').textContent=clients.windows?'Use the Windows app to play on this server.':'Game files unavailable on this server.'
    }
  }catch{
    rooms=[]
    badges.forEach(tag=>tag.hidden=true)
    updateAction()
    network.textContent='Disconnected'
    network.classList.remove('online')
  }
}
refresh()
setInterval(refresh,5000)
document.addEventListener('visibilitychange',refresh)

// Only an explicit link request opens a player connection.
let ws
let oldKey
try{oldKey=localStorage.arcadeKey}catch{}
if(/^[a-f0-9]{32}$/.test(oldKey)){
 pair.hidden=false;pair.style.display='inline-block'
 pair.onclick=()=>{
  dialog('Link old player','')
  note.textContent='Requesting a code…'
  if(ws)ws.close()
  ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws')
  ws.onopen=()=>ws.send(JSON.stringify({type:'hello',key:localStorage.arcadeKey,name:localStorage.arcadeName,avatar:Number(localStorage.arcadeAvatar||0)}))
  ws.onmessage=e=>{
   const d=JSON.parse(e.data)
   if(d.type==='welcome')ws.send('{"type":"pairCode"}')
   if(d.type==='pairCode')note.textContent='Enter '+d.code+' in Settings within two minutes. Keep this tab open.'
   if(d.type==='error')note.textContent=d.message
   if(d.type==='replaced')note.textContent='Profile opened in the app.'
  }
  ws.onerror=()=>note.textContent='Connection lost. Try again on the office LAN.'
 }
}

modal.addEventListener('close',()=>{if(ws)ws.close()})
