extends RefCounted
const archive="user://ultra-v8.zip"
var fetching=false
var hd=false
var tv=false
var after=0
var round_index=0
var picks=[]
var cue=false
var pending=[]
var cached=[]
var scene=""
var loading=""
func prepare(ui,r):
 var k=r.game+"/"+r.mapId
 if scene==k:return
 scene=k
 cached=[]
 pending=[]
 var sky=ui.data.maps[r.game][r.mapId].get("sky","city")
 pending.append("res://art/"+("skyline" if sky=="city" else sky)+".webp")
 if r.game=="apex":
  pending.append("res://models/"+["car","ns_hyper","ns_muscle","ns_utility","ns_truck","ns_kart","ns_service"][ui.look.car]+".glb")
 elif r.game=="orbit":pending.append("res://models/kestrel.glb")
 else:
  for u in r.members:
   var file="res://models/"+ui.titles[int(u.avatar)%9].to_lower()+".glb"
   if not pending.has(file):pending.append(file)
func warm(ui):
 if not scene and not loading:return
 # Keep only the current room's resources. The single-threaded web target
 # yields between assets. Windows queues the same requests on a worker.
 if loading:
  var state=ResourceLoader.load_threaded_get_status(loading)
  if state==ResourceLoader.THREAD_LOAD_IN_PROGRESS:return
  if state==ResourceLoader.THREAD_LOAD_LOADED:cached.append(ResourceLoader.load_threaded_get(loading))
  loading=""
 if ui.world or not ui.current():
  cached=[];pending=[];scene=""
 elif pending and Engine.get_process_frames()%3==0:
  var file=pending.pop_front()
  if ResourceLoader.exists(file):
   if ui.browser:cached.append(load(file))
   elif ResourceLoader.load_threaded_request(file)==OK:loading=file
func start(ui):
 hd=ui.pref("hd8",false) and FileAccess.file_exists(archive)
 tv=ui.requested_game=="tv"
 if tv:
  ui.key=Crypto.new().generate_random_bytes(16).hex_encode()
  ui.nickname="Arcade TV"
  ui.requested_game=""
func choose_hd(ui):
 if fetching:return
 if FileAccess.file_exists(archive):
  hd=not hd;ui.save();ui.paint()
  return
 if ui.offline:
  ui.alert("Connect to the office server to get the graphics pack.")
  return
 fetching=true
 var req=HTTPRequest.new()
 req.timeout=120
 req.body_size_limit=42000000
 ui.add_child(req)
 req.request_completed.connect(func(ok,status,_headers,data):
  req.queue_free()
  fetching=false
  if ok==HTTPRequest.RESULT_SUCCESS and status==200:
   var file=FileAccess.open(archive,FileAccess.WRITE)
   if file:
    file.store_buffer(data);file.close()
    var zip=ZIPReader.new()
    if zip.open(archive)==OK:
     hd=zip.read_file("format.txt").get_string_from_utf8().strip_edges()=="Neteam Solutions | material library 8"
     zip.close()
    if not hd:DirAccess.remove_absolute(ProjectSettings.globalize_path(archive))
  if hd:ui.save()
  if not ui.world:ui.paint()
  ui.alert("HD library enabled for the next match." if hd else "HD pack unavailable. Standard textures are still active."))
 if req.request(ui.server+"/ultra-v8.zip")!=OK:
  req.queue_free();fetching=false;ui.alert("Could not start download.")
 ui.paint()
func video(ui):
 var caption="DOWNLOADING…" if fetching else ("HD   /   ON" if hd else "HD   /   OFF") if FileAccess.file_exists(archive) else "GET HD   /   22 MB"
 ui.label("HD materials & characters   /   Balanced or higher",177,598,760,63,22,ui.ice)
 ui.button(caption,965,604,279,choose_hd.bind(ui),hd,not fetching)
