extends RefCounted

const carbon="#0e1a2a"
const zinc="#7c92a3"
const amber="+#ffc553"
const mint="+#54ffbb"
const red="+#ff4834"
const channels=["+#33dcff","+#ff982f","+#c76aff"]
const teams=["CYAN","AMBER","VIOLET"]
const relays=["SWITCH 01","SWITCH 02","ROUTER 01","ROUTER 02","POWER 01","POWER 02","CORE"]
var pylons=[]
var drones=[]
var projection
var reader
var readout=[]
var scanner
var emitter

func pt(p):return Vector3(p.x,p.get("y",0),p.z)

func build(w,_info):
 if w.mode not in ["restoration","packets"]:return
 var office=w.mode=="restoration"
 w.ambient.fog_light_color=Color("#243953" if office else "#375086")
 w.ambient.fog_density=.006 if office else .0037
 w.ambient.ambient_light_color=Color("#629eff")
 w.ambient.ambient_light_sky_contribution=.33 if office else .53
 w.ambient.ambient_light_energy=.38 if office else .67
 w.sun.light_energy=.37 if office else .95
 w.sun.light_color=Color("#7c96cb")
 w.ambient.adjustment_contrast=1.19
 if office:
  # Power loss turns the ceiling lamps into dark reflectors before batching.
  var key="+#fff2d6|box"
  if w.static_batches.has(key):
   var batch="#405471|box"
   if not w.static_batches.has(batch):w.static_batches[batch]=[]
   w.static_batches[batch].append_array(w.static_batches[key])
   w.static_batches.erase(key)
  make_reader(w)
  projection=StandardMaterial3D.new()
  projection.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
  projection.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
  projection.vertex_color_use_as_albedo=true
  projection.cull_mode=BaseMaterial3D.CULL_DISABLED
  for j in 3:drones.append(make_drone(w))
  for s in [-1,1]:
   for j in range(-6,7):
    var pos=Vector3(42*s,1.2,6*j)
    w.part(w,carbon,pos,Vector3(.6,1.11,.92))
    w.part(w,red,pos+Vector3.UP*.32,Vector3(.67,.2,.98))
    w.part(w,amber,pos-Vector3.UP*.48,Vector3(.69,.055,1.01))
   w.part(w,red,Vector3(s*39.9,8.24,0),Vector3(.089,.081,85))
   for n in range(-5,6):
    var pos=Vector3(s*4,.024,n*7)
    w.part(w,"#172331",pos,Vector3(.13,.025,6.7))
    w.part(w,mint,pos+Vector3.UP*.019,Vector3(.075,.016,.83))
 else:
  # Color-coded trunk lines follow the cold aisles toward each team's base.
  for s in [-1,1]:
   var channel=channels[0 if s==-1 else 1]
   for j in range(1,8):
    var at=Vector3(s*j*4,.038,-3)
    w.part(w,channel,at,Vector3(3.6,.018,.079))
    w.part(w,carbon,at-Vector3.UP*.02,Vector3(4,.013,.22))
   for j in 3:
    var at=Vector3(s*32,.026,-11-j*2.6)
    w.part(w,channel,at,Vector3(.12,.039,2.35))
   for j in 8:
    w.part(w,channels[2],Vector3(4.8*s,.026,4+j*4),Vector3(.1,.022,3.62))
   for j in 8:
    var conduit=Vector3(s*(10+j*.22),10.8,0)
    w.part(w,channel if j==0 else zinc,conduit,Vector3(.13,78,.13),Vector3(PI/2,0,0),"tube")
  for j in 12:
   var a=j*TAU/12.
   w.part(w,amber,Vector3(sin(a)*3,.045,cos(a)*3),Vector3(1.,.034,.18),Vector3(0,a,0))

