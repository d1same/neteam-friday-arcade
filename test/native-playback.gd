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
 for game in ["pulse","apex","orbit"]:
  test_packets(game)
 print("Adaptive resolution and jittered 20/30 Hz playback passed")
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
  assert(stream.steps(40)>=0 and stream.steps(40)<=5)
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
