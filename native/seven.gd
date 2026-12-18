extends RefCounted
const aqua="+#45e4ff"
const red="+#ff3d24"
const gold="+#ffc642"
const green="+#63ff96"
const ink="#182533"
var falling={}
var cars=[]
var path=""
var ghost=[]
var route=[]
var best=INF
var cursor=0
var train
var hole=0
var scars=[]
var special=["collapse","cart","vault","coffee","dodge","slacker","helpdesk","outage"]
func pt(a):return Vector3(a.x,a.get("y",0),a.z)
func build(w,_info):
 if w.mode=="sprint" and not _info.get("spectating"):
  path="user://v7-ghost-"+w.map_id.validate_filename()+".dat"
  if FileAccess.file_exists(path):
   var file=FileAccess.open(path,FileAccess.READ)
   if file and file.get_length()<600000:
    var saved=file.get_var(false)
    if saved is Dictionary and saved.get("route") is Array:
     ghost=saved.route
     best=saved.time
 if w.map_id=="highrise":
  for s in [-1,1]:
   for yaw in [0.,PI/2]:
    var at=Vector3(0,-42,43*s).rotated(Vector3.UP,yaw)
    w.part(w,"facade:8:9",at,Vector3(87,84,1),Vector3(0,yaw,0))
    for j in 12:w.part(w,aqua if s==1 else gold,at+Vector3.UP*(40-j*7),Vector3(86,.15,1.4),Vector3(0,yaw,0))
  w.part(w,"asphalt:8:8",Vector3.DOWN*83,Vector3(90,1,90))
  w.part(w,ink,Vector3(0,-40,0),Vector3(2,82,2),Vector3.ZERO,"tube")
  for j in 4:
   w.part(w,red,Vector3.UP*(.3+j*.22),Vector3(2.1,.5,2.1),Vector3.ZERO,"ring")
 if w.mode=="vault":
  var center=Vector3(0,4.1,34.5)
  var turn=Vector3(PI/2,0,0)
  for j in 6:
   var d=8.4-j*.67
   w.part(w,["cladding",gold,ink,"#9fa8ae","#393c49","deck"][j],center-Vector3.BACK*j*.13,Vector3(d,.29,d),turn,"tube")
  for j in 24:
   var a=j*PI/12
   var v=Vector3(sin(a),cos(a),0)
   w.part(w,"#e5b763",center+v*3.4+Vector3.FORWARD*.46,Vector3(.21,.57,.28),Vector3(0,0,-a))
   if j%4==0:w.part(w,"#bbc8cf",center+v*1.42+Vector3.FORWARD*.94,Vector3(.16,2.9,.16),Vector3(0,0,-a),"tube")
  w.part(w,gold,center+Vector3.FORWARD,Vector3(3.2,2.1,3.2),turn,"ring")
  w.part(w,ink,center+Vector3.FORWARD,Vector3(1.2,.7,1.2),turn,"tube")
  w.text3(w,"N E T E A M    /    RESERVE",center+Vector3(0,5,-.5),.86,"#ffce76",PI)
  for s in [-1,1]:
   for j in 8:
    w.part(w,"#d4a55d",Vector3(s*(5+j*.76),4,34.8),Vector3(.25,8,1))
    for z in [-26,28]:w.part(w,"#6a7885",Vector3(s*37+j*.49-1.72,.048,z),Vector3(.33,.09,4))
   w.part(w,gold,Vector3(s*3,.02,3),Vector3(.082,.04,57))
 if w.mode in ["rescue","campaign"]:
  var at=Vector3(-132,-24,12)
  w.part(w,"cladding:6:10",at,Vector3(32,6,65))
  w.part(w,"deck:5:12",at+Vector3.UP*3,Vector3(35,.65,68))
  w.part(w,"facade:3:1",at+Vector3(13,6,4),Vector3(6,7,19))
  for s in [-1,1]:
   w.part(w,"#ffc53e",at+Vector3(8*s,3.34,0),Vector3(.34,.06,64))
   for j in 18:w.part(w,aqua,at+Vector3(16*s,3.42,j*3.6-31),Vector3(.45,.22,1.3))
  w.part(w,green,at+Vector3.UP*3.48,Vector3(15,1,15),Vector3.ZERO,"ring")
  w.text3(w,"H",at+Vector3.UP*3.6,10,"#eafaff").rotation.x=-PI/2
