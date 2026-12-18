extends RefCounted
const colors=["#42e9ed","#70ff87","#fe70e6","#ab78ff","#ff6632","#fff16a"]
const steel="#263542"
const ink="#0b1620"
const lit="+#ffa13f"
const aqua="+#57f7ff"
var attachments=[]
var props={}
var carriers=[]
var last_gun=-1

func build(w):
 if w.game!="pulse":return
 var id=w.map_id
 for j in 6:
  var kit=w.group(w.gun)
  attachments.append(kit)
  kit.visible=false
  if not j:continue
  var pigment="+"+colors[j]
  var len=[0,.29,.52,.47,.24,.34][j]
  var count=[0,2,1,1,5,3][j]
  for n in count:
   var a=TAU*n/count
   var axis=Vector3(cos(a),sin(a),0)*(.074 if count>1 else 0)
   var barrel=Vector3(0,.026,-.69)+axis
   var turn=Vector3(PI/2,0,0)
   w.part(kit,steel,barrel,Vector3(.084,len,.084),turn,"tube")
   w.part(kit,pigment,barrel-Vector3.BACK*len*.5,Vector3(.075,.013,.075),turn,"ring")
   if j in [2,3,5]:
    for m in (7 if j!=5 else 3):
     var r=.20+m*.013 if j!=5 else .11
     w.part(kit,pigment if m%2 else steel,barrel+Vector3.BACK*(m*.038-.18),Vector3(r,.21,r),turn,"ring")
  if j==2:
   w.part(kit,ink,Vector3(0,.15,-.32),Vector3(.12,.31,.12),Vector3(PI/2,0,0),"tube")
   w.part(kit,pigment,Vector3(0,.15,-.163),Vector3(.09,.012,.09),Vector3(PI/2,0,0),"tube")
 if id in ["data","warehouse","after","hq"]:
  for j in range(-3,4):
   w.part(w,steel,Vector3(j*12,13,0),Vector3(.4,.51,89))
   for z in range(-3,4):
    w.part(w,"+#ff6634" if id=="after" else "+#dbfaff",Vector3(j*12,12.66,z*12),Vector3(.28,.075,6))
  if id in ["data","warehouse"]:
   w.part(w,"cladding:10:10",Vector3(0,14,0),Vector3(90,.3,90))
   for s in [-1,1]:
    w.part(w,"brick:12:2",Vector3(0,7,44.6*s),Vector3(90,14,.7))
    w.sign_at(Vector3(0,8,44*s),13,PI if s==1 else 0)
 if id=="works":
  for s in [-1,1]:
   var base=Vector3(47*s,0,24*s)
   for j in 11:
    var v=base+Vector3.UP*(j*3+1.5)
    for k in [-1,1]:
     w.part(w,"#ed8f18",v+Vector3(k*1.46,0,0),Vector3(.21,3,.23))
     w.part(w,"#ef931d",v,Vector3(.16,4.2,.16),Vector3(0,0,k*.78))
   w.part(w,"#fda62d",base+Vector3(-12*s,33,0),Vector3(49,1.1,1.5))
   w.part(w,steel,base+Vector3(-27*s,26,0),Vector3(.08,14,.08))
   w.part(w,"freight",base+Vector3(-27*s,18,0),Vector3(7,2.8,3))
 if id=="cyber":
  for s in [-1,1]:
   for z in [-1,1]:
    var face=Vector3(22*s,8,12.46*z)
    w.text3(w,"N / 09" if s==z else "SOLUTIONS",face,2.2,"#ff64cb" if s==z else w.cyan,PI if z==1 else 0)
    for j in 5:w.part(w,"+#ff49bc",face+Vector3(j*1.3-2.6,3,0),Vector3(.09,2.2,.16))
 if w.mode=="props":
  for j in 40:
   var pos=Vector3(w.rng.randf_range(-40,40),0,w.rng.randf_range(-40,40))
   if not w.level.blocks.any(func(b):return abs(pos.x-b[0])<b[2]*.5+.6 and abs(pos.z-b[1])<b[3]*.5+.6):
    furniture(w,w,pos,j%5+1)

