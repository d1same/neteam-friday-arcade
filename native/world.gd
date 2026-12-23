extends Node3D
const people=["marcus","sophia","arjun","mia","priya","james","aisha","kenji","olivia"]
const cyan="#42e9ed"
const gold="#ff822e"
const black="#131b23"
var cam=Camera3D.new()
var quality=1
var level
var game
var clash=false
var season=preload("res://season.gd").new()
var mode=""
var variant=false
var roam=false
var wings=false
var district=preload("res://district.gd").new()
var expansion=preload("res://expansion.gd").new()
var sky_duel=preload("res://sky_duel.gd").new()
const effects=preload("res://arcade.gd")
var arcade=effects.new()
var campus=preload("res://campus.gd").new()
var map_id
var night
var duration=0.0
var rng=RandomNumberGenerator.new()
var materials={}
var actors={}
var tracks=[]
var static_batches={}
var shapes={}
var curves=preload("res://curves.gd").new()
var hardware=[]
var displays={}
var sprites={}
var prop_root
var frame_id=0
var active_props={}
var muzzle
var flash
var gun
var optic=0.0
var elapsed=0.0
var lamp
var ambient
var details=true
var shadows=true
var wet=true
var sun
var seven=preload("res://seven.gd").new()
var eight_games=preload("res://eight_games.gd").new()
var architecture=preload("res://architecture.gd").new()
var optics=preload("res://optics.gd").new()
var library=preload("res://detail_pack.gd").new()
var hd_pack=false
var hd_ready=false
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
   if quality>0 or hd_ready:
    m.normal_enabled=true
    m.normal_texture=library.texture("surfaces/"+name+".png")
    if not m.normal_texture:m.normal_texture=load("res://normal/"+name+".png")
    m.normal_scale=.97
    m.roughness_texture=library.texture("surfaces/"+name+"-rough.png")
    if not m.roughness_texture:m.roughness_texture=load("res://normal/"+name+"-rough.png")
    m.roughness_texture_channel=BaseMaterial3D.TEXTURE_CHANNEL_GRAYSCALE
    m.roughness=1.0
   if wet and quality>0 and map_id in ["rainway","manhattan","cyber","after","treasury"]:
    m.roughness=.55
    m.metallic=.31
 materials[key]=m
 return m
func shape(kind):
 if shapes.has(kind):return shapes[kind]
 var s
 match kind:
  "tube":
   s=CylinderMesh.new()
   s.rings=0 # Straight sides need no intermediate edge loops.
   s.height=1;s.top_radius=.5;s.bottom_radius=.5;s.radial_segments=12 if quality==0 else 28
  "bluff":
   var sphere=SphereMesh.new()
   sphere.radial_segments=10 if quality==0 else 16;sphere.rings=6 if quality==0 else 10
   var arrays=sphere.get_mesh_arrays()
   var vertices=arrays[Mesh.ARRAY_VERTEX]
   var noise=FastNoiseLite.new()
   noise.frequency=3.7
   for j in vertices.size():
    var v=vertices[j]
    var t=1.+.48*noise.get_noise_3dv(v)
    vertices[j]=Vector3(v.x*t,v.y*(1.15+noise.get_noise_3dv(v)*.28),v.z*t)
   arrays[Mesh.ARRAY_VERTEX]=vertices
   var src=ArrayMesh.new()
   src.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays)
   var normals=SurfaceTool.new()
   normals.create_from(src,0)
   normals.generate_normals()
   s=normals.commit()
  "orb":
   s=SphereMesh.new();s.radial_segments=10 if quality==0 else 16;s.rings=5 if quality==0 else 9
  "ring","filament":
   s=TorusMesh.new();s.inner_radius=.487 if kind=="filament" else .448;s.outer_radius=.5;s.rings=24 if quality==0 else 36;s.ring_segments=5 if quality==0 else 8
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
  var base_mat=bits[0].get_slice(":",0)
  if quality==0 or bits[0].begins_with("+") or bits[1]=="panel" or game=="orbit" or base_mat in ["facade","brick","retail","asphalt","deck","cement"]:v.cast_shadow=0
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
 hd_ready=hd_pack and library.mount()
 game=info.game
 tactical=info.get("title")=="breach"
 clash=info.get("mode")=="clash"
 mode=info.get("mode","solo")
 var family=data.modes[game][mode].get("family","")
 variant=family!="" and mode!="wings"
 roam=mode=="roam" or family=="road"
 wings=family=="air"
 map_id=info.mapId
 rng.seed=map_id.hash()
 level=data.maps[game][map_id].duplicate(true)
 if tactical:level.pads=[];barrels=data.firearms
 if game=="orbit":level.merge(level.sizes[clampi(int(info.seats)-1,0,8)],true)
 if info.get("air"):level.air=info.air
 night=level.sky in ["midnight","orbital"] or game=="orbit" and not level.get("airOnly")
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
 e.glow_enabled=details and q>0
 e.glow_intensity=.56
 e.glow_bloom=.045
 e.glow_hdr_threshold=1.08
 e.adjustment_enabled=q>0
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
 sun=DirectionalLight3D.new()
 add_child(sun)
 sun.rotation_degrees=Vector3(-33,-53,0)
 sun.light_energy=1.06 if night else 1.82
 sun.light_color=Color("#a4c6ff" if night else "#ffe1bc")
 sun.shadow_enabled=shadows and game!="orbit"
 sun.shadow_bias=.045
 sun.shadow_normal_bias=.98
 sun.directional_shadow_max_distance=[28,59,94,130][q]
 sun.directional_shadow_mode=DirectionalLight3D.SHADOW_ORTHOGONAL if q<=1 else DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
 sun.light_angular_distance=.38 if q==2 else 0
 cam.near=.021 if game=="pulse" else .16
 cam.far=610
 cam.fov=74
 add_child(cam)
 cam.current=true
 match game:
  "pulse":arena(data);carbine()
  "apex":
   district.build(self,roam)
   if not roam:circuit()
  "orbit":
   if wings:sky_duel.build(self)
   else:sector()
 season.build(self)
 expansion.build(self,info)
 seven.build(self,info)
 eight_games.build(self,info)
 if game=="pulse":architecture.build(self)
 curves.finish(self)
 bake()