func make_reader(w):
 # Handheld network tester. The lit cells track the current repair or drone lock.
 reader=w.group(w.cam,Vector3(.272,-.173,-.49))
 w.part(reader,carbon,Vector3.ZERO,Vector3(.155,.197,.042))
 w.part(reader,"visor",Vector3(0,.011,.022),Vector3(.14,.146,.008))
 w.part(reader,mint,Vector3(0,.086,.026),Vector3(.128,.002,.004))
 emitter=w.part(reader,amber,Vector3(0,-.075,.024),Vector3(.049,.007,.007))
 for s in [-1,1]:
  w.part(reader,zinc,Vector3(s*.077,0,0),Vector3(.009,.193,.052))
  w.part(reader,carbon,Vector3(s*.059,.131,0),Vector3(.012,.08,.012),Vector3.ZERO,"tube")
  w.part(reader,zinc,Vector3(s*.059,.103,0),Vector3(.018,.024,.018),Vector3.ZERO,"tube")
 for j in 8:
  var pos=Vector3(-.055+j*.0157,-.019,.029)
  readout.append(w.part(reader,mint,pos,Vector3(.009,.059,.002)))
 w.text3(reader,"NS   /   LINK",Vector3(0,.051,.029),.021,"#ddffff")
 for n in 4:
  var v=Vector3(.072,-.014-n*.022,.006)
  w.part(reader,"#152330",v,Vector3(.058,.027,.056),Vector3(.1,-.2,-.12),"orb")
 w.part(reader,carbon,Vector3(.046,-.102,-.022),Vector3(.14,.153,.094),Vector3(.48,-.22,-.47),"orb")
 w.part(reader,"#132b45",Vector3(.084,-.178,.052),Vector3(.123,.31,.126),Vector3(-.7,.05,.43),"tube")
 for obj in reader.find_children("*","GeometryInstance3D",true,false):obj.cast_shadow=0
 if w.quality>0 and w.details:
  scanner=SpotLight3D.new()
  scanner.light_color=Color("#bddfff")
  scanner.spot_range=19
  scanner.spot_angle=33
  scanner.spot_angle_attenuation=.58
  scanner.light_energy=4.3
  w.cam.add_child(scanner)

func make_drone(w):
 var chassis=w.group(w)
 w.part(chassis,carbon,Vector3.ZERO,Vector3(1.04,.82,1.29),Vector3.ZERO,"orb")
 w.part(chassis,"cladding",Vector3(0,.23,0),Vector3(1.19,.58,1.15),Vector3.ZERO,"orb")
 w.part(chassis,"#fb853b",Vector3.UP*.17,Vector3(1.21,1.35,1.17),Vector3.ZERO,"ring")
 w.part(chassis,zinc,Vector3(0,.016,.56),Vector3(.47,.25,.47),Vector3(PI/2,0,0),"tube")
 var eye=w.part(chassis,red,Vector3(0,.016,.69),Vector3(.365,.338,.13),Vector3.ZERO,"orb")
 var rotors=[]
 for s in [-1,1]:
  var at=Vector3(s*.73,.07,-.032)
  w.part(chassis,carbon,at,Vector3(.79,1.8,.79),Vector3.ZERO,"ring")
  var rotor=w.part(chassis,zinc,at,Vector3(.116,.052,.67))
  rotors.append(rotor)
  w.part(chassis,amber,at+Vector3(s*.375,.012,0),Vector3(.079,.095,.134),Vector3.ZERO,"orb")
  w.part(chassis,"#555e69",Vector3(s*.33,-.356,-.04),Vector3(.073,.63,.08),Vector3(.16,0,s*.39),"tube")
  w.part(chassis,carbon,Vector3(s*.445,-.635,-.086),Vector3(.106,.114,.67),Vector3(PI/2,0,0),"tube")
 var fan=MeshInstance3D.new()
 w.add_child(fan)
 fan.mesh=ImmediateMesh.new()
 fan.cast_shadow=0
 fan.material_override=projection
 return {"chassis":chassis,"eye":eye,"rotors":rotors,"fan":fan,"last":-99}

func scan_zone(w,f,e,j):
 var d=e.drones[j]
 var body=drones[j]
 body.chassis.position=pt(d)+Vector3.UP*sin(w.elapsed*4+j)*.067
 body.chassis.rotation.y=d.yaw
 body.eye.material_override=w.material(mint if d.jam else red)
 for rotor in body.rotors:rotor.rotation.y=w.elapsed*(2 if d.jam else 33)
 var fan=body.fan
 fan.visible=not d.jam
 if not fan.visible:
  body.last=-99
  return
 var sample=floori((f.tick-j)/3.)
 if body.last==sample:return
 body.last=sample
 var mesh=fan.mesh
 mesh.clear_surfaces()
 if d.beams.size()<2:return
 mesh.surface_begin(Mesh.PRIMITIVE_TRIANGLES)
 var start=Vector3(d.x,.058,d.z)
 var prev
 for k in d.beams.size():
  var dir=d.yaw+e.arc*(2.*k/(d.beams.size()-1)-1.)
  var hit=start+Vector3(sin(dir),0,cos(dir))*d.beams[k]
  if k>0:
   mesh.surface_set_color(Color(1,.18,.02,.67))
   mesh.surface_add_vertex(start)
   mesh.surface_set_color(Color(1,.04,.012,.24))
   mesh.surface_add_vertex(prev)
   mesh.surface_add_vertex(hit)
   # Raised edge makes the near boundary readable from a low angle.
   for vertex in [prev,hit,hit+Vector3.UP*.083,prev,hit+Vector3.UP*.083,prev+Vector3.UP*.083]:
    mesh.surface_set_color(Color(1,.19,.09,.83))
    mesh.surface_add_vertex(vertex)
  prev=hit
 mesh.surface_end()

