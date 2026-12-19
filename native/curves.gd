extends RefCounted
# All curved surfaces on the map share one mesh per material. Positions
# along the perimeter are in metres so window and metal textures stay in scale.
var batches={}
var edges={}
var centre
var top
var height
var width
var depth
var radius
var points
var length
const alloy="#788596"
const dark="#152331"
const trim="#334251"
const pearl="#d1d6d6"
const amber="#e68437"

func begin(base,w,d,h,r,detail=10):
 centre=base;width=w;depth=d;height=h;radius=r
 top=base+Vector3.UP*h
 var key=Vector4(w,d,r,detail)
 if not edges.has(key):
  var path=[]
  var dist=0.
  for side in 4:
   var mid=PI*.5*(side+.5)
   var pivot=Vector3(signf(cos(mid))*(w*.5-r),0,signf(sin(mid))*(d*.5-r))
   for i in detail+1:
    var a=PI*.5*(side+float(i)/detail)
    var normal=Vector3(cos(a),0,sin(a))
    var p=pivot+normal*r
    if path:
     var step=p.distance_to(path[-1][0])
     if step<.00001:continue
     dist+=step
    path.append([p,normal,dist])
  var last=path[-1][0].distance_to(path[0][0])
  if last>.00001:path.append([path[0][0],path[0][1],dist+last])
  edges[key]=path
 points=edges[key]
 length=points[-1][2]

func batch(key):
 if not batches.has(key):
  var st=SurfaceTool.new()
  st.begin(Mesh.PRIMITIVE_TRIANGLES)
  batches[key]=st
 return batches[key]

func vertex(st,p,n,u,v):
 st.set_uv(Vector2(u,v))
 st.set_normal(n)
 st.add_vertex(p)

func band(key,bottom,upper,out=0.,end=null,tiles=1.,rows=1.,wave=0.,phase=0.):
 var st=batch(key)
 var e=out if end==null else end
 var rise=upper-bottom
 var run=e-out
 var prev=[]
 for p in points:
  var t=p[2]/length
  var lift=sin(t*TAU*2.+phase)*wave
  var a=centre+p[0]+p[1]*out+Vector3.UP*(bottom+lift)
  var b=centre+p[0]+p[1]*e+Vector3.UP*(upper+lift)
  var n=(p[1]*rise-Vector3.UP*run).normalized()
  var u=t*tiles
  if prev:
   vertex(st,prev[0],prev[2],prev[3],rows)
   vertex(st,a,n,u,rows)
   vertex(st,b,n,u,0)
   vertex(st,prev[0],prev[2],prev[3],rows)
   vertex(st,b,n,u,0)
   vertex(st,prev[1],prev[2],prev[3],0)
  prev=[a,b,n,u]

func lid(key,y,inset=0.):
 var st=batch(key)
 var prev
 var uv
 var origin=centre+Vector3.UP*y
 for p in points:
  var v=p[0]-p[1]*inset
  var xy=Vector2(.5+v.x/width,.5+v.z/depth)
  if prev!=null:
   vertex(st,origin,Vector3.UP,.5,.5)
   vertex(st,origin+prev,Vector3.UP,uv.x,uv.y)
   vertex(st,origin+v,Vector3.UP,xy.x,xy.y)
  prev=v;uv=xy

func shell(key,colour,h):
 # Inset ceramic foot and rolled edge around the upper deck.
 var bevel=minf(.085,radius*.13)
 band(dark,0.,.077,-bevel,0.)
 band(trim,.077,.127)
 band(key,.127,h-.16,0.,0.,maxf(1,round(length/4.)))
 band(dark,h-.16,h-.08,.004)
 band(colour,h-.099,h-.072,.009)
 band(alloy,h-.072,h-.03,.004,-bevel*.28)
 band(trim,h-.03,h,-bevel*.28,-bevel)
 lid("deck",h,bevel)

func vent(world,pos,diameter,c):
 # Axial fan and protective circular grille. Kept flush with walkable surfaces.
 world.part(world,dark,pos+Vector3.UP*.005,Vector3(diameter,.009,diameter),Vector3.ZERO,"tube")
 for j in 12:
  var angle=TAU*j/12.
  var n=Vector3(sin(angle),0,cos(angle))
  world.part(world,alloy,pos+n*diameter*.267+Vector3.UP*.017,Vector3(.144,.01,.36)*diameter,Vector3(.031,angle+.29,0),"orb")
 for scale in [.97,.78,.59,.4]:
  world.part(world,trim,pos+Vector3.UP*.032,Vector3(scale,.048,scale)*diameter,Vector3.ZERO,"ring")
 world.part(world,c,pos+Vector3.UP*.028,Vector3(.23,.031,.23)*diameter,Vector3.ZERO,"orb")