func skyline(origin,angle,wide,high,style):
 var rot=Vector3(0,angle,0)
 var front=Vector3(sin(angle),0,cos(angle))
 var right=Vector3(cos(angle),0,-sin(angle))
 if quality==0:
  # Distant facades share a few materials and skip per-floor geometry.
  var tower=wide>=25 and int(absf(origin.x+origin.z))%3!=0
  var key=style+":2:"+str(2 if high<44. else 5 if high<88. else 8)
  part(self,key,origin+Vector3.UP*(high*.5+1.8),Vector3(wide,high+3.6,wide if tower else 13.),rot,"tube" if tower else "box")
  part(self,black,origin+Vector3.UP*(high+3.7),Vector3(wide+.15,.48,wide+.15 if tower else 13.2),rot,"tube" if tower else "box")
  part(self,"retail",origin+Vector3.UP*1.8,Vector3(wide,3.6,13.06),rot)
  return
 if wide>=25 and int(absf(origin.x+origin.z))%3!=0 or (wide<19 and int(absf(origin.x-origin.z))%5==1):
  curves.tower(self,origin,wide*.94,high+3.6)
  return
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
 if map_id in ["hq","after"]:campus.build(self)
 if level.get("glass"):campus.glass(self)
 var gap=level.get("gap",0)
 var dock=map_id in ["port","warehouse"]
 var ice=map_id=="reactor"
 var hue=gold if dock else cyan
 var floor_mat="deck" if gap or ice or map_id in ["hq","after"] else "asphalt" if dock else "cement"
 for s in [-1,1]:
  var depth=44.0-gap
  var mid=s*(gap+depth*.5)
  if map_id=="highrise":continue
  if map_id in ["treasury","floor"]:floor_mat="deck"
  part(self,floor_mat+":12:"+str(int(depth/7)),Vector3(0,-.17,mid),Vector3(88,.34,depth))
  if gap:
   part(self,"facade:5:6",Vector3(0,-37,mid),Vector3(88,73.6,depth))
   for x in range(-44,45,4):part(self,black,Vector3(x,-35,s*(gap-.018)),Vector3(.27,70,.22))
   for n in range(1,16):
    part(self,black,Vector3(0,-n*4,s*(gap-.02)),Vector3(88,.34,.33))
   for j in range(-43,44):
    part(self,gold,Vector3(j,.014,s*(gap+.33)),Vector3(.54,.014,.47),Vector3(0,.6,0))
  else:
   for x in (range(-43,44,3) if dock or map_id=="plaza" else []):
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
   if quality==0 and map_id in ["floor","treasury","subway"]:continue
   if dock and side%2==0:continue
   skyline(start,yaw,17.88,rng.randf_range(12,62) if not gap else rng.randf_range(30,86),"brick" if (k+side)%3==0 else "facade")
   if not gap and abs(k)<3:street_lamp(lateral*k*19-axis*44.7,yaw)
   if k%2==0:skyline(start-axis*26,yaw,26,rng.randf_range(62,119),"facade")
  if not gap:sign_at(-axis*43.92+Vector3.UP*1.45,6,yaw)
 for b in level.blocks:
  if b.size()>7 and b[7]>0:
   curves.cover(self,b,gold if gap and b[1]>0 else hue)
   continue
  var bot=b[5] if b.size()>5 and b[5]!=null else 0
  var h=b[4]-bot
  var p=Vector3(b[0],bot+h*.5,b[1])
  var size=Vector3(b[2],h,b[3])
  if bot==0 and h>1:
   part(self,"#333942",Vector3(p.x,.006,p.z),Vector3(size.x+.24,.009,size.z+.24))
  var style=b[6] if b.size()>6 else ""
  if style=="rack":
   campus.rack(self,p,size)
   continue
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
   sign_at(Vector3(0,8.07,s*-39.87),10.7,a)
   for x in [-28,0,28]:
    var gate=Vector3(x,2.61,s*-39.91)
    var turn=Vector3(PI*.5,0,0)
    part(self,black,gate,Vector3(5.96,.13,5.96),turn,"tube")
    part(self,"#304556",gate+Vector3(0,0,s*.086),Vector3(5.74,.91,5.74),turn,"ring")
    part(self,"+"+accent,gate+Vector3(0,0,s*.14),Vector3(5.22,.34,5.22),turn,"ring")
    part(self,"cladding",gate+Vector3(0,0,s*.084),Vector3(4.66,.051,4.66),turn,"tube")
    for j in range(-4,5):
     var theta=j*PI/7
     part(self,"#657381",gate+Vector3(sin(theta)*2.79,cos(theta)*2.79,s*.138),Vector3(.48,.61,.22),Vector3(0,0,-theta),"orb")
    text3(self,"0"+str(int(x/28+2)),gate+Vector3(0,0,s*.18),1.35,"#eefaff",a)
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
 if night and tint.begins_with("asphalt"):node.material_override=district.road_mat
 else:
  var mat_key=tint+"|2s"
  if not materials.has(mat_key):
   var m=material(tint).duplicate()
   m.cull_mode=BaseMaterial3D.CULL_DISABLED
   materials[mat_key]=m
  node.material_override=materials[mat_key]
 node.cast_shadow=0
 add_child(node)
