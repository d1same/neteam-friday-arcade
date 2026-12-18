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
 app.look.plane=2
 app.look.livery=1
 app.go("settings")
 app.open_picker("video")
 await snap("graphics")
 app.look.paint=2;app.look.bodykit=2
 app.open_picker("garage")
 await create_timer(.48).timeout
 await snap("garage")
 app.open_picker("trim")
 await snap("trim")
 app.hub.design="01234560".repeat(8)
 app.open_picker("badge")
 await snap("editor")
 app.customize("badge",app.hub.design)
 app.open_picker("style")
 await create_timer(.47).timeout
 await snap("style")
 app.go("lobby")
 for game in ["hours","packet","orbit","apex","pulse","heist","desk","office"]:
  app.send({"type":"join","game":game})
  app.send({"type":"bots","count":8})
  await create_timer(.36).timeout
  if game=="pulse":
   app.open_picker("custom")
   await snap("custom")
  app.open_picker("mode")
  await snap(game+"-picker")
  app.open_picker("")
  var maps={"hours":["floor"],"packet":["data"],"heist":["treasury"],"desk":["highrise"],"office":["floor"],"pulse":["gap","hq","manhattan","terminal"],"apex":["touge","rainway"],"orbit":["cloud","cloud"]}
  var modes={"hours":["restoration"],"packet":["packets"],"heist":["vault"],"desk":["collapse"],"office":["dodge"],"pulse":["bounty","departments","revenge","range"],"apex":["rally","drift"],"orbit":["bombing","squad"]}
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
   if mode=="range":app.gun=7
   await create_timer(9. if mode=="collapse" else 4.1).timeout
   if app.world:
    if app.menu:app.toggle_menu();await process_frame
    await snap(mode+"-"+id)
    if "--thumbnails" in OS.get_cmdline_user_args() and game in ["heist","desk"]:
     app.ui.visible=false
     if app.world.gun:app.world.gun.visible=false
     app.set_process(false)
     var cam=app.world.cam
     if game in ["desk","heist"]:
      cam.position=Vector3(29,17,38) if game=="desk" else Vector3(-6,4,21)
      cam.look_at(Vector3(0,2,0) if game=="desk" else Vector3(0,4,34))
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
    if mode=="range":app.theater.archive()
    app.depart()
    if mode=="range":
     if app.theater.clip.size()<2:printerr("NO REPLAY");quit(1);return
     app.theater.watch_saved(app)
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
