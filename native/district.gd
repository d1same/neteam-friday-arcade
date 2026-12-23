extends RefCounted
const navy="#101723"
const palette=["#31e6ff","#ff4559","#ffbc57","#27ffb0","#f773ff"]
const shops=["NETEAM   /   04","NEPTUNE","KAIRO   24","VECTOR","RAMEN  88","FUSION","CITY   RAIL","MERIDIAN","ARCADE"]
var grid=false
var camera=0
var cockpit
var wipers=[]
var wheel
var rain
var road_mat
var train=[]
var walkers=[]
var traffic=[]
var eye
var mirror
var glow=[]
var rail_s
var texture
var shake=0.
var cam_side=0.
var cam_dip=0.
func jolt(amount,dip=0.):
 shake=minf(1.2,maxf(shake,amount))
 cam_dip=minf(.55,maxf(cam_dip,dip))
func build(w,free):
 grid=free
 cockpit=load("res://models/cockpit.glb").instantiate()
 w.cam.add_child(cockpit)
 cockpit.position=Vector3(0,.128,0)
 cockpit.visible=false
 wheel=load("res://models/wheel.glb").instantiate()
 cockpit.add_child(wheel)
 wheel.position=Vector3(0,-.465,-.42)
 wheel.scale=Vector3.ONE*.85
 for o in cockpit.find_children("*","MeshInstance3D",true,false):o.cast_shadow=0
 if w.details and w.quality>0 and w.map_id in ["rainway","neon","cyber"]:
  for s in [-1,1]:
   var blade=w.group(cockpit,Vector3(s*.252,-.398,-.74))
   w.part(blade,navy,Vector3(0,.137,0),Vector3(.009,.28,.016))
   w.part(blade,"#080a10",Vector3(0,.29,0),Vector3(.014,.206,.021))
   wipers.append(blade)
 if w.level.get("tour"):
  w.expansion.track(w)
  return
 if grid and (not w.night or w.mode in ["derby","royale"]):
  w.season.streets(w)
  return
 if not w.night:return
 w.ambient.fog_density=.0042
 w.ambient.fog_light_color=Color("#273855")
 w.ambient.ambient_light_energy=.85
 w.ambient.tonemap_exposure=.9
 w.ambient.adjustment_contrast=1.13
 w.ambient.adjustment_saturation=1.22
 var screen=w.part(w.cam,"#508dfe",Vector3(0,0,-.28),Vector3(1.16,.57,1),Vector3.ZERO,"panel")
 screen.cast_shadow=0
 screen.visible=w.details and w.quality!=0
 rain=ShaderMaterial.new()
 rain.shader=preload("res://squall.gdshader")
 screen.material_override=rain
 screen.extra_cull_margin=5.
 road_mat=ShaderMaterial.new()
 road_mat.shader=preload("res://asphalt.gdshader")
 road_mat.set_shader_parameter("tarmac",load("res://art/asphalt.webp"))
 road_mat.set_shader_parameter("city",load("res://art/facade.webp"))
 road_mat.set_shader_parameter("grid",grid)
 if grid:streets(w)
 else:
  var L=w.level.length
  for i in range(0,int(L),24):
   var a=w.point(i).y
   var f=Vector3(sin(a),0,cos(a))
   var r=Vector3(cos(a),0,-sin(a))
   var s=1 if (i/24)%2 else -1
   var style=int(i*4/L)
   storefront(w,w.road(i,s*14.3),a+s*PI/2,i/24,style)
   if i%48==0:
    storefront(w,w.road(i,-s*14.5),a-s*PI/2,4+i/24,style)
    for side in [-1,1]:
     w.part(w,"cladding",w.road(i,side*9.65,1.32),Vector3(.48,2.64,.48),Vector3.ZERO,"tube")
     w.part(w,"+"+palette[style],w.road(i,side*9.65,2.68),Vector3(.52,.28,.52),Vector3.ZERO,"tube")
   if i%96==0:
    var o=w.road(i+7,-s*11.7)
    for k in range(3):pedestrian(w,o+f*k*1.43,a+PI*(k%2),k+i/24)
   if style==1 and i%48==0:
    var pos=w.road(i,0,10.3)
    w.part(w,"cladding:4:1",pos,Vector3(33,3,4.7),Vector3(0,a,0))
    for h in [-1,1]:
     w.part(w,"+"+palette[style],pos+f*h*2.37-Vector3.UP*1.36,Vector3(32,.14,.14),Vector3(0,a,0))
   if style==2 and i%48==0:
    w.part(w,"cladding",w.road(i,s*12,10),Vector3(2.3,20,2.3),Vector3.ZERO,"tube")
    for j in 5:
     w.part(w,"+#ffad46",w.road(i,s*12,12+j*1.62),Vector3(3.,1.,3.),Vector3.ZERO,"ring")
  rail_s=35.
 rail(w)
