extends RefCounted
# Decorative pieces stay on the existing walls, outside the playable bounds,
# below the decks or above the sight lines. All fixed fittings use world.bake().
const ink="#13202d"
const carbon="#263444"
const chrome="#8093a2"
const gold="#ae8146"
const brass="#e8b76b"
const ice="+#72f6ff"
const sun="+#ffb861"
const bulb="+#fff1cc"
const alarm="+#ff4d28"
var blades=[]
var terminal
var board
var last=""
var mode
var light_mat
var contact_mat

func build(w):
 mode=w.map_id
 if mode in ["treasury","data","floor","subway","terminal","warehouse"]:
  # Roofs occlude the sun. A low-cost shadowless bounce light restores faces.
  var fill=DirectionalLight3D.new()
  w.add_child(fill)
  fill.rotation_degrees=Vector3(-51,163,0)
  fill.light_energy=.48 if mode=="treasury" else .31
  fill.light_color=Color("#ffdfbd")
  fill.shadow_enabled=false
 if mode=="gap":towers(w)
 if mode in ["hq","after"]:atrium(w)
 if mode=="highrise":penthouse(w)
 if mode=="treasury":vault(w)
 if mode in ["data","floor","terminal","warehouse","subway"]:plant(w)
 if w.quality>0 and w.details:
  for pad in w.level.pads:
   var tone=ice if not w.level.get("gap") or pad[1]<0 else sun
   var at=Vector3(pad[0],.012,pad[1])
   pool(w,at,Vector2(7,7),tone,.57)
   for j in 16:
    var angle=TAU*j/16.
    var turn=Vector3(0,angle,0)
    var v=at+Vector3(0,.074,2.16).rotated(Vector3.UP,angle)
    w.part(w,carbon,v,Vector3(.62,.074,.25),turn)
    w.part(w,tone,v+Vector3.UP*.041,Vector3(.41,.012,.065),turn)

# A small additive stamp approximates indirect light without a light per fixture.
func pool(w,at,size,tint,strength=.34):
 if w.quality==0 or not w.details:return
 if not light_mat:
  light_mat=ShaderMaterial.new()
  light_mat.shader=Shader.new()
  light_mat.shader.code="""shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, shadows_disabled;
uniform vec3 tint : source_color;
uniform float gain;
void fragment() {
 vec2 d=UV*2.0-1.0;
 float fade=max(1.0-dot(d,d),0.0);
 ALBEDO=tint;
 ALPHA=gain*fade*fade*fade;
}"""
 var stamp=w.part(w.group(w),ink,at,Vector3(size.x,size.y,1),Vector3(-PI/2,0,0),"panel")
 var mat=light_mat.duplicate()
 mat.set_shader_parameter("tint",Color(tint.trim_prefix("+")))
 mat.set_shader_parameter("gain",strength)
 stamp.material_override=mat
 stamp.cast_shadow=0
 stamp.visibility_range_end=64

func vent(w,at,radius,yaw):
 var origin=w.group(w,at)
 origin.rotation.y=yaw
 for r in [1.,.73]:
  w.part(origin,chrome,Vector3.ZERO,Vector3(2*r*radius,1.4,2*r*radius),Vector3(PI/2,0,0),"ring")
 w.part(origin,ink,Vector3.FORWARD*.24,Vector3(radius*2,.15,radius*2),Vector3(PI/2,0,0),"tube")
 w.part(origin,carbon,Vector3.BACK*.12,Vector3(radius*.5,.33,radius*.5),Vector3(PI/2,0,0),"tube")
 var blade=w.group(origin,Vector3.FORWARD*.09)
 blades.append(blade)
 for j in 6:
  var a=TAU*j/6.
  var pos=Vector3(0,radius*.52,0).rotated(Vector3.BACK,a)
  w.part(blade,chrome,pos,Vector3(radius*.43,radius*.93,.14),Vector3(.16,.18,a+.45),"orb")
 for mesh in origin.find_children("*","MeshInstance3D",true,false):
  mesh.cast_shadow=0
  mesh.visibility_range_end=89.

