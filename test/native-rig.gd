extends SceneTree
# Run from a temporary copy in native/ after importing the nine character GLBs.
func _initialize():call_deferred("run")
func run():
 var peak=0.
 var grip_error=0.
 var scale_error=0.
 var count=0
 for name in preload("res://world.gd").people:
  var model=load("res://models/"+name+".glb").instantiate()
  root.add_child(model)
  var pose=preload("res://runner.gd").new()
  pose.bind(model)
  var a={"top":Node3D.new(),"rifle":Node3D.new()}
  for tick in 900:
   var i=tick%160
   var p={"vx":sin(i*.063)*11.,"vz":cos(i*.063)*11.,"vy":0. if i<90 else 23.-.54*(i-90),"yaw":i*.041,"pitch":.95*sin(i*.072),"hook":null if i<125 else [0,2,0]}
   pose.update(a,p,[1./30.,1./60.,1./120.][tick%3])
   for bone in pose.bones.values():
    var transform=pose.sk.get_bone_global_pose(bone)
    var stretch=(transform.basis.get_scale()-Vector3.ONE).length()
    if not transform.is_finite() or stretch>.001:
     printerr("Unexpected scale ",name," ",pose.sk.get_bone_name(bone)," frame ",tick," ",stretch)
     quit(1);return
    scale_error=maxf(scale_error,stretch)
   var hips=pose.pos(pose.bones.Hips)
   peak=maxf(peak,Vector2(hips.x,hips.z).length())
   for limb in pose.limbs:
    var left=limb.side>0
    var target=a.rifle.position+a.rifle.basis*(Vector3(.069,-.117,.167) if left else Vector3(-.044,-.125,-.086))
    var hand=pose.sk.get_bone_global_pose(limb.arm.end)
    var foot=pose.sk.get_bone_global_pose(limb.leg.end)
    if not hand.is_finite() or not foot.is_finite() or not hips.is_finite():
     printerr("Invalid pose ",name," frame ",i)
     quit(1);return
    grip_error=maxf(grip_error,hand.origin.distance_to(target))
   count+=1
  a.top.free();a.rifle.free();model.free()
 print("Poses ",count," maximum bone scale deviation ",scale_error," maximum horizontal hip offset ",peak," m, maximum wrist error ",grip_error," m")
 quit(1 if peak>.024 or grip_error>.055 else 0)