func circuit():
 var L=level.length
 var tone="#ff449a" if night else gold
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
   if s==1 or night:
    skyline(road(d,s*22),angle,19.92,rng.randf_range(14,68) if night else rng.randf_range(9,24),"brick" if i%3==0 else "facade")
   else:
    var p=road(d,s*12.3)
    part(self,"#5a463a",p+Vector3.UP*4,Vector3(.39,8.8,.39),Vector3(0,0,.075),"tube")
    for j in 11:
     var yaw=j*2.4
     var b=Vector3(sin(yaw),0,cos(yaw))
     for k in 4:part(self,"#365938",p+Vector3(-.32,8.16+sin(k*.92)*.53-.2*k,0)+b*k*.82,Vector3(.72-.09*k,.12,1.23),Vector3(.43*k-.52,yaw,.18),"orb")
 if map_id=="coast":
  var sea=part(group(self),"#236384",Vector3(0,-4,0),Vector3(1270,1270,1),Vector3(-PI/2,0,0),"panel")
  sea.cast_shadow=0
  sea.material_override=ShaderMaterial.new()
  sea.material_override.shader=preload("res://water.gdshader")
 for i in 4:
  var d=L*i/4
  var r=Vector3(0,point(d).y,0)
  part(self,black,road(d,0,0),Vector3(24.4,3,17),Vector3(PI/2,r.y,0),"ring")
  part(self,"+"+tone,road(d-.15,0,0),Vector3(23.3,1,16.3),Vector3(PI/2,r.y,0),"ring")
  part(self,black,road(d,0,6.86),Vector3(20.6,3.36,.74),r,"orb")
  sign_at(road(d-.42,0,6.86),7.8,r.y+PI)
  for s in [-1,1]:text3(self,("START" if i==0 else "SECTOR "+str(i)),road(d-.39,s*6.62,6.83),.78,tone,r.y+PI)
 for g in level.gates:
  var d=g[0]*L
  part(self,"+"+cyan,road(d,g[1]),Vector3(7.76,1.65,9.3),Vector3(PI/2,point(d).y,0),"ring")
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
  if hazard[2]=="sweep":
   part(block,"#222c38",Vector3(0,.15,0),Vector3(4.6,.34,.56))
   part(block,"+#ff3419",Vector3(0,.46,0),Vector3(4.5,.16,.24))
   part(block,"+#ffaa24",Vector3(0,-.14,0),Vector3(4.4,.12,.38))
   for s in [-1,1]:
    part(block,"#a51d0e",Vector3(s*2.25,.18,0),Vector3(.68,1.55,.68),Vector3.ZERO,"tube")
    part(block,"+#ff4817",Vector3(s*2.25,1.06,0),Vector3(.42,.42,.42),Vector3.ZERO,"orb")
  else:
   part(block,"#25303d",Vector3(0,.22,0),Vector3(4.5,.46,.36))
   for i in 4:
    var v=Vector3((i-1.5)*1.18,0,0)
    part(block,"#a51d0e",v,Vector3(1.02,1.22,1.02),Vector3.ZERO,"tube")
    part(block,"#fffaf2",v+Vector3.UP*.14,Vector3(1.05,.28,1.05),Vector3.ZERO,"tube")
    part(block,"+#ff4817",v+Vector3.UP*.64,Vector3(1.06,.75,1.06),Vector3.ZERO,"ring")
  if hazard[2]=="jump":
   var r_yaw=point(d-19).y
   part(self,"#25303d",road(d-19.5,x,.58),Vector3(5.2,.24,8.6),Vector3(-.155,r_yaw,0))
   for s in [-1,1]:
    part(self,"+#ffcc00",road(d-19.5,x+s*2.55,.72),Vector3(.22,.28,8.7),Vector3(-.155,r_yaw,0))
   for i in 6:
    part(self,"+"+cyan if i==5 else "+#ffb824",road(d-23+i*1.3,x,.14+i*.21),Vector3(4.55,.06,.34),Vector3(-.155,r_yaw,0))
func sector():
 cam.projection=Camera3D.PROJECTION_ORTHOGONAL
 cam.size=40
 cam.rotation.x=-PI*.5
 ambient.background_mode=Environment.BG_COLOR
 ambient.background_color=Color("#040519")
 var back=part(cam,level.sky,Vector3(0,0,-127),Vector3(145,81,1),Vector3(0,0,PI if map_id=="eye" else 0.0),"panel")
 displays.stars=back
 if map_id=="eye":
  var disc=part(group(self),"#170c1c",Vector3(0,-14,0),Vector3(53,37,1),Vector3(-PI/2,0,-.27),"panel")
  disc.cast_shadow=0
  disc.material_override=ShaderMaterial.new()
  disc.material_override.shader=preload("res://eye.gdshader")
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
    var panel=center+Vector3(0,.25,i*1.68)
    for j in [-1,0,1]:
     part(self,"#8da3b1",panel+Vector3(j*1.33,0,0),Vector3(.041,.03,1.58))
    part(self,"#576588",panel,Vector3(4.71,.03,.05))
  for j in [-1,1]:
   part(self,"cladding",center+Vector3(j*2.47,.1,0),Vector3(.2,.22,35.25))
   part(self,"+"+tone,center+Vector3(j*2.47,.25,0),Vector3(.074,.13,3.14))
  part(self,"cladding",center,Vector3(6,1,6),Vector3.ZERO,"tube")
  part(self,"#142130",center+Vector3.UP*.51,Vector3(5.6,.06,5.6),Vector3.ZERO,"tube")
  var notice=text3(self,"NETEAM SOLUTIONS",center+Vector3.UP*.63,.61,"#ecfcff")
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
  part(root,c,Vector3(s*.67,0,-.06),Vector3(.66,.19,2.66),Vector3(0,-s*.81,0),"orb")
  part(root,"#637f99",Vector3(s*.69,-.08,-.29),Vector3(.68,.14,2.29),Vector3(0,-s*1.04,0),"orb")
  part(root,"+"+c,Vector3(s*.83,.06,-.21),Vector3(.089,.081,1.67),Vector3(0,-s*.81,0),"orb")
  part(root,"#e7e9e2",jet,Vector3(.38,.37,1.46),Vector3(0,-s*.21,0),"orb")
  part(root,black,jet+Vector3(.105*s,.1,-.37),Vector3(.31,.3,.45),Vector3.ZERO,"orb")
  part(root,"+"+cyan,jet+Vector3(.105*s,.06,-.72),Vector3(.18,.18,.86),Vector3.ZERO,"orb")
  part(root,"+"+c,Vector3(s*1.16,.12,-.7),Vector3(.09,.13,.69),Vector3.ZERO,"orb")
  for j in 4:part(root,black,Vector3(s*.58,.21,-.2+j*.094),Vector3(.21,.042,.04))
 part(root,c,Vector3(0,.06,.19),Vector3(.7,.47,2.67),Vector3.ZERO,"orb")
 part(root,"#102233",Vector3(0,.28,.39),Vector3(.46,.32,1.14),Vector3.ZERO,"orb")
 part(root,"+#b2fffe",Vector3(0,.42,.42),Vector3(.14,.053,.64),Vector3.ZERO,"orb")
