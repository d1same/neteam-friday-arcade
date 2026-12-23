extends RefCounted
# Mechanical parts are cosmetic and remain in the first-person coordinate frame.
const dark="#121a24"
const steel="#465467"
const chrome="#b3bec8"
const brass="#cf8331"
const coats=["#dfebe9","#183a33","#ab789a","#462e7a","#aa381d","#bba37a","#f4862d","#dce2ea","#8d293e"]
const names=["PHOTON","THUNDER","PRISM","GRAVITY","SCATTER","HAMMER","SOLAR","RAIL","DUAL"]
var serial
var drum
var mechanical
var rotor
var slide
var active=-1
var t=0.
var marks=[]
var choose=0
var burn
var light
var glints=[]
var iris=[]
func place(w,parent,tint,pos,size,rot=Vector3.ZERO,kind="box"):
 var p=w.part(parent,tint,pos,size,rot,kind)
 p.cast_shadow=0
 return p
func install(w):
 drum=w.group(w.gun,Vector3(0,0,.237))
 var r=Vector3(PI/2,0,0)
 place(w,drum,steel,Vector3.ZERO,Vector3(.178,.086,.178),r,"ring")
 place(w,drum,chrome,Vector3(0,0,.005),Vector3(.136,.038,.136),r,"ring")
 # Thin shutters pivot around the lens and close on discharge.
 for j in 6:
  var a=j*TAU/6.
  var pivot=w.group(drum,Vector3(.057,0,.011).rotated(Vector3.BACK,a))
  pivot.rotation.z=a
  var blade=place(w,pivot,dark,Vector3(-.015,.008,0),Vector3(.039,.014,.006),Vector3(0,0,-.83),"orb")
  iris.append(blade)
  place(w,pivot,brass,Vector3(.003,0,.005),Vector3(.008,.005,.008),r,"tube")
 serial=w.text3(w.gun,"",Vector3(-.114,.024,.158),.014,"#e0f5ff",-.95)
 serial.outline_size=1
 serial.rotation.z=.05
 serial.cast_shadow=0
 glints=[]
 if w.quality>0 and w.details:
  light=OmniLight3D.new()
  w.add_child(light)
  light.shadow_enabled=false
  light.light_energy=0.
  light.omni_range=3.5
  light.visible=false
  for k in 3:
   glints.append(w.laser.flare(w.gun,Vector3(0,.055,-.86),Vector2(.09,.69),w.cyan))
 make(w,0)
func make(w,index):
 if mechanical:mechanical.queue_free()
 active=index
 mechanical=w.group(w.gun)
 slide=w.group(mechanical)
 rotor=w.group(mechanical,Vector3(0,.026,-.414))
 var tint=w.season.colors[index]
 var glow="+"+tint
 var coat=coats[index]
 var tilt=Vector3(PI/2,0,0)
 serial.text="NS / "+names[index]
 serial.modulate=Color(tint)
 for glint in glints:glint.material_override.set_shader_parameter("tint",Color(tint))
 # Conducting fins spin independently of the frame.
 var count=[6,4,3,7,6,4,8,4,4][index]
 for j in count:
  var a=j*TAU/count
  var center=Vector3(.089,0,0).rotated(Vector3.BACK,a)
  var rot=Vector3(0,0,a)
  place(w,rotor,coat,center,Vector3(.012,.033,.26),rot,"orb")
  place(w,rotor,glow,center*1.071,Vector3(.006,.007,.17),rot,"orb")
 for s in [-1,1]:
  var mount=Vector3(s*.137,.044,-.031)
  var axis=Vector3(0,0,-s*.42)
  place(w,slide,coat,mount,Vector3(.063,.106,.286),axis,"orb")
  place(w,slide,chrome,mount+Vector3(s*.006,.024,.007),Vector3(.064,.038,.229),axis,"orb")
  place(w,slide,dark,mount+Vector3(s*.008,.043,.015),Vector3(.046,.034,.209),axis,"orb")
  place(w,slide,glow,mount+Vector3(s*.016,.054,.026),Vector3(.025,.014,.161),axis,"orb")
  for j in 4:
   var v=Vector3(.159*s,.052,.052-j*.036)
   place(w,slide,dark,v,Vector3(.048,.065,.014),Vector3(-.47,0,-s*.4),"orb")
  if index in [1,7,8]:
   # Extending fork rails and an enclosed optical alignment tunnel.
   var fork=Vector3(s*.104,.075,-.644)
   var reach=.81 if index==7 else .54
   place(w,slide,coat,fork,Vector3(.056,.056,reach),Vector3(0,s*.06,0),"orb")
   place(w,slide,glow,fork+Vector3.UP*.023,Vector3(.014,.014,reach*.72),Vector3(0,s*.06,0),"orb")
   for k in 3:
    place(w,slide,brass,Vector3(s*.094,.075,-.781+k*.044),Vector3(.064,.013,.07),tilt,"ring")
  if index in [4,5,6,8]:
   # Side-by-side emitters change the silhouette for scatter and dual shots.
   var port=Vector3(s*.14,.018,-.638)
   place(w,slide,steel,port,Vector3(.116,.355,.116),tilt,"tube")
   place(w,slide,coat,port,Vector3(.136,.238,.136),tilt,"tube")
   for j in 4:place(w,slide,glow,port+Vector3(0,0,j*.047-.06),Vector3(.145,.09,.145),tilt,"ring")
  if s==1 and index in [2,3,5,6]:
   for j in 3:
    var radius=.284+j*.028
    place(w,rotor,glow if j==1 else coat,Vector3(0,0,-.112+j*.048),Vector3(radius,.18,radius),tilt,"ring")
