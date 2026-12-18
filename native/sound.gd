extends Node
var radio=true
var music=true
var announced={}
var volume=0.86
var streams={}
var loops={}
var foot=0.0
var prior={}
var playing=[]
var mix
var room
var cues={}
func _ready():
 AudioServer.add_bus()
 AudioServer.set_bus_name(1,"Street")
 room=AudioEffectReverb.new()
 room.room_size=.76
 room.damping=.55
 room.wet=.13
 room.dry=1
 AudioServer.add_bus_effect(1,room)
 var limiter=AudioEffectLimiter.new()
 limiter.ceiling_db=-3.4
 AudioServer.add_bus_effect(0,limiter)
func set_level(value):
 volume=value
 AudioServer.set_bus_volume_db(0,linear_to_db(maxf(.00001,value)))
func cache(key,loop=false):
 if streams.has(key):return streams[key]
 var path="res://audio/"+key+(".wav" if loop or key in ["discharge","glass"] or key.begins_with("beam") or key.begins_with("fx_") else ".ogg")
 if key.begins_with("radio/"):path="res://"+key+".wav"
 if not ResourceLoader.exists(path):return null
 var stream=load(path)
 if loop:
  stream.loop_mode=AudioStreamWAV.LOOP_FORWARD
  stream.loop_end=int(stream.get_length()*stream.mix_rate)-1
 streams[key]=stream
 return stream
func play(key,db=-10.0,rate=1.0,at=null):
 if volume<=0 or playing.size()>=32:return
 var s=cache(key)
 if s==null:return
 var p
 if at==null:p=AudioStreamPlayer.new()
 else:
  p=AudioStreamPlayer3D.new()
  p.position=at
  p.unit_size=8
  p.max_distance=94
  p.attenuation_filter_cutoff_hz=4800
  p.bus="Street"
 add_child(p)
 playing.append(p)
 p.stream=s
 p.pitch_scale=rate*randf_range(.96,1.04)
 p.volume_db=db
 p.finished.connect(func():playing.erase(p);p.queue_free())
 p.play()
func bed(key,db,rate=1.0):
 if not loops.has(key):
  var p=AudioStreamPlayer.new()
  add_child(p)
  p.stream=cache(key,true)
  p.volume_db=-60
  loops[key]=p
  p.play()
 var o=loops[key]
 o.volume_db=lerpf(o.volume_db,float(db),.18)
 o.pitch_scale=lerpf(o.pitch_scale,float(rate),.16)
func callout(key):
 if radio and not announced.has(key):
  announced[key]=true
  play("radio/"+key,-10,.94)
func rhythm(frame,p,game):
 if frame.tick<0:return
 callout({"pulse":"start","apex":"race","orbit":"sky"}[game])
 if frame.end-frame.tick<=600:callout("final")
 if frame.get("event"):
  var f=frame.event
  if f.get("hide") and frame.tick>=f.hide:callout("hunt")
  if p.get("gate") and p.gate==f.markers.size():callout("last")
 if p.get("streak",0)>=3:callout("streak")
 if game=="orbit" and frame.bolts.any(func(b):return b.get("target")==p.id):callout("locked")
 if music:
  var final=frame.end-frame.tick<1200
  bed("nightline",-21 if final or p.get("turbo") or p.get("launch") else -27,1.08 if final else 1.)
func stop():
 announced.clear()
 for o in loops.values():o.queue_free()
 loops.clear()
 for player in passing.values():player.queue_free()
 passing.clear()
 for o in playing:o.queue_free()
 playing.clear()
 prior={}
 cues.clear()
var passing={}
func nearby(world,players,p):
 room.wet=.24 if world.map_id in ["treasury","floor","terminal","subway","garage","warehouse","hq","data"] else .056
 if world.game!="apex":
  for q in players:
   if q.id==p.id or q.dead or q.get("left") or world.elapsed<cues.get(q.id,0):continue
   var at=Vector3(q.x,q.y,q.z)
   var distance=world.cam.position.distance_to(at)
   var speed=Vector2(q.vx,q.vz).length()
   if world.wings and distance<28 and speed>22:
    play("fx_pass",-7,1.,at)
    cues[q.id]=world.elapsed+2.4
   elif world.game=="pulse" and distance<23 and absf(q.vy)<.04 and speed>2.4 and not q.get("crouch"):
    play("footstep_concrete_00"+str(randi()%4),-12,1.07,at)
    cues[q.id]=world.elapsed+clampf(2.63/speed,.22,.47)
  return
 for q in players:
  if q.id==p.id or q.dead or q.get("left"):continue
  var d=Vector2(p.x-q.x,p.z-q.z).length() if world.roam else p.s-q.s
  if abs(d)>46:
   if passing.has(q.id):
    passing[q.id].queue_free()
    passing.erase(q.id)
   continue
  if not passing.has(q.id):
   var player=AudioStreamPlayer3D.new()
   add_child(player)
   player.stream=cache("rpm",true)
   player.max_distance=46
   player.unit_size=5
   player.volume_db=-17
   player.bus="Street"
   player.play(randf()*.41)
   passing[q.id]=player
  var engine=passing[q.id]
  engine.position=Vector3(q.x,.7,q.z) if world.roam else world.road(q.s,q.lane,.7)
  var doppler=clampf(1+(q.speed-p.speed)*sign(d)*.003,.84,1.16)
  engine.pitch_scale=lerpf(engine.pitch_scale,(.86+fmod(q.speed,14.)*.037)*doppler,.2)