func impact(w,end):
 if w.quality<1 or not w.details:return
 if scars.size()<30:scars.append(w.part(w.group(w),ink,end,Vector3.ONE*.14,Vector3.ZERO,"orb"))
 var mark=scars[hole]
 mark.position=end
 hole=(hole+1)%30
func update(w,frame,p):
 if w.sun and w.details and frame.tick>0:
  var t=clampf(float(frame.tick)/maxf(1,frame.end),0.,1.)
  w.sun.rotation_degrees=Vector3(-33+t*18,-53+t*57,0)
  if not w.night:w.sun.light_color=Color("#ffebd4").lerp(Color("#ffab7d"),t*t)
 if not frame.get("event"):return
 var e=frame.event
 var tick=frame.tick
 if w.mode in special:
  if e.has("tiles"):
   for j in 81:
    var k="tile"+str(j)
    var v=e.tiles[j]
    var drop=0.
    if v<0:
     if not falling.has(j):falling[j]=tick
     drop=(tick-falling[j])/60.
     if drop>1.4:continue
    var at=Vector3((j%9-4)*8,-.49-drop*drop*28,(floori(j/9.)-4)*8)
    var tint=("+#ff8e19" if int(tick/8.)%2 else red) if v>0 else ("deck" if j%2 else "cladding")
    w.prop(k,tint,at,Vector3(7.88,.97,7.88),"box").rotation.z=drop*(1 if j%2 else -1)
    if not drop:w.prop(k+"lip",gold if v>0 else aqua,at-Vector3.UP*.24,Vector3(7.97,.24,7.97),"box")
   w.prop("sweep",red,Vector3.UP*.63,Vector3(.54,.69,62),"box").rotation.y=e.arm
   for s in [-1,1]:w.prop("tip"+str(s),gold,Vector3(0,.63,s*30).rotated(Vector3.UP,e.arm),Vector3(1.3,1.35,1.36),"tube")
  for j in e.markers.size():
   var g=e.markers[j]
   var at=pt(g)
   var c=green
   if w.mode=="vault":
    if j!=e.stage:continue
    c=gold
   if w.mode=="coffee":c=gold if j else aqua
   w.prop("beacon"+str(j),c,at+Vector3.UP*.09,Vector3(g.r*2,.64,g.r*2),"ring")
   w.prop("job"+str(j),c,at+Vector3.UP*(2.45+sin(w.elapsed*4)*.21),Vector3(.95,.63,.13),"box").rotation.y=w.elapsed
   w.prop("target"+str(j),c,at+Vector3.UP*3.72,Vector3(.08,2,.08),"tube")
  for j in e.get("vents",[]).size():
   w.prop("vent"+str(j),aqua,pt(e.vents[j])+Vector3.UP*.1,Vector3(6,.71,6),"ring")
  for j in e.cams.size():
   var cam=e.cams[j]
   var k="eye"+str(j)
   var at=pt(cam)
   var c=green if e.get("jam",0)>tick else red
   var boss=w.mode=="slacker"
   var eye=at+Vector3.UP*(1.8 if boss else 3.4)
   w.prop(k,ink,eye,Vector3(.91,.57,1.26),"box").rotation.y=cam.get("yaw",0)
   w.prop(k+"l",c,eye+Vector3(0,0,.66).rotated(Vector3.UP,cam.get("yaw",0)),Vector3(.52,.45,.24)).rotation.y=cam.get("yaw",0)
   if boss:
    w.prop("suit","#273345",at+Vector3.UP,Vector3(.98,1.35,.76)).rotation.y=cam.get("yaw",0)
    w.prop("tie",red,at+Vector3(0,1.24,.38).rotated(Vector3.UP,cam.get("yaw",0)),Vector3(.19,.68,.12),"box").rotation.y=cam.get("yaw",0)
   var ranges=cam.get("ranges",[])
   for n in 9:
    var distance=maxf(.01,ranges[n]) if ranges.size()==9 else 19.
    var a=cam.get("yaw",0)+(n-4)*acos(.81)*.25
    if n==0 or n==8:
     w.prop(k+str(n),c,at+Vector3(0,.05,distance*.5).rotated(Vector3.UP,a),Vector3(.086,.044,distance),"box").rotation.y=a
    w.prop(k+"rim"+str(n),c,at+Vector3(0,.07,distance).rotated(Vector3.UP,a),Vector3(.26,.12,.26))
  for j in e.balls.size():w.prop("paper"+str(j),"+#fff5d0",pt(e.balls[j]),Vector3.ONE*.56)
  for q in frame.players:
   if q.get("carrying"):w.prop("loot"+q.id,gold,pt(q)+Vector3.UP*2.53,Vector3(.86,.64,.45),"box").rotation.y=w.elapsed
  return
 for j in e.get("plates",[]).size():
  var g=e.plates[j]
  if g.ready>tick:continue
  w.prop("plate"+str(j),red,pt(g),Vector3.ONE*2*g.r)
  w.prop("reticle"+str(j),gold,pt(g),Vector3(2.42,.84,2.42),"ring").rotation.x=PI/2
 if e.get("deck") and not e.phase:
  for j in e.markers.size():
   var g=e.markers[j]
   w.prop("sos"+str(j),gold,pt(g),Vector3(19,2,19),"ring").rotation=Vector3(PI/2,w.elapsed*.45,0)
   w.prop("pod"+str(j),"#ff652d",pt(g),Vector3(2.6,3.9,2.6))
   w.prop("soslight"+str(j),aqua,pt(g)+Vector3.UP,Vector3(3,.65,3),"ring")
  w.prop("home",green,pt(e.deck),Vector3(29,2,29),"ring")
 if w.roam:road(w,e,frame)
 if path and tick>=0:
  if route.is_empty() or tick-route.back()[0]>=6:route.append([tick,pt(p),p.yaw])
  if p.get("finish"):
   if p.finish<best and route[0][0]<=12:
    var file=FileAccess.open(path,FileAccess.WRITE)
    if file:file.store_var({"route":route,"time":p.finish})
   path=""
  elif ghost.size()>1 and tick<ghost.back()[0]:
   while cursor+1<ghost.size()-1 and ghost[cursor+1][0]<tick:cursor+=1
   var a=ghost[cursor]
   var b=ghost[cursor+1]
   var t=clampf(float(tick-a[0])/maxi(1,b[0]-a[0]),0.,1.)
   var at=a[1].lerp(b[1],t)
   var dir=lerp_angle(a[2],b[2],t)
   if pt(p).distance_to(at)>3.4:
    w.prop("ghost",aqua,at+Vector3.UP*.48,Vector3(2.2,.74,4.4),"filament").rotation.y=dir
    for s in [-1,1]:w.prop("best"+str(s),aqua,at+Vector3(s*.71,.87,-1.4).rotated(Vector3.UP,dir),Vector3(.37,.14,.08),"box").rotation.y=dir
