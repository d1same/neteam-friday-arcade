extends SceneTree
func _initialize():
 var data=JSON.parse_string(FileAccess.get_file_as_string("res://content.json"))
 var rows=JSON.parse_string(FileAccess.get_file_as_string("res://../reports/motion.json"))
 var worst=0.
 for r in rows:
  var b=preload("res://motion.gd").project(data.maps.pulse[r.map],r.map,r.snap,r.input)
  var diff=Vector3(b.x,b.y,b.z).distance_to(Vector3(r.target[0],r.target[1],r.target[2]))
  if diff>.0001:
   printerr("Motion mismatch ",r.map," ",r.input," ",diff)
   quit(1);return
  worst=maxf(worst,diff)
 print("Verified ",rows.size()," replay positions. Max discrepancy ",worst," m.")
 quit()