func storefront(w,o,a,n,hue):
 var f=Vector3(sin(a),0,cos(a))
 var t=Vector3(cos(a),0,-sin(a))
 var rot=Vector3(0,a,0)
 var c=palette[(hue+n+abs(int(o.x/40.)))%palette.size()]
 var neon="+"+c
 var high=8.+(n%5)*1.45
 w.part(w,"retail",o+Vector3.UP*2.-f*.65,Vector3(14.,4.,2.),rot)
 w.part(w,navy,o+Vector3.UP*4.35,Vector3(14.4,1.44,1.92),rot)
 w.part(w,neon,o+Vector3.UP*3.65+f,Vector3(14.52,.09,.21),rot)
 w.part(w,navy,o+Vector3.UP*3.37+f*1.12,Vector3(14.24,.32,2.51),rot)
 for s in [-1,1]:
  for j in [0,1]:
   var v=o+t*(6.7-j*4.)*s
   w.part(w,"#1c2132",v+Vector3.UP*1.67+f*.38,Vector3(.14,3.34,.31),rot)
   w.part(w,neon,v+Vector3.UP*3.11+f*2.06,Vector3(3,.063,.1),rot)
 var label=w.text3(w,shops[n%shops.size()],o+f+Vector3.UP*4.36,1.16,c,a)
 label.visibility_range_end=88.
 label.outline_size=0
 label.no_depth_test=false
 var v=o+t*5.1+Vector3.UP*(5.7+high*.5)+f*1.37
 rot.y+=PI*.5
 w.part(w,navy,v,Vector3(3.68,high,.47),rot)
 w.part(w,neon,v-f*1.76,Vector3(.092,high,.64),rot)
 w.part(w,neon,v+f*1.76,Vector3(.092,high,.64),rot)
 var letters=["NOVA","AXIS","ECHO","LINK","WAVE","NITE","CORE","APEX"][(n+hue)%8].split("")
 for side in [-1,1]:
  var signpost=w.text3(w,"\n".join(letters),v+t*side*.258,high*.183,c,rot.y+(PI if side<0 else 0.))
  signpost.visibility_range_end=128.
  signpost.outline_size=1
 for j in range(4):
  var p=o+Vector3.UP*2.58+f*1.68+t*(2.8+j*1.05)
  w.part(w,"+#ff6343",p,Vector3(.56,.84,.56),Vector3.ZERO,"orb")
  w.part(w,navy,p+Vector3.UP*.37,Vector3(.38,.12,.38),Vector3.ZERO,"tube")
  w.part(w,navy,p-Vector3.UP*.37,Vector3(.38,.12,.38),Vector3.ZERO,"tube")
func pedestrian(w,p,a,n):
 var v=w.group(w,p)
 v.rotation.y=a
 # Raincoats with bright umbrellas, clustered behind the crash rail.
 w.part(v,navy,Vector3(0,.98,0),Vector3(.54,1.12,.45),Vector3.ZERO,"orb")
 w.part(v,"#593f36",Vector3(0,1.64,0),Vector3(.31,.36,.33),Vector3.ZERO,"orb")
 for s in [-1,1]:w.part(v,navy,Vector3(.128*s,.36,.13*s),Vector3(.165,.79,.19),Vector3(s*.27,0,0),"tube")
 w.part(v,"#444954",Vector3(.17,1.59,.14),Vector3(.03,.93,.03),Vector3.ZERO,"tube")
 w.part(v,palette[n%5],Vector3(.1,2.,.08),Vector3(1.47,.43,1.47),Vector3(.09,0,.14),"orb")
 walkers.append([v,p,a])
