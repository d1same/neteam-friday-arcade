extends SceneTree
func _initialize():call_deferred("run")
func run():
 var app=load("res://main.gd").new()
 root.add_child(app)
 app.switch_server()
 await create_timer(1.5).timeout
 app.go("settings")
 for j in [0,3,6]:
  app.avatar=j
  app.look={"car":j,"style":j%5,"hair":j%4,"kit":j%5}
  app.open_picker("style")
  await create_timer(.41).timeout
  await RenderingServer.frame_post_draw
  root.get_texture().get_image().save_jpg("res://../reports/garage-%d.jpg"%j,.94)
 app.go("lobby")
 app.page="results"
 app.result={"cup":{"round":1,"game":"apex","final":false,"board":[{"name":"Friday","points":12,"wins":1}],"awards":["Streak   Friday   ×3"],"next":"Battle Racing","vote":["neon","downtown"]}}
 app.paint()
 await RenderingServer.frame_post_draw
 root.get_texture().get_image().save_jpg("res://../reports/garage-cup.jpg",.94)
 quit()
