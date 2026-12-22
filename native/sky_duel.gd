extends RefCounted
var planes={}
var cockpit
var inside=false
var instruments
var annunciator
var beacons=[]
var bursts=[]
var models
var nearest={}
var bound=false
func build(w):
 var field=w.level.air
 w.cam.far=1450.
 w.cam.near=.08
 if not w.level.get("airOnly"):w.ambient.sky.sky_material.panorama=load("res://art/"+("galaxy" if w.map_id=="eye" else "orbital")+".webp")
 w.ambient.sky_rotation.y=.43
 w.ambient.ambient_light_energy=1.2
 w.ambient.fog_enabled=false
 models=load("res://models/kestrel.glb")
 cockpit=load("res://models/cockpit.glb").instantiate()
 w.cam.add_child(cockpit)
 cockpit.position.y=.125
 cockpit.visible=false
 instruments=w.text3(w.cam,"",Vector3(0,-.316,-.84),.023,"#aaffec")
 annunciator=w.text3(w.cam,"",Vector3(0,.253,-.84),.024,"#ffbf78")
 for lamp in [instruments,annunciator]:
  lamp.visible=false
  lamp.no_depth_test=true
  lamp.outline_size=12
 if w.level.get("airOnly"):w.season.sky(w)
 for a in field.rocks:
  if w.level.get("airOnly"):continue
  var pos=Vector3(a[0],a[1],a[2])
  var radius=a[3]
  w.part(w,"basalt",pos,Vector3.ONE*radius*1.91,Vector3(1,a[0],.5),"orb")
  for j in (4 if w.quality==0 else 10):
   var dir=Vector3(w.rng.randf_range(-1,1),w.rng.randf_range(-1,1),w.rng.randf_range(-1,1)).normalized()
   w.part(w,"basalt",pos+dir*radius*.68,Vector3(.8,.72,.63)*radius,dir*TAU,"orb")
 if w.map_id=="eye":
  for j in 4:
   w.part(w,"+#ffa74b" if j==1 else "#4c2f3c",Vector3.ZERO,Vector3.ONE*(50+j*2.2),Vector3(.24,0,-.34),"filament")
 for j in (0 if w.level.get("airOnly") else 60 if w.quality==0 else 180):
  var pos=Vector3(w.rng.randf_range(-1,1),w.rng.randf_range(-.8,.8),w.rng.randf_range(-1,1)).normalized()*w.rng.randf_range(340.,640.)
  w.part(w,"basalt",pos,Vector3.ONE*w.rng.randf_range(2.,18.),Vector3(1,pos.z,0),"orb")
 var c=["#64ffbb","#55e5ff","#ff7be9"]
 for j in 3:
  var supply=field.supplies[j]
  var marker=w.group(w,pt(supply))
  beacons.append(marker)
  for yaw in [0.,PI/2]:
   w.part(marker,"+"+c[j],Vector3.ZERO,Vector3(7.9,1.2,7.9),Vector3(PI/2,yaw,0),"ring")
  w.part(marker,"+"+c[j],Vector3.ZERO,Vector3.ONE*1.6,Vector3.ZERO,"orb")
  w.text3(marker,supply.kind.to_upper(),Vector3.UP*5.1,1.35,c[j]).billboard=BaseMaterial3D.BILLBOARD_ENABLED
 for x in [-1,1]:
  for z in [-1,1]:
   var anchor=Vector3(x*176.,0,z*148.)
   w.part(w,"+#ff7632",anchor,Vector3(.48,128,.48),Vector3.ZERO,"tube")
   for y in [-64.,64.]:
    w.part(w,"+#ff8541",Vector3(x*176,y,0),Vector3(.21,.21,296))
    w.part(w,"+#ff8541",Vector3(0,y,z*148),Vector3(352,.21,.21))
    w.part(w,"cladding",anchor+Vector3.UP*y,Vector3(8,11,8),Vector3.ZERO,"tube")
    w.part(w,"+#ffe98e",anchor+Vector3.UP*y,Vector3(12,2,12),Vector3.ZERO,"ring")
 if w.level.get("airOnly") and w.map_id!="station":return
 # Distant orbital docks give pilots a horizon and a sense of scale.
 for side in [-1,1]:
  var dock=Vector3(96*side,-68.,side*237)
  w.part(w,"cladding:12:1",dock,Vector3(24,136,24),Vector3.ZERO,"tube")
  for j in 6:
   var o=dock+Vector3.UP*j*11.
   w.part(w,"cladding:14:1",o,Vector3(108,26,108),Vector3.ZERO,"ring")
   w.part(w,"+#549fff",o+Vector3.UP*1.3,Vector3(109,1,109),Vector3.ZERO,"filament")
  w.text3(w,"NETEAM   /   ORBIT",dock+Vector3(0,78.,-side*12),5.1,"#ffe4ab",PI if side==1 else 0.)
