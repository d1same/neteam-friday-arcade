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
var environment_id=""
var obstacles=[]
var listener=Vector3.ZERO
var rev_at=-5.
var room_mix=.04
var stepped={}
func wall_between(ear,at):
 for block in obstacles:
  if block.intersects_segment(ear,at)!=null:return true
 return false

# Sample the deck actually supporting the player's feet. Never scan the
# environment per audio sample, only when an avatar steps or lands.
func footfall(q,at=null,mine=false):
 var material="concrete"
 if environment_id=="reactor":material="snow"
 elif environment_id in ["floor","penthouse","hq","after"]:material="carpet"
 elif environment_id in ["gap","bridge","scaffold","highrise","data","port"]:material="metal"
 if q.y>.18:
  for row in stepped:
   var rect=stepped[row]
   if absf(row.y-q.y)<.14 and rect.has_point(Vector2(q.x,q.z)):
    material="wood" if row.z==1 else "metal"
    break
 var pick=str(randi()%4)
 var gain=-10 if mine else -13
 if material=="metal":
  play("impactPlate_light_00"+pick,gain-6,.77,at)
  play("footstep_concrete_00"+pick,gain-2,1.08,at)
 else:play("footstep_"+material+"_00"+pick,gain,.96 if mine else 1.065,at)
func acoustic_scene(world,p,dt=1./60.):
 listener=world.cam.global_position
 if environment_id!=world.map_id:
  environment_id=world.map_id
  obstacles.clear();stepped.clear()
  if world.game=="pulse":
   for n in world.level.blocks.size():
    var row=world.level.blocks[n]
    var base=row[5] if row.size()>5 and row[5]!=null else 0.
    var center=Vector3(row[0],base,row[1])
    var size=Vector3(row[2],row[4]-base,row[3])
    if size.y>.43 and row[4]>1.1:
     obstacles.append(AABB(center-Vector3(size.x,0,size.z)*.5,size))
    if row[4]>.2:
     var desk=row.size()>6 and row[6]=="desk"
     stepped[Vector3(n,row[4],1 if desk else 0)]=Rect2(row[0]-row[2]*.5,row[1]-row[3]*.5,row[2],row[3])
 var wet=.056
 if environment_id in ["floor","penthouse","garage","terminal","hq","after"]:wet=.17
 if environment_id in ["treasury","subway","warehouse","data"]:wet=.28
 if environment_id in ["bridge","hq","after"] and absf(p.z)<3. and p.y<4:wet=.34
 if environment_id=="gap" and absf(p.z)<14.:wet=.026
 room_mix=lerpf(room_mix,wet,1.-exp(-dt*4.9))
 if absf(room.wet-room_mix)>.002:
  room.wet=room_mix
  room.room_size=.46+room_mix*1.4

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
 var slot=key+("#loop" if loop else "")
 if streams.has(slot):return streams[slot]
 var path="res://audio/"+key+(".wav" if loop or key in ["discharge","glass"] or key.begins_with("beam") or key.begins_with("fx_") or key.begins_with("recorded_") else ".ogg")
 if key.begins_with("radio/"):path="res://"+key+".wav"
 if not ResourceLoader.exists(path):return null
 var stream=load(path)
 if loop and stream is AudioStreamWAV:
  stream.loop_mode=AudioStreamWAV.LOOP_FORWARD
  stream.loop_end=int(stream.get_length()*stream.mix_rate)-1
 streams[slot]=stream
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
  if obstacles and at.distance_squared_to(listener)>3. and wall_between(listener,at+Vector3.UP*.09):
   db-=9.
   p.attenuation_filter_cutoff_hz=840
   p.attenuation_filter_db=-32.
 add_child(p)
 playing.append(p)
 p.stream=s
 p.pitch_scale=rate*randf_range(.96,1.04)
 p.volume_db=db
 p.finished.connect(func():playing.erase(p);p.queue_free())
 p.play()
func bed(key,db,rate=1.0,dt=1./60.):
 if not loops.has(key):
  var p=AudioStreamPlayer.new()
  add_child(p)
  p.stream=cache(key,true)
  p.volume_db=-60
  loops[key]=p
  p.play()
 var o=loops[key]
 o.volume_db=lerpf(o.volume_db,float(db),1.-exp(-dt*12.))
 o.pitch_scale=lerpf(o.pitch_scale,float(rate),1.-exp(-dt*10.5))
func callout(key):
 if radio and not announced.has(key):
  announced[key]=true
  play("radio/"+key,-10,.94)
func rhythm(frame,p,game,dt=1./60.):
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
  bed("nightline",-21 if final or p.get("turbo") or p.get("launch") else -27,1.08 if final else 1.,dt)
func stop():
 announced.clear()
 for o in loops.values():o.queue_free()
 loops.clear()
 for player in passing.values():player.queue_free()
 passing.clear()
 for o in playing:o.queue_free()
 playing.clear()
 prior={}
 environment_id=""
 rev_at=-5.
 obstacles.clear();stepped.clear()
 cues.clear()
