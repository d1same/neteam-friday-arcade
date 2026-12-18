extends Node3D
const people=["marcus","sophia","arjun","mia","priya","james","aisha","kenji","olivia"]
const cyan="#42e9ed"
const gold="#ff822e"
const black="#131b23"
var cam=Camera3D.new()
var quality=1
var level
var game
var map_id
var night
var duration=0.0
var rng=RandomNumberGenerator.new()
var materials={}
var actors={}
var tracks=[]
var static_batches={}
var shapes={}
var hardware=[]
var displays={}
var sprites={}
var muzzle
var flash
var gun
var slide
var optic=0.0
var kick=0.0
var thunder=[]
var elapsed=0.0
var lamp
var ambient
var lights=[]
func group(parent,pos=Vector3.ZERO):
 var obj=Node3D.new()
 parent.add_child(obj)
 obj.position=pos
 return obj
func material(key):
 if materials.has(key):return materials[key]
 var m=StandardMaterial3D.new()
 var color=key
 var glow=key.begins_with("+")
 if glow:color=key.substr(1)
 if color.begins_with("#"):
  m.albedo_color=Color(color)
  m.metallic=.34
  m.roughness=.42
  if glow:
   m.emission_enabled=true
   m.emission=Color(color)
   m.emission_energy_multiplier=2.3
   m.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
 else:
  var parts=color.split(":")
  var name=parts[0]
  var path="res://art/"+name+".webp"
  if name in ["brick","retail"]:path="res://surfaces/"+name+".webp"
  if name=="logo":path="res://art/company.png"
  var tex=load(path)
  m.albedo_texture=tex
  m.texture_filter=BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
  if parts.size()>2:m.uv1_scale=Vector3(float(parts[1]),float(parts[2]),1)
  m.roughness=.63
  if name in ["facade","brick","retail","visor","logo"]:
   m.emission_enabled=true
   m.emission_texture=tex
   m.emission=Color.BLACK
   m.emission_energy_multiplier=(.64 if night else .16) if name!="logo" else .54
   m.roughness=.28 if name!="brick" else .68
   m.metallic=.32 if name=="facade" else .07
   if name=="logo":m.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
  if name in ["asphalt","deck","cement","cladding","basalt","freight","brick"]:
   m.roughness=.34 if name in ["deck","cladding"] or night else .59
   m.metallic=.19
   if quality>0:
    m.normal_enabled=true
    m.normal_texture=load("res://normal/"+name+".png")
    m.normal_scale=.83
    m.roughness_texture=tex
    m.roughness_texture_channel=BaseMaterial3D.TEXTURE_CHANNEL_GRAYSCALE
    m.roughness=1.0
 materials[key]=m
 return m
func shape(kind):
 if shapes.has(kind):return shapes[kind]
 var s
 match kind:
  "tube":
   s=CylinderMesh.new()
   s.height=1;s.top_radius=.5;s.bottom_radius=.5;s.radial_segments=16
  "orb":
   s=SphereMesh.new();s.radial_segments=16;s.rings=9
  "ring":
   s=TorusMesh.new();s.inner_radius=.448;s.outer_radius=.5;s.rings=36;s.ring_segments=8
  "panel":s=QuadMesh.new()
  _:s=BoxMesh.new()
 shapes[kind]=s
 return s
func part(parent,tint,pos,size,rot=Vector3.ZERO,kind="box"):
 var t=Transform3D(Basis.from_euler(rot).scaled_local(size),pos)
 if parent==self:
  var k=tint+"|"+kind
  if not static_batches.has(k):static_batches[k]=[]
  static_batches[k].append(t)
  return
 var o=MeshInstance3D.new()
 parent.add_child(o)
 o.mesh=shape(kind)
 o.material_override=material(tint)
 o.transform=t
 if tint.begins_with("+") or game=="orbit":o.cast_shadow=0
 return o
func bake():
 for k in static_batches:
  var bits=k.split("|")
  var a=static_batches[k]
  var mm=MultiMesh.new()
  mm.transform_format=MultiMesh.TRANSFORM_3D
  mm.mesh=shape(bits[1])
  mm.instance_count=a.size()
  for j in a.size():mm.set_instance_transform(j,a[j])
  var v=MultiMeshInstance3D.new()
  v.multimesh=mm
  v.material_override=material(bits[0])
  if bits[0].begins_with("+") or bits[1]=="panel" or game=="orbit" or bits[0] in ["facade","brick","retail"]:v.cast_shadow=0
  add_child(v)
 static_batches.clear()
func sign_at(pos,width,angle):
 part(self,"#eff4f6",pos,Vector3(width,width*.32,.1),Vector3(0,angle,0))
 part(self,"logo",pos+Vector3(sin(angle),0,cos(angle))*.06,Vector3(width*.81,width*.30,1),Vector3(0,angle,0),"panel")
func text3(parent,title,pos,size,color,angle=0.0):
 var label=Label3D.new()
 parent.add_child(label)
 label.position=pos
 label.rotation.y=angle
 label.font=load("res://art/barlow.woff2")
 label.font_size=80
 label.pixel_size=size/80
 label.outline_size=4
 label.text=title
 label.modulate=Color(color)
 return label