func make_pylon(w,g,tint,office,j):
 # Anchor visuals sit above the play space. Nothing on the route blocks a shot.
 var at=pt(g)
 var post=w.group(w,at)
 var height=8.2 if office else 12.5
 var h=4.25 if office else 5.
 var top=Vector3.UP*h
 var root=w.group(post,top)
 w.part(root,"cladding",Vector3.UP*.28,Vector3(2.,.64,2.),Vector3.ZERO,"tube")
 w.part(root,carbon,Vector3.UP*.08,Vector3(2.17,.26,2.17),Vector3.ZERO,"tube")
 w.part(root,zinc,Vector3.UP*.63,Vector3(1.84,.14,1.84),Vector3.ZERO,"tube")
 w.part(root,"#172234",Vector3.UP*((height-h)/2+.41),Vector3(.31,height-h,.31),Vector3.ZERO,"tube")
 var trim=w.part(root,tint,Vector3.DOWN*.09,Vector3(2.06,.93,2.06),Vector3.ZERO,"ring")
 var strength=w.part(root,tint,Vector3.DOWN*.14,Vector3(.93,.43,.93),Vector3.ZERO,"orb")
 var ring=w.part(post,tint,Vector3.UP*.054,Vector3(g.r*2,.45,g.r*2),Vector3.ZERO,"filament")
 var label=w.text3(post,"",Vector3.UP*(h-1.),.67,"#e5f8ff")
 label.billboard=BaseMaterial3D.BILLBOARD_ENABLED
 label.fixed_size=false
 var inner=w.part(post,"#5d697a",Vector3.UP*.045,Vector3(g.r*1.85,.32,g.r*1.85),Vector3.ZERO,"filament")
 var parts=[trim,strength,ring]
 if not office:
  for n in 6:
   var a=n*TAU/6
   var rail=Vector3(cos(a),.46,sin(a))*1.25
   w.part(root,carbon,rail,Vector3(.52,1.61,.68),Vector3(0,-a,0))
   if w.quality:
    w.part(root,tint,rail*1.227,Vector3(.05,.87,.13),Vector3(0,-a,0))
 return {"parts":parts,"label":label,"floor":inner,"name":relays[j] if office else teams[j]}

func chip(w,key,at,c):
 w.prop(key,c,at,Vector3(.91,.93,.22),"box").rotation=Vector3(.28,w.elapsed,.52)
 w.prop(key+"seal",carbon,at,Vector3(.72,.74,.24),"box").rotation=Vector3(.28,w.elapsed,.52)
 w.prop(key+"core",c,at,Vector3(.43,.44,.28),"box").rotation=Vector3(.28,w.elapsed,.52)

func update(w,f,p):
 if w.mode not in ["restoration","packets"] or not f.get("event"):return
 var e=f.event
 var office=w.mode=="restoration"
 if office:
  for j in e.drones.size():scan_zone(w,f,e,j)
  reader.position.y=-.173+.007*sin(w.elapsed*5.5)*minf(1.,Vector2(p.vx,p.vz).length()/8.)
  reader.rotation=Vector3(-.19,.29,.11+.02*sin(w.elapsed*2.73))
  var color=red if p.scan or p.stun else mint
  var strength=1. if p.stun else p.scan/48. if p.scan else p.progress if p.progress else maxf(0.,1.-p.chargeLock/960.)
  for j in readout.size():
   readout[j].material_override=w.material(color if j<strength*8 else carbon)
  emitter.material_override=w.material(amber if p.chargeLock else color)
  w.ambient.ambient_light_energy=.38+.085*e.stage
 else:
  if e.gold.ready<=f.tick:
   chip(w,"goldPacket",pt(e.gold)+Vector3.UP*(1.72+sin(w.elapsed*4)*.21),amber)
   w.prop("goldOrbit",amber,Vector3.UP*1.68,Vector3(3,1,3),"filament").rotation=Vector3(.65,0,w.elapsed)
  for j in e.drops.size():
   var drop=e.drops[j]
   chip(w,"drop"+str(j),pt(drop)+Vector3.UP,amber if drop.value>1 else mint)
 for j in e.markers.size():
  var g=e.markers[j]
  var tint=amber if office else channels[j]
  if j>=pylons.size():pylons.append(make_pylon(w,g,tint,office,j))
  var obj=pylons[j]
  var title=obj.name
  if office:
   if g.charge>=g.need:
    tint=mint
    title+="   ✓"
   elif floori(j/2.)!=e.stage:
    tint=carbon
    title=""
   else:
    title+="   %d%%"%(g.charge*100/g.need)
    var v=pt(g)+Vector3.UP*(1.1+fposmod(w.elapsed,1.7))
    w.prop("restore"+str(j),tint,v,Vector3(1.4,.32,1.4),"ring")
  elif g.jam:
   tint=red
   title+="   OFFLINE"
  else:
   title+="    /    "+str(int(e.points[j]))
  obj.label.text=title
  obj.label.modulate=Color(tint.trim_prefix("+"))
  obj.floor.rotation.y=w.elapsed*.5
  for part in obj.parts:part.material_override=w.material(tint)
 for q in f.players:
  if q.get("left"):continue
  if q.pulse:
   var radius=(1.-q.pulse/35.)*(28. if office else 8.)
   w.prop("disrupt"+q.id,mint,pt(q)+Vector3.UP*.52,Vector3(radius,.76,radius),"filament")
  if q.carrying and q.id!=p.id:
   chip(w,"payload"+q.id,pt(q)+Vector3.UP*2.64,amber if q.payload>1 else mint)

