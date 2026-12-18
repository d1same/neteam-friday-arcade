extends RefCounted
var clip=[]
var frames=[]
var replay=[]
var camera=""
var hero=""
var clock=0.
var cursor=0
var showing=false
var best=0
var context={}
func reset():
 frames=[];clip=[];replay=[];best=0;showing=false
func record(d,me,info):
 if d.tick<=0 or info.mode in ["hide","impostor","props"]:return
 frames.append(d)
 while frames.size()>100 or frames.front().tick<d.tick-198:frames.pop_front()
 if frames.size()<2:return
 var rank=1
 var focus=me
 for e in d.events:
  if e.type=="tag" and e.get("target")==me and info.game=="pulse" and not info.spectating:
   replay=frames.filter(func(f):return f.tick>=d.tick-85)
   cursor=0;clock=0.;camera=e.id
  if not e.get("id"):continue
  var points={"tag":4,"head":5,"lap":3,"flag":5,"spin":2,"deploy":2,"core":3,"pickup":2}.get(e.type,0)
  if e.id==me:points*=2
  if points>rank:rank=points;focus=e.id
 if rank>=best and (rank>1 or frames.size()>clip.size() or d.tick-clip.back().tick>120):
  clip=frames.duplicate();best=rank;context=info.duplicate();hero=focus
func highlight(ui):
 if ui.world or clip.is_empty():return
 ui.info=context.duplicate()
 ui.info.spectating=true
 ui.world=preload("res://world.gd").new()
 ui.add_child(ui.world)
 ui.world.build(ui.data,ui.info,ui.quality)
 replay=clip;clock=0.;cursor=0;camera=hero;showing=true
 ui.paint()
func stop(ui):
 replay=[]
 if showing:
  showing=false;ui.finish();ui.paint()
func playing(ui,dt):
 if not ui.world or replay.is_empty():return false
 if not showing:
  if ui.menu or not ui.latest.players.any(func(u):return u.id==ui.me and u.dead):
   stop(ui);return false
  ui.fx.clear()
 clock+=minf(dt,.08)*(46. if showing else 60.)
 if clock>replay.back().tick-replay.front().tick+10:
  stop(ui);return false
 var start=cursor
 while cursor+1<replay.size() and replay[cursor+1].tick<=replay.front().tick+clock:cursor+=1
 var frame=replay[cursor]
 var q=frame.players[0]
 for player in frame.players:
  if player.id==camera:q=player
 ui.world.update_frame(frame,q,dt,false)
 for j in range(start+1,cursor+1):
  for e in replay[j].events:
   if e.type=="ray":ui.world.beam(e,e.id==q.id)
 ui.hud.status.text=("HIGHLIGHT     /     " if showing else "REPLAY     /     ")+q.name
 return true