func build(data,info,q):
 quality=q
 game=info.game
 map_id=info.mapId
 rng.seed=map_id.hash()
 level=data.maps[game][map_id].duplicate(true)
 if game=="orbit":level.merge(level.sizes[clampi(int(info.seats)-1,0,8)],true)
 night=level.sky=="midnight" or game=="orbit"
 var e=Environment.new()
 ambient=e
 var sky=Sky.new()
 var pan=PanoramaSkyMaterial.new()
 pan.panorama=load("res://art/"+("skyline" if level.sky=="city" else level.sky)+".webp")
 sky.sky_material=pan
 sky.radiance_size=Sky.RADIANCE_SIZE_128 if q<2 else Sky.RADIANCE_SIZE_256
 e.background_mode=Environment.BG_SKY
 e.sky=sky
 e.sky_rotation.y=.72
 e.ambient_light_source=Environment.AMBIENT_SOURCE_SKY
 e.ambient_light_energy=1.35 if night else .77
 e.ambient_light_sky_contribution=.82
 e.ambient_light_color=Color("#8eb0f2")
 e.tonemap_mode=Environment.TONE_MAPPER_FILMIC
 e.tonemap_exposure=.97
 e.tonemap_white=5
 e.glow_enabled=q>0
 e.glow_intensity=.56
 e.glow_bloom=.045
 e.glow_hdr_threshold=1.08
 e.adjustment_enabled=true
 e.adjustment_contrast=1.08
 e.adjustment_saturation=1.1
 if game!="orbit":
  e.fog_enabled=true
  e.fog_density=.00135 if game=="pulse" else .00147
  e.fog_light_color=Color("#414674" if night else "#d8e4ef")
  e.fog_sky_affect=.09
  e.fog_sun_scatter=.31
 var w=WorldEnvironment.new()
 w.environment=e
 add_child(w)
 var sun=DirectionalLight3D.new()
 add_child(sun)
 sun.rotation_degrees=Vector3(-33,-53,0)
 sun.light_energy=1.06 if night else 1.82
 sun.light_color=Color("#a4c6ff" if night else "#ffe1bc")
 sun.shadow_enabled=game!="orbit"
 sun.shadow_bias=.045
 sun.shadow_normal_bias=.98
 sun.directional_shadow_max_distance=[28,59,94][q]
 sun.directional_shadow_mode=DirectionalLight3D.SHADOW_ORTHOGONAL if q==0 else DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
 sun.light_angular_distance=.38 if q==2 else 0
 cam.near=.021 if game=="pulse" else .16
 cam.far=610
 cam.fov=74
 add_child(cam)
 cam.current=true
 match game:
  "pulse":arena(data);carbine()
  "apex":circuit()
  "orbit":sector()
 bake()
func skyline(origin,angle,wide,high,style):
 var rot=Vector3(0,angle,0)
 var front=Vector3(sin(angle),0,cos(angle))
 var right=Vector3(cos(angle),0,-sin(angle))
 var floor_y=origin.y
 var floors=max(1,round(high/12.0))
 var key=style+":1:"+str(int(floors))
 part(self,key,origin+Vector3.UP*(high*.5+3.6),Vector3(wide,high,13),rot)
 part(self,"retail",origin+Vector3.UP*1.8,Vector3(wide,3.6,13.06),rot)
 for j in [0.0,3.6,3.84,high+3.61]:
  part(self,black,origin+Vector3.UP*j,Vector3(wide+.17,.22,13.55),rot)
 for s in [-1,1]:
  part(self,"#525661",origin+right*s*(wide*.5-.13)+Vector3.UP*(high*.5+1.8)+front*6.53,Vector3(.26,high+3.6,.48),rot)
  part(self,"cladding",origin+right*s*wide*.23+Vector3.UP*(high+4.33),Vector3(wide*.27,1.5,5),rot)
 for i in range(1,int(floors)):
  part(self,"#303844",origin+Vector3.UP*(high*i/floors+3.61)+front*6.52,Vector3(wide,.18,.26),rot)
 if style=="facade":
  part(self,"+"+("#ff9644" if not night else "#5edaff"),origin+Vector3.UP*3.46+front*6.57,Vector3(wide-.26,.042,.08),rot)
  for j in range(-2,3):
   part(self,"#32414f",origin+right*(wide*j/6.0)+Vector3.UP*(high*.5+3.6)+front*6.55,Vector3(.098,high,.36),rot)
func street_lamp(pos,yaw):
 var r=Vector3(0,yaw,0)
 var f=Vector3(sin(yaw),0,cos(yaw))
 part(self,black,pos+Vector3.UP*3,Vector3(.11,6,.11),r,"tube")
 part(self,"#343842",pos+Vector3.UP*.52,Vector3(.24,1.04,.24),r,"tube")
 part(self,black,pos+Vector3.UP*6+f*.83,Vector3(.16,.13,1.9),r)
 part(self,"+#fff0ca",pos+Vector3.UP*5.92+f*1.34,Vector3(.28,.06,.82),r)
