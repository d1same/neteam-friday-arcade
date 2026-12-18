extends SceneTree
# Standalone launch test with an isolated profile and no LAN connection.
class WindowTest:
 extends "res://main.gd"
 func dial():pass
func _initialize():call_deferred("run")
func run():
 var path="user://window-test-%s.cfg"%OS.get_process_id()
 var cfg=ConfigFile.new()
 cfg.set_value("user","full",false)
 if cfg.save(path)!=OK:quit(1);return
 for expected in [true,false,true]:
  DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_WINDOWED)
  await process_frame
  var app=WindowTest.new()
  app.profile_path=path
  root.add_child(app)
  await process_frame
  await process_frame
  var actual=DisplayServer.window_get_mode()==DisplayServer.WINDOW_MODE_FULLSCREEN
  print("Fullscreen ",actual," expected ",expected," size ",DisplayServer.window_get_size())
  if actual!=expected:quit(1);return
  app.scores={"history":[{"game":"orbit","mapId":"channel","results":[]},{"game":"apex","mapId":"pass","results":[]}]}
  app.page="scores"
  app.paint()
  app.fullscreen()
  app.free()
  await process_frame
 DirAccess.remove_absolute(ProjectSettings.globalize_path(path))
 quit()
