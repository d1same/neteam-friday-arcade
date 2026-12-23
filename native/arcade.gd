extends RefCounted
const colors={"seeker":"#ff743d","surge":"#47ceff","shield":"#58ffad","trap":"#c681ff","leap":"#ff69b4"}
const tips={"seeker":"Home in on a rival ahead","surge":"Burst of speed and nitro","shield":"Block a hit or roadblock","trap":"Drop a mine behind you","leap":"Jump a barrier or mine"}
var labels=[]
var waves=[]
var sparks=[]

func crash_burst(pos,count=10,tint="+#ff9a38",power=9.):
 for j in count:
  var a=randf()*TAU
  var spd=randf_range(.35,1.)*power
  var vel=Vector3(cos(a)*spd,randf_range(2.5,power*.85),sin(a)*spd)
  sparks.append([pos,vel,0.,randf_range(.35,.72),tint,randf_range(.12,.34)])
 while sparks.size()>48:sparks.pop_front()

func update_sparks(w,dt):
 for i in range(sparks.size()-1,-1,-1):
  var sp=sparks[i]
  sp[2]+=dt
  var t=sp[2]
  if t>=sp[3]:
   sparks.remove_at(i)
   continue
  var p=sp[0]+sp[1]*t+Vector3.DOWN*14.*t*t
  p.y=maxf(.06,p.y)
  var fade=1.-t/sp[3]
  var sz=sp[5]*fade
  w.prop("cspk"+str(i),sp[4],p,Vector3(sz,sz,sz*2.2),"box").rotation=Vector3(t*9.+i,t*7.,i)

func car(w,q,r):
 var id=str(q.id)
 var v=r.position+Vector3.UP*.58
 if q.get("guard"):
  w.prop("guard"+id,"+#51ffb9",v,Vector3(3.45,1.,5.45),"ring").rotation=Vector3(0,r.rotation.y,sin(w.elapsed*4)*.23)
 if q.get("spin"):
  r.rotation.y+=TAU*smoothstep(0.,36.,q.spin)
 if q.get("skid",0)>=16 or q.get("draft",0)>9 or (q.get("drift") and absf(q.side)>5.):
  for s in [-1,1]:
   var hot=q.get("skid",0)>=28
   var spark=w.prop(id+"wake"+str(s),"+#ff9216" if hot else "+#48eeff",r.position+r.basis*Vector3(.88*s,.08,-2.5),Vector3(.092,.078,1.8+.49*sin(w.elapsed*48)))
   spark.rotation.y=r.rotation.y
   if q.get("drift") and absf(q.side)>5.:
    var puff=fposmod(w.elapsed*3.2+s*.35,1.)
    var smoke_at=r.position+r.basis*Vector3(.84*s,.22+puff*.68,-2.1-puff*2.2)
    w.prop(id+"tire"+str(s),"#aeb9c4",smoke_at,Vector3.ONE*(.34+puff*.75)*(1.-puff*.65))
 if q.get("damage",0)>=50:
  for k in 3:
   var t=fposmod(w.elapsed*2.4+k*.33,1.)
   var hood=r.position+r.basis*Vector3(sin(k*2.)*.35,.65+t*1.4,1.2-t*3.2)
   var col="+#ff6e24" if q.damage>=80 and k==0 else "#55616d"
   w.prop(id+"dmg"+str(k),col,hood,Vector3.ONE*(1.-t)*(.68 if k else .42))

func race(w,f,p):
 var count=0
 for l in labels:l.visible=false
 if not p.get("item"):
  for row in w.level.drops:
   var dist=fposmod(row.s-p.s,w.level.length)
   if dist>119 or p.s+dist>w.level.length*3:continue
   for j in 3:
    var kind=row.items[j]
    var tint=colors[kind]
    var id="cell"+str(count)
    var pos=w.road(row.s,(j-1)*5.,1.13+.13*sin(w.elapsed*4+j))
    var yaw=w.point(row.s).y
    var rot=Vector3(0,yaw,.42*sin(w.elapsed*3+j))
    w.prop(id+"body","#142538",pos,Vector3(1.19,1.19,1.19))
    w.prop(id+"rim","+"+tint,pos,Vector3(1.65,2.1,1.65),"ring").rotation=Vector3(PI/2,yaw,0)
    w.prop(id+"wrap","+"+tint,pos,Vector3(1.51,1.,1.51),"ring").rotation=rot
    w.prop(id+"pad","+"+tint,w.road(row.s,(j-1)*5.,.04),Vector3(2.6,.4,2.6),"ring")
    if labels.size()<=count:
     var l=w.text3(w,"",pos,.61,"#ffffff")
     l.billboard=BaseMaterial3D.BILLBOARD_ENABLED
     l.outline_size=14
     labels.append(l)
    var sign_node=labels[count]
    sign_node.position=pos+Vector3.UP*1.39
    sign_node.visible=dist<75
    sign_node.text=kind.to_upper()
    sign_node.modulate=Color(tint)
    count+=1
 for i in f.bolts.size():
  var b=f.bolts[i]
  var id="device"+str(i)
  if b.kind=="shot":
   var yaw=w.point(b.s).y
   for s in [-1,1]:
    var v=w.road(b.s,b.lane+s*.62,.68)
    w.prop(id+"s"+str(s),"+#4cf2ff",v,Vector3(.17,.14,3.4)).rotation.y=yaw
  elif b.kind=="trap":
   var v=w.road(b.s,b.lane,.32)
   w.prop(id,"#39075b",v,Vector3(2.1,.6,2.1))
   w.prop(id+"r","+#dd68ff",v,Vector3(2.61,.9,2.61),"ring")
   w.prop(id+"eye","+#ff4abb",v+Vector3.UP*.35,Vector3.ONE*(.54+.16*sin(w.elapsed*21)))
  else:
   var v=w.road(b.s,b.lane,1.45+.85*sin(PI*b.ticks/78.))
   var yaw=w.point(b.s).y
   w.prop(id,"+#ff5e11",v,Vector3(.54,.54,2.87)).rotation.y=yaw
   w.prop(id+"r","+#fff093",v,Vector3(.81,.9,.81),"ring").rotation=Vector3(PI/2,yaw,0)

