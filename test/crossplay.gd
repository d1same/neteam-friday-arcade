extends SceneTree
var app
func _initialize():
 call_deferred("run")
func run():
 app=load("res://main.gd").new()
 app.profile_path="user://crossplay-test.cfg"
 root.add_child(app)
 for j in 120:
  if app.me:break
  await create_timer(.1).timeout
 if not app.me:
  printerr("No Windows handshake")
  quit(1)
  return
 app.send({"type":"join","game":"orbit"})
 for j in 400:
  if app.latest.get("tick",-1)>80:break
  await create_timer(.1).timeout
 if not app.player or app.latest.tick<80 or not app.world.wings:
  printerr("Missing Windows flight data")
  quit(1)
  return
 var humans=app.latest.players.filter(func(p):return not p.get("bot",false) and not p.get("left",false))
 print("Windows pilot received Sky Duel tick ",app.latest.tick," human seats ",humans.size())
 if humans.size()!=2:
  quit(1)
  return
 app.depart()
 await create_timer(.2).timeout
 quit(0)
