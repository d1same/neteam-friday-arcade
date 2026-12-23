extends RefCounted

# The server simulates at 60 Hz. Retain one spare tick beyond the normal
# packet interval so a late packet needn't stop or reverse the camera.
var samples=[]
var delay=3.
var cursor=0.
var last_ms=0.
var start={}
var finish={}
var weight=0.

func reset(game):
 samples.clear()
 start={}
 finish={}
 delay=4. if game=="apex" else 3.

func push(frame,now):
 if samples and (frame.tick<=samples.back().tick or frame.tick-samples.back().tick>6):
  samples.clear()
 if samples.is_empty():
  cursor=frame.tick-delay
  last_ms=now
 var by_id={}
 for p in frame.players:by_id[p.id]=p
 samples.append({"tick":frame.tick,"ms":now,"players":by_id})
 if samples.size()>5:samples.pop_front()

func advance(now):
 var tip=samples.back()
 var elapsed=(now-last_ms)*.06
 last_ms=now
 var target=tip.tick-delay+(now-tip.ms)*.06
 var drift=target-(cursor+elapsed)
 # Correct jitter gradually. After tab suspension or packet loss, bound
 # catch-up to real snapshots within the server's rewind window.
 cursor=clampf(cursor+elapsed*clampf(1.+.06*drift,.91,1.09),tip.tick-delay-1.,tip.tick)
 while samples.size()>1 and samples[1].tick<=cursor:samples.pop_front()
 start=samples[0]
 finish=samples[1] if samples.size()>1 else start
 weight=clampf((cursor-start.tick)/maxf(1.,finish.tick-start.tick),0.,1.)

func interpolate(p):
 var a=start.players.get(p.id)
 var b=finish.players.get(p.id)
 if not a or not b or p.dead or a.dead or b.dead or a.deaths!=p.deaths or b.deaths!=p.deaths:return
 if b.get("mapId")=="gap" and absf(a.y-b.y)>6.:return
 for k in ["x","y","z","s","lane","pitch","side","bank","speed"]:
  if a.get(k)!=null and b.get(k)!=null:p[k]=lerpf(a[k],b[k],weight)
 p.yaw=lerp_angle(a.yaw,b.yaw,weight)

# The local player has a newer view than remote actors. With 30 Hz packets
# the last two samples span the eye clock until it passes the newest tick.
# Send only their ticks and fraction so the server can reconstruct that eye.
func local_player(p,view,level,map_id,predict):
 var tip=samples.back()
 var prev=samples[-2] if samples.size()>1 else tip
 var a=prev.players.get(p.id)
 var eye_tick=cursor+delay-1.
 view.eye=[tip.tick,tip.tick,1.]
 if not predict:return
 if eye_tick<tip.tick:
  if prev.tick==tip.tick or not a or a.dead or a.deaths!=p.deaths:return
  # A round reset or return from a fall is never a path through the map.
  if absf(p.y-a.y)>6. or absf(p.x-a.x)>6. or absf(p.z-a.z)>6.:return
  var t=clampf((eye_tick-prev.tick)/(tip.tick-prev.tick),0.,1.)
  view.eye=[prev.tick,tip.tick,t]
  for k in ["x","y","z"]:p[k]=lerpf(a[k],p[k],t)
  return
 # Never retroactively apply a new dash, slide or jump to old ticks.
 # Those impulses enter the camera once the simulation has accepted them.
 view.steps=clampf(eye_tick-tip.tick,0.,1.5)
 if view.steps<=0.:return
 # Continue the accepted movement while a packet is in flight, even when
 # the current key state changes between two renders of the same tick.
 var axes=p.get("axes",[0.,0.])
 view.x=axes[0];view.z=axes[1];view.yaw=p.yaw
 view.jump=p.get("jumpHeld",false)
 view.slide=p.get("crouch",false)
 view.dash=false
 var next=preload("res://motion.gd").project(level,map_id,p,view)
 if absf(next.y-p.y)>3.:
  view.steps=0.
  return
 for k in ["x","y","z","vx","vy","vz","crouch","wall","hook","trick"]:
  if next.has(k):p[k]=next[k]