func weapon(w,p,burst):
 var id=int(p.get("weapon",0))
 if last_gun!=id:
  if last_gun>=0:attachments[last_gun].visible=false
  attachments[id].visible=true
  last_gun=id
  w.rig.material_override.set_shader_parameter("hue",Color(colors[id]))
  for o in [w.flash,w.lens,w.cell]:o.material_override.set_shader_parameter("tint",Color(colors[id]))
  w.lamp.light_color=Color(colors[id])
 w.gun.rotation.x+=burst*[.01,.004,.02,.038,.056,.07][id]
 if id==3:
  attachments[id].rotation.z=w.elapsed*(1.+p.get("energy",0)*.14)
  w.cell.material_override.set_shader_parameter("energy",.44+p.get("energy",0)*.044)

func dress(w,a,p):
 var color=[w.tint(p),"#2a77cb","#e2611b","#078974","#744cad"][int(p.get("style",0))]
 var head=w.group(a.root)
 a.hat=head
 var hat=int(p.get("hair",0))
 var kit=int(p.get("kit",0))
 if hat in [1,2]:
  w.part(head,color,Vector3(0,.1,0),Vector3(.226,.146,.254),Vector3.ZERO,"orb")
  w.part(head,steel,Vector3(0,.073,0),Vector3(.223,.043,.24),Vector3.ZERO,"tube")
  if hat==2:w.part(head,color,Vector3(0,.078,.127),Vector3(.211,.021,.19),Vector3.ZERO,"orb")
 if hat==3 or kit==3:
  w.part(head,ink,Vector3(0,.055,0),Vector3(.236,.43,.26),Vector3(PI/2,0,0),"ring")
  for s in [-1,1]:
   w.part(head,steel,Vector3(.106*s,.004,0),Vector3(.064,.127,.098),Vector3.ZERO,"orb")
   w.part(head,aqua,Vector3(.136*s,.004,0),Vector3(.072,.094,.072),Vector3(0,0,PI/2),"ring")
 if kit==2:
  for s in [-1,1]:w.part(head,ink,Vector3(.043*s,.026,.107),Vector3(.082,.046,.022),Vector3.ZERO,"orb")
  w.part(head,ink,Vector3(0,.036,.109),Vector3(.2,.011,.016))
 var vest=w.group(a.root,Vector3(0,1.31,0))
 a.vest=vest
 if kit in [1,4]:
  w.part(vest,color,Vector3(0,-.09,-.215),Vector3(.4,.51,.225),Vector3.ZERO,"orb")
  for k in 3:w.part(vest,steel,Vector3(0,-.18+k*.09,-.305),Vector3(.29,.045,.075))
 w.part(vest,color,Vector3(.102,-.06,.153),Vector3(.099,.142,.018))
 w.part(vest,"#dedbd4",Vector3(.102,-.078,.165),Vector3(.081,.076,.012))
 for s in [-1,1]:
  w.part(vest,color,Vector3(s*.155,.054,0),Vector3(.119,.067,.251),Vector3.ZERO,"orb")
  w.part(vest,color,Vector3(s*.061,.037,.146),Vector3(.017,.238,.012),Vector3(0,0,.46*s))

