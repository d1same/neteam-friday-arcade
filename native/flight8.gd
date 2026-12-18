extends RefCounted

const CYAN="+#53efff"
const GOLD="+#ffbd55"
const DARK="#213342"
const GREEN="+#78ffc4"
var traffic=[]
var beacon

func pt(p):
 return Vector3(p.x,p.y,p.z)

func build(w,_info):
 var air=w.level.air
 if air.get("service") and w.mode!="campaign":
  var pad=pt(air.service)-Vector3.UP*2
  w.part(w,"cladding:5:3",pad-Vector3.UP*3.2,Vector3(31,6,39),Vector3.ZERO,"tube")
  w.part(w,"deck:5:5",pad,Vector3(32,.42,40),Vector3.ZERO,"tube")
  w.part(w,GREEN,pad+Vector3.UP*.28,Vector3(28,2,28),Vector3.ZERO,"ring")
  for side in [-1,1]:
   w.part(w,DARK,pad+Vector3(13*side,-2,0),Vector3(6,5,26),Vector3.ZERO,"orb")
   for i in 5:w.part(w,GREEN,pad+Vector3(side*14,.39,i*4-8),Vector3(.36,.2,1.6))
  w.text3(w,"+",pad+Vector3.UP*.32,18,"#bbffdf").rotation.x=-PI/2
  var label=w.text3(w,"REPAIR   /   < 12 M/S",pad+Vector3.UP*7,1.45,"#8dffcd")
  label.billboard=BaseMaterial3D.BILLBOARD_ENABLED
  label.visibility_range_end=130
 if w.mode=="bombing":
  beacon=w.text3(w,"",Vector3.ZERO,2.3,"#ffcc61")
  beacon.billboard=BaseMaterial3D.BILLBOARD_ENABLED
  beacon.no_depth_test=true
  beacon.outline_size=11
 for h in air.get("hangars",[]):
  var center=pt(h)
  for j in 20:
   var a=j*TAU/20
   var normal=Vector3(0,cos(a),sin(a))
   w.part(w,"cladding:7:1",center+normal*h.r,Vector3(h.half*2,1.33,4.88),Vector3(a,0,0))
   if j%2==0:
    w.part(w,GOLD if j==10 else CYAN,center+normal*(h.r-.74),Vector3(35,.13,.21),Vector3(a,0,0))
  for x in [-19,0,19]:
   var collar=center+Vector3.RIGHT*x
   w.part(w,DARK,collar,Vector3(32,31,32),Vector3(0,0,PI/2),"ring")
   w.part(w,CYAN,collar,Vector3(32.3,12,32.3),Vector3(0,0,PI/2),"filament")
   if x:
    w.text3(w,"NETEAM    //    HANGAR 0"+("1" if h.z<0 else "2"),collar+Vector3.UP*19,1.95,"#b2f6fc",sign(x)*PI/2)
 if not w.map_id in ["cloud","storm"] or not w.details or w.quality==0:return
 if w.map_id=="cloud":
  for block in air.rocks:
   var v=Vector3(block[0],block[1],block[2])
   for s in [-1,1]:
    w.part(w,DARK,v+Vector3(s*6.4,0,-sign(v.z)*7.84),Vector3(1.1,16,1.18))
    w.part(w,"#c6cbd0",v+Vector3(s*6.4,0,-sign(v.z)*8.53),Vector3(.49,16,.49),Vector3.ZERO,"tube")
    w.part(w,"cladding",v+Vector3(s*8,4,0),Vector3(1.2,2.1,14))
    for k in 3:
     w.part(w,GOLD,v+Vector3(s*8.65,4,k*4-4),Vector3(.13,.3,1.7))
   if int(v.y)==10:
    w.text3(w,"NS    /    %02d"%int(10+v.x/47),v-Vector3.BACK*sign(v.z)*7.93,1.97,"#caffff",PI if v.z>0 else 0.)
  for j in 34:
   var a=TAU*j/34
   var h=78.+73.*sin(j*5.31)*sin(j*5.31)
   var base=Vector3(256*cos(a),-92,218*sin(a))
   w.part(w,"facade:6:14",base+Vector3.UP*h*.5,Vector3(30,h,30))
   w.part(w,"cladding:3:1",base+Vector3.UP*h,Vector3(33,6,33))
   w.part(w,DARK,base+Vector3.UP*(h+7),Vector3(.9,16,.9))
   w.part(w,"+#ff5331",base+Vector3.UP*(h+15),Vector3.ONE*1.9,Vector3.ZERO,"orb")
 for j in (2 if w.quality==1 else 4):
  var craft=w.group(w)
  var mesh=load("res://models/kestrel.glb").instantiate()
  craft.add_child(mesh)
  mesh.rotation.y=PI
  craft.scale=Vector3.ONE*1.58
  for s in [-1,1]:
   w.part(craft,GOLD,Vector3(s*.92,.19,-3.5),Vector3(.36,.36,2.9),Vector3.ZERO,"orb")
  traffic.append(craft)

