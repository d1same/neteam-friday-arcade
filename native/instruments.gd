extends Control
var game_world
var pilot
var packet
var path=PackedVector2Array()
var centre=Vector2(123,533)
var last_tick=-999999
var draw_at=0
const ice=Color("#63ecff")
const orange=Color("#ffb43b")
func update_data(w,p,f):
 game_world=w
 pilot=p
 packet=f
 if w.level.get("tour") and path.is_empty():
  for q in w.level.path:path.append(centre+Vector2(q[0],q[2])/3.)
  path.append(path[0])
 if not w.wings and not w.roam and path.is_empty():
  for i in 161:
   var v=w.point(w.level.length*i/160.)
   path.append(centre+Vector2(v.x,v.z)*.264)
 var now=Time.get_ticks_msec()
 if f.tick!=last_tick or now>=draw_at:
  last_tick=f.tick
  draw_at=now+25
  queue_redraw()
func _draw():
 var w=game_world
 if not is_instance_valid(w) or not pilot:return
 draw_circle(centre,91,Color("#041024cc"))
 draw_arc(centre,91,0,TAU,64,Color("#90c1d973"),1.6,true)
 if w.roam and not w.level.get("tour"):
  for i in range(-2,3):
   var p=Vector2(i*28,58)
   draw_line(centre+p,centre+p*Vector2(1,-1),Color("#678194"),8.)
   draw_line(centre+p.rotated(PI/2),centre+(p*Vector2(1,-1)).rotated(PI/2),Color("#678194"),8.)
 elif w.wings:
  for r in [32,62,88]:draw_arc(centre,r,0.,TAU,56,Color("#47818e"),1.,true)
  for a in [0,PI/2]:
   var offset=Vector2(88,0).rotated(a)
   draw_line(centre-offset,centre+offset,Color("#47818e"),1.)
 else:
  draw_polyline(path,Color("#5c7c96"),7.,true)
  draw_polyline(path,Color("#cceafa"),2.,true)
  draw_circle(path[0],4.5,orange)
 if w.level.get("tour"):
  var i=int(w.level.cut.corner)
  draw_line(path[i-5],path[i+5],Color("#56ef93"),3.,true)
 if packet.get("event"):
  var gates=packet.event.markers
  if gates.size()>0:
   var goal=gates[int(pilot.get("gate",0))%gates.size()]
   if w.mode=="case" and packet.event.get("carrier"):goal=gates[1]
   if packet.event.get("ball"):goal=packet.event.ball
   var spot=centre+Vector2(goal.x,goal.z)/3.
   if w.wings:
    var rel=w.cam.global_basis.transposed()*Vector3(goal.x-pilot.x,goal.y-pilot.y,goal.z-pilot.z)
    spot=centre+Vector2(rel.x,rel.z).limit_length(195)*.41
   draw_arc(spot,7,0,TAU,16,orange,3.,true)
 var own
 for q in packet.players:
  if q.get("left") or q.dead or (q.id!=pilot.id and q.get("cloak")):continue
  var v
  if w.wings:
   var target=Vector3(q.x,q.y,q.z)
   var dir=w.cam.global_basis.transposed()*(target-Vector3(pilot.x,pilot.y,pilot.z))
   v=centre+Vector2(dir.x,dir.z).limit_length(200)*.41
   var plane_data=w.sky_duel.planes.get(q.id)
   if q.id!=pilot.id and plane_data and plane_data.tag.visible and not w.cam.is_position_behind(target):
    var pt=w.cam.unproject_position(target)*size/get_viewport_rect().size
    if Rect2(80,80,1280,620).has_point(pt):
     var locked=pilot.lock==q.id
     draw_arc(pt,17 if locked else 10,0.,TAU,4,orange if locked else Color(w.tint(q)) if q.has("faction") else Color("#ff735f"),2.,true)
     draw_string(ThemeDB.fallback_font,pt+Vector2(16,-7),"%d m"%dir.length(),HORIZONTAL_ALIGNMENT_LEFT,-1,13,Color.WHITE)
   if q.id!=pilot.id and abs(dir.y)>6:
    var s=-sign(dir.y)
    draw_line(v+Vector2(0,s*3),v+Vector2(0,s*9),orange,1.8)
  elif w.roam:v=centre+Vector2(q.x,q.z)/3.
  else:
   var road=w.point(q.s)
   v=centre+Vector2(road.x,road.z)*.264
  if q.id==pilot.id:own=v
  else:draw_circle(v,3.6,Color("#ff7759") if w.wings and not q.has("faction") else Color(w.tint(q)))
 if own!=null:
  var angle=0. if w.wings else PI-pilot.yaw if w.roam else PI-w.point(pilot.s).y
  var a=Vector2.UP.rotated(angle)
  var b=a.rotated(PI/2)
  draw_colored_polygon(PackedVector2Array([own+a*10,own-a*7+b*6,own-a*4,own-a*7-b*6]),ice)
