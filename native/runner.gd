extends RefCounted
# Pose in the rig's +Z facing frame. The server's feet and yaw stay authoritative.
var sk
var anim
var bones={}
var limbs=[]
var phase=0.
var direction=Vector3.BACK
var stride=0.
var airborne=0.
var touchdown=0.
var fall=0.
var pelvis_y
var rifle_kick=0.
var weight=0.
var turn=0.
var last_yaw
var elapsed=0.
var aim=0.
var cable=0.
var ankle

var blink_offset=0.
var grin=0.
var wince=0.

# All offsets are in metres, evaluated from this frame's animated facial pose.
# The rig stores individual face controls relative to several different parents.
func nudge(name,delta):
 var id=bones.get("Bip01 "+name,-1)
 if id<0:return
 var parent=sk.get_bone_parent(id)
 if parent<0:return
 var local=sk.get_bone_global_pose(parent).basis.inverse()*delta
 sk.set_bone_pose_position(id,sk.get_bone_pose_position(id)+local)
func expression(p,chase):
 var blink_time=fposmod(elapsed+blink_offset,3.8+blink_offset*.11)
 var blink=clampf(1.-absf(blink_time-.083)/.08,0.,1.)
 grin=lerpf(grin,1. if p.get("emote") or p.get("carrying") else 0.,chase)
 wince=lerpf(wince,1. if p.get("stun") else rifle_kick*.81,chase)
 var up=Vector3.UP.rotated(Vector3.RIGHT,-aim*.78)
 for side in [-1,1]:
  var s="L" if side==1 else "R"
  nudge(s+"EyeBlinkTop",-up*(.009*blink+.0019*wince))
  nudge(s+"EyeBlinkBottom",up*(.0034*blink+.001*wince))
  nudge(s+"InnerEyebrow",up*(grin*.0028-wince*.0037))
  nudge(s+"MouthCorner",up*(grin*.004-wince*.002)+Vector3.RIGHT*(side*grin*.003))
  nudge(s+"Cheek",up*.0028*grin)
 nudge("MBottomLip",-up*(.0016*weight+.003*wince))
 nudge("MJaw",-up*(.001*weight+.004*wince))

func bind(model):
 blink_offset=randf_range(0.,3.45)
 sk=model.find_children("*","Skeleton3D",true,false)[0]
 anim=model.find_children("*","AnimationPlayer",true,false)[0]
 anim.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
 anim.get_animation("Idle").loop_mode=Animation.LOOP_LINEAR
 anim.play("Idle")
 anim.advance(0.)
 for i in sk.get_bone_count():
  bones[sk.get_bone_name(i).trim_prefix("mixamorig_")]=i
 pelvis_y=pos(bones.Hips).y
 ankle=pos(bones.LeftFoot).y
 for side in [-1.,1.]:
  var name="Left" if side>0 else "Right"
  var leg=chain(name+"UpLeg",name+"Leg",name+"Foot")
  var arm=chain(name+"Arm",name+"ForeArm",name+"Hand")
  limbs.append({"side":side,"leg":leg,"arm":arm,"foot":sk.get_bone_global_pose(leg.end).basis,"index":bones[name+"HandIndex1"],"middle":bones[name+"HandMiddle1"]})
 phase=randf()
 anim.seek(randf()*anim.current_animation_length,true)

func pos(id):return sk.get_bone_global_pose(id).origin
func chain(a,b,c):
 var i=bones[a];var j=bones[b];var k=bones[c]
 return {"base":i,"mid":j,"end":k,"upper":pos(i).distance_to(pos(j)),"lower":pos(j).distance_to(pos(k))}
# IK supplies a world-space orientation. Write only a unit rotation on
# the local bone so a tiny error can never rescale descendants.
func orient(id,desired):
 var parent=sk.get_bone_parent(id)
 if parent>=0:
  var axes=sk.get_bone_global_pose(parent).basis.orthonormalized()
  desired=axes.transposed()*desired
 sk.set_bone_pose_rotation(id,desired.orthonormalized().get_rotation_quaternion().normalized())
