extends RefCounted
const ink="#122235"
const amber="+#ff9636"
const cyan="+#4ceaff"
var office=false
var trains=[]
var rain
var labels=[]
var traffic=[]
var rubble=[]
var tokyo=preload("res://tokyo.gd").new()
var posts=[]
var barrier
var boost_line
func pt(q):return Vector3(q.x,q.get("y",0.),q.z)
func path(a,j):
 var q=a[posmod(j,a.size())]
 return Vector3(q[0],q[1],q[2])
func span(w,a,b,width,height,color):
 var diff=b-a
 var rotation=Basis.looking_at(diff.normalized(),Vector3.UP).get_euler()
 w.part(w,color,(a+b)*.5,Vector3(width,height,diff.length()+.055),rotation)
func track(w):
 var a=w.level.path
 var id=w.map_id
 var st=SurfaceTool.new()
 st.begin(Mesh.PRIMITIVE_TRIANGLES)
 var banks=[]
 var length=0.
 var coastal=id in ["island","riviera"]
 for j in a.size()+1:
  var v=path(a,j)
  var tangent=path(a,j+1)-path(a,j-1)
  var r=Vector3(tangent.z,0,-tangent.x).normalized()
  r.y=a[j%a.size()][3]
  if j:length+=v.distance_to(path(a,j-1))
  banks.append([v,r,length])
 var corner=int(w.level.cut.corner)
 if id=="touge":tokyo.build(w,banks)
 for j in range(4,a.size(),8):
  if abs(j-corner)>=7:posts.append(banks[j][0]+banks[j][1]*(9. if j%16==4 else -9.))
 var entry=path(a,corner-5)
 var exit=path(a,corner+5)
 var axis=(exit-entry).normalized()
 var side=Vector3(axis.z,0,-axis.x).normalized()
 barrier=w.group(w,entry+axis*4.4)
 barrier.rotation.y=atan2(axis.x,axis.z)
 w.part(barrier,"#322334",Vector3(0,.61,0),Vector3(13.4,.81,.4))
 for n in range(-8,9):w.part(barrier,"+#fc4933",Vector3(n*.75,.65,.235),Vector3(.3,.69,.054),Vector3(0,0,.52))
 var right_vector=banks[corner][1]
 boost_line=w.group(w,banks[corner][0]-right_vector*6*w.level.cut.side)
 boost_line.rotation.y=atan2(-right_vector.z,right_vector.x)
 boost_line.rotation.z=atan(right_vector.y)
 for n in 3:
  for s in [-1,1]:w.part(boost_line,"+#51ff98",Vector3(s*1.55,.23,n*2-2),Vector3(3.67,.076,.53),Vector3(0,s*.48,0))
 span(w,entry-Vector3.UP*.25,exit-Vector3.UP*.25,14.5,.5,"deck:3:15")
 for s in [-1,1]:
  span(w,entry+side*s*6.97+Vector3.UP*.085,exit+side*s*6.97+Vector3.UP*.085,.29,.166,"+#59ff87")
 for j in a.size():
  var v=banks[j][0]
  var r=banks[j][1]
  var end=banks[j+1][0]
  var right=banks[j+1][1]
  for k in [0,1,2,2,1,3]:
   var row=banks[j+int(k>=2)]
   st.set_uv(Vector2((k%2)*4.,row[2]/6.))
   st.set_normal(Vector3.UP)
   st.add_vertex(row[0]+row[1]*(-12. if k%2==0 else 12.))
  for s in [-1,1]:
   if s==w.level.cut.side and abs(j-corner)<=6:continue
   var from=v+r*s*11.78
   var to=end+right*s*11.78
   span(w,from,to,.48,.69,"#364556")
   span(w,from+Vector3.UP*.38,to+Vector3.UP*.38,.21,.102,amber if (j/3)%2 else cyan if w.night else "#fbfaf0")
   span(w,v+r*s*10.86+Vector3.UP*.028,end+right*s*10.86+Vector3.UP*.028,.19,.054,"#f7f2cb")
   if j%2==0:span(w,v+r*s*3.7+Vector3.UP*.019,end+right*s*3.7+Vector3.UP*.019,.125,.034,"#efebdf")
   if j%4==0:
    w.part(w,"cement",from-Vector3.UP*26,Vector3(1.66,52,1.66),Vector3.ZERO,"tube")
    if w.night or id=="garage":
     var arm=-r*s*2.62+Vector3.UP*7
     span(w,from,from+arm,.142,.14,ink)
     span(w,from+arm,from+arm-r*s*2.1,.26,.135,"+#fcfff9")
   var spot=v+r*s*w.rng.randf_range(25,44)
   if a.any(func(b):return Vector2(spot.x-b[0],spot.z-b[2]).length()<24.):continue
   if id in ["rainway","skyway","garage","riviera"] and j%2==0:
    var h=w.rng.randf_range(7.,79. if w.night else 28.)
    if id=="skyway":h-=22
    w.skyline(spot-Vector3.UP*49,atan2(-s*r.x,-s*r.z),16,h+49,"facade" if id!="riviera" else "brick")
   if id in ["mesa","glacier","touge"]:
    var h=w.rng.randf_range(16,54) if j%3 else 12
    w.part(w,"#a25132" if id=="mesa" else "basalt:4:5",spot-Vector3.UP*9,Vector3(21,h,19),Vector3(.1,j,.2),"bluff")
    if id=="glacier":w.part(w,"#e6f2fd",spot+Vector3.UP*(h*.35-9.),Vector3(17,h*.36,15),Vector3(.13,j,.24),"bluff")
   if id in ["island","touge","riviera"] and (id!="touge" or j<11 or j>21):
    var base=v+r*s*15
    var tip=base+Vector3(s,8,.9)
    span(w,base-Vector3.UP*12,tip,.482,.45,"#473328")
    for k in 7:
     var angle=k*2.4
     w.part(w,"#ff889e" if id=="touge" else "#327452",tip+Vector3(sin(angle),0,cos(angle))*1.6,Vector3(1.6,2.48 if id=="touge" else .34,4.56),Vector3(.4,angle,0),"bluff" if id=="touge" else "orb")
   if id=="runway" and j%10==0:
    var jet=load("res://models/kestrel.glb").instantiate()
    w.add_child(jet);jet.position=spot+Vector3.UP*2;jet.scale=Vector3.ONE*3.
  if j==0 or j%24==0:
   var yaw=atan2(-r.z,r.x)
   for s in [-1,1]:w.part(w,ink,v+r*s*11.55+Vector3.UP*3.3,Vector3(.41,8,.41))
   w.part(w,ink,v+Vector3.UP*7.,Vector3(25,2,.56),Vector3(0,yaw,0))
   w.text3(w,"NETEAM    /    "+w.level.name.to_upper(),v+Vector3.UP*7.-Vector3(sin(yaw),0,cos(yaw))*.31,1.29,"#fff2ac",yaw+PI)
  if id=="garage":
   span(w,v+Vector3.UP*6.,end+Vector3.UP*6.,29,.34,"cement:3:2")
   span(w,v+Vector3.UP*5.73,end+Vector3.UP*5.73,.25,.14,cyan)
 var mesh=MeshInstance3D.new()
 mesh.mesh=st.commit()
 var road=w.material("asphalt").duplicate()
 road.cull_mode=BaseMaterial3D.CULL_DISABLED
 if id=="rainway":road.roughness=.176;road.metallic=.46
 mesh.material_override=road
 w.add_child(mesh)
 w.part(w,"#258da6" if coastal else "#303c4b" if w.night else "cement:36:36",Vector3(0,-3,0),Vector3(1080,.6,1080))
 if id in ["glacier","mesa","island","touge","riviera"]:
  for j in 42:
   var angle=j*TAU/42.
   var loc=Vector3(cos(angle)*317,-12,sin(angle)*317)
   w.part(w,"#d99971" if id=="mesa" else "#a2b6c6" if id=="glacier" else "#45626b",loc,Vector3(126,w.rng.randf_range(66.,244.),126),Vector3(.34,angle,0),"bluff")