func cover(world,b,accent):
 var style=b[6]
 var h=b[4]-b[5]
 var size=minf(b[2],b[3])
 var base=Vector3(b[0],b[5],b[1])
 var c="+"+accent
 var dock=world.map_id=="port"
 var ice=world.map_id=="reactor"
 var high=style=="suite" or style=="warehouse" or (world.map_id=="plaza" and h>=4.)
 begin(base,b[2],b[3],h,b[7],4 if world.quality==0 else 10)
 if b[5]==0:
  lid("#313741",.009,-.074)
 if high:
  var facade="brick" if dock else "facade"
  shell(facade,c,h)
  var floors=maxi(1,int(h/2.1))
  band(dark,.11,.31,.022)
  for j in range(1,floors):
   var y=j*h/floors
   band(trim,y-.086,y+.012,.014,.036)
   band(alloy,y+.012,y+.063,.036,.01)
  for j in range(0,points.size()-1,2):
   var p=points[j]
   world.part(world,trim,base+p[0]+Vector3.UP*(h*.5),Vector3(.058,h-.18,.058),Vector3.ZERO,"tube")
  # Sweeping sunshade tracks the curved glazing.
  var y=h*.772
  var wave=h*.073
  band(dark,y-.14,y-.07,.009,.081,1,1,wave)
  band(pearl,y-.07,y+.132,.081,.04,1,1,wave)
  band(c,y-.082,y-.046,.084,.084,1,1,wave)
  vent(world,top,size*.48,trim)
  return
 var tank=ice or dock
 var paint="freight" if dock and style=="freight" else "cladding"
 shell(paint,c,h)
 band(dark,.13,.21,.012)
 band(amber if dock else alloy,.21,.28,.018,.003)
 var phase=fposmod(b[0]+b[1],TAU)
 if h>1.15:
  var y=h*.49
  var wave=h*.093 if not tank else .0
  # Wrap a diagonal service collar around the housing.
  band(dark,y-.234,y+.165,.018,.018,1.,1.,wave,phase)
  band(c,y-.197,y-.144,.024,.024,1.,1.,wave,phase)
  band(amber if dock else pearl,y-.112,y+.117,.031,.031,1.,1.,wave,phase)
  band(alloy,y+.117,y+.171,.031,.003,1.,1.,wave,phase)
 if h>2.6:
  for j in 4:
   var y=h-.324-j*.104
   band(trim,y,y+.061,.034,.002)
  if ice or h>4.:
   band("#1c4857",.38,h*.32,.013)
   for j in range(0,points.size()-1,2):
    var v=points[j]
    world.part(world,c,base+v[0]+v[1]*.022+Vector3.UP*(.19+h*.16),Vector3(.039,h*.32-.42,.039),Vector3.ZERO,"tube")
 if size>=1.8:
  vent(world,top,size*.64,amber if dock else c)
  if size>2.4:
   # Recessed service ports with radial vanes on the exposed faces.
   var axis=Vector3.BACK if width>=depth else Vector3.RIGHT
   for sign in [-1,1]:
    var f=axis*sign
    var hub=centre+f*(size*.5+.028)+Vector3.UP*(height*.48)
    var rot=Vector3(PI*.5,atan2(f.x,f.z),0)
    var r=minf(.665,size*.219)
    world.part(world,dark,hub,Vector3(r,.051,r),rot,"tube")
    world.part(world,alloy,hub+f*.031,Vector3(r,.15,r),rot,"ring")
    world.part(world,c,hub+f*.04,Vector3(.76*r,.11,.76*r),rot,"ring")
    world.part(world,trim,hub+f*.044,Vector3(.46*r,.06,.46*r),rot,"tube")

func tower(world,origin,w,h):
 begin(origin,w,w,h,w*.5,6)
 var floors=maxi(1,int(h/12.))
 band("facade",0.,h,0.,0.,4.,floors)
 band("retail",0.,3.6,.037,.037,4.)
 var light="+#69daff" if world.night else "+#ffc177"
 for i in range(1,floors+1):
  var y=h*i/floors
  band(trim,y-.54,y-.3,.02,.14)
  band(alloy,y-.3,y,.14,.01)
 band(light,h-.51,h-.39,.145)
 band(trim,h,h+1.1,0.,-.66)
 lid(dark,h+1.1,.66)
 for ratio in [.68,.46]:
  var size=w*ratio
  world.part(world,"facade",top+Vector3.UP*1.1,Vector3(size,4.2/ratio,size),Vector3.ZERO,"tube")
 world.part(world,alloy,top+Vector3.UP*8,Vector3(.26,14,.26),Vector3.ZERO,"tube")
 world.part(world,"+#ff3518",top+Vector3.UP*15,Vector3.ONE*.43,Vector3.ZERO,"orb")

func finish(world):
 for key in batches:
  var st=batches[key]
  if world.quality>0:st.index()
  if world.quality>0 and key in ["cladding","deck","brick","freight"]:st.generate_tangents()
  var obj=MeshInstance3D.new()
  obj.mesh=st.commit()
  obj.material_override=world.material(key)
  if key.begins_with("+"):obj.cast_shadow=0
  world.add_child(obj)
 batches.clear()
 edges.clear()
