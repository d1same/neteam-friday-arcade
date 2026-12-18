extends RefCounted

# Tokyo Ridge. Positions are expressed along the banked spline so the visual
# shoulders follow the same bends and elevation as the authoritative road.
const INK="#122235"
const CRIMSON="#ac3829"
const PAPER="+#ffbe73"
const ICE="+#4ceaff"
const EMBER="+#ff6037"
const ROCK="basalt:4:5"
const UP=Vector3.UP
var spline=[]
var shortcut=[]
var lamp
var falls

func build(w,banks):
 if w.map_id!="touge":return
 spline=banks
 var corner=int(w.level.cut.corner)
 shortcut=[banks[corner-5][0],banks[corner+5][0]]
 tunnel(w,11,21)
 cascade(w,30,1,43.)
 cascade(w,71,1,32.)
 village(w,47,1)
 village(w,59,-1)
 village(w,83,1)
 for turn in [[48,1],[60,-1],[72,1],[84,1],[96,-1],[0,1]]:
  corner_signs(w,turn[0],turn[1])

func row(j):return spline[posmod(j,spline.size()-1)]
func along(j):return ((row(j+1)[0]-row(j-1)[0])*Vector3(1,0,1)).normalized()
func beside(j):return (row(j)[1]*Vector3(1,0,1)).normalized()
func yaw(face):return atan2(face.x,face.z)

# Check the whole route and the bypass, including the space between samples.
func outside(p,radius):
 var xy=Vector2(p.x,p.z)
 for i in spline.size():
  var a=spline[i][0] if i<spline.size()-1 else shortcut[0]
  var b=spline[i+1][0] if i<spline.size()-1 else shortcut[1]
  var closest=Geometry2D.get_closest_point_to_segment(xy,Vector2(a.x,a.z),Vector2(b.x,b.z))
  var safe=12.35+radius if i<spline.size()-1 else 7.65+radius
  if xy.distance_squared_to(closest)<safe*safe:return false
 return true

func arch(j,angle):
 var r=row(j)
 return r[0]+beside(j)*cos(angle)*13.34+UP*(6.45+sin(angle)*5.6)

func tunnel(w,start,end):
 # Extrude one continuous vaulted lining. The low edge stays beyond the
 # barriers and the crown clears the overhead signs and both lamp arms.
 var lining=SurfaceTool.new()
 lining.begin(Mesh.PRIMITIVE_TRIANGLES)
 for j in range(start,end+1):
  var r=row(j)
  var left=beside(j)
  var axis=along(j)
  var span=w.expansion
  for s in [-1,1]:
   var foot=r[0]+left*(13.34*s)
   var after=row(j+1)[0]+beside(j+1)*(13.34*s)
   if j<end:
    span.span(w,foot+UP*1.6,after+UP*1.6,.66,10.3,"cladding:3:1")
    for h in [1.05,3.76,5.6]:
     var offset=UP*h-left*(.38*s)
     span.span(w,foot+offset,after+offset,.18,.135 if h>2 else .3,ICE if h>2 else PAPER)
   w.part(w,INK,foot+UP*2.725,Vector3(.57,7.65,.54),Vector3(0,yaw(axis),0))
   if j==start or j==end:
    var cap=foot+left*s*2.6
    w.part(w,"cement",cap,Vector3(5.3,18,2.4),Vector3(0,yaw(axis),0))
    w.part(w,EMBER,foot+UP*3.,Vector3(.53,8.1,2.67),Vector3(0,yaw(axis),0))
  for n in 12:
   var theta=PI*n/12.
   var nxt=PI*(n+1)/12.
   var a=arch(j,theta)
   var b=arch(j,nxt)
   var portal=j==start or j==end
   span.span(w,a,b,1.25 if portal else .34,.52 if portal else .29,PAPER if portal else INK)
   if j==end:continue
   var c=arch(j+1,theta)
   var d=arch(j+1,nxt)
   var corners=[a,b,c,d]
   for k in [0,2,1,1,2,3]:
    lining.set_uv(Vector2((n+k%2)*.33,int(k>=2)*1.5))
    lining.add_vertex(corners[k])
   if n in [4,8]:
    span.span(w,a-UP*.27,c-UP*.27,.48,.12,PAPER if j%3 else ICE)
  if j==start:
   var sign=r[0]+UP*9.76-axis*1.42
   var rot=yaw(-axis)
   w.part(w,INK,sign,Vector3(13.4,1.91,.32),Vector3(0,rot,0))
   w.text3(w,"KIRI    /    RIDGE TUNNEL      01",sign-axis*.18,.87,"#ffd992",rot)
 lining.generate_normals()
 var shell=MeshInstance3D.new()
 shell.mesh=lining.commit()
 shell.material_override=w.material("cement").duplicate()
 shell.material_override.cull_mode=BaseMaterial3D.CULL_DISABLED
 w.add_child(shell)
 if w.quality>0:
  lamp=OmniLight3D.new()
  lamp.omni_range=14.
  lamp.omni_attenuation=.86
  lamp.light_color=Color("#ffd09c")
  lamp.visible=false
  w.add_child(lamp)

