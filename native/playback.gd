extends RefCounted

# The server simulates at 60 Hz. Retain one spare tick beyond the normal
# packet interval so a late packet needn't stop or reverse the camera.
var samples=[]
var delay=3.
var cursor=0.
var last_ms=0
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
 for k in ["x","y","z","s","lane","pitch","side","bank","speed"]:
  if a.get(k)!=null and b.get(k)!=null:p[k]=lerpf(a[k],b[k],weight)
 p.yaw=lerp_angle(a.yaw,b.yaw,weight)

func steps(ping):
 return clampf(cursor+delay-finish.tick+.5+minf(ping*.03,1.),0.,5.)
