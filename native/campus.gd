extends RefCounted
var panes=[]
var shards=[]
const dark="#11212b"
const brass="#ad8250"
const cold="+#60f2ff"
const lamp="+#fff0c7"
func rack(w,p,size):
 var rows=roundi(size.x/.85)
 w.part(w,dark,p,size)
 for s in [-1,1]:
  for j in rows:
   var v=p+Vector3((j+.5-rows*.5)*size.x/rows,0,s*size.z*.503)
   w.part(w,"#46535c",v,Vector3(.79,size.y*.96,.08))
   for k in 9:
    var face=v+Vector3(0,size.y*(k-4)*.096,s*.054)
    w.part(w,"#121921",face,Vector3(.72,size.y*.082,.08))
    w.part(w,"#586574",face+Vector3(-.051,0,s*.048),Vector3(.42,.046,.018))
    w.part(w,"+#60f2ff" if k%4 else "+#ff9421",face+Vector3(.27,0,s*.049),Vector3(.037,.037,.018))
  w.part(w,cold,p+Vector3(0,size.y*.495,s*size.z*.505),Vector3(size.x,.046,.07))
  w.part(w,"cladding:3:1",p+Vector3(size.x*s*.5,0,0),Vector3(.06,size.y,size.z))
func build(w):
 for i in 4:
  var a=i*PI*.5
  var f=Vector3(sin(a),0,cos(a))
  var t=Vector3(cos(a),0,-sin(a))
  var rot=Vector3(0,a,0)
  for j in range(-10,11):
   var v=f*44.5+t*j*4.35
   w.part(w,dark,v+Vector3.UP*10.,Vector3(.23,20,.55),rot)
   w.part(w,"#614c3e",v+Vector3.UP*3.58,Vector3(.35,7.16,1.28),rot)
   w.part(w,lamp,v-f*.67+Vector3.UP*4.2,Vector3(.053,5.3,.051),rot)
  for y in [3.2,7.4,12.6,17.7]:
   w.part(w,dark,f*44.+Vector3.UP*y,Vector3(89,.42,1.3),rot)
   w.part(w,"#f9eed6",f*45.+Vector3.UP*(y+.33),Vector3(89,.21,3.4),rot)
  for k in [-1,1]:
   var o=f*44.+t*k*24.+Vector3.UP*5.65
   w.part(w,dark,o,Vector3(17,4.3,1.8),rot)
   w.part(w,brass,o-f*.95,Vector3(16.85,4.12,.06),rot)
   w.part(w,dark,o-f,Vector3(16.6,3.95,.07),rot)
   w.text3(w,["OPERATIONS","NETWORK","SYSTEMS","LOBBY"][i]+"   /   0"+str(i+1),o-f*1.1,1.3,"#ffcc87",a+PI)
 for i in range(-9,10):
  w.part(w,dark,Vector3(i*4.8,18.5,0),Vector3(.15,.64,89))
  w.part(w,brass,Vector3(0,18.6,i*4.8),Vector3(89,.22,.12))
  if i%3==0:
   w.part(w,lamp,Vector3(i*4.8,18.15,0),Vector3(.093,.045,88))
  # Thin inlaid tile seams on the gallery floor.
  for a in [0,PI/2]:
   w.part(w,"#3d4249",Vector3(i*4.8,.006,0).rotated(Vector3.UP,a),Vector3(.024,.011,88),Vector3(0,a,0))
 for s in [-1,1]:
  var caption=Vector3(0,10.9,s*2.9)
  w.part(w,dark,caption,Vector3(22,2.6,.35))
  w.text3(w,"NETEAM    SOLUTIONS",caption+Vector3(0,0,.21*s),1.78,"#fafcff",PI if s<0 else 0.)
  for j in [-1,1]:
   w.part(w,dark,Vector3(j*9.2,15,s*2.9),Vector3(.059,7,.059),Vector3.ZERO,"tube")
   var desk=Vector3(9*j,1.16,28*s)
   w.part(w,brass,desk,Vector3(6.08,.074,2.35))
   for k in [-2,0,2]:
    var pos=desk+Vector3(k,.27,s*.93)
    w.part(w,dark,pos,Vector3(.88,.52,.068),Vector3(-s*.2,0,0))
    w.part(w,"+#2e6875",pos+Vector3(0,0,s*.042),Vector3(.79,.43,.016),Vector3(-s*.2,0,0))
  w.part(w,cold,Vector3(0,4.69,s*2.54),Vector3(38,.08,.08))
  for n in range(-7,8):
   w.part(w,brass,Vector3(n*2.4,4.44,s*2.36),Vector3(1.76,.14,.18))
  for z in [14,20,26,32]:
   w.part(w,"#42535f",Vector3(0,.016,z*s),Vector3(1.62,.018,.24),Vector3(0,0,0))
func glass(w):
 for i in w.level.glass.size():
  var b=w.level.glass[i]
  var h=b[4]-b[5]
  var o=Vector3(b[0],b[5]+h*.5,b[1])
  var parent=w.group(w,o)
  panes.append(parent)
  var pane=w.part(parent,"#45fff1",Vector3.ZERO,Vector3(b[2],h,.071))
  var m=StandardMaterial3D.new()
  m.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
  m.albedo_color=Color(.27,.79,.96,.26)
  m.metallic=.18;m.roughness=.14
  pane.material_override=m
  pane.cast_shadow=0
  for s in [-1,1]:
   w.part(parent,cold,Vector3(0,h*.49*s,0),Vector3(b[2],.037,.082))
   w.part(parent,cold,Vector3(b[2]*.496*s,0,0),Vector3(.024,h,.082))
   w.part(parent,"#d9fffa",Vector3(0,h*.13*s,0),Vector3(b[2],.032,.082))
  for side in [-1,1]:
   w.text3(parent,"GLASS     /     0"+str(i+1),Vector3(0,0,.054*side),.28,"#ffffff",PI if side==-1 else 0)
func crack(e):
 if int(e.pane)>=panes.size():return
 var pos=panes[int(e.pane)].position
 var rng=RandomNumberGenerator.new()
 rng.seed=int(e.pane)+719
 for j in 20:
  var v=Vector3(rng.randf_range(-3.,3.),rng.randf_range(-.6,.6),0)
  shards.append([pos+v,v+Vector3(0,1.,rng.randf_range(-3.,3.)),0.,rng.randf_range(.13,.38)])
func animate(w,f,dt):
 var broken=f.get("shattered",[])
 for i in mini(panes.size(),broken.size()):panes[i].visible=not broken[i]
 for i in range(shards.size()-1,-1,-1):
  var shard=shards[i]
  shard[2]+=dt
  var t=shard[2]
  var pos=shard[0]+shard[1]*t-Vector3.UP*8.7*t*t
  if pos.y<0 or t>.85:
   shards.remove_at(i)
   continue
  var chip=w.prop("glass"+str(i),"#b5faff",pos,Vector3(.5,1,.05)*shard[3],"panel")
  chip.rotation=Vector3(t*7,i+t*4,t*13+i)