func arena(data):
 var gap=level.get("gap",0)
 var dock=map_id=="port"
 var ice=map_id=="reactor"
 var hue=gold if dock else cyan
 var floor_mat="deck" if gap or ice else "asphalt" if dock else "cement"
 for s in [-1,1]:
  var depth=44.0-gap
  var mid=s*(gap+depth*.5)
  part(self,floor_mat+":12:"+str(int(depth/7)),Vector3(0,-.17,mid),Vector3(88,.34,depth))
  if gap:
   part(self,"facade:5:6",Vector3(0,-37,mid),Vector3(88,73.6,depth))
   for x in range(-44,45,4):part(self,black,Vector3(x,-35,s*(gap-.018)),Vector3(.27,70,.22))
   for n in range(1,16):
    part(self,black,Vector3(0,-n*4,s*(gap-.02)),Vector3(88,.34,.33))
   for j in range(-43,44):
    part(self,gold,Vector3(j,.014,s*(gap+.33)),Vector3(.54,.014,.47),Vector3(0,.6,0))
  else:
   for x in range(-43,44,3):
    part(self,"#d2c9a0",Vector3(x,.008,11*s),Vector3(1.5,.012,.112))
   for a in [0,PI/2]:
    var wall=Vector3(sin(a),0,cos(a))*s*44.21
    part(self,"cladding:12:1",wall+Vector3.UP*1.34,Vector3(88,2.68,.42),Vector3(0,a,0))
    part(self,"+"+hue,wall+Vector3.UP*2.54,Vector3(88,.055,.48),Vector3(0,a,0))
 for side in 4:
  var yaw=PI*.5*side
  var axis=Vector3(sin(yaw),0,cos(yaw))
  var lateral=Vector3(cos(yaw),0,-sin(yaw))
  for k in range(-5,6):
   var start=lateral*k*18-axis*(54 if not gap else 69)
   if gap:start.y=-36
   if dock and side%2==0:continue
   skyline(start,yaw,17.88,rng.randf_range(12,62) if not gap else rng.randf_range(30,86),"brick" if (k+side)%3==0 else "facade")
   if not gap and abs(k)<3:street_lamp(lateral*k*19-axis*44.7,yaw)
   if k%2==0:skyline(start-axis*26,yaw,26,rng.randf_range(62,119),"facade")
  if not gap:sign_at(-axis*43.92+Vector3.UP*1.45,6,yaw)
 for b in level.blocks:
  var bot=b[5] if b.size()>5 and b[5]!=null else 0
  var h=b[4]-bot
  var p=Vector3(b[0],bot+h*.5,b[1])
  var size=Vector3(b[2],h,b[3])
  if bot==0 and h>1:
   part(self,"#333942",Vector3(p.x,.006,p.z),Vector3(size.x+.24,.009,size.z+.24))
  var style=b[6] if b.size()>6 else ""
  var office=style=="office"
  var glass=style=="suite" or (h>=4 and not dock and not ice)
  var finish="facade:5:1" if office else "freight" if dock and h>2 else "brick" if glass and style=="base" else "retail" if glass else "cladding"
  if style in ["step","bridge"]:finish="deck"
  part(self,finish,p,size)
  if h<.8 or style=="step":continue
  var accent=gold if p.z>0 and gap else hue
  for j in [-1,1]:
   part(self,black,p+Vector3.UP*j*(h*.5-.115),size*Vector3(1,0,1)+Vector3(.07,.21,.07))
   part(self,"+"+accent,p+Vector3.UP*(h*.5-.245),Vector3(size.x+.093,.045,size.z+.093))
   for k in [-1,1]:
    part(self,"#3e4954",p+Vector3(j*(size.x*.5-.065),0,k*(size.z*.5-.065)),Vector3(.22,h,.22))
  if h>1.2 and size.x>2.4 and not glass and not dock:
   for z in [-1,1]:
    var f=p+Vector3(0,0,z*(size.z*.5+.015))
    for u in range(1,int(size.x/1.1)):
     part(self,"#454d53",f+Vector3(u*1.1-size.x*.5,0,0),Vector3(.034,h-.18,.05))
    part(self,"#091426",f+Vector3(-size.x*.29,.16,.035*z),Vector3(.91,.62,.083))
    for k in 5:part(self,"#5a6674",f+Vector3(-size.x*.29,k*.1-.027,.086*z),Vector3(.8,.046,.06),Vector3(.24*z,0,0))
    for k in [0,1]:part(self,gold,f+Vector3(size.x*.38-.16*k,0,.043*z),Vector3(.084,h-.38,.055))
  if h>3 and not office:
   for z in [-1,1]:
    var face=p+Vector3(0,h*.22,size.z*.503*z)
    part(self,black,face,Vector3(size.x*.89,.28,.087))
    part(self,"+#ffeac0",face+Vector3(0,-.09,.052*z),Vector3(size.x*.83,.027,.04))
  if office:
   var s=signf(-p.z)
   var a=0 if s==1 else PI
   sign_at(Vector3(0,6.3,s*-39.88),15,a)
   for x in [-28,0,28]:
    for k in [-1,1]:
     part(self,"cladding:1:2",Vector3(x+2.66*k,2.1,s*-39.81),Vector3(.51,4.21,.23))
     part(self,"+"+accent,Vector3(x+2.38*k,2.08,s*-39.74),Vector3(.047,4.16,.13))
    part(self,"freight",Vector3(x,1.71,s*-39.83),Vector3(4.7,3.43,.09))
    part(self,black,Vector3(x,3.77,s*-39.92),Vector3(6.12,7.48,.105))
    part(self,"+"+accent,Vector3(x,3.53,s*-39.79),Vector3(2.5,.49,2.5),Vector3(PI/2,0,0),"ring")
    text3(self,"0"+str(int(x/28+2))+"   /   TRANSIT",Vector3(x,6.26,s*-39.8),.58,"#eefaff",a)
  elif h>3 and size.x>4 and size.z>2 and (int(abs(p.x)+abs(p.z))%3==0):
   sign_at(p+Vector3(0,0,size.z*.5+.07),minf(size.x*.65,6),0)
 for pad in level.pads:
  var pos=Vector3(pad[0],.043,pad[1])
  part(self,black,pos,Vector3(4.46,.084,4.46),Vector3.ZERO,"tube")
  var band="+"+(gold if gap and pad[1]>0 else cyan)
  for radius in [4.16,3.63]:part(self,band,pos+Vector3.UP*.066,Vector3(radius,.34,radius),Vector3.ZERO,"ring")
  var yaw=atan2(-pos.x,-pos.z) if not gap else PI if pos.z>0 else 0
  for j in range(-1,2):
   for k in [-1,1]:
    part(self,band,pos+Basis(Vector3.UP,yaw)*Vector3(k*.46,.095,j*.68),Vector3(1.14,.038,.2),Vector3(0,yaw+k*.61,0))
  if gap:
   for k in [-1,1]:
    for j in 10:part(self,band,pos+Vector3(k*2.54,0,sign(pos.z)*(j*1.45-1)),Vector3(.088,.033,1.05))
func point(s,lane=0):
 var path=level.path
 var x=fposmod(s/level.length,1)*path.size()
 var i=floori(x)%path.size()
 var a=path[i]
 var b=path[(i+1)%path.size()]
 var yaw=lerp_angle(a[2],b[2],x-floor(x))
 return Vector3(lerpf(a[0],b[0],x-floor(x))-lane*cos(yaw),yaw,lerpf(a[1],b[1],x-floor(x))+lane*sin(yaw))
func road(s,lane=0,y=0):
 var p=point(s,lane)
 p.y=y
 return p
func band(a,b,y,h,tint,freq):
 var st=SurfaceTool.new()
 st.begin(Mesh.PRIMITIVE_TRIANGLES)
 var steps=840
 for j in steps+1:
  var u=float(j)/steps
  var s=level.length*u
  var x=road(s,a,y)
  var z=road(s,b,y+h)
  st.set_uv(Vector2(0,u*freq));st.add_vertex(x)
  st.set_uv(Vector2(1,u*freq));st.add_vertex(z)
  if j==0:continue
  var k=j*2
  for index in [k-2,k-1,k,k,k-1,k+1]:st.add_index(index)
 st.generate_normals()
 st.generate_tangents()
 var node=MeshInstance3D.new()
 node.mesh=st.commit()
 node.material_override=material(tint)
 node.material_override.cull_mode=BaseMaterial3D.CULL_DISABLED
 node.cast_shadow=0
 add_child(node)
