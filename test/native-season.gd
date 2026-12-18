extends SceneTree
var app
func _initialize():call_deferred("run")
func snap(key):
 await RenderingServer.frame_post_draw
 root.get_texture().get_image().save_jpg("res://../reports/season-"+key+".jpg",.92)
func run():
 app=load("res://main.gd").new()
 root.add_child(app)
 app.switch_server()
 await create_timer(2).timeout
 if not app.me:printerr("FAILED practice ",app.link);quit(1);return
 app.go("settings")
 app.open_picker("style")
 await snap("style")
 app.go("lobby")
 for game in ["pulse","apex","orbit"]:
  app.send({"type":"join","game":game})
  app.send({"type":"bots","count":8})
  await create_timer(.36).timeout
  app.open_picker("mode")
  await snap(game+"-picker")
  app.open_picker("")
  var maps={"pulse":["data","works","cyber","after","warehouse","bridge","hq","gap","reactor","port"],"apex":["downtown","alpine","docks","park","pacific","neon","docks"],"orbit":["cloud","station","storm","volcano","frost","canyon"]}
  var modes={"pulse":["arsenal","departments","last","props","infected","roof","escort","lunar","ladder","hide"],"apex":["rally","sprint","chase","case","drift","knockout","derby"],"orbit":["squad","rings","cargo","boss","siege","control"]}
  for j in modes[game].size():
   var mode=modes[game][j]
   var id=maps[game][j]
   app.send({"type":"mode","mode":mode})
   app.send({"type":"map","mapId":id})
   await create_timer(.17).timeout
   app.send({"type":"start"})
   var limit=Time.get_ticks_msec()+14000
   while not app.player and Time.get_ticks_msec()<limit:await process_frame
   if not app.player or app.info.mapId!=id or app.info.mode!=mode:
    printerr("Start failed ",mode," ",id," ",app.info);quit(1);return
   print("START ",game," ",mode," ",id)
   if mode=="arsenal":app.gun=2
   await create_timer(3.36).timeout
   if app.world:
    await snap(mode)
    if "--thumbnails" in OS.get_cmdline_user_args() and id in ["data","works","cyber","after","warehouse","downtown","alpine","docks","park","pacific","cloud","station","storm","volcano","frost","canyon"] and mode!="derby":
     app.ui.visible=false
     if app.world.gun:app.world.gun.visible=false
     app.set_process(false)
     var cam=app.world.cam
     if game=="pulse":
      cam.position=Vector3(28,10,38)
      cam.look_at(Vector3(0,2,0))
     if game=="apex":
      cam.position=Vector3(6,4,-42)
      cam.look_at(Vector3(0,1,-17))
     if game=="orbit":
      cam.position=Vector3(119,25,74)
      cam.look_at(Vector3(0,-13,0))
     await RenderingServer.frame_post_draw
     var img=root.get_texture().get_image()
     img.resize(960,540,Image.INTERPOLATE_LANCZOS)
     img.save_webp("res://../reports/map-"+id+".webp",true,.87)
     app.ui.visible=true
     app.set_process(true)
    app.depart()
   else:app.send({"type":"leave"})
   await create_timer(.28).timeout
   app.go("lobby")
   if j+1<modes[game].size():
    app.send({"type":"join","game":game})
    app.send({"type":"bots","count":8})
    await create_timer(.18).timeout
 print("SEASON OK")
 quit()
