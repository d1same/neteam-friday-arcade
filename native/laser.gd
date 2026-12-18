extends RefCounted

# Local forward is -Z. One indexed mesh for the whole optical assembly.
const dark=Color("#121c2a")
const gunmetal=Color("#364558")
const edge=Color("#8b9eb2")
const ivory=Color("#e7eaed")
const copper=Color("#f29337")
const neon=Color(0,1,1,0)
const lens=Color(1,1,1,0)
const indicator=Color(1,0,0,0)
var mesh
var mat
var surface=SurfaceTool.new()
var glow_shader
var grip
var cloth

func face(a,b,c,d,col):
 var normal=(b-a).cross(c-a).normalized()
 for v in [a,c,b,a,d,c]:
  surface.set_color(col)
  surface.set_normal(normal)
  surface.add_vertex(v)

# Loft chamfered sections along the optical axis. Each station describes
# longitudinal position, half-width, half-height and vertical centre.
func hull(stations,col,x=0.0):
 var prev=[]
 for st in stations:
  var pts=[]
  for unit in [Vector2(1,.61),Vector2(.67,1),Vector2(-.67,1),Vector2(-1,.61),Vector2(-1,-.61),Vector2(-.67,-1),Vector2(.67,-1),Vector2(1,-.61)]:
   pts.append(Vector3(x+unit.x*st[1],st[3]+unit.y*st[2],st[0]))
  if prev:
   for i in 8:face(prev[i-1],prev[i],pts[i],pts[i-1],col)
  if not prev or st==stations.back():
   for i in 8:
    var ctr=Vector3(x,st[3],st[0])
    if not prev:face(pts[i],pts[i-1],ctr,ctr,col)
    else:face(pts[i-1],pts[i],ctr,ctr,col)
  prev=pts

func trim(z,depth,w,h,y,c,x=0.):
 hull([[z-depth*.5,w,h,y],[z+depth*.5,w,h,y]],c,x)

func ring(z,y,outer,inner,depth,col,start=0.,arc=TAU,x=0.):
 var n=maxi(3,ceili(40*arc/TAU))
 var center=Vector3(x,y,z)
 var dz=Vector3.BACK*depth*.5
 for j in n:
  var a=start+arc*j/n
  var b=a+arc/n
  var u=Vector3(cos(a),sin(a),0)
  var v=Vector3(cos(b),sin(b),0)
  var p=center+outer*u
  var q=center+outer*v
  var r=center+inner*v
  var s=center+inner*u
  face(p+dz,q+dz,r+dz,s+dz,col)
  face(s-dz,r-dz,q-dz,p-dz,col)
  face(p-dz,q-dz,q+dz,p+dz,col)
  face(r-dz,s-dz,s+dz,r+dz,col)
  if j==0 and arc<TAU:face(s-dz,p-dz,p+dz,s+dz,col)
  if j==n-1 and arc<TAU:face(q-dz,r-dz,r+dz,q+dz,col)

# Closed elliptical sections along a centre line for gloves and sleeve folds.
func sweep(path,radii,col,axis=Vector3.BACK,segments=12):
 var prev=[]
 for j in path.size():
  var tangent=(path[mini(j+1,path.size()-1)]-path[maxi(j-1,0)]).normalized()
  var across=axis.cross(tangent).normalized()
  var up=tangent.cross(across)
  var pts=[]
  for k in segments:
   var a=TAU*k/segments
   pts.append(path[j]+across*cos(a)*radii[j].x+up*sin(a)*radii[j].y)
  for k in segments:
   if prev:
    for v in [prev[k-1],pts[k],prev[k],prev[k-1],pts[k-1],pts[k]]:
     surface.set_color(col)
     var radial=(v-path[j]) if v in pts else (v-path[j-1])
     surface.set_normal(radial.normalized())
     surface.add_vertex(v)
   if j==0:face(pts[k],pts[k-1],path[j],path[j],col)
   elif j==path.size()-1:face(pts[k-1],pts[k],path[j],path[j],col)
  prev=pts