func chair(w,root):
 w.season.furniture(w,root,Vector3.ZERO,1)
 for j in 5:
  var foot=Vector3(.37,.087,0).rotated(Vector3.UP,TAU*j/5)
  w.part(root,ink,foot,Vector3(.135,.135,.135),Vector3.ZERO,"orb")
  w.part(root,"#737d83",foot*.5,Vector3(.4,.068,.081),Vector3(0,TAU*j/5,0))
var flight8=preload("res://flight8.gd").new()
func build(w,info):
 if w.wings:flight8.build(w,info)
 office=info.get("office",false)
 var id=w.map_id
 if id in ["rainway","glacier","storm","cyber","manhattan"] and w.quality>0 and w.details:
  rain=CPUParticles3D.new()
  var snow=id=="glacier"
  rain.amount=[0,285,490,800][w.quality]
  rain.lifetime=1.35
  rain.preprocess=1.35
  rain.local_coords=true
  rain.emission_shape=CPUParticles3D.EMISSION_SHAPE_BOX
  rain.emission_box_extents=Vector3(16,8,16)
  rain.direction=Vector3(.12,-1,.07)
  rain.spread=8.
  rain.initial_velocity_min=2 if snow else 14
  rain.initial_velocity_max=4 if snow else 16
  rain.gravity=Vector3(0,-2,0)
  rain.mesh=BoxMesh.new()
  rain.mesh.size=Vector3(.047,.046,.047) if snow else Vector3(.012,.51,.012)
  rain.material_override=w.material("#c3d3e3")
  rain.cast_shadow=0
  w.add_child(rain)
 if w.game!="pulse":return
 var baked="res://normal/ambient-"+id+".png"
 if ResourceLoader.exists(baked):
  var shadow=w.part(w.group(w),ink,Vector3.UP*.017,Vector3(88,88,1),Vector3(-PI/2,0,0),"panel")
  var ao=StandardMaterial3D.new()
  ao.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
  ao.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
  ao.albedo_texture=load(baked)
  shadow.material_override=ao;shadow.cast_shadow=0
 if id in ["subway","floor","terminal"]:
  var ceiling=9 if id=="floor" else 14
  w.part(w,"deck:12:12",Vector3(0,ceiling,0),Vector3(92,.22,92))
  for i in range(-5,6):
   w.part(w,ink,Vector3(8*i,ceiling-.36,0),Vector3(.48,.52,89))
   for j in range(-5,6):
    var loc=Vector3(i*8,ceiling-.64,j*8)
    w.part(w,"+#fff2d6",loc,Vector3(.25,.04,5.75))
  for j in 4:
   var yaw=PI*.5*j
   var axis=Vector3(sin(yaw),0,cos(yaw))
   for n in range(-11,12):
    w.part(w,ink,axis*44.+Vector3(cos(yaw)*n*4,ceiling*.5,-sin(yaw)*n*4),Vector3(.2,ceiling,.2),Vector3(0,yaw,0))
   w.part(w,ink,axis*43+Vector3.UP*5.7,Vector3(17,1.9,.26),Vector3(0,yaw,0))
   var caption=["SERVICE DESK","IT   /   01","RECEPTION","SUPPORT   /   02"][j] if id=="floor" else ("LINE 0" if id=="subway" else "DEPARTURES   /   A")+str(j+1)
   w.text3(w,caption,axis*42.84+Vector3.UP*5.7,1.37,"#fff4bd",yaw+PI)
 if id=="floor":
  for b in w.level.blocks:
   if b[6]!="desk":continue
   var desk=Vector3(b[0],1.07,b[1])
   var along=b[2]>b[3]
   w.part(w,"#c19870",desk,Vector3(b[2]+.05,.074,b[3]+.05))
   for s in [-1,1]:
    for k in [2.5,4.6]:
     var v=desk+(Vector3(s*k,0,0) if along else Vector3(0,0,s*k))
     w.season.furniture(w,w,v,3)
     w.part(w,"#26333e",v+Vector3(0,.079,.45),Vector3(.73,.051,.23))
     w.season.furniture(w,w,v+Vector3(0,-1.07,1.15),1)
     w.part(w,"#33754e",v+Vector3(.78,.4,0),Vector3(.45,.73,.44),Vector3.ZERO,"orb")
     w.part(w,"#f4f0d5",v+Vector3(.78,.21,0),Vector3(.33,.41,.33),Vector3.ZERO,"tube")
   if along:w.season.furniture(w,w,desk,4 if w.mode=="monday" else 5 if w.mode in ["meltdown","impostor"] else 2)
  if w.mode=="chairs":
   for j in 10:
    var number=w.text3(w,str(j+1),Vector3.ZERO,1.36,"#f4fefe")
    number.billboard=BaseMaterial3D.BILLBOARD_ENABLED
    labels.append(number)
 if id=="subway":
  for s in [-1,1]:
   for n in 3:
    var train=load("res://models/metro.glb").instantiate()
    w.add_child(train)
    trains.append([train,s,n])
   w.part(w,"+#ffe834",Vector3(s*25,1.22,0),Vector3(.17,.054,80))
   for j in [-1,1]:w.part(w,"#626c71",Vector3(s*40+j,0,0),Vector3(.13,.18,90))
 if id=="terminal":
  for s in [-1,1]:
   var jet=load("res://models/kestrel.glb").instantiate()
   w.add_child(jet);jet.position=Vector3(0,8,48*s);jet.scale=Vector3.ONE*3.;jet.rotation.y=1.32*s
 if id=="penthouse":
  w.part(w,"#368e9e",Vector3.ZERO,Vector3(13,.028,13),Vector3.ZERO,"tube")
  w.part(w,cyan,Vector3.ZERO,Vector3(13,.27,13),Vector3.ZERO,"filament")
  for j in 8:w.season.furniture(w,w,Vector3(10,0,0).rotated(Vector3.UP,j*PI/4),1)
 if id=="manhattan":
  for s in [-1,1]:
   for j in range(-4,5):
    for a in [0.,PI/2]:
     w.part(w,"#dbded8",Vector3(j*1.16,.021,s*19).rotated(Vector3.UP,a),Vector3(.6,.014,4.03),Vector3(0,a,0))
 if id=="scaffold":
  for s in [-1,1]:
   for y in 8:
    var at=Vector3(36*s,y*4+2,-36*s)
    for k in [-1,1]:
     w.part(w,"#ffaf2f",at+Vector3(k*1.84,0,0),Vector3(.21,4.1,.23))
     w.part(w,"#e7761a",at,Vector3(.15,5.5,.17),Vector3(0,0,.74*k))
   w.part(w,"#f0b62d",Vector3(23*s,32,-36*s),Vector3(45,1.29,1.51))