func furniture(w,parent,v,n):
 var foot=Vector3(0,.03,0)
 w.part(parent,steel,v+foot,Vector3(.64,.065,.55),Vector3.ZERO,"tube")
 w.part(parent,steel,v+Vector3.UP*.25,Vector3(.092,.5,.092),Vector3.ZERO,"tube")
 match n:
  1:
   w.part(parent,ink,v+Vector3.UP*.48,Vector3(.68,.156,.6),Vector3.ZERO,"orb")
   w.part(parent,"#225484",v+Vector3(0,.78,-.25),Vector3(.61,.71,.17),Vector3(-.14,0,0),"orb")
   for s in [-1,1]:w.part(parent,steel,v+Vector3(s*.31,.57,0),Vector3(.045,.22,.29))
  2:
   w.part(parent,"#e0dad0",v+Vector3.UP*.84,Vector3(.82,.74,.73))
   for j in 3:w.part(parent,ink,v+Vector3(0,.66+j*.2,.37),Vector3(.59,.06,.031))
   w.part(parent,aqua,v+Vector3(0,1.235,.25),Vector3(.19,.04,.13))
  3:
   w.part(parent,steel,v+Vector3.UP*.68,Vector3(.08,.87,.1))
   w.part(parent,ink,v+Vector3.UP*1.09,Vector3(.88,.57,.08))
   w.part(parent,"visor",v+Vector3(0,1.09,.046),Vector3(.82,.51,.015))
  4:
   w.part(parent,"#fbf8ef",v+Vector3.UP*.62,Vector3(.53,.56,.53),Vector3.ZERO,"tube")
   w.part(parent,"#efe4cd",v+Vector3(.26,.62,0),Vector3(.34,.48,.34),Vector3(PI/2,0,0),"ring")
   w.part(parent,"#462712",v+Vector3.UP*.9,Vector3(.49,.012,.49),Vector3.ZERO,"tube")
  5:
   w.part(parent,ink,v+Vector3.UP*.89,Vector3(.58,1.23,.78))
   for k in 3:w.part(parent,aqua,v+Vector3(0,.54+.36*k,.397),Vector3(.31,.24,.31),Vector3(PI/2,0,0),"ring")
func disguise(w,q):
 var n=int(q.prop)
 var key=q.id+"."+str(n)
 if not props.has(key):
  props[key]=w.group(w)
  furniture(w,props[key],Vector3.ZERO,n)
 var r=props[key]
 r.visible=true
 r.position=Vector3(q.x,q.y,q.z)