var tactical=false
var barrels=[]
var active_gun=-1
var laser=preload("res://laser.gd").new()
var rig
var cell
var lens
var recoil_age=2.
var switch_age=1.
var cam_kick=0.
var cam_roll=0.
var cam_fov_kick=0.
var shells=[]
var gait=0.
var shifting=Vector3.ZERO
var look=Vector2.ZERO
var prev_look
var impact=0.
var last_vy=0.
func carbine():
 laser.build()
 own_cable=part(group(self),"+"+gold,Vector3.ZERO,Vector3.ONE)
 own_cable.visible=false
 gun=group(cam)
 rig=laser.create(gun,"#ffb657" if tactical else cyan,true)
 muzzle=group(gun,Vector3(0,.026,-.808))
 flash=laser.flare(muzzle,Vector3.ZERO,Vector2(.46,.27) if tactical else Vector2(.69,.42),"#ffba58" if tactical else cyan)
 cell=laser.flare(gun,Vector3(0,.081,-.29),Vector2(.45,.29),cyan)
 lens=laser.flare(gun,Vector3(0,0,.248),Vector2(.26,.205),cyan)
 lamp=OmniLight3D.new()
 muzzle.add_child(lamp)
 lamp.light_color=Color("#ffc883" if tactical else cyan)
 lamp.omni_range=2.9
 lamp.visible=false
 gun.scale=Vector3.ONE*.17
 var type=text3(gun,"NETEAM   /   OPS" if tactical else "NETEAM   /   L-09",Vector3(-.15,-.025,-.035),.021,"#142536",-PI/2)
 type.outline_size=0
 if tactical:
  cell.visible=false;lens.visible=false
 else:optics.install(self)
 for x in gun.find_children("*","MeshInstance3D",true,false):x.cast_shadow=0

func handle_weapon(p,dt):
 recoil_age+=dt
 switch_age+=dt
 var speed=Vector2(p.vx,p.vz).length()
 var side=Vector3(p.vx,0,p.vz).rotated(Vector3.UP,-p.yaw).x
 var move=minf(1.,speed/11.)
 var run=move if absf(p.vy)<.05 else 0.
 gait+=dt*TAU*(.67+minf(11.,speed)*.151)*clampf(speed/2.5,0.,1.)
 if last_vy< -4 and absf(p.vy)<.05:impact=minf(.088,-last_vy*.005)
 last_vy=p.vy
 impact*=exp(-dt*15)
 var want=Vector3(clampf(side*.003,-.045,.045)+sin(gait)*run*.016,sin(gait*2.)*run*.012-clampf(p.vy*.002,-.042,.05),.038*move)
 shifting=shifting.lerp(want,1-exp(-dt*14))
 var now=Vector2(p.yaw,p.pitch)
 if prev_look!=null:
  var delta=now-prev_look
  look=look.lerp(Vector2(wrapf(delta.x,-PI,PI),delta.y).limit_length(.2)/maxf(.002,dt),1.-exp(-dt*16.))
 prev_look=now
 var sway=look.limit_length(4.)*.01
 var cycle=[.57,.103,.76,.81,.86,.78,.98,1.12,.174][int(p.get("weapon",0))]
 var charge=clampf(1.-p.cool/cycle,0.,1.)
 var burst=exp(-recoil_age*19.)
 var pulse=(1.-exp(-recoil_age*125))*exp(-recoil_age*18.)
 gun.visible=not p.dead and not p.get("prop") and not (mode=="hide" and not p.get("faction"))
 var hold=Vector3(.319,-.251,-.886)+shifting+Vector3(sway.x,-sway.y+sin(elapsed*2.7)*.004-impact,0)
 var ads=Vector3(0,-.174,-.958)
 gun.position=(hold.lerp(ads,optic)+Vector3(0,.011,.068)*pulse)*.17
 gun.rotation=Vector3(.044+pulse*.054-shifting.y*.56,.086+sway.x*.53,.076-shifting.x*1.61+(.32 if p.get("hook") else 0))*(1.-optic)
 gun.rotation.x+=pulse*.034
 if p.get("wallRun"):gun.rotation.z+=.15*sin(p.yaw+.2)
 if p.get("vent") and p.get("weapon") in [1,8]:gun.rotation.z-=sin(p.heat*PI)*.41
 rig.material_override.set_shader_parameter("heat",float(p.get("heat",0)) if p.get("weapon") in [1,8] else 0.)
 if tactical:
  var slot=int(p.weapon)
  if slot!=active_gun:
   active_gun=slot
   switch_age=0.
   rig.mesh=laser.firearm(slot)
   muzzle.position=Vector3(0,.015,laser.barrels[slot])
  var draw_t=exp(-switch_age*11.)
  gun.position.y-=draw_t*.034
  gun.rotation.x-=draw_t*.34
  var rel=float(p.reload)/maxf(1.,float(barrels[slot].reload))
  var lower=sin(PI*rel)
  var rack=exp(-pow((rel-.18)*14.,2.)) if p.reload>0 else 0.
  gun.rotation.z-=lower*.86-rack*.24
  gun.position.y-=lower*.042
  gun.position.z+=rack*.018
  gun.rotation.x+=pulse*[.062,.034,.19,.145][slot]
  gun.position.z+=pulse*[.012,.007,.034,.026][slot]
 else:
  season.weapon(self,p,burst)
  optics.drive(self,p,burst,charge)
 if expansion.office or mode=="restoration":gun.visible=false
 flash.material_override.set_shader_parameter("energy",burst*3.8)
 cell.material_override.set_shader_parameter("energy",.42*charge+burst*1.9)
 lens.material_override.set_shader_parameter("energy",.56*charge+burst*.6)
 var muzzle_energy=burst*1.87
 lamp.light_energy=muzzle_energy
 lamp.visible=quality>0 and muzzle_energy>.02
 rig.material_override.set_shader_parameter("charge",charge)
 rig.material_override.set_shader_parameter("clock",elapsed)
 rig.material_override.set_shader_parameter("flash",burst*1.75)
func tint(p):
 if p.get("vip"):return "#ffd965"
 if p.has("faction"):return [cyan,gold,"#ce72ff"][int(p.faction)]
 if p.has("team"):return [cyan,gold][int(p.team)]
 if game=="apex" and p.get("paint"):return ["","#ee2c32","#1d86e5","#dcdfdc","#23c787","#fe952c","#391268"][int(p.paint)]
 if game=="apex" and p.get("style"):return ["","#2393ff","#fc792a","#11b787","#ab59fa"][int(p.style)]
 return ["#79ee82","#54c4eb","#ff871c","#ba83ff","#ff4270","#508bff","#ffe55b","#14e3cc","#fa5d38"][int(p.avatar)%9]