func update(w,frame,_dt):
 for j in traffic.size():
  var a=w.elapsed*.126+j*1.52
  traffic[j].position=Vector3(206*sin(a),46+16*cos(a*3),186*cos(a))
  traffic[j].rotation=Vector3(.095*sin(a*3),a+PI/2,.38)
 if w.map_id=="storm" and w.details and w.quality>0:
  var phase=fposmod(w.elapsed,7.25)
  if phase<.34:
   var seed_angle=floor(w.elapsed/7.25)*1.43
   var start=Vector3(209*sin(seed_angle),120,184*cos(seed_angle))
   for i in 13:
    var end=start+Vector3(sin(i*9+seed_angle)*12,-14,3)
    var arc=w.prop("arc8"+str(i),"+#c9dfff",start,Vector3.ONE,"box")
    w.line_between(arc,start,end,.82*(1.-phase*2.5))
    start=end
 if not beacon:return
 var f=frame.get("event")
 if not f or not f.get("relays") or f.stage>=f.relays.size():
  beacon.visible=false
  return
 var target=pt(f.relays[int(f.stage)])
 beacon.visible=true
 beacon.text="RELAY   %02d"%int(f.stage+1)
 beacon.position=target+Vector3.UP*20
 w.prop("relay8",DARK,target,Vector3(25,4,25),"tube")
 w.prop("relay8trim",GOLD,target+Vector3.UP*2,Vector3(25,5,25),"ring")
 for i in 4:
  var a=TAU*i/4
  var base=target+Vector3(9*cos(a),4,9*sin(a))
  w.prop("dish8"+str(i),"cladding",base,Vector3(3,8,3),"tube")
  w.prop("cap8"+str(i),GOLD,base+Vector3.UP*4,Vector3(3.2,1,3.2),"orb")
  w.prop("zone8"+str(i),GOLD,target+Vector3.UP*(15+17*i+fposmod(w.elapsed*9,17)),Vector3(34,4,34),"filament")
 for i in f.payloads.size():
  var bomb=pt(f.payloads[i])
  w.prop("payload8"+str(i),GOLD,bomb,Vector3(1.1,3,1.1),"orb")
  w.prop("trail8"+str(i),CYAN,bomb+Vector3.UP*3.5,Vector3(.22,6,.22),"tube")

func hud(ui,p):
 var f=ui.latest.event
 if not f.get("relays"):return ""
 var h=ui.hud
 h.stat.text="%d HULL    /    %d PTS"%[p.hp,p.score]
 h.item.text="RELOAD   %.1f S"%(p.reload/60.) if p.reload else "E    /    RELEASE" if p.inZone else "PAYLOAD READY"
 h.sub.text="Stay above the relay" if p.inZone else "Enter the gold rings"
 h.bar.size.x=299*clampf(1.-p.reload/180.,0.,1.)
 h.ability.text="GUIDED PAYLOAD"
 if f.stage<f.relays.size():
  var v=pt(f.relays[int(f.stage)])-pt(p)
  var a=wrapf(atan2(v.x,v.z)-p.yaw,-PI,PI)
  h.alert.text=f.label+"   /   "+("CLIMB" if v.y>=-15 else "ON TARGET" if p.inZone else "LEFT" if a>.26 else "RIGHT" if a<-.26 else "AHEAD")+"    %d m"%Vector2(v.x,v.z).length()
 return "W S   Thrust     SHIFT   Boost     LEFT   Fire at drones     E   Drop payload     C   Camera"