func pt(p):return Vector3(p.x,p.y,p.z)
func visible_from(w,start,end):
 for rock in w.level.air.rocks:
  var center=Vector3(rock[0],rock[1],rock[2])
  if Geometry3D.get_closest_point_to_segment(center,start,end).distance_to(center)<rock[3]+.17:return false
 return true
func plane(w,p):
 var r=w.group(w)
 var body=models.instantiate()
 r.add_child(body)
 body.rotation.y=PI
 var c=w.tint(p)
 var model=int(p.get("plane",0))
 if model:
  body.scale.x=.86 if model==1 else 1.23
  for s in [-1,1]:
   var x=s*(2.24 if model==1 else 3.06)
   w.part(r,c,Vector3(x,.11,-.48),Vector3(.19,.76,1.85),Vector3(.15,0,-s*.48))
   w.part(r,"+#77ebff",Vector3(x,-.15,-1.29),Vector3(.19,.12,.42),Vector3.ZERO,"orb")
 for mesh in body.find_children("*","MeshInstance3D",true,false):
  for i in mesh.mesh.get_surface_count():
   var m=mesh.mesh.surface_get_material(i)
   if m and m.resource_name=="Livery":
    var l=m.duplicate()
    l.albedo_color=Color(c)
    mesh.set_surface_override_material(i,l)
 var jets=[]
 for side in [-1,1]:
  var j=w.part(r,"+#63e7ff",Vector3(side*.92,.19,-3.),Vector3(.38,.38,1.8),Vector3.ZERO,"orb")
  var flame=ShaderMaterial.new()
  flame.shader=preload("res://plume.gdshader")
  j.material_override=flame
  j.cast_shadow=0
  jets.append(j)
 var tag=w.text3(r,p.name,Vector3(0,3.7,0),1.34,c)
 tag.billboard=BaseMaterial3D.BILLBOARD_ENABLED
 tag.visibility_range_end=160
 tag.outline_size=9
 var data={"r":r,"jets":jets,"tag":tag}
 planes[p.id]=data
 return data
func explosion(e):
 if e.type in ["tag","shock"]:bursts.append([pt(e),0.])