func actor(p):
 var root=group(self)
 var c=tint(p)
 var a={"root":root,"glow":[],"tag":null}
 actors[p.id]=a
 if game=="pulse":
  var model=load("res://models/"+people[int(p.avatar)%9]+".glb").instantiate()
  root.add_child(model)
  if hd_ready:library.character(model)
  a.runner=preload("res://runner.gd").new()
  a.runner.bind(model)
  season.dress(self,a,p)
  var top=group(root,Vector3(0,1.31,0))
  a.top=top
  part(top,black,Vector3(0,-.066,-.16),Vector3(.237,.308,.105))
  part(top,"+"+c,Vector3(0,-.046,-.222),Vector3(.198,.044,.017))
  part(top,"+"+c,Vector3(0,.017,.171),Vector3(.17,.036,.016))
  a.rifle=group(root)
  if expansion.office or mode=="restoration":
   a.rifle.visible=false
   a.seated=mode in ["chairs","cart"]
   if mode in ["chairs","cart"]:expansion.chair(self,root)
  a.laser=laser.create(a.rifle,c,false)
  if tactical:a.laser.mesh=laser.firearm(int(p.weapon))
  a.laser.rotation.y=PI
  a.laser.scale=Vector3.ONE*.72
  a.emitter=group(a.rifle,Vector3(0,.019,.582))
  a.cable=part(group(self),"+"+gold,Vector3.ZERO,Vector3.ONE)
 elif game=="apex":
  var car=season.vehicle(self,p,c)
  if district.has_method("bodykit"):district.bodykit(self,car,p)
  root.add_child(car)
  a.car=car
  a.trim=car.get_node("RearTrim")
  a.wheels=car.find_children("*","Node3D",true,false).filter(func(v):return v.is_in_group("wheels") or "wheel" in v.name.to_lower() or "tire" in v.name.to_lower())
  for obj in car.find_children("*","MeshInstance3D",true,false):
   obj.lod_bias=.65
   for i in obj.mesh.get_surface_count():
    var mat=obj.mesh.surface_get_material(i)
    if mat and "Paint 1" in mat.resource_name:
     var paint=mat.duplicate()
     paint.albedo_color=Color(c)
     paint.normal_enabled=false
     paint.ao_enabled=false
     paint.clearcoat_enabled=true
     paint.clearcoat=.87
     paint.clearcoat_roughness=.12
     paint.metallic=.39
     paint.roughness=.21
     obj.set_surface_override_material(i,paint)
  for s in [-1,1]:
   var jet=part(root,"+"+cyan,Vector3(s*.574,.332,-2.51),Vector3(.141,.122,.97),Vector3.ZERO,"orb")
   a.glow.append(jet)
 else:
  ship(root,c)
  a.jet=[]
  for s in [-1,1]:a.jet.append(part(root,"+#4bcaff",Vector3(s*.73,.081,-1.46),Vector3(.17,.18,1),Vector3.ZERO,"orb"))
  a.shield=part(root,"+"+cyan,Vector3.ZERO,Vector3(3.52,.68,3.52),Vector3.ZERO,"ring")
  a.charge=part(root,"+"+gold,Vector3(0,.4,1.61),Vector3.ONE,Vector3.ZERO,"orb")
 if game=="apex":
  var lamp_glow=part(root,"+#ff1804",Vector3(0,.885,-2.068),Vector3(1.54,.047,.045))
  a.stop=lamp_glow
 var tag=text3(root,p.name,Vector3(0,2.04,0),.195,c)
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
 a.runner.update(a,p,dt)
 if tactical:
  var slot=int(p.weapon)
  a.laser.mesh=laser.firearm(slot)
  a.emitter.position.z=-laser.barrels[slot]*.72
 a.laser.material_override.set_shader_parameter("clock",elapsed)
 a.laser.material_override.set_shader_parameter("flash",a.runner.rifle_kick*2.)
func line_between(o,start,end,width):
 var diff=end-start
 o.visible=diff.is_finite() and diff.length_squared()>=.0001
 if not o.visible:return
 var up=Vector3.RIGHT if abs(diff.normalized().y)>.99 else Vector3.UP
 o.global_transform=Transform3D(Basis.looking_at(diff.normalized(),up).scaled_local(Vector3(width,width,diff.length())),(start+end)*.5)
func beam(e,local):
 var start=Vector3(e.from[0],e.from[1],e.from[2])
 if e.get("bounce"):pass
 elif local:
  recoil_age=0.
  start=muzzle.global_position
  var g_id=int(e.get("gun",0))
  if not e.get("pellet"):
   if tactical:
    cam_kick=minf(.12,cam_kick+[.02,.013,.068,.052][clampi(g_id,0,3)])
    cam_roll=(randf()-.5)*[.018,.014,.055,.034][clampi(g_id,0,3)]
    cam_fov_kick=minf(5.5,cam_fov_kick+[.9,.55,3.4,2.5][clampi(g_id,0,3)])
    if details:
     var port=gun.global_position+cam.global_basis*Vector3(.045,.01,-.03)
     var eject=cam.global_basis*Vector3(randf_range(1.6,2.5),randf_range(1.1,1.9),randf_range(-.35,.45))
     shells.append([port,eject,0.,Vector3(randf()*TAU,randf()*TAU,randf()*TAU)])
     while shells.size()>18:shells.pop_front()
   else:
    cam_kick=minf(.11,cam_kick+[.018,.009,.022,.038,.048,.055,.062,.065,.012][clampi(g_id,0,8)])
    cam_roll=(randf()-.5)*[.014,.012,.018,.024,.04,.045,.05,.04,.014][clampi(g_id,0,8)]
    cam_fov_kick=minf(5.5,cam_fov_kick+[.7,.35,.9,1.8,2.4,2.8,3.2,3.4,.5][clampi(g_id,0,8)])
 elif actors.has(e.id):
  var shooter=actors[e.id]
  start=shooter.emitter.global_position
  shooter.runner.rifle_kick=1.
 var end=Vector3(e.to[0],e.to[1],e.to[2])
 if not e.get("target"):optics.scorch(self,start,end,e)
 var color=season.colors[int(e.get("gun",0))] if local else "#ff522b"
 if tactical:color="#ffd074" if local else "#ff7d40"
 if e.get("shield"):color="#bd86ff"
 var ray=ray_pool.pop_back() if ray_pool else make_ray()
 ray.age=0.;ray.from=start;ray.to=end;ray.local=local and not e.get("bounce")
 ray.gun=int(e.get("gun",0))
 ray.root.visible=true
 for j in 3:ray.pieces[j].material_override.albedo_color=Color(white_ray if j==0 else color)
 var flare=ray.flare
 flare.position=end
 flare.material_override.set_shader_parameter("tint",Color(color))
 if end.distance_to(cam.position)>.12:
  flare.look_at(cam.position,Vector3.UP if absf(end.direction_to(cam.position).y)<.99 else Vector3.RIGHT)
  flare.position+=end.direction_to(cam.position)*.055
 ray.count=3 if e.get("pellet") else 12
 while ray.bits.size()<ray.count:
  ray.bits.append([part(ray.root,"+"+color,end,Vector3(.014,.014,.14)),Vector3.ZERO])
 for j in ray.bits.size():
  var dot=ray.bits[j][0]
  dot.visible=j<ray.count
  if not dot.visible:continue
  var v=Vector3(randf()-.5,randf()-.25,randf()-.5).normalized()*randf_range(.9,2.4)
  dot.position=end
  dot.material_override=material("+"+color)
  dot.look_at(end+v)
  ray.bits[j][1]=v
 rays.append(ray)
 draw_ray(ray)