func streets(w):
 var id=w.map_id
 var derby=w.mode=="derby"
 var span=146 if derby else 358
 var half=span*.5
 w.part(w,"asphalt:42:42",Vector3(0,-.12,0),Vector3(span,.24,span))
 for j in 4:
  var a=j*PI*.5
  var at=Vector3(sin(a),0,cos(a))*half
  w.part(w,"cement:24:1",at+Vector3.UP*.72,Vector3(span,1.44,.6),Vector3(0,a,0))
  w.part(w,lit,at+Vector3.UP*1.49,Vector3(span,.079,.59),Vector3(0,a,0))
  if derby:
   for i in range(-3,4):
    var bank=at+Vector3(cos(a),0,-sin(a))*i*21
    for n in 5:
     w.part(w,"freight",bank+at*(n*.06+.05)+Vector3.UP*(n*3+1.5),Vector3(20.9,3,5),Vector3(0,a,0))
    w.street_lamp(bank,a+PI)
   w.sign_at(at+at*.12+Vector3.UP*8,14,a+PI)
 if derby:
  for r in [18,38,62,96,138]:w.part(w,"#e5a646",Vector3.UP*.018,Vector3(r,.06,r),Vector3.ZERO,"filament")
  return
 for row in range(-2,3):
  for i in range(-35,36):
   if abs(i*5-roundf(i*5./84.)*84)<10:continue
   for s in [-1,1]:
    w.part(w,"#e9bd50",Vector3(row*84+s*.19,.018,i*5),Vector3(.104,.02,3.5))
    w.part(w,"#e9bd50",Vector3(i*5,.016,row*84+s*.19),Vector3(3.5,.02,.104))
    w.part(w,"#d7d7bd",Vector3(row*84+s*9,.018,i*5),Vector3(.15,.02,4.97))
    w.part(w,"#d7d7bd",Vector3(i*5,.016,row*84+s*9),Vector3(4.97,.02,.15))
 for x in [-126,-42,42,126]:
  for z in [-126,-42,42,126]:
   var base=Vector3(x,0,z)
   w.part(w,"cement:6:6",base,Vector3(62,.54,62))
   w.part(w,"#e1d6c7",base+Vector3.UP*.52,Vector3(61,.6,61))
   w.part(w,"#263825" if id=="park" else "cement:5:5",base+Vector3.UP*.65,Vector3(60,.5,60))
   for s in [-1,1]:
    w.street_lamp(base+Vector3(s*29.6,0,s*29.6),-s*PI/2)
    if id in ["park","pacific"]:
     for j in range(-3,4):
      var tree=base+Vector3(s*26,0,8*j)
      var radius=w.rng.randf_range(3,5)
      w.part(w,"#523522",tree+Vector3.UP*3,Vector3(.52,6,.52),Vector3.ZERO,"tube")
      for k in 3:
       var leaf=tree+Vector3(sin(2*k),5+k,cos(2*k))
       w.part(w,["#254c30","#407339","#67934a"][k],leaf,Vector3.ONE*(radius-k*.32),Vector3.ZERO,"orb")
    if id=="docks":
     for i in range(-2,3):
      for h in (2+absi(i)):
       w.part(w,"freight",base+Vector3(s*27,2.45+h*3.1,i*10),Vector3(9.94,3.08,3.5),Vector3(0,PI/2,0))
     w.part(w,"#dc7226",base+Vector3(s*20,13,0),Vector3(2,26,3))
     w.part(w,"#e18d24",base+Vector3(0,26,0),Vector3(53,2,4))
    if id in ["downtown","park"]:
     for dx in [-12,12]:
      w.skyline(base+Vector3(dx,0,22*s),0 if s>0 else PI,23,w.rng.randf_range(21,83) if id=="downtown" else 11,"facade" if dx>0 else "brick")
    if id=="alpine":
     for j in range(-2,3):
      var rock=base+Vector3(15*s,0,j*8)
      var h=w.rng.randf_range(13,44)
      w.part(w,"basalt",rock,Vector3(26,h,21),Vector3(.2,0,.1),"orb")
      w.part(w,"#e0eef8",rock+Vector3.UP*(h*.3),Vector3(22,h*.45,18),Vector3(.2,0,.1),"orb")
    if id=="pacific" and s==1:
     var hub=base+Vector3(0,29,0)
     w.part(w,"#e3e7e8",base+Vector3.UP*14,Vector3(1.4,29,1.4),Vector3.ZERO,"tube")
     if s==1:
      var motor=w.group(w,hub)
      carriers.append(motor)
      for j in 3:
       var a=j*TAU/3.
       w.part(motor,"#e4e8ed",Vector3(-sin(a),cos(a),0)*9,Vector3(1.44,19,.7),Vector3(0,0,a),"orb")
 if id=="downtown":
  for x in [-84,84]:
   w.part(w,"deck:2:40",Vector3(x,11,0),Vector3(10,1.4,370))
   for z in range(-126,127,84):
    w.part(w,"cement",Vector3(x,10,z),Vector3(34,1.1,4))
    for s in [-1,1]:w.part(w,"cement",Vector3(x+s*15,5,z),Vector3(1.5,10,2),Vector3.ZERO,"tube")

