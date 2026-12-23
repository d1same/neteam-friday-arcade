extends SceneTree

func _initialize():
 var res=preload("res://resolution.gd").new()
 assert(res.configure(Vector2i(1920,1080),0,0)==1.)
 for i in range(1,121):res.sample(roundi(i*1000./60.))
 assert(res.scale==1.)
 # Sustained overload lowers only the scene, and 60 Hz can recover fully.
 for i in range(1,361):res.sample(2000+i*40)
 assert(is_equal_approx(res.scale,.72))
 for i in range(1,1501):res.sample(16400+roundi(i*1000./60.))
 assert(is_equal_approx(res.scale,1.))
 assert(res.configure(Vector2i(3840,2160),0,0)==.5)
 assert(res.configure(Vector2i(3840,2160),2,0)==1.)
 # High-refresh displays target 120 FPS and scale down when dropping below ~98 FPS.
 assert(res.configure(Vector2i(1920,1080),0,0,120.)==1.)
 for i in range(1,361):res.sample(roundi(i*1000./80.))
 assert(res.scale<1.)
 for i in range(1,1501):res.sample(5000+roundi(i*1000./120.))
 assert(is_equal_approx(res.scale,1.))
 for game in ["pulse","apex","orbit"]:
  test_packets(game)
 test_local()
 print("Adaptive resolution, local camera reconciliation and jittered 20/30 Hz playback passed")
 quit()

func test_packets(game):
 var stream=preload("res://playback.gd").new()
 stream.reset(game)
 var gap=3 if game=="apex" else 2
 var last=-1.
 var next=0
 var stalls=0
 for i in 300:
  var ms=roundi(i*1000./60.)
  # Delay every fourth snapshot by one display frame.
  if i>=next+int((next/gap)%4==1):
   stream.push({"tick":next,"players":[{"id":"r","x":float(next),"yaw":0.,"dead":0,"deaths":0}]},ms)
   next+=gap
  stream.advance(ms)
  var p={"id":"r","x":-1.,"yaw":0.,"dead":0,"deaths":0}
  stream.interpolate(p)
  assert(p.x>=last)
  assert(stream.finish.tick-stream.start.tick<=6)
  if i>10:
   if p.x==last:stalls+=1
   assert(p.x-last<1.4)
   assert(absf(p.x-stream.cursor)<.001)
  last=p.x
 assert(stalls==0)
 var respawn={"id":"r","x":800.,"yaw":0.,"dead":0,"deaths":1}
 stream.interpolate(respawn)
 assert(respawn.x==800.)
 stream.push({"tick":900,"players":[]},15000)
 stream.advance(15000)
 assert(stream.start.tick==900 and stream.finish.tick==900)
 stream.reset(game)
 assert(stream.samples.is_empty() and stream.start.is_empty() and stream.finish.is_empty())

func test_local():
 var stream=preload("res://playback.gd").new()
 var level={"blocks":[],"pads":[]}
 var p={"id":"me","x":0.,"y":0.,"z":0.,"vx":0.,"vy":0.,"vz":0.,"dead":0,"deaths":0,"yaw":0.,"dash":0.,"launch":0.,"hook":null,"axes":[0.,0.]}
 stream.reset("pulse")
 stream.push({"tick":10,"players":[p.duplicate()]},0)
 stream.push({"tick":12,"players":[p.duplicate()]},33)
 stream.advance(72)
 # The server has not started the dash yet. Changing keys must not move
 # the eye one frame ahead, then backwards when the following packet lands.
 for direction in [-1,1]:
  var q=p.duplicate()
  var view={"x":direction,"z":0,"yaw":0.,"steps":0.,"dash":true,"jump":true,"slide":true}
  stream.local_player(q,view,level,"bridge",true)
  assert(view.steps>0 and view.steps<=1.5)
  assert(q.x==0. and q.y==0. and q.z==0.)
 p.x=1.
 stream.push({"tick":14,"players":[p.duplicate()]},73)
 stream.advance(73)
 var view={"steps":0.}
 var q=p.duplicate()
 stream.local_player(q,view,level,"bridge",true)
 assert(view.eye[0]==12 and view.eye[1]==14 and absf(q.x-view.eye[2])<.001)
 p.deaths+=1;p.x=33.
 stream.push({"tick":16,"players":[p.duplicate()]},105)
 stream.advance(105)
 stream.local_player(p,view,level,"bridge",true)
 assert(p.x==33. and view.eye==[16,16,1.])