const white_ray="#f3ffff"
var rays=[]
var ray_pool=[]
# Force WebGL to compile the live material variants on the first frame
# behind the loading cover. Merely loading these resources doesn't draw them.
func prepare_effects():
 if game!="pulse":return
 var preview=group(cam,Vector3(0,0,-.5))
 preview.scale=Vector3.ONE*.0001
 var ray=make_ray()
 ray.root.reparent(preview,false)
 var label=text3(preview,"N",Vector3.ZERO,.195,cyan)
 label.billboard=BaseMaterial3D.BILLBOARD_ENABLED
 label.outline_size=12
 var shadow=part(preview,black,Vector3.ZERO,Vector3.ONE,Vector3.ZERO,"panel")
 shadow.material_override=architecture.contact_shadow()
 shadow.cast_shadow=0
 RenderingServer.frame_post_draw.connect(cache_preview.bind(ray,preview),CONNECT_ONE_SHOT)

func cache_preview(ray,preview):
 # Keep the transparent materials alive. Releasing their last reference
 # makes the renderer compile them all over again on the first real shot.
 ray.root.visible=false
 ray.root.reparent(self,false)
 ray_pool.append(ray)
 preview.queue_free()

func make_ray():
 var holder=group(self)
 var pieces=[]
 for j in 3:
  var line=part(holder,"+#ffffff",Vector3.ZERO,Vector3.ONE)
  var m=StandardMaterial3D.new()
  m.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
  m.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
  if j==2:m.blend_mode=BaseMaterial3D.BLEND_MODE_ADD
  m.render_priority=3-j
  line.material_override=m
  pieces.append(line)
 var flare=laser.flare(holder,Vector3.ZERO,Vector2(.68,.43) if tactical else Vector2(2.91,1.36),white_ray)
 return {"root":holder,"pieces":pieces,"flare":flare,"bits":[]}
var own_cable
func draw_ray(ray):
 var life=.095 if tactical else (.32 if ray.get("gun",0)==7 else .205)
 var f=clampf(1.-ray.age/life,0.,1.)
 var src=muzzle.global_position if ray.local else ray.from
 var heavy=1.55 if not tactical and ray.get("gun",0) in [5,6,7] else 1.
 for j in 3:
  var o=ray.pieces[j]
  var width=([.0032,.0075,.019] if ray.local else [.016,.038,.082])[j]*heavy
  if tactical:width*=.48
  line_between(o,src,ray.to,width*(.34+.66*f))
  o.material_override.albedo_color.a=f*[1.,.82,.52][j]
 ray.flare.scale=Vector3.ONE*maxf(.01,f*(1.2 if heavy>1. else 1.))
 for i in ray.count:
  var v=ray.bits[i]
  var age=1.-f
  v[0].position=ray.to+v[1]*age+Vector3.DOWN*1.4*age*age
  v[0].scale=Vector3(.018,.018,.14)*maxf(.01,f)
func tether(cable,start,q,width):
 var v=q.hook
 var end=Vector3(v[0],v[1],v[2])
 # Limit the projected sizes when a grapple sweeps through the camera.
 # The actual tether still runs from the emitter to the server's anchor.
 cable.visible=false
 if not start.is_finite() or not end.is_finite() or start.distance_squared_to(end)<.0001:return
 var eye=cam.global_position
 var nearest=Geometry3D.get_closest_point_to_segment(eye,start,end)
 var span=2.*tan(deg_to_rad(cam.fov)*.5)
 var thickness=minf(width,eye.distance_to(nearest)*span*.012)
 if thickness>.00001:line_between(cable,start,end,thickness)
 var spark=start.lerp(end,fmod(elapsed*1.86,1))
 var anchor_diameter=minf(.39,eye.distance_to(end)*span*.048)
 var spark_diameter=minf(.064,eye.distance_to(spark)*span*.02)
 if anchor_diameter>.0001:prop("hook"+q.id,"+"+gold,end,Vector3.ONE*anchor_diameter)
 if spark_diameter>.0001:prop("pulse"+q.id,"+#ffffff",spark,Vector3.ONE*spark_diameter)
 if details and anchor_diameter>.001:optics.anchor(self,q.id,end,start,anchor_diameter)
func prop(key,color,pos,size,kind="orb"):
 var o=sprites.get(key)
 if not o:
  if not prop_root:prop_root=group(self)
  o=part(prop_root,color if color else black,pos,size,Vector3.ZERO,kind)
  sprites[key]=o
 elif color:
  var mat=material(color)
  if o.material_override!=mat:o.material_override=mat
 o.position=pos
 o.scale=size
 active_props[key]=frame_id
 if not o.visible:o.visible=true
 return o