func waterfall_material():
 if falls:return falls
 falls=ShaderMaterial.new()
 falls.shader=Shader.new()
 falls.shader.code="""
shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_opaque;
float hash(vec2 p) {
 vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float grain(vec2 p) {
 vec2 i=floor(p), f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
            mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
}
void fragment(){
 float t=TIME;
 vec2 p=UV;
 float height=sqrt(p.y+.08);
 p.x+=.028*sin(p.y*6.)+.02*p.y*grain(vec2(p.x*12.,height*9.-t*2.2));
 float braid=grain(vec2(p.x*18.,height*4.-t*1.45));
 float streak=grain(vec2(p.x*75.+braid*.7,height*8.-t*3.5));
 float mist=smoothstep(.68,1.,p.y+braid*.18);
 float edge=min(p.x,1.-p.x)-.035*(1.+sin(p.y*19.+braid*2.));
 float strength=braid*.51+streak*.63+mist*.39;
 if(edge<.08*braid || strength<.14)discard;
 ALBEDO=mix(vec3(.021,.16,.25),vec3(.65,.89,1.),strength*strength);
}
"""
 return falls

func cascade(w,j,s,height):
 var outward=beside(j)*s
 var face=(-outward-along(j)*.41).normalized()
 var angle=yaw(face)
 var side=Vector3(face.z,0,-face.x)
 var base=row(j)[0]+outward*24.5
 base.y=-2.5
 if not outside(base,11.5):return
 var top=row(j)[0].y+height
 var cliff=base-face*15.
 if outside(cliff,21.5):
  w.part(w,ROCK,cliff+UP*top*.26,Vector3(28,top*1.28,19),Vector3(0,angle,0),"bluff")
 for k in range(-2,3):
  var outcrop=base+side*k*6.-face*(9.+cos(k)*2.)
  if outside(outcrop,12.5):
   var height_ratio=1.+.16*absi(k)
   w.part(w,ROCK,outcrop+UP*top*.31,Vector3(13,top*height_ratio,12),Vector3(0,angle,0),"bluff")
 for k in range(-4,5):
  var ridge=base+side*k*2.78-face*5.15+UP*(top-2.1+cos(k*3.))
  if outside(ridge,6.5):
   w.part(w,ROCK,ridge,Vector3(6.4,6.+cos(k),6.5),Vector3(0,angle+k,0),"bluff")
 for n in 3:
  var stream=base+side*(n-1)*4.32-face*float(n%2)
  var origin=stream+UP*top*.5-face*1.35
  var fall=w.part(w.group(w),INK,origin,Vector3(6.+sin(n),top,1.),Vector3(-.062,angle+.09*(n-1),.018*(n-1)),"panel")
  fall.material_override=waterfall_material()
  fall.cast_shadow=0
  w.part(w,"#4696a9",stream+UP*.36,Vector3(9,1.4,10),Vector3(0,angle,0),"orb")
  for k in 4:
   w.part(w,"#a1cfdf",stream+side*(k-2)+UP*.8+face*sin(k),Vector3(2.9,1.65,3.8),Vector3(0,angle,0),"bluff")

