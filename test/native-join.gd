extends SceneTree
var app
var guest=WebSocketPeer.new()
func _initialize():call_deferred("run")
func run():
 app=load("res://main.gd").new()
 root.add_child(app)
 app.switch_server()
 await create_timer(2).timeout
 guest.connect_to_url("ws://127.0.0.1:"+str(app.port)+"/ws")
 await create_timer(.5).timeout
 tx({"type":"hello","protocol":82,"key":Crypto.new().generate_random_bytes(16).hex_encode(),"name":"Tester","avatar":6})
 await create_timer(.22).timeout
 tx({"type":"join","game":"pulse"})
 tx({"type":"mode","mode":"relay"})
 tx({"type":"start"})
 await create_timer(.4).timeout
 app.send({"type":"watch","game":"pulse"})
 await create_timer(2).timeout
 print("SPECTATE ",app.info," ",app.player.get("name"))
 app.send({"type":"queue","game":"pulse"})
 await create_timer(.24).timeout
 print("QUEUED ",app.current().waiting.size())
 app.send({"type":"join","game":"pulse"})
 await create_timer(1).timeout
 print("JOIN ",app.info," ",app.player.get("id")==app.me)
 app.depart()
 tx({"type":"leave"})
 await create_timer(.5).timeout
 app.go("scores")
 await create_timer(.3).timeout
 print("SCORES ",app.scores.keys())
 app.receive({"type":"end","game":"pulse","rows":[{"name":"Tester","score":22,"xp":49,"win":true}]})
 await create_timer(.3).timeout
 print("END ",app.page)
 guest.close()
 quit()
func tx(obj):guest.send_text(JSON.stringify(obj))
func _process(_dt):
 guest.poll()
 while guest.get_available_packet_count():guest.get_packet()
 return false