func retire_props():
 var expired=[]
 for key in active_props:
  if active_props[key]!=frame_id:
   sprites[key].visible=false
   expired.append(key)
 for key in expired:active_props.erase(key)
func update_frame(frame,p,dt,aim):
 elapsed+=dt
 frame_id+=1
 var pos=Vector3(p.x,p.y,p.z)
 var me=p.id
 if wings:
  sky_duel.update(self,frame,p,dt)
  season.update(self,frame,p)
  retire_props()
  return
 if game=="pulse":
  cam_kick*=exp(-dt*18.)
  cam_roll*=exp(-dt*16.)
  cam_fov_kick*=exp(-dt*15.)
  cam.position=pos+Vector3.UP*(1.2 if mode in ["chairs","cart"] else .96 if p.get("crouch") else 1.57)
  cam.rotation=Vector3(clampf(p.pitch+cam_kick,-1.54,1.54),p.yaw+PI,cam_roll)
  optic=lerpf(optic,1.0 if aim else 0.0,1-exp(-dt*17))
  cam.fov=lerpf(76,24 if tactical and p.weapon==3 else 45,optic)+cam_fov_kick
  handle_weapon(p,dt)
  for j in range(shells.size()-1,-1,-1):
   var sh=shells[j]
   sh[2]+=dt
   if sh[2]>.55:shells.remove_at(j);continue
   var t=sh[2]
   var at=sh[0]+sh[1]*t+Vector3.DOWN*9.5*t*t
   prop("sh"+str(j),"#e6b655",at,Vector3(.014,.014,.042),"tube").rotation=sh[3]+Vector3(t*19.,t*14.,t*23.)
  own_cable.visible=false
  for j in range(rays.size()-1,-1,-1):
   var ray=rays[j]
   ray.age+=dt
   var max_age=.096 if tactical else (.33 if ray.get("gun",0)==7 else .21)
   if ray.age>max_age:
    if ray_pool.size()<24:
     ray.root.visible=false
     ray_pool.append(ray)
    else:ray.root.queue_free()
    rays.remove_at(j)
   else:draw_ray(ray)
 elif game=="apex":
  district.view(self,p,dt)
  district.move(self,frame)
  arcade.update_sparks(self,dt)
  for pair in hardware:
   var g=pair[1]
   if g[2]=="sweep":pair[0].position=road(g[0]*level.length,4.85*sin(maxf(0,frame.tick)/60*1.02+g[0]*19),.52)
 else:
  var w=cam.size*.5*get_viewport().get_visible_rect().size.aspect()
  cam.position=Vector3(clampf(p.x,-maxf(0,level.halfX-w*.53),maxf(0,level.halfX-w*.53)),44,clampf(p.z,-level.halfZ+12,level.halfZ-12))
  displays.stars.position=Vector3(-cam.position.x*.105,cam.position.z*.105,-127)
  for i in hardware.size():hardware[i].visible=frame.respawns[i]<=frame.tick
 season.update(self,frame,p)
 if game=="pulse":architecture.update(self,frame,p)
 for q in frame.players:
  if q.get("left"):continue
  if q.dead:
   if game=="pulse" and details and actors.has(q.id) and q.id!=me:
    var gone=actors[q.id]
    if not gone.has("ended"):
     gone.ended=elapsed
     gone.origin=gone.root.position
    var age=elapsed-gone.ended
    if age<.8:
     gone.seen=frame_id
     gone.cable.visible=false
     gone.root.visible=true;gone.tag.visible=false
     var drop=mode in ["cart","collapse"]
     gone.root.position=gone.origin+Vector3(0,(-18.*age*age if drop else .54*sin(PI*minf(1.,age*1.6))+.24),-age*1.47).rotated(Vector3.UP,q.yaw)
     gone.root.rotation=Vector3(-minf(1.,age*2.24)*1.53,q.yaw,age*(6.7 if drop else .48))
   continue
  if q.id==me and game=="pulse":
   if q.get("hook"):tether(own_cable,muzzle.global_position,q,.0037)
   continue
  if q.get("prop"):
   season.disguise(self,q)
   continue
  var a=actors.get(q.id)
  if a==null:a=actor(q)
  a.seen=frame_id
  var r=a.root
  if a.has("ended"):a.erase("ended");r.rotation=Vector3.ZERO
  if game!="apex":
   r.position=Vector3(q.x,q.y,q.z)
   r.rotation.y=q.yaw
   r.visible=true
  a.tag.visible=q.id!=me and not (mode=="hide" and not q.get("faction"))
  if q.has("faction"):a.tag.modulate=Color(tint(q))
  if game=="pulse":
   architecture.ground(self,q,r.position)
   r.rotation.z=sin(elapsed*18)*.57 if q.get("stun") else 0.
   r.scale.y=lerpf(r.scale.y,.62 if q.get("crouch") else 1.,minf(1.,dt*18.))
   a.delay=a.get("delay",0.)+dt
   var distance2=r.position.distance_squared_to(cam.position)
   var on_screen=distance2<36. or cam.is_position_in_frustum(r.position+Vector3.UP)
   var close=distance2<144. or quality>=2
   if not tactical:
    var rifle=laser.mesh if close else laser.distant_rifle()
    if a.laser.mesh!=rifle:a.laser.mesh=rifle
   # Cap remote IK at 60 Hz even on 120+ Hz displays and stagger distant poses.
   var period=(1./60. if close else 1./30.) if on_screen else .2
   if not a.has("posed") or elapsed>=a.next_pose:
    a.portrait=quality>0 and distance2<81. and on_screen
    pose(a,q,a.delay)
    a.delay=0.
    var offset=(int(q.avatar)%3)*period/3.
    a.next_pose=(floorf((elapsed-offset)/period)+1.)*period+offset
    a.posed=true
   if q.get("hook"):tether(a.cable,a.emitter.global_position,q,.017)
   else:a.cable.visible=false
  elif game=="apex":
   var a0=Vector3(q.x,q.yaw,q.z) if roam else point(q.s,q.lane)
   var prev_y=a.get("prev_y",q.y)
   var landed=prev_y>.32 and q.y<=.06
   a.prev_y=q.y
   var bounce=a.get("land_bounce",0.)*exp(-dt*10.)
   if landed:
    bounce=1.
    arcade.crash_burst(Vector3(a0.x,.12,a0.z),8,"+#ffd37a",7.)
    if q.id==me:district.jolt(.36,.32)
   a.land_bounce=bounce
   var smooth=1.-exp(-dt*13.)
   var slip_gain=.034 if q.get("drift") else .019
   var target_slip=clampf(-q.side*slip_gain,-.48,.48)
   a.slip_yaw=lerpf(a.get("slip_yaw",0.),target_slip,smooth)
   var air_pitch=0.
   var flight=float(q.get("flight",0.))
   if flight>0.:air_pitch=-cos(PI*flight/35.)*.31
   elif q.y>.15:air_pitch=clampf(-float(q.get("vy",0.))*.028,-.34,.34)
   var accel_pitch=.062 if q.get("brake") else -.044 if q.turbo else 0.
   a.body_pitch=lerpf(a.get("body_pitch",0.),air_pitch+accel_pitch,smooth)
   var target_roll=clampf(q.side*(.014 if q.get("drift") else .01),-.19,.19)
   a.body_roll=lerpf(a.get("body_roll",0.),target_roll,smooth)
   var squat=-sin(bounce*PI)*.22 if bounce>.02 else 0.
   r.position=Vector3(a0.x,q.y+.04+squat,a0.z)
   r.rotation=Vector3(a.body_pitch,a0.y+a.slip_yaw,a.body_roll)
   if variant:r.rotation+=Vector3(q.tilt if q.has("tilt") else 0,0,q.get("roll",0))
   var dist=r.position.distance_to(cam.position)
   var show_car=district.camera!=3 if q.id==me else (dist>2.42 and dist<150 and (roam or q.s>p.s-4.1))
   if q.id!=me and district.camera<2 and dist<10:
    var view_to_driver=Vector2(cam.position.x,cam.position.z).direction_to(Vector2(pos.x,pos.z) if roam else Vector2(point(p.s,p.lane).x,point(p.s,p.lane).z))
    var rel=Vector2(r.position.x-cam.position.x,r.position.z-cam.position.z)
    if absf(view_to_driver.cross(rel))<1.9 and view_to_driver.dot(rel)<5.6:show_car=false
   r.visible=show_car and (q.id==me or not q.get("cloak"))
   a.stop.visible=bool(q.get("brake",false))
   var damage=q.get("damage",0)
   a.trim.visible=damage<80
   a.trim.rotation.z=0. if damage<35 else .073
   if damage<10 and a.has("shed"):a.erase("shed")
   if details and damage>=80 and not a.get("shed"):
    a.shed=elapsed
    a.dropped=r.position+Vector3(0,.38,-2.31).rotated(Vector3.UP,r.rotation.y)
    a.heading=r.rotation.y
   if a.get("shed") and elapsed-a.shed<2.7:
    var age=elapsed-a.shed
    var where=a.dropped+Vector3(.92*age,maxf(-.29,2.9*age-7.*age*age),-1.24*age).rotated(Vector3.UP,a.heading)
    prop("debris"+q.id,"#444b52",where,Vector3(1.77,.155,.28),"box").rotation.y=a.heading+minf(age,.72)*4.8
   var dent=damage*.0007
   a.car.get_child(0).scale.z=1.-dent
   a.car.get_child(0).rotation.z=.29*dent
   a.car.position.y=.018*sin(elapsed*12)*minf(absf(q.speed)*.06,1.)+.045*sin(elapsed*38)*q.get("bump",0)
   if r.visible:
    for wheel in a.wheels:
     wheel.rotate_x(dt*q.speed*2.7)
     if wheel.is_in_group("wheels") and wheel.get_parent().position.z>0:wheel.get_parent().rotation.y=clampf(-q.side*.038,-.55,.55)
   if r.visible:arcade.car(self,q,r)
   for jet in a.glow:jet.visible=bool(q.turbo)
  else:
   r.rotation.z=clampf((q.vx*cos(q.yaw)-q.vz*sin(q.yaw))*.039,-.5,.5)
   r.position.y+=.11*sin(elapsed*4.1+q.avatar)
   for jet in a.jet:
    jet.scale.z=.42+Vector2(q.vx,q.vz).length()*.059+sin(elapsed*36)*.085
    jet.position.z=-1.13-jet.scale.z*.5
   arcade.pilot(self,q,r,q.id==me)
   a.shield.visible=q.shield>0 or q.guard>0
   a.charge.visible=q.charge>0
   a.charge.scale=Vector3.ONE*(.17+q.charge*.012)
 # Hiding and re-showing a live hierarchy every frame invalidates every
 # child in the renderer. Only retire actors missing from this frame.
 for id in actors.keys():
  var a=actors[id]
  if a.get("seen")==frame_id:continue
  a.root.visible=false
  if a.has("cable"):a.cable.visible=false
  # Keep respawns and camera changes cheap. Release replaced seats entirely.
  if id!=me and not frame.players.any(func(q):return q.id==id and not q.get("left")):
   a.root.queue_free()
   if a.has("cable"):a.cable.get_parent().queue_free()
   actors.erase(id)
 if game=="pulse" and level.get("glass"):campus.animate(self,frame,dt)
 if clash:arcade.race(self,frame,p)
 if game=="orbit":
  arcade.sector(self,frame,p,dt)
  for i in frame.cores.size():
   var core=frame.cores[i]
   var c=Vector3(core.x,.45,core.z)
   prop("core"+str(i),"+"+gold,c,Vector3(.68,.92,.68),"orb").rotation=Vector3(.65,elapsed*1.8,.6)
   prop("halo"+str(i),"+#ffdb52",c,Vector3.ONE*1.53,"ring").rotation.z=.83*sin(elapsed*3+i)
  for i in frame.bolts.size():
   var b=frame.bolts[i]
   var v=Vector3(b.x,.36,b.z)
   var glow="#52ffa1" if b.get("returned") else cyan if b.power>1 else "#ff52d3"
   prop("b"+str(i),"+"+glow,v,Vector3(.29*b.power,.27,1.28*b.power)).rotation.y=atan2(b.vx,b.vz)
   if b.power>1:prop("bc"+str(i),"+#ffffff",v,Vector3(.14*b.power,.45,.91*b.power)).rotation.y=atan2(b.vx,b.vz)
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
 retire_props()
