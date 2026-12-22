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

# Elliptical sections that can shift sideways as the housing tapers. Derive
# side normals from both profile tangents so specular highlights follow the curve.
func hull(stations,col,x=0.0):
 var n=24 if stations.size()>2 else 12
 var last_normals=[]
 var rings=[]
 for st in stations:
  var pts=[]
  var off=x+(st[4] if st.size()>4 else 0.)
  for i in n:
   var a=TAU*i/n
   pts.append(Vector3(off+cos(a)*st[1],st[3]+sin(a)*st[2],st[0]))
  rings.append(pts)
 for j in rings.size():
  var before=rings[maxi(j-1,0)]
  var after=rings[mini(j+1,rings.size()-1)]
  var ring_now=rings[j]
  var normals=[]
  for i in n:
   var tangent=ring_now[(i+1)%n]-ring_now[i-1]
   normals.append(tangent.cross(after[i]-before[i]).normalized())
  if j>0:
   var sides=rings[j-1]
   for i in n:
    var m=posmod(i-1,n)
    for k in [m,m+n,i,i,m+n,i+n]:
     var idx=posmod(k,n)
     var current=k>=n
     surface.set_color(col)
     surface.set_normal(normals[idx] if current else last_normals[idx])
     surface.add_vertex(ring_now[idx] if current else sides[idx])
  if j==0 or j==rings.size()-1:
   var ctr=(ring_now[0]+ring_now[n/2])*.5
   for i in n:
    if j==0:face(ring_now[i],ring_now[i-1],ctr,ctr,col)
    else:face(ring_now[i-1],ring_now[i],ctr,ctr,col)
  last_normals=normals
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

# Breach Ops uses the gloved grip and the same sight axis as the arena rig.
# Each weapon is one cached mesh, shared by the view model and other players.
var weapons={}
const barrels=[-.90,-.67,-.96,-1.13]
func firearm(id):
 if weapons.has(id):return weapons[id]
 surface=SurfaceTool.new()
 surface.begin(Mesh.PRIMITIVE_TRIANGLES)
 var metal=Color("#252c35")
 var finish=[Color("#887055"),Color("#47545e"),Color("#854638"),Color("#59614c")][id]
 var tip=barrels[id]
 var end=[-.63,-.47,-.54,-.70][id]
 # Tapered upper receiver, stock, magazine and charging handle.
 hull([[end,.052,.06,.014],[-.29,.074,.081,.008],[-.14,.079,.088,.01],[.13,.075,.085,.01],[.18,.06,.07,.013]],finish)
 hull([[-.29,.06,.053,-.056],[.08,.066,.07,-.05],[.16,.055,.052,-.04]],metal)
 hull([[.11,.052,.061,0],[.25,.056,.062,0],[.43,.048,.068,-.02],[.45,.039,.062,-.02]],dark)
 hull([[-.255,.039,.045,-.105],[-.186,.049,.122,-.16],[-.13,.044,.082,-.142]],metal)
 trim(.117,.024,.092,.012,.059,metal)
 for side in [-1.,1.]:
  trim(-.08,.28,.009,.029,.007,metal,.071*side)
  for n in 7:trim(-.17+n*.037,.008,.006,.02,.009,gunmetal,.08*side)
  for n in 3:ring(.15,.03,.012,.003,.013,edge,0.,TAU,side*(.027+.013*n))
 # Molded pistol grip and support under the forward hand.
 hull([[-.089,.036,.094,-.125],[-.05,.048,.12,-.147],[.038,.049,.119,-.156],[.055,.04,.097,-.154]],metal)
 trim(-.332,.19,.049,.052,-.093,metal)
 # Ribbed handguard with a brushed barrel, front post and muzzle brake.
 var length=absf(end+.29)
 for j in 10:
  var z=end+.014+length*j/10.
  ring(z,.015,.077,.055,.016,metal if j%3 else gunmetal)
 trim((tip+end)*.5,end-tip,.032,.032,.015,gunmetal)
 ring(tip+.06,.015,.046,.024,.12,metal)
 for j in 4:ring(tip+.026*j,.015,.048,.04,.009,gunmetal)
 if id==2:
  trim(-.65,.48,.034,.034,-.062,metal)
  for n in 9:ring(-.67+n*.023,-.06,.063,.022,.021,finish)
 elif id==1:
  ring(tip+.095,.015,.062,.042,.19,dark)
 for j in 14:trim(-.31+j*.03,.022,.047,.012,.091,metal)
 if id==3:
  for z in [-.27,.019]:trim(z,.044,.034,.035,.12,metal)
  ring(-.11,.174,.071,.055,.48,metal)
  for z in [-.352,-.34,.113,.134]:ring(z,.174,.084,.054,.016,gunmetal)
  for n in 12:ring(.03+n*.004,.174,.079,.067,.002,dark)
  trim(-.09,.058,.034,.039,.26,metal)
 else:
  for side in [-1.,1.]:trim(-.042,.054,.012,.032,.121,metal,.05*side)
  ring(-.042,.174,.064,.052,.045,metal)
  ring(-.018,.174,.062,.053,.006,edge)
  trim(end,.02,.006,.03,.116,metal)
  trim(end,.017,.004,.006,.147,neon)
 surface.index()
 weapons[id]=surface.commit()
 return weapons[id]