func digit(path,radius,col):
 var sections=[]
 for j in path.size():sections.append(Vector2.ONE*radius*(.72 if j==path.size()-1 else 1.))
 sweep(path,sections,col,Vector3.UP,9)
func sleeve(wrist,elbow):
 var dir=elbow-wrist
 var seam=Color("#334357")
 var fabric=Color("#243c58")
 var path=[]
 var radii=[]
 for j in 22:
  var f=j/21.
  path.append(wrist+dir*f+Vector3(0,-sin(f*PI)*.021,0))
  radii.append(Vector2(.081,.074)*(1.+f*.61+.038*sin(j*2.7)))
 sweep(path,radii,fabric)
 for strip in [[.01,.23,.086,dark],[.055,.076,.089,seam],[.14,.172,.092,copper],[.18,.28,.093,gunmetal],[.212,.25,.095,dark],[.251,.259,.098,ivory],[.28,.305,.099,seam],[.365,.382,.105,seam],[.61,.64,.118,seam]]:
  var r=Vector2(strip[2],strip[2]*.94)
  sweep([wrist+dir*strip[0],wrist+dir*strip[1]],[r,r],strip[3])
func arms():
 surface=SurfaceTool.new()
 surface.begin(Mesh.PRIMITIVE_TRIANGLES)
 var leather=Color("#202737")
 var pads=Color("#384457")
 # Trigger hand. The web of the thumb sits behind the grip, index on the switch.
 var wrist=Vector3(.130,-.173,.167)
 sleeve(wrist,Vector3(.55,-.383,.36))
 sweep([wrist,Vector3(.081,-.16,.124),Vector3(.061,-.145,.067),Vector3(.045,-.137,.001)],[Vector2(.082,.07),Vector2(.081,.072),Vector2(.079,.069),Vector2(.069,.055)],leather,Vector3.UP)
 for j in 4:
  var y=-.108-.034*j
  var z=-.046+.007*j
  digit([Vector3(.085,y,.063),Vector3(.065,y+.006,z+.028),Vector3(.03,y,z-.02),Vector3(-.02,y,z-.028),Vector3(-.053,y,z+.004)],.021,dark)
  trim(.004,.052,.021,.015,y,pads,.066)
 digit([Vector3(.052,-.15,.139),Vector3(-.033,-.129,.106),Vector3(-.069,-.112,.051),Vector3(-.078,-.111,-.023)],.032,leather)
 hull([[.054,.038,.037,-.149],[.114,.051,.041,-.145],[.148,.03,.03,-.155]],pads,.104)
 for i in 3:trim(.092+i*.017,.008,.017,.016,-.117,dark,.12)
 # Support hand curls up the left side of the foregrip, thumb forward.
 var left=Vector3(-.129,-.166,-.195)
 sleeve(left,Vector3(-.553,-.55,.16))
 sweep([left,Vector3(-.084,-.151,-.253),Vector3(-.065,-.129,-.322),Vector3(-.075,-.114,-.385)],[Vector2(.085,.074),Vector2(.083,.069),Vector2(.08,.065),Vector2(.049,.05)],leather,Vector3.UP)
 for j in 4:
  var z=-.367+.043*j
  digit([Vector3(-.082,-.16,z),Vector3(-.014,-.18,z+.002),Vector3(.059,-.15,z+.005),Vector3(.068,-.095,z)],.024,dark)
  trim(z,.035,.026,.028,-.139,pads,-.115)
 digit([Vector3(-.113,-.137,-.2),Vector3(-.15,-.08,-.239),Vector3(-.154,-.035,-.307),Vector3(-.15,-.018,-.362)],.032,leather)
 hull([[-.333,.013,.019,-.035],[-.301,.017,.025,-.046],[-.266,.014,.018,-.056]],pads,-.177)
 for j in 3:trim(-.289-.021*j,.006,.01,.016,-.048,dark,-.192)
 surface.index()
 grip=surface.commit()