func circuit():
 var L=level.length
 var ice=map_id=="pass"
 var tone=cyan if ice else "#ff449a" if night else gold
 band(-9,9,0,0,"asphalt:3:1",round(L/6.))
 for s in [-1,1]:
  band(9*s,15*s,-.02,0,"cement",107)
  band(8.15*s,8.3*s,.022,0,"#f5f5e1",1)
  band(9*s,9*s,0,.95,"cladding",int(L/5))
  band(9*s,9.5*s,.95,0,black,1)
  band(9.5*s,9.5*s,0,.95,"cement",90)
  for i in int(L/5):
   var d=i*5.
   var r=Vector3(0,point(d).y,0)
   part(self,"#ddd7be",road(d,s*3,.018),Vector3(.115,.023,2.37),r)
   part(self,("+"+tone) if i%3==0 else black,road(d,s*8.92,.7),Vector3(.116,.095,3.94),r)
   if i%6==0:street_lamp(road(d,s*10.4),r.y-s*PI*.5)
   if i%12==1:sign_at(road(d,s*9.12,1.91),6.5,r.y+s*PI*.5)
  for i in int(L/20):
   var d=i*20.
   var angle=point(d).y+s*PI*.5
   if not ice and (s==1 or night):
    skyline(road(d,s*22),angle,19.92,rng.randf_range(14,68) if night else rng.randf_range(9,24),"brick" if i%3==0 else "facade")
   elif ice:
    var u=road(d,s*32,-3)
    part(self,"basalt",u,Vector3(27,rng.randf_range(22,58),26),Vector3(.15,rng.randf(),-.14),"orb")
    part(self,"#e2ecf9",road(d,s*18,-2.26),Vector3(14,7,29),Vector3(0,angle+PI*.5,0),"orb")
    for n in 5:
     var pos=road(d+n*3,s*rng.randf_range(12.3,16.3))
     part(self,black,pos+Vector3.UP*1.54,Vector3(.29,3.1,.29))
     for h in 5:
      var rad=3.2-h*.53
      part(self,"#285353",pos+Vector3.UP*(2.62+h*1.2),Vector3(rad,2.42,rad),Vector3.ZERO,"orb")
      part(self,"#f4fdff",pos+Vector3.UP*(3.11+h*1.2),Vector3(rad*.95,1.74,rad*.95),Vector3.ZERO,"orb")
   else:
    var p=road(d,s*12.3)
    part(self,"#5a463a",p+Vector3.UP*4,Vector3(.39,8.8,.39),Vector3(0,0,.075),"tube")
    for j in 11:
     var yaw=j*2.4
     var b=Vector3(sin(yaw),0,cos(yaw))
     for k in 4:part(self,"#365938",p+Vector3(-.32,8.16+sin(k*.92)*.53-.2*k,0)+b*k*.82,Vector3(.72-.09*k,.12,1.23),Vector3(.43*k-.52,yaw,.18),"orb")
 if map_id=="coast":
  part(self,"#236384",Vector3(0,-4,0),Vector3(1270,.05,1270))
 for i in 4:
  var d=L*i/4
  var r=Vector3(0,point(d).y,0)
  for s in [-1,1]:
   part(self,black,road(d,s*9.6,3.76),Vector3(.8,7.52,.8),r)
   part(self,"+"+tone,road(d-.42,s*9.6,3.76),Vector3(.13,7.52,.08),r)
  part(self,black,road(d,0,6.86),Vector3(20,2.4,.67),r)
  sign_at(road(d-.42,0,6.86),7.8,r.y+PI)
  for s in [-1,1]:text3(self,("START" if i==0 else "SECTOR "+str(i)),road(d-.39,s*6.62,6.83),.78,tone,r.y+PI)
 for g in level.gates:
  for side in [-1,1]:
   var lane=g[1]+side*2.84
   part(self,"+"+cyan,road(g[0]*L,lane,1.87),Vector3(.18,3.76,.18))
  part(self,"+"+cyan,road(g[0]*L,g[1],3.8),Vector3(5.95,.19,.31),Vector3(0,point(g[0]*L).y,0))
 for strip in level.strips+level.slicks:
  var ice_strip=strip in level.slicks
  for i in 10:
   var d=strip[0]*L-5+i
   part(self,"#99defb" if ice_strip else "+"+cyan,road(d,strip[1],.033),Vector3(4.35,.037,.996 if ice_strip else .23),Vector3(0,point(d).y,0))
 for hazard in level.hazards:
  var d=hazard[0]*L
  var x=hazard[1]
  var block=group(self,road(d,x,.52))
  hardware.append([block,hazard])
  block.rotation.y=point(d).y
  part(block,black,Vector3.ZERO,Vector3(4.5,1.04,.76))
  for i in 9:
   part(block,"+#ff4415" if i%2==0 else "#fffdf4",Vector3((i-4)*.45,0,-.39),Vector3(.37,.86,.07),Vector3(0,0,-.39))
  if hazard[2]=="jump":
   part(self,"#e7a224",road(d-19,x,.16),Vector3(4.75,.17,5),Vector3(-.081,point(d-19).y,0))
   for i in 4:part(self,"+#ffcc00",road(d-21+i,x,.163+i*.08),Vector3(4.62,.038,.21),Vector3(0,point(d-19).y,0))