func village(w,index,s):
 # Stagger timber inns up a terraced hillside. One pagoda caps each ridge.
 for tier in 3:
  for offset in range(-3,4):
   var j=index+offset
   if absi(offset)>1 and tier==2:continue
   if offset%2 and tier==1:continue
   var outward=beside(j)*s
   var front=(-outward-along(j)*.36).normalized()
   var base=row(index)[0]+along(index)*(offset*14.+(6. if tier==1 else 0.))+beside(index)*s*(37.+tier*14.)
   if not outside(base,13.5):continue
   base.y+=tier*11.+4.+2.*sin(j*.84)
   var rot=Vector3(0,yaw(front),0)
   w.part(w,ROCK,Vector3(base.x,base.y*.5-3,base.z),Vector3(14,base.y+6,14),rot)
   w.part(w,"cement",base,Vector3(14,.71,14),rot)
   var temple=tier==2 and offset==0
   var floors=4 if temple else 1+posmod(j,2)
   for level in floors:inn(w,base+UP*(4.3*level),front,1.-level*.105,temple)
   if temple:
    var spire=base+UP*(4.3*floors+3.2)
    w.part(w,CRIMSON,spire,Vector3(.2,7.2,.2),Vector3.ZERO,"tube")
    for i in 4:w.part(w,PAPER,spire+UP*i*.74,Vector3(1.6-i*.3,.16,1.6-i*.3),Vector3.ZERO,"tube")

func inn(w,p,front,factor,temple):
 var angle=yaw(front)
 var rot=Vector3(0,angle,0)
 var side=Vector3(front.z,0,-front.x)
 w.part(w,CRIMSON if temple else "#61372f",p+UP*2.,Vector3(9.*factor,4.,7.*factor),rot)
 for s in [-1,1]:
  var glass=p+front*(3.54*factor)+side*(2.17*s*factor)+UP*2.1
  w.part(w,PAPER,glass,Vector3(3.38*factor,1.75,.1),rot)
  for i in [-1,0,1]:
   w.part(w,INK,glass+side*(i*.82*factor)+front*.09,Vector3(.083,1.82,.085),rot)
  w.part(w,INK,glass+front*.09,Vector3(3.44*factor,.094,.09),rot)
  var edge=p+front*(4.71*s*factor)+UP*3.81
  w.part(w,INK,p+front*(2.28*s*factor)+UP*4.25,Vector3(11.65*factor,.31,5.1*factor),Vector3(s*.22,angle,0))
  w.part(w,CRIMSON,edge,Vector3(11.8*factor,.25,.23),rot)
  var lamp_pos=p+front*(4.15*factor)+side*(4.7*s*factor)+UP*2.93
  w.part(w,EMBER,lamp_pos,Vector3(.55,.93,.55),Vector3.ZERO,"orb")
  w.part(w,INK,lamp_pos+UP*.56,Vector3(.23,.57,.23),rot)

func corner_signs(w,j,s):
 for offset in range(-2,3):
  var n=j+offset
  var outward=beside(n)*s
  var front=(-outward-along(n)*.65).normalized()
  var rot=Vector3(0,yaw(front),0)
  var right=Vector3(front.z,0,-front.x)
  var base=row(n)[0]+row(n)[1]*s*15.45
  if not outside(base,2.6):continue
  w.part(w,INK,base-UP*2,Vector3(.34,11,.34),rot)
  var sign=base+UP*3.5
  w.part(w,INK,sign,Vector3(4.32,2.83,.43),rot)
  for i in [-1,1]:
   var peak=sign+front*.34+right*(i*.88+s*.52)
   for k in [-1,1]:
    w.expansion.span(w,peak,peak-right*s*1.07+UP*k*.97,.36,.34,PAPER if i==1 else EMBER)

func update(w):
 if not lamp or w.map_id!="touge":return
 var dist=INF
 var nearest=11
 for j in range(11,22):
  var d=spline[j][0].distance_squared_to(w.cam.position)
  if d<dist:
   nearest=j
   dist=d
 lamp.visible=dist<350.
 if lamp.visible:
  lamp.position=spline[nearest][0]+UP*8.3
  lamp.light_energy=2.1*(1.-smoothstep(20.,350.,dist))