func road(w,e,frame):
 if w.mode=="royale":
  for j in 3:w.prop("ring"+str(j),red,Vector3.UP*(.18+j*.67),Vector3(2*e.radius,1,2*e.radius),"filament")
 if not e.has("gap"):return
 var c=e.crossing
 if not train:
  train=load("res://models/metro.glb").instantiate()
  w.add_child(train)
 train.position=pt(c)+Vector3(e.get("train",0),0,0).rotated(Vector3.UP,c.yaw)
 train.rotation.y=c.yaw+PI/2
 train.scale.z=1.44
 var g=e.gap
 w.prop("pit",ink if e.get("open") else "deck",pt(g)+Vector3.UP*.08,Vector3(12,.16,12),"box").rotation.y=g.yaw
 for s in [-1,1]:
  w.prop("rail"+str(s),red if absf(e.get("train",0))<34 else gold,pt(c)+Vector3(0,.11,1.24*s).rotated(Vector3.UP,c.yaw),Vector3(46,.12,.17),"box").rotation.y=c.yaw
  w.prop("gap"+str(s),red if e.get("open") else gold,pt(g)+Vector3(0,.17,6*s).rotated(Vector3.UP,g.yaw),Vector3(12,.25,.39),"box").rotation.y=g.yaw
  if e.get("open"):w.prop("span"+str(s),"cladding",pt(g)+Vector3(0,2,4*s).rotated(Vector3.UP,g.yaw),Vector3(11,.4,5.6),"box").rotation=Vector3(s*.81,g.yaw,0)
 for j in e.get("blocks",[]).size():
  var b=e.blocks[j]
  w.prop("block"+str(j),"cement",pt(b)+Vector3.UP*.67,Vector3(7,1.24,.9),"box").rotation.y=b.yaw
  w.prop("hazard"+str(j),red,pt(b)+Vector3.UP*1.29,Vector3(7,.21,1),"box").rotation.y=b.yaw
 for j in e.get("patrols",[]).size():
  var b=e.patrols[j]
  if cars.size()<=j:
   var car=w.season.vehicle(w,{"car":2,"avatar":j,"plate":"PATROL"},ink)
   w.add_child(car)
   cars.append(car)
  cars[j].position=pt(b)
  cars[j].rotation.y=b.yaw
  for s in [-1,1]:w.prop("flash"+str(j)+str(s),red if sin(w.elapsed*22)*s>0 else aqua,pt(b)+Vector3(.33*s,1.42,0).rotated(Vector3.UP,b.yaw),Vector3(.66,.26,.34),"box").rotation.y=b.yaw
 if e.has("chopper"):
  var h=pt(e.chopper)
  var a=e.chopper.yaw
  w.prop("heli",ink,h,Vector3(2.57,2.42,5.1)).rotation.y=a
  w.prop("glass","visor",h+Vector3(0,0,1.38).rotated(Vector3.UP,a),Vector3(2.5,2.1,2.8)).rotation.y=a
  w.prop("tail",ink,h+Vector3(0,.61,-3.7).rotated(Vector3.UP,a),Vector3(.61,.64,5),"box").rotation.y=a
  w.prop("rotor",ink,h+Vector3.UP*1.52,Vector3(.35,.14,11),"box").rotation.y=w.elapsed*31
  w.prop("search",gold,h+Vector3.DOWN*10.75,Vector3(6,1,6),"ring")
