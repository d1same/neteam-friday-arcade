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
var final_tag={}
var context={}
var cuts=[]
var pending=[]
const local="user://neteam-v8-reel.dat"
func archive():
 if final_tag:
  clip=final_tag.clip;hero=final_tag.hero;context=final_tag.context
  if cuts and cuts.back().clip.back().tick==clip.back().tick:cuts.pop_back()
  cuts.append(final_tag)
  if cuts.size()>3:cuts.pop_front()
 if clip.size()<2 or context.get("spectating") or context.get("mode") in ["vault","slacker"]:return
 var file=FileAccess.open_compressed(local,FileAccess.WRITE,FileAccess.COMPRESSION_DEFLATE)
 if file:file.store_var(cuts if cuts else [{"context":context,"hero":hero,"clip":clip}])
func watch_saved(ui):
 if ui.world or not FileAccess.file_exists(local):return
 var file=FileAccess.open_compressed(local,FileAccess.READ,FileAccess.COMPRESSION_DEFLATE)
 if not file or file.get_length()>25000000:return
 var data=file.get_var(false)
 if data is Array and data.size() in [1,2,3]:
  pending=data.filter(func(c):return ui.data.games.has(c.context.get("title",c.context.game)))
  if pending.is_empty():ui.alert("This reel is from a retired game.");return
  next_cut(ui)
func next_cut(ui):
 var cut=pending.pop_front()
 context=cut.context;hero=cut.hero;clip=cut.clip
 highlight(ui)
func reset():
 final_tag={};cuts=[];pending=[];frames=[];clip=[];replay=[];best=0;showing=false
func record(d,me,info):
 if d.tick<=0 or info.mode in ["hide","impostor","props"]:return
 frames.append(d)
 while frames.size()>100 or frames.front().tick<d.tick-198:frames.pop_front()
 if frames.size()<2:return
 var rank=1
 var focus=me
 for e in d.events:
  if e.type=="tag" and e.get("target")==me and info.game=="pulse" and info.get("title")!="breach" and not info.spectating:
   replay=frames.filter(func(f):return f.tick>=d.tick-85)
   cursor=0;clock=0.;camera=e.id
  if not e.get("id"):continue
  if e.type=="tag" and info.game=="pulse" and info.mode not in ["vault","slacker"]:
   final_tag={"context":info.duplicate(),"hero":e.id,"clip":frames.duplicate()}
  var points={"tag":4,"head":5,"lap":3,"flag":5,"spin":2,"deploy":2,"core":3,"pickup":2}.get(e.type,0)
  if e.id==me:points*=2
  if points>rank:rank=points;focus=e.id
 if rank>=3 and (not cuts or d.tick-cuts.back().clip.back().tick>=175):
  cuts.append({"context":info.duplicate(),"hero":focus,"clip":frames.duplicate()})
  if cuts.size()>3:cuts.pop_front()
 if rank>=best and (rank>1 or frames.size()>clip.size() or d.tick-clip.back().tick>120):
  clip=frames.duplicate();best=rank;context=info.duplicate();hero=focus
func highlight(ui):
 if ui.world or clip.is_empty():return
 ui.info=context.duplicate()
 ui.info.spectating=true
 ui.world=preload("res://world.gd").new()
 ui.add_child(ui.world)
 ui.world.hd_pack=ui.tour.hd and ui.quality>0
 ui.world.shadows=ui.video.shadows and ui.quality>0
 ui.world.details=ui.video.details and ui.quality>0
 ui.world.wet=ui.video.wet and ui.quality>0
 ui.world.build(ui.data,ui.info,ui.quality)
 replay=clip;clock=0.;cursor=0;camera=hero;showing=true
 ui.paint()
func stop(ui):
 pending=[];replay=[]
 if showing:
  showing=false;ui.finish();ui.paint()
func playing(ui,dt):
 if not ui.world or replay.is_empty():return false
 if not showing:
  if ui.menu or not ui.latest.players.any(func(u):return u.id==ui.me and u.dead):
   stop(ui);return false
  ui.fx.clear()
 var slow=showing and replay.back().events.any(func(e):return e.type=="tag") and replay.back().tick-replay.front().tick-clock<37.
 clock+=minf(dt,.08)*(19. if slow else 46. if showing else 60.)
 if clock>replay.back().tick-replay.front().tick+10:
  if showing and pending:
   ui.finish()
   next_cut(ui)
   return true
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
 ui.hud.status.text=("SLOW MOTION     /     " if slow else "HIGHLIGHT     /     " if showing else "REPLAY     /     ")+q.name
 return true