func build():
 surface.begin(Mesh.PRIMITIVE_TRIANGLES)
 # Rear power cell with an exposed concentric charge gauge.
 hull([[-.34,.078,.044,-.067],[-.16,.098,.07,-.064],[.16,.098,.084,-.051],[.209,.078,.071,-.03]],dark)
 hull([[-.151,.083,.071,0],[-.079,.112,.099,0],[.114,.121,.112,0],[.165,.113,.103,0]],gunmetal)
 ring(.174,0,.107,.003,.044,dark)
 ring(.197,0,.101,.086,.009,edge)
 ring(.204,0,.094,.072,.012,dark)
 for n in 16:
  var a=n*TAU/16
  ring(.211,0,.086,.074,.009,indicator,a,.30)
  ring(.216,0,.100,.093,.014,gunmetal,a,.22)
 ring(.212,0,.069,.059,.018,edge)
 ring(.224,0,.061,.003,.012,dark)
 ring(.231,0,.056,.052,.004,neon)
 ring(.232,0,.048,.033,.008,gunmetal)
 ring(.235,0,.031,.001,.009,neon)
 ring(.241,0,.019,.0001,.003,lens)
 # Focusing chamber, superconducting hoops and suspended emitter forks.
 ring(-.348,.026,.052,.001,.486,neon)
 ring(-.35,.026,.056,.050,.484,lens,-.3,.51)
 for j in 8:
  var z=-.165-j*.048
  ring(z,.026,.080,.054,.014,gunmetal)
  ring(z+.008,.026,.074,.062,.003,edge)
  ring(z-.007,.026,.081,.078,.006,neon)
 for z in [-.129,-.556,-.602]:
  ring(z,.026,.093,.045,.035,dark)
  ring(z+.019,.026,.09,.065,.006,edge)
  ring(z+.024,.026,.084,.079,.004,neon)
 ring(-.622,.026,.061,.038,.133,edge)
 ring(-.681,.026,.066,.039,.051,dark)
 ring(-.709,.026,.06,.046,.012,neon)
 for s in [-1.,1.]:
  var x=s*.108
  hull([[-.63,.009,.016,-.014],[-.51,.024,.038,-.027],[-.212,.023,.038,-.026],[-.12,.017,.053,-.009]],gunmetal,x)
  trim(-.35,.34,.005,.006,.010,neon,x)
  hull([[-.796,.012,.008,.032],[-.734,.026,.04,.038],[-.548,.035,.071,.023],[-.477,.028,.061,.014],[-.413,.014,.013,-.013]],ivory,x)
  trim(-.57,.019,.037,.074,.023,copper,x)
  trim(-.543,.032,.037,.074,.023,dark,x)
  trim(-.535,.006,.038,.075,.023,neon,x)
  trim(-.683,.123,.005,.007,.021,neon,s*.076)
  trim(-.732,.056,.026,.009,.080,neon,x)
  hull([[-.225,.014,.021,-.023],[-.102,.04,.073,.012],[.09,.038,.082,.01],[.164,.019,.058,.001]],ivory,x)
  trim(.076,.019,.041,.085,.009,copper,x)
  trim(.052,.016,.041,.085,.009,dark,x)
  trim(-.038,.134,.032,.012,.088,dark,x)
  trim(-.038,.116,.011,.005,.1,neon,x)
  for i in 5:trim(-.08+.022*i,.011,.005,.033,.009,gunmetal,x+s*.039)
  ring(.165,.012,.014,.003,.008,gunmetal,0.,TAU,x)
  ring(.17,.012,.007,.001,.005,edge,0.,TAU,x)
  # Open reflex sight. The optical centre is on the actual view ray in ADS.
  trim(-.027,.054,.009,.048,.126,dark,.058*s)
  trim(-.013,.018,.006,.017,.151,neon,.05*s)
 ring(-.027,.174,.062,.053,.038,gunmetal,0,TAU)
 ring(-.005,.174,.061,.054,.007,dark)
 ring(0,.174,.054,.052,.004,neon,0,PI)
 for i in 3:trim(.081+.019*i,.012,.034,.006,.114,gunmetal)
 trim(-.018,.087,.035,.064,-.174,gunmetal)
 trim(-.29,.117,.043,.048,-.115,dark)
 surface.index()
 mesh=surface.commit()
 arms()
 mat=ShaderMaterial.new()
 mat.shader=Shader.new()
 mat.shader.code="""shader_type spatial;
render_mode cull_disabled;
uniform vec3 hue : source_color = vec3(0.0,0.82,1.);
uniform float charge = 1.;
uniform float flash = 0.;
uniform float clock = 0.;
varying vec3 pos;
void vertex(){ pos=VERTEX; }
void fragment(){
 vec3 paint=COLOR.rgb;
 float grain=fract(sin(dot(floor(pos*1750.),vec3(12.19,33.45,2.11)))*43758.5453);
 float rim=pow(1.-max(dot(NORMAL,VIEW),0.),3.);
 if (COLOR.a<.5){
  float flow=.72+.24*sin(35.*pos.z+9.*clock);
  float scale=.22+.74*charge+flash;
  if(paint.g<.1){
   float level=fract(atan(pos.x,-pos.y)/6.283185+.5);
   scale=step(level,charge);
   flow=.9;
  }
  vec3 light=mix(hue,vec3(1.),paint.r*paint.g+.23*flash);
  ALBEDO=light*.13;
  EMISSION=light*flow*scale*2.1;
  METALLIC=.34;
  ROUGHNESS=.2;
 }else{
  ALBEDO=paint*(.81+grain*.18);
  METALLIC=paint.r>.69?.32:.69;
  ROUGHNESS=.24+.19*grain;
  float pool=exp(-14.*abs(pos.z+.355))*(.2+.8*charge);
  EMISSION=vec3(.045,.069,.093)*rim+hue*(pool*.28+.17*flash)*(.35+rim);
 }
}"""
 glow_shader=Shader.new()
 glow_shader.code="""shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, shadows_disabled;
uniform vec3 tint : source_color;
uniform float energy=1.;
void fragment(){
 vec2 q=UV*2.-1.;
 float r=length(q);
 float star=exp(-abs(q.y)*65.-abs(q.x)*3.);
 ALBEDO=tint;
 ALPHA=energy*(pow(max(1.-r,0.),3.)+.34*star);
}"""