func sector():
 cam.projection=Camera3D.PROJECTION_ORTHOGONAL
 cam.size=40
 cam.rotation.x=-PI*.5
 ambient.background_mode=Environment.BG_COLOR
 ambient.background_color=Color("#040519")
 var back=part(cam,level.sky,Vector3(0,0,-127),Vector3(145,81,1),Vector3(0,0,PI if map_id=="eye" else 0.0),"panel")
 displays.stars=back
 if map_id=="eye":
  for i in 6:
   part(self,"+#ef6429" if i%2 else "#3c4c69",Vector3(0,-15-i*.3,0),Vector3.ONE*(24+i*3.3),Vector3(.74,0,-.19),"ring")
 elif map_id=="channel":
  for s in [-1,1]:
   for i in 29:
    var pos=Vector3((i-14)*5,-9,s*level.halfZ*.51)
    part(self,"cladding",pos,Vector3(4.84,1.21,1.55))
    part(self,"+#5dbbeb",pos+Vector3(0,.67,.59*s),Vector3(4.25,.071,.125))
    for k in 4:part(self,"#214477",pos+Vector3((k-1.5)*1.14,.09,s*3.86),Vector3(1.051,.12,5.76),Vector3(.17,0,.23))
 back.material_override.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
 for i in 650:
  var f=rng.randf_range(.022,.095)
  part(self,"+#abbade",Vector3(rng.randf_range(-146,146),rng.randf_range(-39,-11),rng.randf_range(-86,86)),Vector3.ONE*f)
 for r in level.rocks:
  var pos=Vector3(r[0],0,r[1])
  for j in 6:
   var a=j*TAU/5
   var center=pos if j==0 else pos+Vector3(cos(a),.17,sin(a))*r[2]*.61
   part(self,"basalt",center,Vector3(1,.8,1)*r[2]*(1.91 if j==0 else .82),Vector3(rng.randf(),a,.5),"orb")
 # A second layer below the playable plane creates parallax when thrusting.
 for i in 86:
  var pos=Vector3(rng.randf_range(-143,143),rng.randf_range(-68,-33),rng.randf_range(-92,92))
  var rock_size=rng.randf_range(.19,1.3)
  part(self,"basalt",pos,Vector3(rock_size,.64*rock_size,.82*rock_size),Vector3(1,rng.randf()*TAU,2),"orb")
 var tone=cyan if map_id=="channel" else "#ff725c" if map_id=="eye" else "#a4a3ff"
 for s in [-1,1]:
  part(self,"+"+tone,Vector3(0,-.36,s*level.halfZ),Vector3(2*level.halfX,.14,.12))
  part(self,"+"+tone,Vector3(s*level.halfX,-.36,0),Vector3(.12,.14,2*level.halfZ))
  var center=Vector3(s*level.halfX,-1.9,0)
  part(self,"cladding",center,Vector3(7,.67,3))
  part(self,"+"+tone,center,Vector3(9,1,9),Vector3.ZERO,"ring")
  for i in range(-10,11):
   if abs(i)>1:
    part(self,"#2f507b",center+Vector3(0,0,i*1.68),Vector3(4.73,.45,1.59))
    part(self,"#acbed9",center+Vector3(0,.25,i*1.68),Vector3(.18,.23,1.59))
  var notice=text3(self,"NETEAM SOLUTIONS",center+Vector3.UP*.42,.61,"#ecfcff")
  notice.rotation.x=-PI/2
 for i in level.pickups.size():
  var p=level.pickups[i]
  var mark=group(self,Vector3(p.x,0,p.z))
  hardware.append(mark)
  var c=["#26ff97","#45baff","#ff31fc"][i]
  part(mark,"+"+c,Vector3.ZERO,Vector3(3.63,1,3.63),Vector3.ZERO,"ring")
  var label=text3(mark,["+","◇","ϟ"][i],Vector3(0,.48,0),1.74,c)
  label.rotation.x=-PI/2
func ship(root,c):
 for s in [-1,1]:
  var jet=Vector3(.59*s,0,-.41)
  part(root,c,Vector3(s*.67,0,-.06),Vector3(.48,.145,2.16),Vector3(0,-s*.71,0))
  part(root,"#e7e9e2",jet,Vector3(.38,.37,1.46),Vector3(0,-s*.21,0),"orb")
  part(root,black,jet+Vector3(.105*s,.1,-.37),Vector3(.31,.3,.45))
  part(root,"+"+cyan,jet+Vector3(.105*s,.06,-.72),Vector3(.18,.18,.86),Vector3.ZERO,"orb")
  part(root,"+"+c,Vector3(s*1.16,.12,-.7),Vector3(.09,.13,.69))
  for j in 4:part(root,black,Vector3(s*.58,.21,-.2+j*.094),Vector3(.21,.042,.04))
 part(root,c,Vector3(0,.06,.19),Vector3(.7,.47,2.67),Vector3.ZERO,"orb")
 part(root,"#102233",Vector3(0,.28,.39),Vector3(.46,.32,1.14),Vector3.ZERO,"orb")
 part(root,"+#b2fffe",Vector3(0,.42,.42),Vector3(.14,.053,.64),Vector3.ZERO,"orb")