func update(w,frame,p,dt):
 var pos=pt(p)
 var axis=Basis.from_euler(Vector3(-p.pitch,p.yaw,0.))
 var f=axis.z
 cockpit.visible=inside and not p.dead
 instruments.visible=cockpit.visible
 var fault=p.get("fault","")
 if cockpit.visible:
  instruments.text="%03d M/S     HDG %03d     ALT %+d     HULL %d"%[Vector3(p.vx,p.vy,p.vz).length(),posmod(roundi(rad_to_deg(p.yaw)),360),p.y,p.hp]
 var warning=""
 if p.get("formation"):warning="FORMATION   /   BOOST + REGEN"
 if fault:
  warning=fault+" DAMAGE"
  var d=w.level.air.get("service")
  if d:
   var v=pt(d)-pos
   var bearing=wrapf(atan2(v.x,v.z)-p.yaw,-PI,PI)
   warning+="   /   DECK %d M "%v.length()+("LEFT" if bearing>.24 else "RIGHT" if bearing<-.24 else "AHEAD")
   warning+="    SLOW BELOW 12" if v.length()<24 else "   DESCEND" if v.y< -6 else "   CLIMB" if v.y>6 else ""
 if p.get("service"):warning="REPAIR   /   %d%%"%(p.service*100/90)
 if p.get("warning"):warning="MISSILE   /   Q FLARES"
 annunciator.visible=not p.dead and warning!=""
 annunciator.text=warning
 var back=.18 if inside else -10.2
 var up=.57 if inside else 2.36
 var ideal=pos+f*back+axis.y*up
 if not inside:
  for rock in w.level.air.rocks:
   var center=Vector3(rock[0],rock[1],rock[2])
   var hit=Geometry3D.segment_intersects_sphere(pos,ideal,center,rock[3]+.6)
   if hit.size()>0:ideal=hit[0]
 w.cam.position=ideal
 w.cam.look_at(pos+f*87.,axis.y)
 w.cam.rotate_object_local(Vector3.BACK,-p.get("bank",0.)*.19)
 w.cam.fov=lerpf(w.cam.fov,83. if p.launch else 69.,1.-exp(-dt*9))
 bound=abs(p.x)>161 or abs(p.y)>55 or abs(p.z)>133
 for j in 3:
  beacons[j].visible=frame.respawns[j]<=frame.tick
  beacons[j].rotation.y=w.elapsed
 nearest={}
 var best=INF
 for q in frame.players:
  if q.dead or q.get("left"):continue
  var a=planes.get(q.id)
  if not a:a=plane(w,q)
  a.seen=w.frame_id
  var local=q.id==p.id
  var d=pt(q).distance_to(pos)
  if not local and d<best and (not p.has("faction") or p.faction!=q.faction):
   nearest=q
   best=d
  a.r.visible=not (local and (inside or w.cam.position.distance_to(pos)<4.))
  a.tag.visible=not local and w.cam.is_position_in_frustum(pt(q)+Vector3.UP*3.7) and visible_from(w,pos,pt(q))
  a.r.position=pt(q)
  a.r.rotation=Vector3(-q.pitch,q.yaw,q.bank+TAU*smoothstep(0.,.55,q.roll))
  if a.r.visible and w.quality and (q.get("launch") or absf(q.bank)>.4):
   for side in [-1,1]:
    var wingtip=pt(q)+a.r.basis*Vector3(side*2.65,.06,-1.68)
    var vapor=w.prop("vapor"+str(side)+q.id,"+#a3d7ed",wingtip,Vector3(.042,.042,6.6))
    vapor.position-=a.r.basis.z*3.2
    vapor.rotation=a.r.rotation
  for j in a.jets:
   var length=(6. if q.launch else 1.24+Vector3(q.vx,q.vy,q.vz).length()*.042)+.22*sin(w.elapsed*57.)
   j.material_override.set_shader_parameter("damaged",q.hp<=2)
   j.scale.z=length
   j.position.z=-2.46-length*.46
  if q.shield or q.guard or q.reflect:
   w.prop("barrier"+q.id,"+#78ffaf" if q.reflect else "+#58b2ff",pt(q),Vector3(8.2,.28,8.2),"filament").rotation=a.r.rotation
  if q.charge and not (local and inside):
   w.prop("coil"+q.id,"+#ff8c32",pt(q)+a.r.basis.z*3.51,Vector3.ONE*(.21+q.charge*.012))
 for id in planes.keys():
  var plane_data=planes[id]
  if plane_data.seen==w.frame_id:continue
  plane_data.r.visible=false
  if not frame.players.any(func(q):return q.id==id and not q.get("left")):
   plane_data.r.queue_free()
   planes.erase(id)
 for j in frame.bolts.size():
  var b=frame.bolts[j]
  var axis3=Vector3(b.dx,b.dy,b.dz)
  var c="+#ff5a24" if b.target else "+#52deff" if b.id==p.id else "+#ff508a"
  var bolt=w.prop("bolt"+str(j),c,pt(b),Vector3(.17*b.power,.17*b.power,3.36))
  bolt.rotation=Basis.looking_at(axis3,Vector3.RIGHT if abs(axis3.y)>.97 else Vector3.UP).get_euler()
 for j in range(bursts.size()-1,-1,-1):
  var e=bursts[j]
  e[1]+=dt*1.85
  if e[1]>=1:
   bursts.remove_at(j)
   continue
  w.prop("blast"+str(j),"+#ff9326",e[0],Vector3.ONE*(1.-e[1])*6.)
  for k in 12:
   var direction=Vector3(cos(k*2.4),sin(k*5.1),sin(k*2.4))
   w.prop("frag%d.%d"%[j,k],"+#ffe075",e[0]+direction*e[1]*11.,Vector3.ONE*(1.-e[1])*.8)