func update(w,f,p):
 if w.wings:flight8.update(w,f,w.get_process_delta_time())
 if barrier:
  if w.map_id=="touge":tokyo.update(w)
  barrier.visible=w.mode in ["sprint","rally"] and p.gate>=f.event.markers.size()
  boost_line.visible=barrier.visible and not p.get("outer")
  for j in posts.size():
   var v=posts[j]
   if w.cam.position.distance_squared_to(v)>20736.:continue
   var t=(f.tick-f.event.broken.get(str(j),-10000)+600.)/60.
   if t<9.9:
    if t<1.1:
     var off=Vector3(sin(j)*t*4.,.4+maxf(0,6.*t-7.*t*t),t*3.)
     w.prop("post"+str(j),amber,v+off,Vector3(.38,1.05,.38),"tube").rotation=Vector3(6.*t,0.,t*4.)
    continue
   w.prop("post"+str(j),"#eb5d21",v+Vector3.UP*.56,Vector3(.38,1.12,.38),"tube").rotation=Vector3.ZERO
   w.prop("band"+str(j),"+#fff2cf",v+Vector3.UP*.81,Vector3(.394,.2,.394),"tube")
 if rain:rain.position=w.cam.position-w.cam.global_basis.z*8+Vector3.UP*6
 for train in trains:train[0].position=Vector3(train[1]*40,0,train[1]*(fposmod(w.elapsed*19,180)-71-train[2]*13.8))
 for q in f.players:
  if q.dead or q.get("left"):continue
  var target=q.get("pullId") if w.game=="pulse" else q.get("pull") if q.get("tether") else null
  if target:
   for u in f.players:
    if u.id!=target:continue
    var beam=w.prop("tow"+q.id,cyan,Vector3.ZERO,Vector3.ONE,"box")
    var own=q.id==p.id and w.game=="pulse"
    w.line_between(beam,w.muzzle.global_position if own else pt(q)+Vector3.UP,pt(u)+Vector3.UP,.004 if own else .031)
  if w.roam and q.get("magnet"):w.prop("magnet"+q.id,amber,pt(q),Vector3(8,.5,8),"ring")
  if (w.roam and (absf(q.side)>8 or q.get("damage",0)>55)) or (w.wings and q.hp<=2):
   for k in 5:
    var t=fposmod(w.elapsed*2+k*.2,1.)
    var v=pt(q)+Vector3(sin(k)*.62,.46+t*1.24,-2.-t*4).rotated(Vector3.UP,q.yaw)
    w.prop("smoke"+q.id+str(k),"#839199",v,Vector3.ONE*(1.-t)*(.54 if w.roam else 1.61))
 if not f.get("event"):return
 var e=f.event
 for j in e.get("traffic",[]).size():
  var car=e.traffic[j]
  if not car.has("x"):continue
  if j>=traffic.size():
   var model=w.season.vehicle(w,{"avatar":j,"car":6 if j%2 else 2,"spoiler":0,"plate":"NS FLEET"},ink)
   w.add_child(model)
   traffic.append(model)
  traffic[j].position=pt(car)
  traffic[j].rotation.y=car.yaw
 if office and (w.mode in w.seven.special or w.mode=="restoration"):return
 if office:
  for j in e.markers.size():
   var d=e.markers[j]
   var at=pt(d)
   var hue=cyan
   match w.mode:
    "printer":hue=cyan if d.owner==p.id else amber if d.owner else "+#fff6a0"
    "meltdown","impostor":hue="+#ff3128" if d.heat>64 else amber if d.heat>36 else cyan
    "chairs":
     hue=amber if j==int(p.gate)%10 else cyan
     labels[j].position=at+Vector3.UP*3.1
    "cable":
     if j!=p.task:continue
     if p.carrying:hue=amber
    "monday":
     if j==6 and p.coffee<3 or j<6 and (p.coffee>=3 or (int(p.get("collected",0))&(1<<j))):continue
     hue=amber
    "lava":
     if j!=e.get("safe",0):continue
   w.prop("pad"+str(j),hue,at+Vector3.UP*.09,Vector3(d.r*2,.56,d.r*2),"ring")
   w.prop("pick"+str(j),hue,at+Vector3.UP*(2.37+.17*sin(w.elapsed*3.)),Vector3.ONE*.51,"box").rotation=Vector3(.74,w.elapsed,.78)
  if w.mode=="potato":
   for q in f.players:
    if q.id==e.owner:w.prop("laptop",amber,pt(q)+Vector3.UP*2.32,Vector3(.81,.55,.12),"box").rotation.y=w.elapsed
  if w.mode=="lava" and f.tick>0:w.prop("lava","+#f3420c",Vector3(0,.039,0),Vector3(87,.053,87),"box")
  return
 for j in e.get("objects",[]).size():
  var b=e.objects[j]
  var at=pt(b)
  var key="device"+str(j)
  match b.kind:
   "Tire":w.prop(key,ink,at,Vector3.ONE*2.74,"ring").rotation=Vector3(0,b.yaw,PI/2)
   "Oil":w.prop(key,ink,at-Vector3.UP*.52,Vector3(5,.17,4))
   "Rocket":w.prop(key,amber,at,Vector3(.54,.54,2.24)).rotation.y=b.yaw
   "Bolt":
    var side=Vector3(cos(b.yaw),0,-sin(b.yaw))*.58
    for s in [-1,1]:
     w.prop(key+"b"+str(s),cyan,at+side*s,Vector3(.16,.14,3.1)).rotation.y=b.yaw
   "Barrier":w.prop(key,amber,at,Vector3(6,1.48,.36),"box").rotation.y=b.yaw
 if e.get("ball"):
  var v=pt(e.ball)
  w.prop("ball","#f7eae1",v,Vector3.ONE*14)
  for j in 3:w.prop("seam"+str(j),cyan,v,Vector3.ONE*14.66,"ring").rotation=Vector3(j*1.17,w.elapsed,.56*j)
 for j in e.get("stones",[]).size():
  var at=pt(e.stones[j])
  w.prop("stone"+str(j),"basalt",at,Vector3.ONE*18).rotation=Vector3(w.elapsed,j,j)
  w.prop("fire"+str(j),amber,at+Vector3.UP*10,Vector3(13,22,13))