func towers(w):
 for s in [-1,1]:
  var light=ice if s<0 else sun
  var rot=PI if s>0 else 0.
  var side="NORTH" if s>0 else "SOUTH"
  for k in [-1,1]:
   # Service pylons carrying a sloped roof and communications beacons.
   var base=Vector3(k*37,0,s*43)
   w.part(w,"cladding:2:4",base+Vector3.UP*14,Vector3(8,9,4))
   for j in 6:
    w.part(w,ink,base+Vector3(0,11+j*1.25,-2.08*s),Vector3(7.6,1,.24))
    w.part(w,chrome,base+Vector3(0,11+j*1.25,-2.28*s),Vector3(7.25,.12,.71),Vector3(s*.5,0,0))
   for n in 3:
    var a=base+Vector3((n-1)*2,18.5,0)
    var h=5+n*1.7
    w.part(w,carbon,a+Vector3.UP*h*.5,Vector3(.18,h,.18),Vector3.ZERO,"tube")
    w.part(w,alarm,a+Vector3.UP*h,Vector3.ONE*.32,Vector3.ZERO,"orb")
   for piece in 4:
    var v=base+Vector3(k*-7,10+piece*.28,0)
    w.part(w,chrome,v,Vector3(14,.15,3.6))
   var o=Vector3(k*14,6.15,39.78*s)
   w.part(w,ink,o,Vector3(13,3.2,.26))
   for j in [-1,1]:w.part(w,light,o+Vector3(0,j*1.53,-s*.17),Vector3(13,.084,.1))
   w.text3(w,side+"   /   0"+str(2 if s>0 else 1),o+Vector3(0,0,-s*.17),1.68,"#ecffff",rot)
   # Exposed structural cross-bracing on the inner edge of each skyscraper.
   for n in 6:
    var at=Vector3(k*(3.6+n*7.2),-4.76,s*13.82)
    w.part(w,carbon,at,Vector3(.37,11.6,.31),Vector3(0,0,k*.64*(-1 if n%2 else 1)))
    w.part(w,light,at+Vector3(0,4.52,-s*.17),Vector3(6.5,.088,.092))
  for j in range(-8,9):
   var at=Vector3(j*5,9.76,39.49*s)
   w.part(w,chrome,at,Vector3(.28,1.8,1.29),Vector3(.6*s,0,0))
   w.part(w,ink,at+Vector3.UP*.77,Vector3(5,.35,1.99))
   w.part(w,light,at+Vector3(0,.63,-s*1),Vector3(4.5,.082,.13))
  if w.quality>0:
   for k in [-1,1]:vent(w,Vector3(k*21,4.65,39.47*s),2.01,rot)

func atrium(w):
 for s in [-1,1]:
  for j in range(-3,4):
   var a=Vector3(j*10,0,s*44.)
   w.part(w,"cladding",a+Vector3.UP*10.1,Vector3(9.9,4.4,.18))
   for y in [8.43,11.92]:
    w.part(w,brass,a+Vector3(0,y,-s*.21),Vector3(9.3,.07,.36))
   # Vines drape down from the elevated planters only.
   w.part(w,ink,a+Vector3(0,8.48,-s*.35),Vector3(7.72,.8,.74))
   if w.quality>0:
    for i in 16:
     var p=a+Vector3((i-7.5)*.43,8.9+sin(i)*.12,-s*.72)
     var col=["#1a5848","#6c9a50","#387859"][i%3]
     w.part(w,col,p,Vector3(.52,1.22,.37),Vector3(s*.41,0,sin(i)*.71),"orb")
     w.part(w,col,p+Vector3(.13,-.46,-s*.24),Vector3(.19,.86,.24),Vector3(-s*.46,0,.23),"orb")
  for x in [-22,22]:
   # Elevator headers on the existing staircase landings.
   w.part(w,carbon,Vector3(x,2.3,s*11.06),Vector3(7.8,.47,.13))
   w.part(w,bulb,Vector3(x,2.45,s*11.15),Vector3(7.8,.07,.12))
   pool(w,Vector3(x,5.23,s*8),Vector2(7.9,5),bulb,.18)
 for k in 3:
  var pos=Vector3(0,13.5+k*.96,0)
  w.part(w,brass,pos,Vector3(27-k*4,4,27-k*4),Vector3.ZERO,"ring")
  w.part(w,bulb,pos-Vector3.UP*.18,Vector3(26-k*4,1,26-k*4),Vector3.ZERO,"filament")
 for j in 8:
  var dir=Vector3(0,0,13.1).rotated(Vector3.UP,j*TAU/8.)
  w.part(w,ink,dir+Vector3.UP*16,Vector3(.06,5,.06),Vector3.ZERO,"tube")