func carbine():
 gun=group(cam)
 slide=group(gun)
 var ivory="#e9e3d7"
 var steel="#72818f"
 var light="+"+cyan
 var rx=Vector3(PI/2,0,0)
 part(gun,black,Vector3(0,-.02,-.06),Vector3(.164,.176,.58))
 part(gun,"#384452",Vector3(0,.034,-.27),Vector3(.137,.094,.46))
 part(slide,black,Vector3(0,.018,-.54),Vector3(.108,.394,.108),rx,"tube")
 part(slide,light,Vector3(0,.018,-.635),Vector3(.086,.249,.086),rx,"tube")
 for i in 11:
  var z=-.317-i*.034
  part(slide,steel if i%3 else black,Vector3(0,.028,z),Vector3(.123,.021,.123),rx,"tube")
 for i in 9:part(gun,"#455361",Vector3(0,.085,.143-i*.027),Vector3(.117,.019,.017))
 for s in [-1,1]:
  var angle=Vector3(0,0,-s*.14)
  part(gun,ivory,Vector3(s*.08,.006,.013),Vector3(.052,.153,.397),angle)
  part(gun,"#135784",Vector3(s*.082,.008,.114),Vector3(.056,.155,.053),angle)
  part(gun,gold,Vector3(s*.082,.008,.079),Vector3(.057,.155,.009),angle)
  part(gun,"visor",Vector3(s*.107,.013,-.036),Vector3(.007,.11,.194),angle)
  part(gun,light,Vector3(s*.107,.049,-.042),Vector3(.016,.01,.127),angle)
  part(gun,steel,Vector3(s*.069,.028,-.328),Vector3(.051,.095,.27),angle)
  part(slide,ivory,Vector3(s*.068,.023,-.53),Vector3(.058,.115,.3),angle)
  part(slide,light,Vector3(s*.064,.081,-.53),Vector3(.013,.008,.25))
  part(slide,black,Vector3(s*.067,.032,-.665),Vector3(.071,.121,.052),angle)
  part(slide,gold,Vector3(s*.067,.032,-.648),Vector3(.072,.121,.008),angle)
  for j in 6:
   part(gun,black,Vector3(s*.073,.085,.049-j*.033),Vector3(.031,.006,.018),Vector3(0,s*.18,0))
  for z in [-.154,.181]:
   part(gun,black,Vector3(s*.075,.084,z),Vector3(.019,.006,.019),Vector3.ZERO,"tube")
   part(gun,steel,Vector3(s*.075,.088,z),Vector3(.011,.005,.011),Vector3.ZERO,"tube")
  part(gun,black,Vector3(s*.052,.131,-.091),Vector3(.019,.087,.041),Vector3(0,0,s*.095))
  part(gun,light,Vector3(s*.053,.111,-.069),Vector3(.006,.016,.005))
 part(gun,black,Vector3(0,.177,-.091),Vector3(.114,.015,.042))
 part(gun,ivory,Vector3(0,.187,-.091),Vector3(.113,.006,.042))
 part(gun,black,Vector3(0,.019,.221),Vector3(.204,.14,.035),Vector3(-.52,0,0))
 part(gun,"visor",Vector3(0,.031,.241),Vector3(.188,.119,1),Vector3(-.52,0,0),"panel")
 for i in 10:lights.append(part(gun,light,Vector3((i-4.5)*.017,-.008,.271),Vector3(.013,.01,.004),Vector3(-.52,0,0)))
 for s in [-1,1]:
  for j in 8:
   part(gun,"#48505a",Vector3(.097*s,.042,.136+j*.009),Vector3(.018,.063,.004),Vector3(-.12,0,-s*.14))
  part(gun,"#262d37",Vector3(.087*s,.021,.2),Vector3(.034,.098,.084),Vector3(-.28,0,-s*.14))
  for j in 4:
   part(gun,light if j==0 else steel,Vector3(.103*s,.038-j*.014,.209),Vector3(.01,.007,.041))
  part(gun,"#1c2530",Vector3(.094*s,-.002,.233),Vector3(.029,.109,.057),Vector3(-.36,0,-s*.18))
 var glove=group(gun,Vector3(-.121,-.103,-.291))
 glove.rotation.z=-.85
 part(glove,"#21272e",Vector3.ZERO,Vector3(.144,.192,.195),Vector3.ZERO,"orb")
 part(glove,"#26374c",Vector3(0,-.23,0),Vector3(.178,.55,.185),Vector3.ZERO,"tube")
 for j in range(2,9):
  part(glove,"#20293b",Vector3(0,-.121-j*.036,0),Vector3(.186,.041,.191),Vector3(.02*j,0,-.046),"tube")
 for i in 4:part(glove,black,Vector3(-.014,.076,-.068+i*.048),Vector3(.123,.132,.053),Vector3.ZERO,"orb")
 for j in 4:part(glove,gold if j==1 else black,Vector3(0,-.081-j*.016,0),Vector3(.191,.014,.192),Vector3.ZERO,"tube")
 part(glove,black,Vector3(-.048,.124,.058),Vector3(.071,.171,.061),Vector3(0,0,-.31),"orb")
 muzzle=group(slide,Vector3(0,.027,-.761))
 flash=part(muzzle,"+#dcffff",Vector3.ZERO,Vector3(.102,.104,.36),Vector3.ZERO,"orb")
 lamp=OmniLight3D.new()
 muzzle.add_child(lamp)
 lamp.light_color=Color(cyan)
 lamp.omni_range=3
 for x in gun.find_children("*","MeshInstance3D",true,false):x.cast_shadow=0
 gun.scale=Vector3.ONE*.17
func tint(p):
 if p.has("team"):return [cyan,gold][int(p.team)]
 return ["#79ee82","#54c4eb","#ff871c","#ba83ff","#ff4270","#508bff","#ffe55b","#14e3cc","#fa5d38"][int(p.avatar)%9]