func streets(w):
 var asphalt=w.part(w.group(w),navy,Vector3.ZERO,Vector3(382,382,1),Vector3(-PI/2,0,0),"panel")
 asphalt.material_override=road_mat
 for x in range(-2,2):
  for z in range(-2,2):
   var centre=Vector3(x*84+42,0,z*84+42)
   w.part(w,"cement:7:7",centre,Vector3(60,.26,60))
   for s in [-1,1]:
    for j in [-1,1]:
     var v=centre+Vector3(14*s,0,14*j)
     w.skyline(v,PI/2*s,27,w.rng.randf_range(28,91),"brick" if j==s else "facade")
     w.part(w,"facade:2:4",v+Vector3.UP*20.,Vector3(22,40,22))
   for k in 4:
    var a=k*PI/2
    var axis=Vector3(sin(a),0,cos(a))
    var o=centre+axis*27.
    w.part(w,"retail:4:1",o+Vector3.UP*3.1,Vector3(58,6.2,4),Vector3(0,a,0))
    w.part(w,"+"+palette[k],o+Vector3.UP*5.9,Vector3(58,.18,4.2),Vector3(0,a,0))
    storefront(w,o+axis*2.2,a,abs(x*4+z+k),k)
    for side in [-1,1]:
     w.street_lamp(o+axis*4.+Vector3(cos(a),0,-sin(a))*21.*side,a)
 for k in 4:
  var a=k*PI/2
  var f=Vector3(sin(a),0,cos(a))
  var t=Vector3(cos(a),0,-sin(a))
  w.part(w,"cladding:48:1",f*180+Vector3.UP*.74,Vector3(362,1.48,.63),Vector3(0,a,0))
  w.part(w,"+#ff582b",f*180+Vector3.UP*1.48,Vector3(362,.12,.67),Vector3(0,a,0))
  for i in range(-6,7):w.skyline(f*195+t*i*31,a+PI,30,w.rng.randf_range(16,66),"facade")
 for s in range(-2,3):
  for j in range(-30,31):
   w.part(w,"#ffe8a2",Vector3(84*s,.012,j*6),Vector3(.12,.022,2.45))
   w.part(w,"#ffe8a2",Vector3(j*6,.012,84*s),Vector3(2.45,.022,.12))
 for i in 15:
  var car=w.group(w)
  w.part(car,["#f39022","#276583","#9fa6b7"][i%3],Vector3(0,.65,0),Vector3(1.89,.93,4.63),Vector3.ZERO,"orb")
  w.part(car,"#193146",Vector3(0,1.1,-.14),Vector3(1.73,.99,2.7),Vector3.ZERO,"orb")
  for s in [-1,1]:
   w.part(car,"+#ff3026",Vector3(.59*s,.66,-1.93),Vector3(.39,.14,.17))
   w.part(car,"+#ffffca",Vector3(.59*s,.66,1.93),Vector3(.39,.14,.17))
   for end in [-1,1]:w.part(car,navy,Vector3(.74*s,.34,1.31*end),Vector3(.64,.29,.64),Vector3(0,0,PI/2),"tube")
  car.visible=false
  traffic.append(car)
func rail(w):
 var o=Vector3(0,0,34) if grid else w.road(rail_s)
 var yaw=0. if grid else w.point(rail_s).y
 var t=Vector3(cos(yaw),0,-sin(yaw))
 var f=Vector3(sin(yaw),0,cos(yaw))
 var rot=Vector3(0,yaw,0)
 var span=380 if grid else 126
 w.part(w,"cladding:12:1",o+Vector3.UP*8.8,Vector3(span,1.,4.3),rot)
 for s in [-1,1]:
  w.part(w,"+#ffc766",o+f*2.18*s+Vector3.UP*8.78,Vector3(span,.06,.12),rot)
  for k in range(1,6 if grid else 2):
   w.part(w,"cladding",o+t*(12+(k-1)*42)*s+Vector3.UP*4.25,Vector3(1.42,8.5,2.42),rot)
 for j in 4:
  var car=load("res://models/metro.glb").instantiate()
  w.add_child(car)
  car.rotation.y=yaw+PI/2
  train.append([car,o+Vector3.UP*10.98,t,j,span])
