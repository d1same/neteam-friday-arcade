extends SceneTree
func _initialize():call_deferred("run")
func run():
 var app=load("res://main.gd").new()
 app.profile_path="res://../reports/audit-profile.cfg"
 app.server="http://127.0.0.1:1"
 root.add_child(app)
 app.set_process(false)
 app.socket.close()
 app.socket=null
 app.me="0"
 var rows=JSON.parse_string(FileAccess.get_file_as_string("res://../reports/map-audit.json"))
 if not rows:
  quit(1)
  return
 var n=0
 for row in rows:
  var d=row.info
  var title=d.game+"/"+d.mapId+"/"+d.mode
  app.quality=0 if n%2==0 else 1
  print("CASE ",title)
  app.receive(d)
  for frame in row.frames:
   app.receive(frame)
   app.action_clock=-1.
   app._process(1./60.)
   if not app.player or not app.world.cam.position.is_finite():
    printerr("FAILED camera ",title)
    quit(1)
    return
  var seats=app.world.sky_duel.planes if app.world.wings else app.world.actors
  var present={}
  for q in row.frames.back().players:
   if not q.get("left"):present[q.id]=true
  for id in seats:
   if not present.has(id):
    printerr("FAILED departed seat ",id," ",title)
    quit(1)
    return
  app.finish()
  n+=1
  await process_frame
 print("Map audit complete ",n)
 quit()
