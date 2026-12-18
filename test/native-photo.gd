extends SceneTree
func _initialize():
 call_deferred("run")
func run():
 var data=JSON.parse_string(FileAccess.get_file_as_string("res://content.json"))
 var frames=JSON.parse_string(FileAccess.get_file_as_string("res://frames.json"))
 for key in frames:
  var f=frames[key]
  if not data.maps[f.game].has(key):continue
  var arena=load("res://world.gd").new()
  root.add_child(arena)
  arena.build(data,f,1)
  if f.game=="pulse":
   var p=f.players[0]
   p.yaw=0
   if key=="gap":
    f.players[1].x=-1.4;f.players[1].z=-26;f.players[1].yaw=PI
    f.players[2].x=1.65;f.players[2].z=-25;f.players[2].yaw=PI
  for i in 22:
   arena.update_frame(f,f.players[0],.016,false)
   await process_frame
  await RenderingServer.frame_post_draw
  root.get_texture().get_image().save_jpg("res://../reports/engine-"+key+".jpg",.92)
  print("CAPTURE ",key," ",Engine.get_frames_per_second()," ",Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME))
  arena.free()
 quit()