func closest(p,goals):
 var target=null
 var best=INF
 for g in goals:
  var d=pt(p).distance_squared_to(pt(g))
  if d<best:
   best=d
   target=g
 return target

func hud(ui,p):
 var h=ui.hud
 var e=ui.latest.event
 var tick=ui.latest.tick
 var office=ui.info.mode=="restoration"
 var side=int(p.faction)
 var goals=[]
 var hint=""
 var progress=0.
 h.stat.text="%d PTS   /   %d ALARMS"%[p.score,p.deaths] if office else "%d PTS   /   %d HITS"%[p.score,p.hits]
 h.item.text="REBOOT THE CORE" if office and e.stage==3 else "RESTORE RELAYS" if office else "STEAL PACKETS"
 h.sub.text="Hold E in the amber ring" if office else "Hold E at a rival server"
 h.ability.text="Q    /    EMP" if office else "Q    /    JAM OR REPAIR"
 if p.chargeLock:h.ability.text+="    %d s"%ceili(p.chargeLock/60.)
 h.bar.size.x=299*(1.-p.chargeLock/(960. if office else 900.))
 h.accent.color=Color("#62f6c0" if office else channels[side].trim_prefix("+"))
 if office:
  for j in e.markers.size():
   var g=e.markers[j]
   if floori(j/2.)==e.stage and g.charge<g.need:goals.append(g)
  if p.scan:
   h.item.text="SCAN   /   %d%%"%(p.scan/48.*100)
   h.sub.text="Take cover or pulse nearby drones"
   h.accent.color=Color("#ff5837")
  progress=p.progress
  hint="E    Repair together      Q    Disable drones within 14 m      SHIFT    Dash"
 else:
  h.alert.text="C  %d     A  %d     V  %d"%e.points
  if p.carrying:
   goals=[e.markers[side]]
   h.item.text="RETURN   /   ×%d"%p.payload
   h.sub.text="Enter the "+teams[side].to_lower()+" ring"
  else:
   for j in e.markers.size():
    if j!=side:goals.append(e.markers[j])
   if e.gold.ready<=tick:
    goals.append(e.gold)
    h.sub.text="Gold packet at center   /   ×2"
   for g in e.drops:goals.append(g)
  if e.markers[side].jam:
   h.sub.text="Offline   /   Q at home to repair"
  progress=p.progress/60.
  hint="E    Steal      Click    Stun      Q    Jam rivals or repair home      First to 5"
 if progress>0.:
  h.bar.size.x=299*progress
  h.ability.text="HOLD E    /    %d%%"%(progress*100)
 if p.stun:
  h.item.text="STUNNED"
  h.sub.text="%.1f s to recover"%(p.stun/60.)
 var goal=closest(p,goals)
 if goal:
  var delta=pt(goal)-pt(p)
  var a=wrapf(atan2(delta.x,delta.z)-p.yaw,-PI,PI)
  var arrow="AHEAD" if absf(a)<.26 else "BEHIND" if absf(a)>2.86 else "LEFT" if a>0 else "RIGHT"
  h.alert.text+="    /    "+arrow+"   %d m"%delta.length()
 return hint