func sky(w):
 var id=w.map_id
 var shade={"cloud":"#bcdce6","storm":"#3b465e","volcano":"#ab4822","frost":"#addcf7","canyon":"#db865c"}.get(id,"#795f93")
 w.ambient.fog_enabled=id!="station"
 w.ambient.fog_light_color=Color(shade)
 w.ambient.fog_density=.0038 if id=="storm" else .0022
 w.ambient.fog_sky_affect=.23
 w.ambient.ambient_light_energy=.89
 if id!="station":
  var sea=w.part(w.group(w),shade,Vector3(0,-78,0),Vector3(1500,1,1500))
  var flow=ShaderMaterial.new()
  flow.shader=Shader.new()
  flow.shader.code="""shader_type spatial;
uniform sampler2D ground : source_color, repeat_enable, filter_linear_mipmap;
uniform vec3 shade : source_color;
uniform bool magma;
void fragment(){
 vec2 uv=UV*21.;
 vec3 a=texture(ground,uv+vec2(TIME*.017,0.)).rgb;
 float t=texture(ground,uv*2.1+vec2(-TIME*.012,TIME*.023)+a.r*.6).r;
 float edge=smoothstep(.01,.105,abs(t-a.r));
 ALBEDO=magma? a*.48:shade*(.53+t*.8+a.r);
 EMISSION=magma?mix(vec3(2.5,.44,.02),vec3(.17,.021,.003),edge):shade*.16;
 ROUGHNESS=.64;
}"""
  flow.set_shader_parameter("ground",load("res://art/basalt.webp"))
  flow.set_shader_parameter("shade",Color(shade))
  flow.set_shader_parameter("magma",id=="volcano")
  sea.material_override=flow
  for j in 80:
   var a=j*TAU/80
   var v=Vector3(sin(a)*245,-67,cos(a)*215)
   if id in ["cloud","storm"]:
    w.part(w,shade,v+Vector3.UP*w.rng.randf_range(0,37),Vector3(128,38,70),Vector3.ZERO,"orb")
   else:w.part(w,"basalt",v,Vector3(75,w.rng.randf_range(110,252),56),Vector3(.12,0,.12),"orb")
 for a in w.level.air.rocks:
  var v=Vector3(a[0],a[1],a[2])
  var d=a[3]*1.84
  if id=="cloud":
   w.part(w,"facade:3:2",v,Vector3(d*.84,16,d*.84))
   w.part(w,aqua,v+Vector3.UP*7.95,Vector3(d*.85,.34,d*.85))
   w.part(w,ink,v+Vector3.UP*7.,Vector3(d*.85,.86,d*.85))
  elif id=="station":
   w.part(w,"cladding:8:1",v,Vector3(d,16,d),Vector3.ZERO,"tube")
   for y in [-6,6]:w.part(w,lit if y<0 else aqua,v+Vector3.UP*y,Vector3(d*1.08,3,d*1.08),Vector3.ZERO,"ring")
  else:
   var mat={"volcano":"basalt","canyon":"#ac5532","frost":"#96c4e6"}.get(id,"basalt")
   w.part(w,mat,v,Vector3(d,d,d),Vector3(0,v.z,.1),"orb")
   for k in 6:
    var pos=v+Vector3(cos(k),.26,sin(k))*d*.32
    w.part(w,mat,pos,Vector3(.39,.78,.36)*d,Vector3(.22,k,.13),"orb")
   if id=="volcano":w.part(w,"+#ff5213",v,Vector3(d*1.03,3,d*1.03),Vector3(.18,0,.12),"ring")
   if id=="frost":w.part(w,"#defafb",v+Vector3.UP*9,Vector3(d*.86,11,d*.91),Vector3.ZERO,"orb")