func flare(parent,pos,size,color):
 var obj=MeshInstance3D.new()
 parent.add_child(obj)
 obj.position=pos
 var panel=QuadMesh.new()
 panel.size=size
 obj.mesh=panel
 var m=ShaderMaterial.new()
 m.shader=glow_shader
 m.set_shader_parameter("tint",Color(color))
 obj.material_override=m
 obj.cast_shadow=0
 return obj

func create(parent,tint,local):
 var obj=MeshInstance3D.new()
 parent.add_child(obj)
 obj.mesh=mesh
 obj.material_override=mat.duplicate()
 obj.material_override.set_shader_parameter("hue",Color(tint))
 if local:
  obj.cast_shadow=0
  var hands=MeshInstance3D.new()
  obj.add_child(hands)
  hands.mesh=grip
  cloth=ShaderMaterial.new()
  cloth.shader=Shader.new()
  cloth.shader.code="""shader_type spatial;
render_mode cull_disabled;
varying vec3 p;
void vertex(){p=VERTEX;}
void fragment(){
 vec3 paint=COLOR.rgb;
 float warp=sin(730.*(p.x+p.y)+450.*p.z)*sin(840.*(p.x-p.y));
 float grain=fract(sin(dot(floor(p*1320.),vec3(12.19,33.45,2.11)))*43758.5453);
 ALBEDO=paint*(1.14+.11*warp+.21*grain);
 ROUGHNESS=.71+.09*grain;
 METALLIC=.045;
 EMISSION=paint*.15;
}"""
  hands.material_override=cloth
  hands.cast_shadow=0
 return obj
