extends SceneTree
func _initialize():call_deferred("run")
func run():
 var scenes=JSON.parse_string(FileAccess.get_file_as_string("res://../reports/action.json"))
 var app=load("res://main.gd").new()
 root.add_child(app)
 app.socket.close()
 app.socket=null
 app.set_process(false)
 app.quality=2
 app.me="0"
 for scene in scenes:
  app.me="6" if scene.info.game=="apex" else "0"
  app.receive(scene.info)
  var i=0
  for frame in scene.frames:
   app.receive(frame)
   app.playback.cursor=frame.tick
   app.action_clock=-1.
   app._process(1./60.)
   await process_frame
   if i in [24,96,164,253,346,480]:
    await RenderingServer.frame_post_draw
    root.get_texture().get_image().save_jpg("res://../reports/%s-%d.jpg"%[scene.info.game,i],.96)
   i+=1
  app.finish()
  await process_frame
 app.queue_free()
 await process_frame
 quit()