func drive(w,p,burst,charge):
 if not w.gun.visible:return
 var weapon=int(p.get("weapon",0))
 if weapon!=active:make(w,weapon)
 var dt=clampf(w.elapsed-t,0.,.08)
 t=w.elapsed
 if light and light.visible:
  light.light_energy*=exp(-dt*28.)
  if light.light_energy<=.02:
   light.light_energy=0.
   light.visible=false
 var energy=clampf(p.get("energy",0)/60.,0.,1.)
 rotor.rotation.z+=dt*(.8+5.*charge+burst*27.+energy*15.)
 slide.position.z=burst*(.018 if active in [1,8] else .055)
 slide.position.y=.005*burst
 drum.rotation.z=.16*charge+w.elapsed*.13+burst*.38
 for b in iris:
  b.position.x=-.019+.011*charge
  b.rotation.z=-.71-.46*charge
 for i in glints.size():
  var l=glints[i]
  l.rotation.z=PI*i/3.+w.elapsed*2.
  l.material_override.set_shader_parameter("energy",burst*2.34+energy*.58)

func anchor(w,id,end,start,r):
 var halo=w.prop("catch"+id,"+#ffbb46",end,Vector3.ONE,"filament")
 var dir=end.direction_to(start)
 if dir.length_squared()<.1:return
 var up=Vector3.UP if absf(dir.y)<.95 else Vector3.RIGHT
 var basis=Basis.looking_at(dir,up)*Basis(Vector3.RIGHT,PI/2)
 halo.basis=basis.scaled_local(Vector3(r*1.66,r*.64,r*1.66))
 var ping=w.prop("sleeve"+id,"+#fff2ce",start,Vector3.ONE,"box")
 var fraction=fmod(w.elapsed*1.86+.34,1.)
 var a=start.lerp(end,fraction)
 var b=start.lerp(end,minf(fraction+.063,1.))
 w.line_between(ping,a,b,minf(.015,a.distance_to(w.cam.position)*.005))

func scorch(w,start,end,e):
 if not w.details or w.quality<1:return
 var d=start.distance_to(end)
 if d>153. or d<.14:return
 var normal=end.direction_to(start)
 if light and not e.get("pellet"):
  light.position=end+normal*.43
  light.light_color=Color(w.season.colors[int(e.get("gun",0))])
  light.light_energy=3.6
  light.visible=true
 if w.mode in ["range","cart","collapse"] or e.get("shield"):return
 # Resolve a face only against real scenery. No marks suspended on struck players.
 var closest=.19
 var face=Vector3.ZERO
 if absf(end.y)<.08:face=Vector3.UP
 for block in w.level.blocks:
  var base=block[5] if block.size()>5 and block[5]!=null else 0.
  var center=Vector3(block[0],(block[4]+base)*.5,block[1])
  var v=end-center
  var side=v.abs()-Vector3(block[2],block[4]-base,block[3])*.5
  if side.x>closest or side.y>closest or side.z>closest:continue
  var axis=side.max_axis_index()
  var distance=absf(side[axis])
  if distance>=closest:continue
  closest=distance
  face=Vector3.ZERO
  face[axis]=signf(v[axis])
 if face.length_squared()<.9:return
 if not burn:
  burn=ShaderMaterial.new()
  burn.shader=Shader.new()
  burn.shader.code="""shader_type spatial;
render_mode unshaded, blend_mix, depth_draw_never, cull_disabled, shadows_disabled;
uniform float stamp;
void fragment(){
 vec2 d=UV*2.-1.;
 float a=atan(d.y,d.x+0.0001);
 float r=length(d)*(.95+.072*sin(a*9.)+.049*sin(a*17.+.8));
 float heat=exp(-max(0.,TIME-stamp)*2.1);
 ALBEDO=vec3(.018,.023,.029)+vec3(1.,.32,.044)*heat*exp(-17.*abs(r-.41));
 ALPHA=(1.-smoothstep(.32,.93,r))*.87;
}"""
 var size=.17 if e.get("pellet") else .39
 if marks.size()<26:
  var decal=place(w,w.group(w),dark,end,Vector3.ONE,Vector3.ZERO,"panel")
  decal.material_override=burn.duplicate()
  marks.append(decal)
 var mark=marks[choose]
 choose=(choose+1)%26
 mark.position=end+face*.014
 mark.basis=Basis.looking_at(-face,Vector3.UP if absf(face.y)<.95 else Vector3.RIGHT).scaled_local(Vector3(size,size,1))
 mark.material_override.set_shader_parameter("stamp",fmod(Time.get_ticks_msec()*.001,3600.))