func vehicle(w,p,c):
 var model=int(p.get("car",0))
 var car=load("res://models/car.glb").instantiate()
 if model==0:return car
 var body=Node3D.new()
 body.add_child(car)
 var aspect=[Vector3.ONE,Vector3(1.08,.82,1.08),Vector3(1.08,1.09,1.12),Vector3(1.1,1.21,1.07),Vector3(1.08,1.13,1.19),Vector3(.83,.75,.78),Vector3(1.11,1.17,1.15)][model]
 car.scale=aspect
 if model in [3,4,6]:
  # Window seals, painted shoulder, roof panel and cargo bed.
  var high=1.89 if model==6 else 1.68
  var depth=3.35 if model==6 else 2.69 if model==3 else 1.45
  var z=.34 if model==4 else -.43
  w.part(body,c,Vector3(0,1.07,z),Vector3(2.07,.66,depth*1.15),Vector3.ZERO,"orb")
  var canopy=w.part(body,"#142a41",Vector3(0,1.22,z),Vector3(1.93,(high-1.12)*2.,depth*1.14),Vector3.ZERO,"orb")
  canopy.material_override.roughness=.19
  w.part(body,c,Vector3(0,high-.02,z),Vector3(1.59,.234,depth*.79),Vector3.ZERO,"orb")
  for s in [-1,1]:
   for j in [-1,1]:
    w.part(body,c,Vector3(s*.73,1.36,z+j*depth*.283),Vector3(.12,high-.91,.16),Vector3(-.62*j,0,.42*s),"orb")
   if model==4:w.part(body,c,Vector3(s*.924,1.07,-1.19),Vector3(.17,.5,1.82))
   else:
    w.part(body,steel,Vector3(s*.48,high+.051,z),Vector3(.062,.098,depth*.57))
    if model==6:
     w.part(body,c,Vector3(0,1.37,-1.29),Vector3(1.87,1.14,1.88),Vector3.ZERO,"orb")
     w.part(body,"#edf0f5",Vector3(s*.864,1.43,-1.23),Vector3(.16,.65,1.56),Vector3.ZERO,"orb")
     w.part(body,"logo",Vector3(s*.95,1.43,-1.23),Vector3(1.11,.42,1),Vector3(0,PI*.5*s,0),"panel")
  if model==6:
   w.part(body,"#f4f5ed",Vector3(0,1.39,-2.16),Vector3(1.67,.64,.18),Vector3.ZERO,"orb")
   w.part(body,"logo",Vector3(0,1.42,-2.26),Vector3(1.55,.55,1),Vector3(0,PI,0),"panel")
 elif model==2:
  for s in [-1,1]:
   w.part(body,ink,Vector3(s*.22,1.,1.68),Vector3(.26,.08,1.07),Vector3(.06,0,0))
   w.part(body,steel,Vector3(s*.47,.38,-2.36),Vector3(.23,.43,.23),Vector3(PI/2,0,0),"tube")
 elif model==5:
  w.part(body,c,Vector3(0,1.11,.06),Vector3(.46,.49,.47),Vector3.ZERO,"orb")
  w.part(body,ink,Vector3(0,1.13,.18),Vector3(.447,.19,.336),Vector3.ZERO,"orb")
  for s in [-1,1]:
   for k in [-1,1]:w.part(body,ink,Vector3(.865*s,.317,1.13*k),Vector3(.65,.295,.65),Vector3(0,0,PI/2),"tube")
 else:
  for s in [-1,1]:
   w.part(body,ink,Vector3(.983*s,.36,-.35),Vector3(.218,.32,2.34),Vector3(.1,0,0),"orb")
   w.part(body,"+"+c,Vector3(1.05*s,.24,-.26),Vector3(.044,.045,2.35))
 return body