func vault(w):
 # Raised, ribbed bank hall. Keep the center open for player jumps.
 w.part(w,"cladding:14:14",Vector3.UP*18,Vector3(92,.38,92))
 for j in range(-5,6):
  w.part(w,carbon,Vector3(j*8,17.55,0),Vector3(.63,.83,89))
  w.part(w,brass,Vector3(0,17.37,j*8),Vector3(89,.28,.35))
  for side in [-1,1]:
   w.part(w,bulb,Vector3(j*8+side*.31,17.13,0),Vector3(.08,.037,84))
 for i in 4:
  var a=i*PI*.5
  var r=Vector3(0,a,0)
  var t=Vector3.RIGHT.rotated(Vector3.UP,a)
  var f=Vector3.BACK.rotated(Vector3.UP,a)
  for j in range(-5,6):
   var o=f*44.57+t*j*8
   w.part(w,"basalt:1:3",o+Vector3.UP*8.5,Vector3(7.99,17,1),r)
   w.part(w,brass,o+Vector3.UP*8.44+t*3.8-f*.68,Vector3(.35,16.72,.59),r)
   w.part(w,bulb,o+Vector3.UP*8.42+t*3.8-f*1.02,Vector3(.058,16.2,.05),r)
   w.part(w,ink,o+Vector3.UP*7.21-f*.83,Vector3(6.9,6.8,.17),r)
   for n in 6:
    var row=o+Vector3.UP*(4.58+n*1.09)-f*.95
    w.part(w,carbon,row,Vector3(6.46,1,.1),r)
    for x in [-1,1]:
     w.part(w,gold,row+t*x*1.62-f*.13,Vector3(1.19,.22,.14),r)
  w.part(w,gold,f*43.51+Vector3.UP*11.5,Vector3(88,.26,.62),r)
  if i!=0:w.text3(w,["NETEAM   /   RESERVE","DEPOSITS   /   02","EXTRACTION   /   03","SECURITY   /   04"][i],f*43.17+Vector3.UP*13.6,1.8,"#ffe0a1",a+PI)
  pool(w,f*40+Vector3.UP*.023,Vector2(15,15),sun,.32)
 for z in [-24,0,24]:
  for n in 3:
   var d=15.-n*2
   var at=Vector3(0,13.2+n*.93,z)
   w.part(w,brass,at,Vector3(d,3,d),Vector3.ZERO,"ring")
   w.part(w,bulb,at+Vector3.DOWN*.13,Vector3(d-.57,1.72,d-.57),Vector3.ZERO,"ring")
 for x in [-26,0,26]:
  for z in [-21,0,21]:pool(w,Vector3(x,.022,z),Vector2(26,19),sun,.26)
 for s in [-1,1]:
  w.part(w,gold,Vector3(s*38.9,.02,0),Vector3(.11,.014,83))
  for z in [-26,28]:
   var at=Vector3(s*37,.16,z)
   pool(w,at-Vector3.UP*.13,Vector2(9,9),ice,.37)
   w.text3(w,"VENT   /   E",at+Vector3(0,.23,0),.55,"#bcfffb").billboard=BaseMaterial3D.BILLBOARD_ENABLED
 terminal=w.text3(w,"",Vector3(0,8.1,32.94),.76,"#ffe09d",PI)

func penthouse(w):
 # Suspended game show set. All bracing lives outside the 9 x 9 playable grid.
 for j in 4:
  var r=j*PI*.5
  var turn=Vector3(0,r,0)
  var axis=Vector3.BACK.rotated(Vector3.UP,r)
  var right=Vector3.RIGHT.rotated(Vector3.UP,r)
  var hue=sun if j%2 else ice
  for s in [-1,1]:
   var mast=axis*41.1+right*38*s
   w.part(w,"cladding:1:9",mast,Vector3(2,63,2),turn)
   for section in 7:
    w.part(w,hue,mast+Vector3.UP*(section*6-12)-axis*1.14,Vector3(.23,5.1,.25),turn)
  for h in [21,24,-2]:
   var p=axis*40.5+Vector3.UP*h
   w.part(w,carbon,p,Vector3(84,.52,.65),turn)
   w.part(w,hue,p-axis*.35,Vector3(83,.144,.15),turn)
  for n in range(-11,12):
   var at=axis*40.5+right*n*3.4
   w.part(w,chrome,at+Vector3.UP*22.5,Vector3(.28,4.6,.31),Vector3(0,r,.84*(-1 if n%2 else 1)))
   w.part(w,bulb,at+Vector3.UP*19.9,Vector3(.98,.47,.6),Vector3(.65,r,0))
   for m in 2:
    w.part(w,ink,at-Vector3.UP*(8+m*14),Vector3(.63,16,.72),Vector3(0,r,.44*(-1 if n%2 else 1)))
  var panel=axis*41.2+Vector3.UP*12
  w.part(w,ink,panel,Vector3(32,8.2,1),turn)
  w.part(w,hue,panel+Vector3.UP*4.05,Vector3(32,.14,1.13),turn)
  w.text3(w,"N E T E A M     /     F L O O R     4 9",panel-axis*.59+Vector3.UP*2.12,1.37,"#9feeff",r+PI)
  var caption=w.text3(w,"LAST DESK STANDING" if w.mode=="collapse" else "CHAIR DERBY",panel-axis*.59-Vector3.UP*.92,2.38,"#fff2db",r+PI)
  if j==0:board=caption
 for n in 12:
  w.part(w,chrome,Vector3(0,-3.6-n*5.,0),Vector3(5.1,.8,5.1),Vector3.ZERO,"ring")

