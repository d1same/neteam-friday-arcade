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
 app.look.car=1
 app.go("settings")
 app.hub.design="01234560".repeat(8)
 app.open_picker("badge")
 await snap("editor")
 app.customize("badge",app.hub.design)
 app.open_picker("style")
 await create_timer(.47).timeout
 await snap("style")
 app.go("lobby")
 for game in ["office","pulse","apex","orbit"]:
  app.send({"type":"join","game":game})
  app.send({"type":"bots","count":8})
  await create_timer(.36).timeout
  app.open_picker("mode")
  await snap(game+"-picker")
  app.open_picker("")
  var maps={"office":["floor","floor","floor","floor","floor","floor","floor","floor"],"pulse":["manhattan","terminal","subway","penthouse","scaffold"],"apex":["touge","rainway","riviera","glacier","mesa","runway","garage","island","skyway"],"orbit":["cloud","canyon","station","storm","volcano","frost"]}
  var modes={"office":["printer","chairs","lava","meltdown","monday","potato","cable","impostor"],"pulse":["arsenal","departments","last","props","lunar"],"apex":["rally","sprint","drift","knockout","rally","sprint","rally","drift","sprint"],"orbit":["carrier","ravine","survival","soccer","meteor","invasion"]}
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
   if mode=="arsenal":app.gun=7
   await create_timer(3.66 if mode in ["printer","rally","arsenal","meteor","soccer","carrier","chairs"] else .59).timeout
   if app.world:
    await snap(mode+"-"+id)
    if "--thumbnails" in OS.get_cmdline_user_args() and (game=="pulse" or game=="apex" or mode=="printer"):
     app.ui.visible=false
     if app.world.gun:app.world.gun.visible=false
     app.set_process(false)
     var cam=app.world.cam
     if game=="pulse" or game=="office":
      cam.position=Vector3(29,6,38)
      cam.look_at(Vector3(0,2,0))
     if game=="apex":
      cam.position.y+=3.7
      cam.rotate_object_local(Vector3.RIGHT,-.16)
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
    if mode=="arsenal":
     if app.theater.clip.size()<2:printerr("NO REPLAY");quit(1);return
     app.theater.highlight(app)
     await process_frame
     await snap("highlight")
     app.theater.stop(app)
   else:app.send({"type":"leave"})
   await create_timer(.28).timeout
   app.go("lobby")
   if j+1<modes[game].size():
    app.send({"type":"join","game":game})
    app.send({"type":"bots","count":8})
    await create_timer(.18).timeout
 print("SEASON OK")
 quit()