func view(w,p,dt):
 var a=p.yaw if grid else w.point(p.s).y
 var origin=Vector3(p.x,p.y,p.z) if grid else w.road(p.s,p.lane,p.y)
 var f=Vector3(sin(a),0,cos(a))
 var r_axis=Vector3(cos(a),0,-sin(a))
 var cab=camera==3
 var back=[7.85,6.16,-.42,-.29][camera]
 var lift=[2.76,1.45,1.18,1.31][camera]
 shake=maxf(0.,shake-dt*3.2)
 cam_dip*=exp(-dt*11.)
 var target_side=clampf(p.side*.085,-1.5,1.5) if camera<2 else 0.
 cam_side=lerpf(cam_side,target_side,1.-exp(-dt*7.5))
 var pos=origin-f*back+r_axis*cam_side
 if not grid and camera<2:pos=w.road(p.s-back,p.lane*.88-cam_side*.45,p.y*.72)
 if w.level.get("tour"):pos.y+=back*p.get("tilt",0)
 var tremor=Vector3(sin(w.elapsed*63.),cos(w.elapsed*79.),sin(w.elapsed*47.))*shake*.22 if shake>.01 else Vector3.ZERO
 w.cam.position=pos+Vector3.UP*(lift-cam_dip)+tremor
 var target=origin+f*16 if grid else w.road(p.s+15,p.lane*.8,p.y*.42)
 if w.level.get("tour"):target.y-=16*p.get("tilt",0)
 w.cam.look_at(target+Vector3.UP*(1.04 if camera>1 else .22-cam_dip*.3))
 w.cam.rotate_object_local(Vector3.BACK,-p.side*.0052+(sin(w.elapsed*54.)*shake*.025 if shake>.01 else 0.))
 w.cam.fov=lerpf(w.cam.fov,(66. if cab else 58.)+p.speed*.15+(8.5 if p.turbo else 0.),minf(1,dt*7))
 cockpit.visible=cab
 if cab:
  wheel.rotation.z=-p.side*.046
  for blade in wipers:blade.rotation.z=1.54-1.66*pow(maxf(0.,sin(w.elapsed*2.9)),2.)
 if rain:
  road_mat.set_shader_parameter("driver",origin)
  road_mat.set_shader_parameter("forward",Vector2(f.x,f.z))
  rain.set_shader_parameter("velocity",p.speed/76.)
func move(w,frame):
 if not rain:return
 var lamps=PackedVector4Array()
 for q in frame.players:
  if q.get("left"):continue
  var v=Vector3(q.x,q.y,q.z) if grid else w.road(q.s,q.lane)
  lamps.append(Vector4(v.x,v.z,1.86 if q.get("brake") else .86,q.turbo*1.65))
 var active_lamps=mini(9,lamps.size())
 lamps.resize(9)
 road_mat.set_shader_parameter("lamp_count",active_lamps)
 road_mat.set_shader_parameter("lamps",lamps)
 for u in train:
  u[0].position=u[1]+u[2]*(fposmod(frame.tick*.30+u[4]*.5+24.,u[4]+68.)-u[4]*.5-13.8*u[3])
 for u in walkers:
  var v=u[0]
  v.visible=w.cam.position.distance_squared_to(u[1])<75.*75.
  if v.visible:v.position=u[1]+v.basis.z*sin(w.elapsed*.62+u[2])*2.+Vector3.UP*.031*sin(w.elapsed*7)
 for j in frame.get("traffic",[]).size():
  var q=frame.traffic[j]
  var v=traffic[j]
  v.position=Vector3(q.x,0,q.z)
  v.rotation.y=q.yaw
  v.visible=w.cam.position.distance_squared_to(v.position)<95.*95.
func bodykit(w,body,p):
 var kit=int(p.get("bodykit",0))
 if kit==0:return
 var model=int(p.get("car",0))
 var wide=kit==2
 var axle=[1.33,1.43,1.36,1.31,1.44,1.14,1.43][model]
 var tail=1.67 if model==5 else 2.18
 var edge=.81 if model==5 else 1.036
 var shade=w.tint(p)
 var carbon="#11171c"
 var chrome="#c0d2de"
 for side in [-1,1]:
  var anchor=side*edge
  w.part(body,carbon,Vector3(anchor,.155,0),Vector3(.18,.115,axle*1.5))
  w.part(body,shade,Vector3(anchor*1.03,.242,0),Vector3(.16,.089,axle*1.41))
  for j in 3:
   w.part(body,chrome,Vector3(anchor*1.025,.37,-axle*.43+.125*j),Vector3(.037,.21,.049),Vector3(.43,0,0))
  if wide:
   for wheel in [-1,1]:
    for j in 7:
     var a=(j-3)*.38
     var loc=Vector3(anchor,.343+cos(a)*.454,wheel*axle+sin(a)*.454)
     w.part(body,shade,loc,Vector3(.235,.101,.205),Vector3(a,0,0))
   w.part(body,carbon,Vector3(anchor,.23,tail-.21),Vector3(.073,.204,.62),Vector3(0,-side*.18,0))
 w.part(body,carbon,Vector3(0,.126,tail),Vector3(edge*2.06,.088,.32))
 for j in 5:
  w.part(body,carbon,Vector3((j-2)*.255,.17,-tail+.04),Vector3(.057,.19,.45),Vector3(-.16,0,0))