# A remote rifle covers only a few pixels at arena distances. Keep the
# emitter, rails and glowing coils, without the first-person gauge internals.
var remote_mesh
func distant_rifle():
 if remote_mesh:return remote_mesh
 surface=SurfaceTool.new()
 surface.begin(Mesh.PRIMITIVE_TRIANGLES)
 hull([[-.18,.09,.08,0.],[-.06,.13,.12,0.],[.14,.12,.11,0.],[.21,.09,.08,0.]],gunmetal)
 trim(.216,.02,.062,.062,0.,neon)
 trim(-.38,.51,.063,.063,.026,neon)
 for j in 6:trim(-.17-.073*j,.037,.086,.086,.026,dark)
 trim(-.65,.1,.074,.074,.026,edge)
 trim(-.71,.025,.058,.058,.026,lens)
 for side in [-1.,1.]:
  trim(-.34,.52,.023,.032,-.02,gunmetal,side*.103)
  hull([[-.81,.009,.012,.05],[-.57,.032,.072,.024],[-.43,.018,.034,-.02]],ivory,side*.098)
 surface.index()
 remote_mesh=surface.commit()
 return remote_mesh

func build():
 surface.begin(Mesh.PRIMITIVE_TRIANGLES)
 # Rear power cell with an exposed concentric charge gauge.
 hull([[-.34,.078,.044,-.067],[-.16,.098,.07,-.064],[.16,.098,.084,-.051],[.209,.078,.071,-.03]],dark)
 hull([[-.18,.076,.066,.012],[-.129,.092,.078,.009],[-.075,.111,.096,.004],[.037,.129,.111,.002],[.125,.122,.112,0],[.163,.107,.102,0]],gunmetal)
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
  # A pair of arched conducting rails around the exposed focusing rings.
  var rail=[];var wire=[];var thick=[];var thin=[]
  for j in 15:
   var t=j/14.
   var bulge=sin(PI*t)
   var p=Vector3(s*(.094+.033*bulge),.002-.048*bulge,-.649+t*.58)
   rail.append(p);wire.append(p+Vector3(0,.022,0))
   thick.append(Vector2(.021,.03));thin.append(Vector2(.006,.006))
  sweep(rail,thick,gunmetal,Vector3.UP)
  sweep(wire,thin,neon,Vector3.UP)
  hull([[-.812,.006,.009,.052,-.035*s],[-.759,.019,.032,.053,-.024*s],[-.666,.026,.051,.04,-.009*s],[-.563,.034,.073,.021],[-.51,.029,.067,.009],[-.449,.016,.033,-.025,.01*s],[-.427,.007,.01,-.038,.014*s]],ivory,x)
  trim(-.568,.017,.035,.076,.02,copper,x)
  trim(-.539,.029,.035,.075,.017,dark,x)
  trim(-.532,.007,.036,.076,.017,neon,x)
  hull([[-.782,.003,.006,.077],[-.739,.009,.011,.081],[-.638,.004,.008,.086]],neon,x-s*.018)
  # Continuous ceramic cheeks curl down into the grip.
  hull([[-.246,.006,.008,-.038,.014*s],[-.195,.027,.043,-.023,.012*s],[-.117,.042,.071,.002],[.018,.043,.082,.008],[.087,.039,.076,.002],[.141,.033,.06,-.017,-.01*s],[.172,.016,.029,-.036,-.027*s],[.178,.005,.008,-.041,-.038*s]],ivory,x)
  trim(.071,.018,.041,.08,.004,copper,x)
  trim(.052,.013,.043,.083,.005,dark,x)
  var pipe=[];var glow=[];var casing=[];var filament=[]
  for j in 15:
   var t=j/14.
   var y=.025+.06*sin(t*PI*.94)
   var p=Vector3(x+s*(.014-.02*t),y,-.182+t*.316)
   pipe.append(p);glow.append(p+Vector3(0,.011,0))
   casing.append(Vector2(.016,.017));filament.append(Vector2(.006,.008))
  sweep(pipe,casing,dark,Vector3.UP)
  sweep(glow,filament,neon,Vector3.UP)
  for i in 5:
   var z=-.097+.024*i
   hull([[z-.009,.002,.006,-.023],[z,.006,.031,.0],[z+.007,.003,.016,.021]],gunmetal,x+s*.041)
  ring(.151,-.022,.014,.002,.006,gunmetal,0.,TAU,x-s*.012)
  ring(.157,-.022,.007,.001,.006,edge,0.,TAU,x-s*.012)
  # Open reflex sight. The optical centre is on the actual view ray in ADS.
  trim(-.027,.054,.009,.048,.126,dark,.058*s)
  trim(-.013,.018,.006,.017,.151,neon,.05*s)
 ring(-.027,.174,.062,.053,.038,gunmetal,0,TAU)
 ring(-.005,.174,.061,.054,.007,dark)
 ring(0,.174,.054,.052,.004,neon,0,PI)
 for j in 4:ring(.066+j*.019,0,.118,.112,.008,edge if j==3 else dark,1.28,.58)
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
uniform float heat = 0.;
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
  vec3 light=mix(mix(hue,vec3(1.,.045,.005),smoothstep(.18,.93,heat)),vec3(1.),paint.r*paint.g+.23*flash);
  ALBEDO=light*.13;
  EMISSION=light*flow*scale*2.1;
  METALLIC=.34;
  ROUGHNESS=.2;
 }else{
  float grooves=abs(sin(pos.z*292.+pos.x*124.+pos.y*23.));
  float brush=.5+.5*sin(pos.z*1751.+grain*.46);
  float panel=1.-smoothstep(.0,.064,grooves);
  float glazed=step(.69,paint.r);
  ALBEDO=paint*(.87+grain*.15+brush*.08-panel*.086);
  METALLIC=mix(.76,.22,glazed);
  ROUGHNESS=.21+.13*grain+.065*brush+.11*panel;
  float pool=exp(-14.*abs(pos.z+.355))*(.2+.8*charge);
  EMISSION=vec3(.056,.083,.14)*rim+hue*(pool*.31+.22*flash)*(.35+rim);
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