var passing={}
func nearby(world,players,p,dt=1./60.):
 acoustic_scene(world,p,dt)
 if world.game=="apex" and not p.dead:
  if p.speed>1.4 and (prior.get("speed",0)<=1.4 or p.turbo>prior.get("turbo",0)) and world.elapsed-rev_at>3.8:
   rev_at=world.elapsed
   play("recorded_shift",-13,1.04)
  if world.night or world.map_id in ["touge","riviera","garage"]:bed("recorded_street",-25,.98,dt)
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
    footfall(q,at)
    cues[q.id]=world.elapsed+clampf(2.63/speed,.22,.47)
  return
 # A replaced driver disappears from the roster. A spectator can also
 # switch into a car whose passing sound was already playing.
 for id in passing.keys():
  if id==p.id or not players.any(func(q):return q.id==id and not q.dead and not q.get("left")):
   passing[id].queue_free()
   passing.erase(id)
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
  engine.pitch_scale=lerpf(engine.pitch_scale,(.86+fmod(q.speed,14.)*.037)*doppler,1.-exp(-dt*13.4))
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
   "head":
    play("confirmation_003",-5,1.65)
    play("impactPlate_light_001",-8,1.55)
   "car_shot":
    play("laserSmall_002",-9,1.28)
    play("impactMetal_light_000",-14,1.35)
   "car_hit":play("impactMetal_light_002",-7,1.18)
 if t=="crash":
  play("impactMetal_heavy_000",-4 if mine else -10,randf_range(.72,.96))
  play("impactPunch_heavy_001",-7 if mine else -13,.84)
 if t=="wreck":
  play("explosionCrunch_000",-3 if mine else -8,.82)
  play("lowFrequency_explosion_001",-5 if mine else -11,.74)
 if t=="shatter":play("glass",-5,randf_range(.89,1.14),Vector3(e.at[0],e.at[1],e.at[2]))
 if t=="ray" and not e.get("pellet"):
  var g=int(e.get("gun",0))
  var pos=Vector3(e.from[0],e.from[1],e.from[2]) if not mine else null
  if e.get("tactical"):
   play("fx_ops"+str(g),-6 if mine else -10,randf_range(.97,1.03),pos)
   return
  play("discharge" if not g else "beam"+str(g),-11 if g==1 or e.get("bounce") else -7,.88 if e.get("bounce") else 1.,pos)
  play("fx_breach" if g in [4,5,6,7] else "fx_pulse",-15 if g in [1,8] else -11,1.14-.043*g,pos)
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
func move(p,game,dt,_snow):
 var vel=Vector2(p.get("vx",0),p.get("vz",0)).length()
 if game=="apex":
  var speed=p.speed
  var rpm=.52+fmod(speed,13.2)*.043+speed*.008
  var model=int(p.get("car",0))
  var tone=[1.,1.28,.79,.86,.7,1.47,.76][model]
  bed("motor",-16,rpm*tone,dt)
  bed("fx_valves",-19 if model in [2,3,4,6] else -28,rpm*tone,dt)
  bed("rpm",-13 if not p.get("brake") else -20,.52+rpm*.75,dt)
  if int(speed/13.2)>int(prior.get("speed",0)/13.2):play("impactMetal_light_001",-13,.71)
  bed("whine",-27 if speed>7 else -46,rpm*1.25,dt)
  bed("road",-37+minf(18,speed*.34),.66+speed*.011,dt)
  bed("skid",-19 if p.get("drift",false) or (p.get("brake",false) and speed>17) else -70,.8+abs(p.side)*.016,dt)
  if p.bump>prior.get("bump",0):play("impactMetal_heavy_000",-3,.72)
  if p.turbo>prior.get("turbo",0):play("thrusterFire_001",-4,.77)
 elif game=="orbit":
  bed("orbit",-15,(.77+vel*.021)*[1.,1.18,.84][int(p.get("plane",0))],dt)
  if p.get("warning") and not prior.get("warning"):play("fx_lock",-7)
  if p.get("passenger") and not prior.get("passenger"):play("confirmation_003",-6)
  if p.get("dash",0)>prior.get("dash",0):play("fx_pass",-8,.74)
  bed("charge",-16 if p.charge>0 else -65,.85+p.charge*.022,dt)
  if p.cool>prior.get("cool",0):play("laserSmall_002",-8,1.03)
 else:
  bed("recorded_street",-29 if room_mix>.1 else -20,1.,dt)
  bed("fx_grid",-26 if environment_id in ["data","treasury","floor"] else -49,1.,dt)
  if p.get("stun") and not prior.get("stun"):play("fx_lock",-9,.78)
  if p.get("out") and not prior.get("out"):play("fx_pass",-9,.6)
  if p.get("energy"):bed("charge",-16,.8+p.energy*.021,dt)
  elif loops.has("charge"):bed("charge",-70,1.,dt)
  if p.get("slide") and not prior.get("slide"):play("impactMetal_light_000",-10,.62)
  bed("road",clampf(-54+vel,-55,-19),.72,dt)
  foot-=dt
  if vel>1.9 and abs(p.vy)<.03 and foot<=0 and not p.dead and not p.get("crouch"):
   footfall(p,null,true)
   foot=.5/clampf(.67+vel*.151,.95,2.37)
  if prior.get("vy",0)<-4 and abs(p.vy)<.05:play("impactPunch_heavy_001",-6,.8)
  if p.get("hook") and not prior.get("hook"):
   play("fx_hook",-8)
   play("forceField_002",-13,1.42)
  if prior.get("hook") and not p.get("hook"):play("impactMetal_light_001",-8)
 if p.get("launch",0)>prior.get("launch",0):play("thrusterFire_003",-9)
 prior["speed"]=p.get("speed",0)
 prior["turbo"]=p.get("turbo",0)
 prior["bump"]=p.get("bump",0)
 prior["warning"]=p.get("warning",false)
 prior["passenger"]=p.get("passenger",false)
 prior["dash"]=p.get("dash",0)
 prior["cool"]=p.get("cool",0)
 prior["stun"]=p.get("stun",0)
 prior["out"]=p.get("out",false)
 prior["slide"]=p.get("slide",0)
 prior["vy"]=p.get("vy",0)
 prior["hook"]=p.get("hook",null)
 prior["launch"]=p.get("launch",0)