func hud(ui,p):
 var f=ui.latest.event
 var h=ui.hud
 var m=ui.info.mode
 var n=int(f.stage)
 h.stat.text="%d POINTS"%p.score
 h.ability.text="DASH  /  SHIFT"
 h.bar.size.x=299*clampf(1.-p.dash/2.4,0,1)
 h.item.text={"collapse":"STAY UP","cart":"BUMPER","vault":"SECURITY" if p.get("faction") else "INFILTRATOR","coffee":"DELIVER" if p.carrying else "STEAL","outage":"REPAIR","helpdesk":"SUPPORT","slacker":"STAY HIDDEN","dodge":"PAPER BALL"}[m]
 h.sub.text="STUNNED" if p.stun else ui.data.modes.pulse[m].name
 if p.progress:
  h.ability.text="HOLD E"
  h.bar.size.x=299*p.progress/((105. if n==1 else 28.) if m=="vault" else 60.)
 elif m=="vault" and p.faction==f.attack:h.ability.text="Q  JAM   "+("%d s"%ceili(p.jammer/60.) if p.jammer else "READY")
 if m=="vault":
  var attack=p.faction==f.attack
  h.item.text="INFILTRATOR" if attack else "SECURITY"
  if f.has("legEnd"):
   var seconds=ceili(maxf(0.,f.legEnd-ui.latest.tick)/60.)
   h.time.text="LEG %d/2    /    %d:%02d"%[int(f.attack)+1,floori(seconds/60.),seconds%60]
  if p.get("exposure"):
   h.sub.text="CAMERA   /   TAKE COVER"
   h.bar.size.x=299*clampf(p.exposure/12.,0.,1.)
  elif not p.stun:
   if f.attack==1:
    h.sub.text="CYAN ESCAPED   /   %.2f s"%(f.times[0]/60.) if f.times[0] else "CYAN BEST   /   %d%%"%floori(f.progress[0]*100/3.)
   else:h.sub.text="CYAN ATTACKS FIRST"
 if f.markers.size():
  var g=f.markers[mini(2,n) if m=="vault" else (int(p.faction) if p.carrying else 1-int(p.faction)) if m=="coffee" else 0]
  var a=wrapf(atan2(g.x-p.x,g.z-p.z)-p.yaw,-PI,PI)
  h.alert.text+="    "+("AHEAD" if absf(a)<.26 else "BEHIND" if absf(a)>2.86 else "LEFT" if a>0 else "RIGHT")+"    %d m"%pt(g).distance_to(pt(p))
 if m=="vault":return "Hold E   Interact or vent     Click   Stun     Q   Jam cameras     SHIFT   Dash" if p.faction==f.attack else "Defend the drive     Click   Stun the carrier     E   Vent     SHIFT   Dash"
 return ui.data.modes.pulse[m].hint