func rotate_bone(id,rot):
 orient(id,rot*sk.get_bone_global_pose(id).basis)
func point_at(id,child,goal):
 var a=pos(id)
 var old=(pos(child)-a).normalized()
 var target=(goal-a).normalized()
 if target.length_squared()>.99:rotate_bone(id,Basis(Quaternion(old,target)))
func solve(l,target,pole):
 # Law of cosines with the elbow/knee constrained to the bend plane.
 var a=pos(l.base)
 var dir=target-a
 var length=clampf(dir.length(),absf(l.upper-l.lower)+.001,l.upper+l.lower-.001)
 dir=dir.normalized()
 var proj=(length*length+l.upper*l.upper-l.lower*l.lower)/(2*length)
 var out=(pole-dir*pole.dot(dir)).normalized()
 var b=a+dir*proj+out*sqrt(maxf(0.,l.upper*l.upper-proj*proj))
 point_at(l.base,l.mid,b)
 point_at(l.mid,l.end,a+length*dir)
func update(a,p,dt):
 elapsed+=dt
 var speed=Vector2(p.vx,p.vz).length()
 var vel=Vector3(p.vx,0,p.vz).rotated(Vector3.UP,-p.yaw)
 var air=absf(p.vy)>.05 or p.get("hook")!=null
 if not air and fall< -3:touchdown=minf(.117,-fall*.008)
 fall=p.vy
 touchdown*=exp(-dt*13.)
 var chase=1.-exp(-dt*17.)
 if last_yaw!=null:turn=lerpf(turn,clampf(wrapf(last_yaw-p.yaw,-PI,PI)/maxf(dt,.001),-4,4),chase)
 last_yaw=p.yaw
 if speed>.2:direction=direction.lerp(vel.normalized(),chase)
 weight=lerpf(weight,clampf(speed/10.,0.,1.),chase)
 stride=lerpf(stride,clampf(speed/2.5,0.,1.),chase)
 airborne=lerpf(airborne,1. if air else 0.,1.-exp(-dt*23.))
 cable=lerpf(cable,1. if p.get("hook") else 0.,chase)
 var cadence=clampf(.67+speed*.151,.69,2.37)
 phase=fposmod(phase+dt*cadence*(1.-airborne)*stride,1.)
 var steps=stride*(1.-airborne)
 var bounce=sin(phase*TAU*2.-.9)
 var sway=sin(phase*TAU)*.022*steps
 var drop=.032+.056*weight+touchdown+.021*steps*bounce
 # Idle has unkeyed channels. Rebuild from rest, never from last frame's IK.
 sk.reset_bone_poses()
 anim.advance(dt)
 var pelvis=bones.Hips
 var seated=a.get("seated",false)
 var offset=Vector3(sway,.58 if seated else pelvis_y-drop,0.)
 var parent=sk.get_bone_parent(pelvis)
 if parent>=0:offset=sk.get_bone_global_pose(parent).affine_inverse()*offset
 sk.set_bone_pose_position(pelvis,offset)
 rotate_bone(pelvis,Basis(Vector3.UP,sin(phase*TAU)*steps*.14))
 var lean=clampf(vel.x*.009-turn*.017,-.16,.16)
 aim=lerpf(aim,clampf(p.pitch,-1.18,1.18),chase)
 rotate_bone(bones.Spine,Basis.from_euler(Vector3(.057+weight*.088-aim*.17,-.12*steps*sin(phase*TAU),-lean)))
 rotate_bone(bones.Neck,Basis.from_euler(Vector3(-.06-weight*.075-aim*.45,0,lean*.56)))
 # Keep the eyes on the firing direction even if the idle clip looks aside.
 if bones.has("Bip01 MNose"):
  var face=pos(bones["Bip01 MNose"])-pos(bones.Head)
  var look=Vector3(0,sin(aim*.78+.27),cos(aim*.78+.27))
  if face.length()>.02:rotate_bone(bones.Head,Basis(Quaternion(face.normalized(),look)))
 if a.get("portrait",false):expression(p,chase)
 var chest=pos(bones.Spine2)
 if a.has("hat"):
  a.hat.position=pos(bones.Head)+Vector3.UP*.05
  a.hat.rotation.x=-aim*.72
  a.vest.position=chest
  a.vest.rotation=Vector3(.04-aim*.17,0,-lean)
 a.top.position=chest
 a.top.rotation=Vector3(.04-aim*.17,0,-lean)
 rifle_kick*=exp(-dt*15.)
 a.rifle.rotation=Vector3(-aim*.92-.05*rifle_kick,.057,lean*.55+.23*cable)
 a.rifle.position=chest+Vector3(-.106,.007-.013*steps*bounce,.032)+a.rifle.basis*Vector3(0,0,.14-.045*rifle_kick)
 for limb in limbs:
  var s=limb.side
  var t=fposmod(phase+(.5 if s>0 else 0.),1.)
  # During stance the foot moves backward at ground velocity. At sprint
  # speed shorten stance and allow a flight phase between contacts.
  var contact=clampf(.57*cadence/maxf(speed,.01),.12,.56)
  var swing=clampf((t-contact)/(1.-contact),0.,1.)
  var reach=minf(.285,speed*contact/(2.*cadence))
  var along=(1.-2.*t/contact) if t<contact else (2.*smoothstep(0.,1.,swing)-1.)
  var lift=sin(swing*PI)
  var foot=Vector3(.123*s,ankle+.003,s*.089*(1.-steps))
  foot+=direction*reach*along*steps
  foot.y+=lift*(.095+.166*weight)*steps
  foot.z-=lift*weight*.086*steps
  var raised=s>0
  var fly=Vector3(.134*s,ankle+(.31 if raised else .17),(.193 if raised else -.31)-.194*cable)
  foot=foot.lerp(fly,airborne)
  if seated:foot=Vector3(.19*s,.19,.48)
  solve(limb.leg,foot,Vector3(s*.16,0,1))
  orient(limb.leg.end,Basis(Vector3.RIGHT,.42*lift*steps+.33*airborne)*limb.foot)
  var grip=Vector3(.069,-.117,.167) if s>0 else Vector3(-.044,-.125,-.086)
  var grip_at=a.rifle.position+a.rifle.basis*grip
  if not a.rifle.visible:grip_at=Vector3(.31*s,.79,.27 if seated else steps*along*.26)
  if not a.rifle.visible and not seated:
   var swing_arm=Vector3(s*.286,.94+.117*weight+absf(steps*along)*.087,steps*along*.31+.09)
   grip_at=swing_arm.lerp(Vector3(.38*s,1.19,.36),airborne)
  if p.get("carrying") and not a.rifle.visible:grip_at=Vector3(.18*s,1.18,.39)
  if p.get("progress"):grip_at=Vector3(.21*s,1.13+.05*sin(elapsed*21+s),.43)
  if p.get("stun"):grip_at=Vector3(.41*s,1.35+sin(elapsed*14+s)*.31,.17)
  if p.get("emote") and s>0:grip_at=Vector3(.4+.14*sin(elapsed*12),1.86,.12)
  solve(limb.arm,grip_at,Vector3(s*.6,-1,-.36))
  # Orient the palm from the knuckle plane rather than the forearm axis.
  var hand=limb.arm.end
  var mid=pos(limb.middle)-pos(hand)
  var knuckles=pos(limb.index)-pos(limb.middle)
  if mid.length_squared()<.00001 or mid.normalized().cross(knuckles.normalized()).length_squared()<.001:continue
  var src=Basis.looking_at(mid.normalized(),knuckles.normalized())
  var target=Basis.looking_at(Vector3(-.87,0,.49),Vector3(.4,0,.9)) if s>0 else Basis.looking_at(Vector3(.21,.08,1.),Vector3.UP)
  rotate_bone(hand,a.rifle.basis*target*src.inverse())