func point(q):return Vector3(q.x,q.get("y",0),q.z)
func update(w,f,p):
 for r in props.values():r.visible=false
 for motor in carriers:motor.rotation.z=w.elapsed*.49
 if w.map_id=="storm":
  var t=fposmod(w.elapsed,7.25)
  w.ambient.tonemap_exposure=1.+.54*exp(-t*6.)
  if t<.33:
   for n in 8:
    w.prop("lightning"+str(n),"+#d1dfff",Vector3(0,112-n*16,198),Vector3(.64,20,.64),"tube").rotation.z=.45*(-1 if n%2 else 1)
 for q in f.players:
  if q.get("left") or q.dead:continue
  if q.get("flare",0)>6.2:
   for s in [-1,1]:
    var v=point(q)+Basis(Vector3.UP,q.yaw)*Vector3(s*14,-6,-13)*(7.-q.flare)
    w.prop("flare"+str(s)+q.id,"+#ffdf76",v,Vector3.ONE*(q.flare-6.)*2.)
  if q.get("caseHeld"):w.prop("case",lit,point(q)+Vector3.UP*3.3,Vector3(1.76,1.22,.46),"box").rotation.y=w.elapsed
  if w.mode=="chase" and q.faction:
   for s in [-1,1]:
    w.prop("patrol"+q.id+str(s),"+#227aff" if s*sin(w.elapsed*18)>0 else "+#ff2626",point(q)+Vector3.UP*2.1+Vector3(.38*s,0,0).rotated(Vector3.UP,q.yaw),Vector3(.65,.21,.28),"box").rotation.y=q.yaw
  if w.roam and q.get("guard"):w.prop("shield"+q.id,aqua,point(q)+Vector3.UP*.7,Vector3(6,1,6),"ring")
 if not f.get("event"):return
 var event=f.event
 var markers=event.markers
 for j in markers.size():
  var g=markers[j]
  var at=point(g)
  var r=g.r
  if w.mode=="case":
   if j==0 and event.get("carrier"):continue
   if j==0:w.prop("case",lit,at+Vector3.UP,Vector3(1.8,1.3,.42),"box").rotation.y=w.elapsed
   w.prop("base"+str(j),"+#58ff91" if j else lit,at-Vector3.UP*.89,Vector3(2*r,.45,2*r),"ring")
  elif w.mode in ["sprint","rally","knockout","rings"]:
   var gap=posmod(j-int(p.gate),markers.size())
   if gap>1:continue
   var pigment=aqua if gap else "+#ffba37"
   var dir=at-point(markers[posmod(j-1,markers.size())])
   if w.wings:
    w.prop("ring"+str(j),pigment,at,Vector3.ONE*r*2,"filament").rotation=Vector3(PI/2,atan2(dir.x,dir.z),0)
   else:
    w.prop("gate"+str(j),pigment,at,Vector3(r*2,.28,r*2),"filament")
    for s in [-1,1]:
     var pos=at+Vector3(s*10,4,0).rotated(Vector3.UP,atan2(dir.x,dir.z))
     w.prop("goal"+str(j)+str(s),pigment,pos,Vector3(.31,8,.31),"tube")
  else:
   w.prop("zone",lit,at+Vector3.UP*.11,Vector3(r*2,1.3,r*2),"filament")
   for n in 12:
    var a=n*TAU/12.+w.elapsed*.057
    w.prop("spoke"+str(n),lit,at+Vector3(cos(a)*r,1.33,sin(a)*r),Vector3(.061,2.66,.061),"tube")
 for j in event.get("ramps",[]).size():
  var at=point(event.ramps[j])
  for s in [-1,1]:
   var pos=at+Vector3(0,.38,1.64*s)
   w.prop("ramp%d.%d"%[j,s],steel,pos,Vector3(6.6,.17,3.56),"box").rotation.x=s*.24
   w.prop("rampLight%d.%d"%[j,s],aqua,pos+Vector3.UP*.11,Vector3(5.84,.074,.34),"box").rotation.x=s*.24
 for j in event.get("crates",[]).size():
  var box=event.crates[j]
  if box.ready>f.tick:continue
  var at=point(box)+Vector3.UP*(1.62+sin(w.elapsed*4)*.29)
  w.prop("pickup"+str(j),"+#f97afd",at,Vector3.ONE*2.35,"ring").rotation=Vector3(PI/2,w.elapsed,0)
  w.prop("token"+str(j),"+#ffd76b",at,Vector3.ONE*1.24,"box").rotation=Vector3(.63,w.elapsed,.7)
 for j in event.get("vessels",[]).size():
  var ship=event.vessels[j]
  var key="vessel"+str(j)
  if not props.has(key):
   var hull=w.group(w)
   props[key]=hull
   var glow=lit if ship.side else aqua
   w.part(hull,"cladding:5:2",Vector3.ZERO,Vector3(1.97,.74,1.52),Vector3.ZERO,"orb")
   w.part(hull,ink,Vector3.ZERO,Vector3(1.6,.38,1.73),Vector3.ZERO,"tube")
   w.part(hull,glow,Vector3.UP*.12,Vector3(1.68,.5,1.76),Vector3.ZERO,"ring")
   w.part(hull,"visor",Vector3.UP*.28,Vector3(.95,.7,.86),Vector3.ZERO,"orb")
   for i in 12:
    var a=i*TAU/12.
    var pos=Vector3(cos(a),0,sin(a))*.76
    w.part(hull,steel,pos,Vector3(.17,.53,.16),Vector3.ZERO,"tube")
    w.part(hull,glow,pos+Vector3.UP*.24,Vector3(.12,.13,.12),Vector3.ZERO,"orb")
   for s in [-1,1]:
    w.part(hull,"cladding",Vector3(s*.77,0,0),Vector3(.35,.28,1.21),Vector3(.12,0,.14*s),"orb")
    w.part(hull,glow,Vector3(s*.77,.052,-.52),Vector3(.23,.11,.32),Vector3.ZERO,"orb")
   hull.rotation.z=.19
   hull.scale=Vector3.ONE*ship.r
  var vessel=props[key]
  vessel.position=point(ship)
  vessel.rotation.y=w.elapsed*.18
  vessel.visible=true