func pilot(w,q,r,local):
 var id=str(q.id)
 if q.get("launch"):
  for side in [-1,1]:
   var streak=r.position-Vector3(q.vx,0,q.vz)*.076+r.basis.x*side*.55
   w.prop("dash"+id+str(side),"+#55faff",streak,Vector3(.2,.19,q.launch*28.)).rotation.y=atan2(q.vx,q.vz)
 if local:
  w.prop("own","+#fcffff",r.position-Vector3.UP*.33,Vector3(3.04,.5,3.04),"ring")
  for s in [-1,1]:
   w.prop("aim"+str(s),"+#a6fcff",r.position+r.basis*Vector3(.21*s,0,2.7),Vector3(.11,.14,.77)).rotation.y=r.rotation.y-s*.62
 else:
  for i in int(q.hp):
   w.prop("hp"+id+str(i),"+#65facb" if q.hp>1 else "+#ff5350",r.position+Vector3((i-1)*.54,1.,-1.94),Vector3(.48,.16,.16))
 if q.get("reflect"):
  for j in 2:
   var radius=3.85+sin(w.elapsed*17+j)*.38
   w.prop("reflect"+id+str(j),"+#57ffb9",r.position,Vector3(radius,2.,radius),"ring").rotation.z=(1-2*j)*.59

func burst(e):
 if e.type in ["tag","return","pulse","core","shock"]:
  waves.append([Vector3(e.x,.72,e.z),0.,{"shock":"#fe56d4","tag":"#ff7639","return":"#49ffaa","pulse":"#52caff","core":"#ffcb53"}[e.type],{"shock":12.,"tag":6.,"return":4.,"pulse":3.,"core":1.94}[e.type]])
  if waves.size()>12:waves.pop_front()

func sector(w,f,p,dt):
 for i in range(waves.size()-1,-1,-1):
  var wave=waves[i]
  wave[1]+=dt*2.7
  var t=wave[1]
  if t>=1:
   waves.remove_at(i)
   continue
  var d=wave[3]*(1.-pow(1.-t,3))
  w.prop("burst"+str(i),"+"+wave[2],wave[0],Vector3(d,1.-t,d),"ring")
  for j in 6:
   var a=j*TAU/6+i
   var v=wave[0]+Vector3(sin(a),0,cos(a))*d*.63
   w.prop("spark%d.%d"%[i,j],"+"+wave[2],v,Vector3(.13,.13,.9)*(1.-t)).rotation.y=a
 if not f.get("flux"):return
 var z=f.flux
 var v=Vector3(z.x,-.9,z.z)
 var tint="+#ff6748" if z.get("contested") else "+#52ffbf" if z.get("owner")==p.id else "+#ffd251" if z.get("owner") else "+#59ceff"
 var d=z.r*2.025
 w.prop("flux",tint,v,Vector3(d,1.6,d),"filament")
 w.prop("inner",tint,v,Vector3(d-.99,.45,d-.99),"filament")
 for k in 12:
  var a=k*TAU/12+w.elapsed*.45
  var delta=Vector3(sin(a),0,cos(a))
  w.prop("tick"+str(k),tint,v+delta*(z.r+.91),Vector3(.19,.2,1.22 if k%3==0 else .61)).rotation.y=a
 if z.moving or z.remaining<3:
  var goal=Vector3(z.nx,-1,z.nz)
  var pulse=2.75+sin(w.elapsed*6)
  w.prop("next","+#cfa6ff",goal,Vector3(pulse,.5,pulse),"ring")
  for i in 9:
   w.prop("path"+str(i),"+#cfa6ff",v.lerp(goal,(i+fposmod(w.elapsed*4.,1.))/9.),Vector3.ONE*.24)