func actor(p):
 var root=group(self)
 var c=tint(p)
 var a={"root":root,"glow":[],"animation":null,"tag":null}
 actors[p.id]=a
 if game=="pulse":
  var model=load("res://models/"+people[int(p.avatar)%9]+".glb").instantiate()
  root.add_child(model)
  var player=model.find_children("*","AnimationPlayer",true,false)[0]
  player.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
  a.animation=player
  a.skeleton=model.find_children("*","Skeleton3D",true,false)[0]
  for anim in ["Walk","Idle"]:
   var clip=player.get_animation(anim)
   clip.loop_mode=Animation.LOOP_LINEAR
   for n in clip.get_track_count():
    if clip.track_get_type(n)==Animation.TYPE_POSITION_3D and "Hips" in str(clip.track_get_path(n)):
     var base=clip.track_get_key_value(n,0)
     for j in clip.track_get_key_count(n):
      var v=clip.track_get_key_value(n,j)
      v.x=base.x;v.z=base.z;clip.track_set_key_value(n,j,v)
  var top=group(root,Vector3(0,1.31,0))
  a.top=top
  part(top,black,Vector3(0,-.066,-.16),Vector3(.237,.308,.105))
  part(top,"+"+c,Vector3(0,-.046,-.222),Vector3(.198,.044,.017))
  part(top,"+"+c,Vector3(0,.017,.171),Vector3(.17,.036,.016))
  var rifle=group(root,Vector3(-.161,1.296,.159))
  a.rifle=rifle
  for j in 3:part(rifle,black,Vector3(0,.015,.36+j*.043),Vector3(.108,.152,.023))
  part(rifle,black,Vector3(0,0,.196),Vector3(.091,.117,.682))
  part(rifle,"#e4edf5",Vector3(0,.012,.26),Vector3(.098,.096,.404))
  part(rifle,"+"+c,Vector3(0,.066,.268),Vector3(.067,.018,.29))
  part(rifle,"+"+c,Vector3(0,0,.529),Vector3(.095,.076,.08),Vector3(PI/2,0,0),"tube")
  a.cable=part(group(self),"+"+gold,Vector3.ZERO,Vector3.ONE)
 elif game=="apex":
  var car=load("res://models/car.glb").instantiate()
  root.add_child(car)
  car.position.z=-.23
  for obj in car.find_children("*","MeshInstance3D",true,false):
   obj.lod_bias=.65
   for i in obj.mesh.get_surface_count():
    var mat=obj.mesh.surface_get_material(i)
    if mat and "Paint 1" in mat.resource_name:
     var paint=mat.duplicate()
     paint.albedo_color=Color(c)
     paint.metallic=.63
     paint.roughness=.21
     obj.set_surface_override_material(i,paint)
  for s in [-1,1]:
   part(root,black,Vector3(s*.727,1.04,-1.87),Vector3(.049,.29,.12))
   var jet=part(root,"+"+cyan,Vector3(s*.574,.332,-2.51),Vector3(.141,.122,.97),Vector3.ZERO,"orb")
   a.glow.append(jet)
  part(root,black,Vector3(0,1.2,-1.89),Vector3(2.05,.067,.364))
  text3(root,"NETEAM   SOLUTIONS",Vector3(0,1.24,-1.909),.132,"#f7fcff",PI).rotation=Vector3(-PI/2,0,PI)
  part(root,"+#ff210b",Vector3(0,.907,-1.98),Vector3(1.48,.039,.044))
  part(root,black,Vector3(0,.56,-2.151),Vector3(.61,.182,.043))
  text3(root,"NS   /   0"+str(int(p.avatar)+1),Vector3(0,.56,-2.179),.129,"#ffc631",PI)
 else:
  ship(root,c)
  a.jet=[]
  for s in [-1,1]:a.jet.append(part(root,"+#4bcaff",Vector3(s*.73,.081,-1.46),Vector3(.17,.18,1),Vector3.ZERO,"orb"))
  a.shield=part(root,"+"+cyan,Vector3.ZERO,Vector3(3.52,.68,3.52),Vector3.ZERO,"ring")
  a.charge=part(root,"+"+gold,Vector3(0,.4,1.61),Vector3.ONE,Vector3.ZERO,"orb")
 if game=="apex":
  var lamp_glow=part(root,"+#ff1804",Vector3(0,.885,-2.068),Vector3(1.54,.047,.045))
  a.stop=lamp_glow
 var tag=text3(root,p.name,Vector3(0,2.19,0),.25,c)
 tag.billboard=BaseMaterial3D.BILLBOARD_ENABLED
 tag.outline_size=12
 tag.visibility_range_end=55
 if game=="orbit":
  tag.position=Vector3(0,2,2.44)
  tag.pixel_size=.01
  tag.visibility_range_end=0
 a.tag=tag
 return a
func pose(a,p,dt):
 var speed=Vector2(p.vx,p.vz).length()
 var anim="Walk" if speed>.8 else "Idle"
 if a.animation.current_animation!=anim:a.animation.play(anim,.16)
 a.animation.advance(dt*(clampf(speed*.32,.8,2.45) if anim=="Walk" else 1))
 var sk=a.skeleton
 a.rifle.rotation.x=-p.pitch*.88-maxf(0,p.cool-.44)*.62
 a.rifle.position.z=.16-maxf(0,p.cool-.445)*.39
 for sign in [-1,1]:
  var prefix="mixamorig_"+("Left" if sign>0 else "Right")
  for joint in ["Arm","ForeArm"]:
   var idx=sk.find_bone(prefix+joint)
   var child=sk.find_bone(prefix+("ForeArm" if joint=="Arm" else "Hand"))
   if idx<0 or child<0:continue
   var tr=sk.get_bone_global_pose(idx)
   var orig=(sk.get_bone_global_pose(child).origin-tr.origin).normalized()
   var target=Vector3(sign*.27,1.135,.145) if joint=="Arm" else a.rifle.position+a.rifle.basis*Vector3(0,-.047,.294 if sign>0 else .075)
   var dir=(sk.to_local(a.root.to_global(target))-tr.origin).normalized()
   tr.basis=Basis(Quaternion(orig,dir))*tr.basis
   sk.set_bone_global_pose(idx,tr)
func line_between(o,start,end,width):
 var diff=end-start
 if diff.length()<.01:return
 var up=Vector3.RIGHT if abs(diff.normalized().y)>.99 else Vector3.UP
 o.global_transform=Transform3D(Basis.looking_at(diff.normalized(),up).scaled_local(Vector3(width,width,diff.length())),(start+end)*.5)
func beam(e,local):
 if local:kick=1.0
 var start=muzzle.global_position if local else Vector3(e.from[0],e.from[1],e.from[2])
 var end=Vector3(e.to[0],e.to[1],e.to[2])
 var holder=group(self)
 var color="+"+(cyan if local else "#ff3925")
 var line=part(holder,color,Vector3.ZERO,Vector3.ONE)
 line_between(line,start,end,.014 if local else .035)
 for j in 7:
  var v=Vector3(randf()-.5,randf()-.5,randf()-.5)
  var dot=part(holder,color,end,Vector3(.026,.026,.139))
  dot.look_at(end+v)
  dot.create_tween().tween_property(dot,"position",end+v*.96,.164)
 holder.create_tween().tween_callback(holder.queue_free).set_delay(.155)
func prop(key,color,pos,size,kind="orb"):
 var o=sprites.get(key)
 if not o:
  o=part(group(self),color,pos,size,Vector3.ZERO,kind)
  sprites[key]=o
 o.material_override=material(color)
 o.position=pos
 o.scale=size
 o.visible=true
 return o