func plant(w):
 for s in [-1,1]:
  var y=7.4 if mode=="floor" else 11.6
  for n in 4:
   var x=(n*.54+26.)*s
   w.part(w,brass if n==1 else chrome,Vector3(x,y,0),Vector3(.38,88,.38),Vector3(PI/2,0,0),"tube")
  for z in range(-40,43,8):
   w.part(w,carbon,Vector3(26.86*s,y-.23,z),Vector3(3.14,.18,.37))
   w.part(w,bulb,Vector3(26.86*s,y-.36,z),Vector3(2.71,.08,.11))
  for k in [-1,1]:
   var at=Vector3(34*s,.026,34*k)
   pool(w,at,Vector2(13,13),ice if mode=="data" else sun,.25)
 if mode=="data":
  for z in [-10,10]:
   for s in [-1,1]:
    w.part(w,ice,Vector3(3.3*s,.022,z),Vector3(.084,.022,18))
    pool(w,Vector3(3.3*s,.024,z),Vector2(6,21),ice,.33)
  for s in [-1,1]:
   var o=Vector3(0,7.9,32*s)
   w.part(w,ink,o,Vector3(23,3.2,.47))
   w.part(w,ice,o-Vector3.UP*1.56,Vector3(23,.12,.55))
   w.text3(w,"NETEAM    /    CORE  "+("A" if s>0 else "B"),o+Vector3(0,0,-s*.31),1.7,"#aafff9",PI if s>0 else 0)
 if mode=="floor":
  for x in [-8.,8.]:
   for z in [-21.,0.,21.]:
    var at=Vector3(x,6.74,z)
    w.part(w,carbon,at,Vector3(5.4,.51,2.84),Vector3.ZERO,"tube")
    w.part(w,bulb,at-Vector3.UP*.245,Vector3(5.12,.15,2.6),Vector3.ZERO,"tube")
    pool(w,Vector3(x,.023,z),Vector2(14,10),bulb,.19)

func contact_shadow():
 if contact_mat==null:
  contact_mat=ShaderMaterial.new()
  contact_mat.shader=Shader.new()
  contact_mat.shader.code="""shader_type spatial;
render_mode unshaded, blend_mix, depth_draw_never, shadows_disabled;
void fragment(){
 vec2 d=UV*2.-1.;
 ALBEDO=vec3(.002,.006,.012);
 ALPHA=pow(max(1.-dot(d,d),0.),2.)*.5;
}"""
 return contact_mat

func ground(w,q,at):
 if at.y>.13 or at.y<-.1 or at.distance_squared_to(w.cam.position)>1400:return
 var foot=w.prop("sole"+q.id,"",at+Vector3.UP*.029,Vector3(1.44,.88,1),"panel")
 foot.rotation=Vector3(-PI/2,q.yaw,0)
 var shadow=contact_shadow()
 if foot.material_override!=shadow:
  foot.material_override=shadow
  foot.cast_shadow=0

func update(w,frame,_p):
 for j in blades.size():
  if blades[j].global_position.distance_squared_to(w.cam.position)<8100:blades[j].rotation.z=w.elapsed*(1.43+j*.19)
 if not frame.get("event"):return
 var event=frame.event
 if terminal:
  var state=int(event.get("stage",0))
  var caption=["SECURED","AWAITING KEYCARD","UNLOCKED","EXTRACTED"][clampi(state,0,3)]
  if caption!=last:
   last=caption
   terminal.text=caption
   terminal.modulate=Color("#79fff1" if state>1 else "#ffbd6a")
 if board:
  var caption=event.get("label","")
  if caption and caption!=last:
   last=caption
   board.text=caption
