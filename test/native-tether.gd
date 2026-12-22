extends SceneTree
# Exercise the real first-person muzzle, third-person skeleton and moving cable.
func _initialize():call_deferred("run")
func run():
 var w=load("res://world.gd").new()
 root.add_child(w)
 w.game="pulse"
 w.add_child(w.cam)
 w.level={"blocks":[]}
 w.carbine()
 w.season.build(w)
 var p={"id":"me","name":"QA","avatar":0,"x":0.,"y":0.,"z":0.,"vx":0.,"vy":0.,"vz":0.,"yaw":0.,"pitch":0.,"dead":0,"cool":0.,"hook":[1.,1.57,2.]}
 var q=p.duplicate(true)
 q.id="other"
 q.avatar=3
 q.z=5.
 var f={"players":[p,q]}
 for i in 2500:
  q.vx=10.*sin(i*.12)
  q.yaw=i*.04
  q.pitch=sin(i*.02)
  q.hook=[sin(i*.026)*5.,1.57,-5.]
  p.hook=[0.,1.57,1.5+abs(sin(i*.013))*65.]
  w.update_frame(f,p,1./60.,i%120<36)
  var a=w.actors.other
  if a.emitter.global_position.distance_to(a.root.position)>2.2:
   printerr("Emitter left player at ",i);quit(1);return
  for cable in [a.cable,w.own_cable]:
   var basis=cable.global_transform.basis
   if not basis.is_finite() or basis.x.length()>.0181 or basis.y.length()>.0181:
    printerr("Oversize hook at ",i);quit(1);return
  for key in w.sprites:
   if not (key.begins_with("hook") or key.begins_with("pulse")):continue
   var dot=w.sprites[key]
   if not dot.visible:continue
   var projected=dot.scale.x/(2.*tan(deg_to_rad(w.cam.fov)*.5)*w.cam.global_position.distance_to(dot.global_position))
   if not is_finite(projected) or projected>.0481:
    printerr("Oversize hook marker at ",i);quit(1);return
 # Alternate single pellet and full laser hits through the same pooled effect.
 for i in 48:
  w.beam({"id":"me","from":[0,0,0],"to":[0,2,8],"target":"other","pellet":i%2==0},true)
  if w.rays.size()!=1 or w.rays[0].count!=(1 if i%2==0 else 8):
   printerr("Stale shot effect");quit(1);return
  w.update_frame(f,p,.2,false)
  if w.rays or w.ray_pool.size()!=1 or w.ray_pool[0].root.visible:
   printerr("Shot was not retired");quit(1);return
 var departed=w.actors.other
 q.dead=1
 w.details=false
 w.update_frame(f,p,.02,false)
 if not w.actors.has("other") or departed.root.visible or departed.cable.visible:
  printerr("Dead actor must be hidden and available for respawn");quit(1);return
 q.dead=0
 w.update_frame(f,p,.02,false)
 if not departed.root.visible or not departed.cable.visible:
  printerr("Respawn lost the remote player");quit(1);return
 f.players=[p]
 p.hook=null
 w.update_frame(f,p,.02,false)
 if departed.root.visible or departed.cable.visible or w.sprites["hookother"].visible:
  printerr("Stale player or prop");quit(1);return
 if w.actors.has("other") or not departed.root.is_queued_for_deletion() or not departed.cable.get_parent().is_queued_for_deletion():
  printerr("Departed player resources still allocated");quit(1);return
 w.tether(w.own_cable,Vector3.ZERO,{"hook":[0,0,0]},.01)
 if w.own_cable.visible:printerr("Stale cable");quit(1);return
 print("Verified 2500 first-person and remote hook frames")
 w.free()
 quit()