func update_frame(frame,p,dt,aim):
 elapsed+=dt
 var pos=Vector3(p.x,p.y,p.z)
 var me=p.id
 if game=="pulse":
  cam.position=pos+Vector3.UP*1.57
  cam.rotation=Vector3(p.pitch,p.yaw+PI,0)
  optic=lerpf(optic,1.0 if aim else 0.0,1-exp(-dt*17))
  cam.fov=lerpf(76,45,optic)
  kick=maxf(0,kick-dt*6.4)
  var run=minf(1,Vector2(p.vx,p.vz).length()/11)
  gun.visible=not p.dead
  gun.position=Vector3(.327+sin(elapsed*7)*run*.012,-.289+sin(elapsed*14)*run*.009+sin(elapsed*2.1)*.004,-.696).lerp(Vector3(0,-.135,-.51),optic)*.17
  gun.position.z+=kick*.011
  gun.rotation=Vector3(.06*(1-optic)+kick*kick*.114,.13*(1-optic),(.062+(.31 if p.get("hook") else 0))*(1-optic))
  slide.position.z=kick*.12
  flash.visible=kick>.48
  lamp.light_energy=kick*kick*3.1
  for i in lights.size():lights[i].visible=i<10*(1-p.cool/.57)
 elif game=="apex":
  var rear=road(p.s-7.15,p.lane*.85,2.64+p.y*.78)
  cam.position=rear
  cam.look_at(road(p.s+8,p.lane*.75,.52+p.y*.43))
  cam.rotate_object_local(Vector3.BACK,-p.side*.002)
  cam.fov=lerpf(cam.fov,59+p.speed*.144+(7 if p.turbo else 0),minf(1,dt*6))
  for pair in hardware:
   var g=pair[1]
   if g[2]=="sweep":pair[0].position=road(g[0]*level.length,4.85*sin(maxf(0,frame.tick)/60*1.02+g[0]*19),.52)
 else:
  var w=cam.size*.5*get_viewport().get_visible_rect().size.aspect()
  cam.position=Vector3(clampf(p.x,-maxf(0,level.halfX-w*.53),maxf(0,level.halfX-w*.53)),44,clampf(p.z,-level.halfZ+12,level.halfZ-12))
  displays.stars.position=Vector3(-cam.position.x*.105,cam.position.z*.105,-127)
  for i in hardware.size():hardware[i].visible=frame.respawns[i]<=frame.tick
 for o in sprites.values():o.visible=false
 for a in actors.values():
  a.root.visible=false
  if a.has("cable"):a.cable.visible=false
 for q in frame.players:
  if q.get("left") or q.dead:continue
  if q.id==me and game=="pulse" and not q.get("hook"):continue
  var a=actors.get(q.id)
  if a==null:a=actor(q)
  var r=a.root
  r.position=Vector3(q.x,q.y,q.z)
  r.rotation.y=q.yaw
  r.visible=true
  a.tag.visible=q.id!=me
  if game=="pulse":
   r.visible=q.id!=me
   if r.visible:pose(a,q,dt)
   if q.get("hook"):
    var v=q.hook
    var start=muzzle.global_position if q.id==me else r.position+Vector3.UP*1.33
    var end=Vector3(v[0],v[1],v[2])
    a.cable.visible=true
    line_between(a.cable,start,end,.024)
    prop("hook"+q.id,"+"+gold,end,Vector3.ONE*.39)
    prop("pulse"+q.id,"+#ffffff",start.lerp(end,fmod(elapsed*1.86,1)),Vector3.ONE*.094)
  elif game=="apex":
   var a0=point(q.s,q.lane)
   r.position=Vector3(a0.x,q.y+.04,a0.z)
   r.rotation=Vector3(.038 if q.get("brake") else -.023 if q.turbo else 0,a0.y-q.side*.011,q.side*.003)
   r.visible=(q.id==me or (q.s>p.s-3.3 and r.position.distance_to(cam.position)>4.6 and r.position.distance_to(cam.position)<135))
   a.stop.visible=bool(q.brake)
   for jet in a.glow:jet.visible=bool(q.turbo)
  else:
   r.rotation.z=clampf((q.vx*cos(q.yaw)-q.vz*sin(q.yaw))*.039,-.5,.5)
   r.position.y+=.11*sin(elapsed*4.1+q.avatar)
   for jet in a.jet:
    jet.scale.z=.42+Vector2(q.vx,q.vz).length()*.059+sin(elapsed*36)*.085
    jet.position.z=-1.13-jet.scale.z*.5
   a.shield.visible=q.shield>0 or q.guard>0
   a.charge.visible=q.charge>0
   a.charge.scale=Vector3.ONE*(.17+q.charge*.012)
 if game=="orbit":
  for i in frame.cores.size():
   var core=frame.cores[i]
   var c=Vector3(core.x,.45,core.z)
   prop("core"+str(i),"+"+gold,c,Vector3.ONE*.87,"box").rotation=Vector3(.65,elapsed*1.8,.6)
   prop("halo"+str(i),"+#ffdb52",c,Vector3.ONE*1.53,"ring")
  for i in frame.bolts.size():
   var b=frame.bolts[i]
   prop("b"+str(i),"+"+(cyan if b.power>1 else "#ef51ff"),Vector3(b.x,.36,b.z),Vector3(.24*b.power,.2,1.42*b.power)).rotation.y=atan2(b.vx,b.vz)
 if frame.get("team") and frame.team.get("flags"):
  for j in 2:
   var f=frame.team.flags[j]
   var c="+"+[cyan,gold][j]
   var v=Vector3(f.x,f.y+.06,f.z)
   prop("base"+str(j),c,Vector3(f.homeX,.1,f.homeZ),Vector3(4,.55,4),"ring")
   if f.carrier and actors.has(f.carrier):v=actors[f.carrier].root.position+Vector3.UP*1.86
   if f.carrier==me and game=="pulse":continue
   prop("pole"+str(j),c,v+Vector3.UP,Vector3(.067,2.46,.067),"tube")
   prop("flag"+str(j),c,v+Vector3(.51,1.88,0),Vector3(1,.72,.09) if game=="pulse" else Vector3(1.7,.22,1.4),"box")
