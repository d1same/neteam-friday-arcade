extends RefCounted
# Replay the same fixed steps as shared/world.mjs and shared/view.mjs.
# Only input and timing go back to the server, never a client position.
static func touches(p,b):
 var dx=absf(p.x-b[0])-b[2]*.5
 var dz=absf(p.z-b[1])-b[3]*.5
 if dx>=.38 or dz>=.38:return false
 if b.size()<8:return true
 var corner=b[7]
 return maxf(0.,dx+corner)**2+maxf(0.,dz+corner)**2<(corner+.38)**2

static func ground(level,p):
 var h=-100. if level.get("gap") and absf(p.z)+.38<level.gap else 0.
 for b in level.blocks:
  if b[4]<=p.y+.002 and b[4]>h and touches(p,b):h=b[4]
 return h

static func trick(p,title,direction=0):
 p.trick=title;p.trickTime=.42;p.rollDir=direction

static func cap_speed(p,limit):
 var factor=minf(1.,limit/maxf(.001,sqrt(p.vx*p.vx+p.vz*p.vz)))
 p.vx*=factor;p.vz*=factor

static func step(level,id,p,i):
 p.dash=maxf(0.,p.dash-1./60.)
 p.launch=maxf(0.,p.launch-1./60.)
 if p.get("trickTime"):
  p.trickTime=maxf(0.,p.trickTime-1./60.)
  if not p.trickTime:p.rollDir=0;p.trick=""
 var c=cos(i.yaw)
 var s=sin(i.yaw)
 var length=maxf(1.,sqrt(i.x*i.x+i.z*i.z))
 var x=(s*i.z-c*i.x)/length
 var z=(c*i.z+s*i.x)/length
 var grounded=p.y<=ground(level,p)+.002 and p.vy<=0
 var tactical=p.get("tactical",false)
 var traversal=not tactical and id not in ["floor","highrise","treasury"]
 var release=traversal and p.hook and i.jump and not p.get("jumpHeld")
 if grounded:p.airJump=not tactical
 if not tactical and grounded and i.get("slide") and not p.get("slide") and not p.get("crouch") and Vector2(p.vx,p.vz).length()>6:
  p.slide=.52;p.vx*=1.62;p.vz*=1.62
 p.slide=maxf(0.,p.get("slide",0.)-1./60.)
 p.crouch=i.get("slide",false)
 for block in level.blocks:
  if block.size()>5 and block[5]!=null and block[5]>p.y+1.12 and block[5]<p.y+1.93 and touches(p,block):p.crouch=true
 var accel=.018 if grounded and i.jump and Vector2(p.vx,p.vz).length()>10 else .009 if p.slide else .29 if grounded else .0019 if p.launch>0 else .05
 var stride=(3.3 if p.crouch else 7.8) if tactical else 11.
 p.vx+=(x*stride-p.vx)*accel
 p.vz+=(z*stride-p.vz)*accel
 if grounded and i.jump and not release and (not p.crouch or p.slide):p.vy=7. if tactical else 12.8 if p.slide else 11.8
 elif not grounded and i.jump and not p.get("jumpHeld") and p.get("airJump") and not p.hook and not p.crouch:
  p.airJump=false;p.vy=11.4
  if p.get("wall"):
   p.vx+=p.wallX*12;p.vz+=p.wallZ*12
   p.launch=maxf(p.launch,.18)
   trick(p,"WALL KICK")
  elif traversal and absf(i.x)>.5 and not i.dash:
   var dir=signf(i.x)
   p.vx-=c*dir*10;p.vz+=s*dir*10
   cap_speed(p,32)
   p.launch=maxf(p.launch,.2)
   trick(p,"AIR DODGE",dir)
 p.jumpHeld=i.jump;p.wall=false;p.wallRun=false
 if not tactical and i.dash and not p.dash:
  p.dash=2.2;p.launch=.33
  p.vx=(x if x or z else s)*29.
  p.vz=(z if x or z else c)*29.
  p.vy=maxf(4.,p.vy)
 # New anchors are always chosen by the server's ray test.
 p.hookCool=maxf(0.,p.get("hookCool",0.)-1./60.)
 if release and not i.dash:
  p.hook=null;p.hookCool=1.15
  p.vy=clampf(p.vy+6.,9.,18.)
  cap_speed(p,46.)
  p.launch=maxf(.53,p.launch)
  trick(p,"SLINGSHOT")
 elif p.hook:
  var dx=p.hook[0]-p.x;var dy=p.hook[1]-p.y-1.1;var dz=p.hook[2]-p.z
  var d=sqrt(dx*dx+dy*dy+dz*dz)
  p.hookTime-=1./60.
  if d<1.35 or p.hookTime<=0 or i.dash:
   p.hook=null;p.launch=maxf(p.launch,.35);p.hookCool=1.15
  else:
   var nx=dx/d;var ny=dy/d;var nz=dz/d
   var brake=clampf(-i.z,0.,1.)
   var speed=minf(45.,12.+d*3.)*(1.-.84*brake)
   var side=clampf(i.x,-1.,1.)*3.2
   var vx=p.vx*.945-c*side;var vy=p.vy*.91;var vz=p.vz*.945+s*side
   var radial=vx*nx+vy*ny+vz*nz
   var tx=vx-radial*nx;var ty=vy-radial*ny;var tz=vz-radial*nz
   var factor=minf(1.,minf(24.,d*1.08)/maxf(.001,sqrt(tx*tx+ty*ty+tz*tz)))
   p.vx=nx*speed+tx*factor
   p.vz=nz*speed+tz*factor
   p.vy=ny*speed+ty*factor+minf(.82,d*.055)
 if not tactical and grounded and not p.hook:
  for pad in level.pads:
   var a=pad[0];var b=pad[1]
   if (a-p.x)**2+(b-p.z)**2>=2.15**2:continue
   var d=sqrt(a*a+b*b)
   p.vx=-a/d*31.;p.vz=-b/d*31.;p.vy=24. if a and b else 28.
   if id=="bridge":
    var roof=absf(a)>10
    p.vx=((signf(a)*18 if roof else 0.)-p.x)/1.4
    p.vz=-p.z/1.4;p.vy=28. if roof else 25.
   if level.get("gap"):
    p.vx=(a-p.x)/1.55;p.vz=(-signf(b)*24.5-p.z)/1.55;p.vy=23.
   p.launch=1.82
 for k in ["x","z"]:
  var prev=p[k]
  p[k]=clampf(prev+p["v"+k]/60.,-43.6,43.6)
  var up=p.y
  for b in level.blocks:
   var bottom=b[5] if b.size()>5 and b[5]!=null else 0.
   if b[4]<=p.y+.001 or p.y+(1.12 if p.crouch else 1.93)<=bottom+.001 or not touches(p,b):continue
   if grounded and b.size()>6 and b[6] in ["step","base"] and b[4]<=p.y+.505:
    up=maxf(up,b[4])
   elif i.jump and not p.crouch and not p.hook and ((b[4]-p.y<=1.08 and p.vy> -6.) or (traversal and not grounded and i.z>0 and b[4]-p.y<=1.58 and p.vy> -12.)) and not level.blocks.any(func(ob):return ob[4]>b[4]+.001 and (ob.size()<6 or ob[5]==null or ob[5]<b[4]+1.93) and touches(p,ob)):
    if traversal and not grounded and i.z>0 and b[4]-p.y>.16:
     p[k]=prev;p["v"+k]=0.;p.vy=minf(7.5,.45+10.*(b[4]-p.y))
     trick(p,"LEDGE GRAB")
     break
    up=maxf(up,b[4]);p.vy=maxf(1.,p.vy)
   else:
    if not grounded and i.z>0 and not p.crouch and not p.hook and p.vy<1 and p.get("wallTime",0.)<.85:
     p.wall=true;p.wallX=-signf(p.vx) if k=="x" else 0.;p.wallZ=-signf(p.vz) if k=="z" else 0.
     var tangent="vz" if k=="x" else "vx"
     var along=z if k=="x" else x
     p.wallRun=traversal and absf(along)>.42 and absf(p[tangent])>3.
     if p.wallRun:p[tangent]+=(signf(along)*14.-p[tangent])*.24
     p.vy=maxf(p.vy,-.32 if p.wallRun else -1.6)
    p[k]=prev;p["v"+k]=0.;up=p.y
    break
  p.y=up
 if level.get("gap"):
  if p.y<0 and absf(p.z)+.38>=level.gap:p.z=signf(p.z)*(level.gap-.39)
  if grounded and absf(p.z)>=level.gap:
   p.bank=signf(p.z);p.bankX=p.x
  if p.y< -10:
   p.x=clampf(p.get("bankX",p.x),-32.,32.);p.y=0.;p.z=(p.bank if p.bank else 1)*26.
   p.vx=0.;p.vy=0.;p.vz=0.;p.hook=null;p.launch=0.
   return
 var h=ground(level,p)
 var old=p.y
 p.wallTime=0. if grounded else p.get("wallTime",0.)+(1./60. if p.wall else 0.)
 p.vy-=(12. if p.get("lunar") else 27.)/60.
 p.y+=p.vy/60.
 if p.vy>0:
  for b in level.blocks:
   if b.size()<6 or b[5]==null:continue
   var ceiling=b[5]-(1.12 if p.crouch else 1.93)
   if old<=ceiling and p.y>ceiling and touches(p,b):
    p.y=ceiling;p.vy=0.
 if p.y<=h:p.y=h;p.vy=0.

static func project(level,id,snapshot,view):
 var p=snapshot.duplicate()
 for j in floori(view.steps):step(level,id,p,view)
 var f=fposmod(view.steps,1.)
 if f>0:
  var next=p.duplicate()
  step(level,id,next,view)
  if absf(next.y-p.y)<3:
   for k in ["x","y","z"]:p[k]=lerpf(p[k],next[k],f)
 return p