func custom(ui):
 ui.label("Choose 2–12 rounds in order. Repeat a mode by selecting it again.",175,205,1100,48,19,ui.dim)
 for j in ui.data.playlist.size():
  var v=ui.data.playlist[j]
  var n=picks.count(j)
  var btn=ui.button(ui.data.modes[v[0]][v[1]].name+("  ×%d"%n if n else ""),173+j%4*278,263+(j/4)*77,266,func():picks.append(j);ui.paint(),n>0,picks.size()<12,66)
  btn.tooltip_text=ui.data.games[v[0]].name
 var names=[]
 for j in picks:
  var v=ui.data.playlist[j]
  names.append(ui.data.modes[v[0]][v[1]].name)
 var caption=ui.label("   ›   ".join(names),177,493,1087,90,18,ui.ice)
 caption.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
 ui.button("UNDO",176,592,212,func():picks.pop_back();ui.paint(),false,not picks.is_empty())
 ui.button("CLEAR",399,592,198,func():picks=[];ui.paint(),false,not picks.is_empty())
 ui.button("START CUP    /    %d ROUNDS"%picks.size(),854,592,407,func():ui.send({"type":"cup","preset":"custom","picks":picks});ui.open_picker(""),true,picks.size()>=2)
func garage(ui):
 ui.showroom()
 ui.label("BODY COLOR",174,256,608,48,19,ui.ice)
 for j in 7:
  var btn=ui.button("✓" if ui.look.paint==j else "AUTO" if not j else "",174+j*92,317,83,ui.customize.bind("paint",j),false,true,62)
  var color=["#344760","#d32e40","#1d86e5","#dcdfdc","#23c787","#fe952c","#391268"][j]
  btn.get_theme_stylebox("normal").bg_color=Color(color)
  if j==3:btn.add_theme_color_override("font_color",Color("#091321"))
 ui.label("BODY KIT",174,404,610,52,19,ui.ice)
 for j in 3:ui.button(["Stock","Street","Widebody"][j],174+j*218,469,204,ui.customize.bind("bodykit",j),ui.look.bodykit==j)
 ui.label("Paint follows team colors during team rounds.",174,565,670,46,18,ui.dim)
 ui.button("DECALS, WHEELS & AIRCRAFT",866,569,400,ui.open_picker.bind("trim"))
func tick(ui,now):
 warm(ui)
 if not tv or ui.world or not ui.me or now<after:return
 after=now+4500
 var live=ui.lobby.get("rooms",[]).filter(func(r):return r.playing)
 if live:
  ui.send({"type":"watch","game":live[round_index%live.size()].game})
  round_index+=1
 elif ui.page!="scores":ui.go("scores")
 elif ui.theater.clip.size()>1 and not cue:
  cue=true;ui.theater.highlight(ui)
 else:
  ui.week=not ui.week;ui.go("scores")
func intro(ui):
 if ui.info.get("title")=="hours":ui.sound.callout("lights")
 if ui.info.get("title")=="packet":ui.sound.callout("packet")
 if ui.info.mode=="revenge":ui.sound.callout("revenge")
 if ui.info.mode=="bombing":ui.sound.callout("squadron")
func telemetry(ui,p):
 var mode=ui.info.mode
 if p.get("heat") and p.get("weapon") in [1,8]:ui.hud.ability.text=("VENTING" if p.get("vent") else "HEAT")+"    %d%%"%int(p.heat*100.)
 if mode=="revenge":
  for q in ui.latest.players:
   if q.id==p.get("lastAttacker"):ui.hud.sub.text="REVENGE   /   "+q.name
 if mode=="departments":ui.hud.item.text=["NETWORK","SUPPORT","SECURITY"][int(p.get("faction",0))]
 if p.get("wallRun"):ui.hud.ability.text="WALL RUN    /    SPACE TO LEAP"
 elif p.get("trickTime",0)>0:ui.hud.ability.text=p.trick
 if ui.world.roam and p.get("tandem"):ui.hud.ability.text="TANDEM   /   ×2"
 if tv:ui.hud.hint.text="NETEAM SOLUTIONS     /     ARCADE TV      •      LIVE"
