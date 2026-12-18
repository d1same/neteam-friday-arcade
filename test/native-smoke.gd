extends SceneTree
var app
var monitor=AudioEffectCapture.new()
func _initialize():call_deferred("run")
func snap(key):
 await RenderingServer.frame_post_draw
 root.get_texture().get_image().save_jpg("res://../reports/native-"+key+".jpg",.95)
func run():
 app=load("res://main.gd").new()
 root.add_child(app)
 monitor.buffer_length=18
 AudioServer.add_bus_effect(0,monitor)
 app.switch_server()
 await create_timer(2).timeout
 if not app.me:printerr("FAILED practice ",app.link);quit(1);return
 await snap("lobby")
 for k in ["settings","scores","lobby"]:
  app.go(k);await create_timer(.25).timeout
  await snap(k)
 for game in ["pulse","apex","orbit"]:
  app.send({"type":"join","game":game})
  app.send({"type":"bots","count":8})
  if game=="pulse":
   app.send({"type":"map","mapId":"hq"})
   app.send({"type":"mode","mode":"ctf"})
  await create_timer(.38).timeout
  await snap("room-"+game)
  app.send({"type":"start"})
  await create_timer(3.7).timeout
  if not app.player:printerr("NO PLAYER");quit(1);return
  monitor.clear_buffer()
  var start=Time.get_ticks_msec()
  var count=0
  var shots=0
  var captured=false
  for j in 1400:
   var ms=Time.get_ticks_msec()-start
   if ms>=14000:break
   if (ms>2500 and count>0 and not captured):
    captured=true
    await snap("action-"+game)
   count+=1
   if app.player:
    var place=int(app.hud.left.text.trim_prefix("#").get_slice(" ",0))
    if place<1 or place>app.latest.players.size():
     printerr("Invalid place ",app.hud.left.text)
     quit(1)
     return
    app.send({"type":"input","z":1 if game!="pulse" or ms<700 else 0,"fire":game=="pulse","use":ms%2000<170,"charge":game=="orbit" and ms%4300<1800,"yaw":app.yaw,"dash":ms>3300})
    shots=max(shots,app.player.shots)
   app.action_clock=-1
   await process_frame
  await snap(game)
  var peak=0.0
  var energy=0.0
  var frames=monitor.get_buffer(monitor.get_frames_available())
  for p in frames:
   peak=max(peak,abs(p.x),abs(p.y));energy+=p.length_squared()
  print("RUN ",game," seats ",app.latest.players.size()," FPS ",count*1000./(Time.get_ticks_msec()-start)," shots ",shots," audio ",frames.size()," peak ",peak," rms ",sqrt(energy/maxf(1,2*frames.size()))," scale ",root.scaling_3d_scale)
  var raw=FileAccess.open("res://../reports/audio-"+game+".f32",FileAccess.WRITE)
  raw.store_buffer(frames.to_byte_array());raw.close()
  app.toggle_menu();await create_timer(.18).timeout;app.depart()
  await create_timer(.5).timeout
 quit()