func cue(e,mine):
 var t=e.type
 if mine:
  match t:
   "parry","block":play("forceField_001",-6,1.42)
   "return":
    play("forceField_001",-5,.78)
    play("laserSmall_002",-6,1.6)
   "deploy":play("thrusterFire_001",-7,1.45)
   "draft","drift","dodge":play("confirmation_002",-9,1.6)
   "item":play("confirmation_003",-7,1.3)
   "flux":play("select_002",-10,1.53)
   "spin":play("impactMetal_heavy_000",-5,.91)
 if t=="shatter":play("glass",-5,randf_range(.89,1.14),Vector3(e.at[0],e.at[1],e.at[2]))
 if t=="ray" and not e.get("pellet"):
  var g=int(e.get("gun",0))
  var pos=Vector3(e.from[0],e.from[1],e.from[2]) if not mine else null
  play("discharge" if not g else "beam"+str(g),-11 if g==1 or e.get("bounce") else -7,.88 if e.get("bounce") else 1.,pos)
  play("laserLarge_00"+str(randi()%3),-13,1.14,pos)
  var impact=Vector3(e.to[0],e.to[1],e.to[2])
  if e.get("shield"):play("forceField_001",-8,1.2,impact)
  else:play("impactMetal_light_00"+str(randi()%3),-12,1.34,impact)
 if t=="shock":
  play("lowFrequency_explosion_001",-5,.58,Vector3(e.x,0,e.z))
 if t in ["pulse","tag"]:
  var v=Vector3(e.x,e.get("y",0),e.z)
  play("explosionCrunch_00"+str(randi()%3),-5,.93,v)
  play("lowFrequency_explosion_001",-7,.82,v)
 if mine and t in ["core","pickup","flag","lap","hit","tag"]:
  play("confirmation_002",-8,1.27 if t=="hit" else .97)
func move(p,game,dt,snow):
 var vel=Vector2(p.get("vx",0),p.get("vz",0)).length()
 if game=="apex":
  var speed=p.speed
  var rpm=.52+fmod(speed,13.2)*.043+speed*.008
  var model=int(p.get("car",0))
  var tone=[1.,1.28,.79,.86,.7,1.47,.76][model]
  bed("motor",-16,rpm*tone)
  bed("fx_valves",-19 if model in [2,3,4,6] else -28,rpm*tone)
  bed("rpm",-13 if not p.get("brake") else -20,.52+rpm*.75)
  if int(speed/13.2)>int(prior.get("speed",0)/13.2):play("impactMetal_light_001",-13,.71)
  bed("whine",-27 if speed>7 else -46,rpm*1.25)
  bed("road",-37+minf(18,speed*.34),.66+speed*.011)
  bed("skid",-19 if p.get("drift",false) or (p.get("brake",false) and speed>17) else -70,.8+abs(p.side)*.016)
  if p.bump>prior.get("bump",0):play("impactMetal_heavy_000",-3,.72)
  if p.turbo>prior.get("turbo",0):play("thrusterFire_001",-4,.77)
 elif game=="orbit":
  bed("orbit",-15,(.77+vel*.021)*[1.,1.18,.84][int(p.get("plane",0))])
  if p.get("warning") and not prior.get("warning"):play("fx_lock",-7)
  if p.get("passenger") and not prior.get("passenger"):play("confirmation_003",-6)
  if p.get("dash",0)>prior.get("dash",0):play("fx_pass",-8,.74)
  bed("charge",-16 if p.charge>0 else -65,.85+p.charge*.022)
  if p.cool>prior.get("cool",0):play("laserSmall_002",-8,1.03)
 else:
  bed("traffic",-22)
  if p.get("stun") and not prior.get("stun"):play("fx_lock",-9,.78)
  if p.get("out") and not prior.get("out"):play("fx_pass",-9,.6)
  if p.get("energy"):bed("charge",-16,.8+p.energy*.021)
  elif loops.has("charge"):bed("charge",-70)
  if p.get("slide") and not prior.get("slide"):play("impactMetal_light_000",-10,.62)
  bed("road",clampf(-54+vel,-55,-19),.72)
  foot-=dt
  if vel>1.9 and abs(p.vy)<.03 and foot<=0 and not p.dead:
   play(("footstep_snow_" if snow else "footstep_concrete_")+"00"+str(randi()%4),-8,.96)
   foot=.5/clampf(.67+vel*.151,.95,2.37)
  if prior.get("vy",0)<-4 and abs(p.vy)<.05:play("impactPunch_heavy_001",-6,.8)
  if p.get("hook") and not prior.get("hook"):
   play("switch_003",-5)
   play("forceField_002",-8,1.42)
  if prior.get("hook") and not p.get("hook"):play("impactMetal_light_001",-8)
 if p.get("launch",0)>prior.get("launch",0):play("thrusterFire_003",-9)
 prior=p.duplicate()
