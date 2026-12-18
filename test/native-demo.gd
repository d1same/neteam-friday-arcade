extends SceneTree
func _initialize():call_deferred("run")
func run():
 seed(801)
 var data=JSON.parse_string(FileAccess.get_file_as_string("res://content.json"))
 var frames=JSON.parse_string(FileAccess.get_file_as_string("res://../reports/demo.json"))
 var world=load("res://world.gd").new()
 root.add_child(world)
 world.build(data,{"game":"pulse","mapId":"gap","seats":4},1)
 var mix=load("res://sound.gd").new()
 root.add_child(mix)
 var dot=ColorRect.new()
 root.add_child(dot)
 dot.size=Vector2(4,4)
 dot.position=root.get_visible_rect().size*.5-Vector2(2,2)
 dot.color=Color("#5ceeea")
 for f in frames:
  var p=f.players[0]
  world.update_frame(f,p,1./60.,f.aim)
  mix.move(p,"pulse",1./60.,false)
  for e in f.events:
   world.beam(e,e.id==p.id)
   mix.cue(e,e.id==p.id)
  await process_frame
  if int(f.tick) in [19,51,145,205,351]:
   await RenderingServer.frame_post_draw
   root.get_texture().get_image().save_jpg("res://../reports/laser-%d.jpg"%f.tick,.96)
 mix.stop()
 mix.queue_free()
 world.queue_free()
 await process_frame
 await process_frame
 quit()
